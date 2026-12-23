// Net PnL, Fast Exits — entry for u-anhtan7d123-hourly-solana-trading-c7512e04.
//
// Hourly SOL/USDC paper bot, net-PnL tune. Scored purely on net
// PnL, so the design trades a little patience for responsiveness:
// a faster 5h/21h average pair and a rebalance every four bars,
// with exposure only while the fast average sits clearly above
// the slow one and 18h momentum is positive. Otherwise the bot
// sits in cash — in chop, not trading is the position.
//
// Ranking blends trend spread and momentum, discounted by
// realised volatility, and the book concentrates into at most
// two names under the weight cap. Exits are the fast part: a 5%
// loss from cost or the fast average crossing under the slow one
// sells immediately on any bar, never waiting for the rebalance
// clock, while entries stay on the slower schedule so fees don't
// eat the edge.
//
// Deterministic by construction: no clock, no randomness, no I/O
// of its own — the two graded runs log identical orders.
import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

// Wide slippage cap: on thin hourly pools, a protective exit
// that fails to fill costs more than a wide fill does.
const SLIPPAGE_BPS = 800;
const REBALANCE_EVERY = 4;
// Top two names at 24% / 16% of equity; the rest stays in cash.
const WEIGHTS = [0.24, 0.16];
const FAST_SPAN = 5;
const SLOW_SPAN = 21;
// The fast average must clear the slow by 0.4% to be eligible.
const GATE = 1.004;
// Hard stop 5% below cost, checked every bar.
const STOP = 0.95;

// Per-symbol state: the two EMAs plus a short close history for
// the 18h momentum and volatility lookbacks.
type Track = { fast: number; slow: number; closes: number[] };
const tracks = new Map<string, Track>();
let barsSeen = 0;

// Fold one close into a symbol's track. EMAs seed at the first
// close so a new symbol doesn't start with a fictitious trend.
function absorb(symbol: string, close: number): void {
  let track = tracks.get(symbol);
  if (!track) {
    track = { fast: close, slow: close, closes: [] };
    tracks.set(symbol, track);
  }
  if (track.closes.length > 0) {
    track.fast += (close - track.fast) * (2 / (FAST_SPAN + 1));
    track.slow += (close - track.slow) * (2 / (SLOW_SPAN + 1));
  }
  track.closes.push(close);
  if (track.closes.length > 40) track.closes.shift();
}

// Score = trend spread (weighted most) + 18h momentum − realised
// volatility over the same window, so a clean climb outranks a
// whipsaw that happened to end at the same price.
function scoreOf(track: Track): number {
  const closes = track.closes;
  const last = closes[closes.length - 1];
  const earlier = closes[Math.max(0, closes.length - 19)];
  const momentum = last / earlier - 1;
  const spread = track.fast / track.slow - 1;
  let squared = 0;
  const start = Math.max(1, closes.length - 18);
  for (let i = start; i < closes.length; i++) {
    const step = closes[i] / closes[i - 1] - 1;
    squared += step * step;
  }
  const volatility = Math.sqrt(squared / Math.max(1, closes.length - start));
  return spread * 3.1 + momentum * 0.7 - volatility * 2.2;
}

await runBars({
  onBatch(state, batch) {
    // Absorb during warmup too, so the averages are honest by
    // the time trading starts.
    for (const bar of batch.bars) absorb(bar.symbol, Number(bar.c));
    if (state.warmingUp) return [];
    barsSeen += 1;

    const symbols = state.hello.symbols
      .map((entry) => entry.symbol)
      .filter((symbol) => tracks.has(symbol));
    if (symbols.length === 0) return [];

    const equity = Number(state.equity);
    // Adjustments under 1.5% of equity are dust: fees to change
    // nothing.
    const dust = equity * 0.015;
    const orders: OrderInput[] = [];
    const cut = new Set<string>();

    // Protective exits first, every bar. A cut name is excluded
    // from this bar's rebalance so it is never bought straight
    // back by the same bar that sold it.
    for (const symbol of symbols) {
      const position = state.positions.get(symbol);
      if (!position || position.qty === 0n) continue;
      const heldValue = Number(state.value(symbol, position.qty));
      const cost = Number(position.cost);
      const track = tracks.get(symbol)!;
      if ((cost > 0 && heldValue < cost * STOP) || track.fast < track.slow * 0.998) {
        orders.push({ side: 'sell', symbol, qty: position.qty, max_slippage_bps: SLIPPAGE_BPS });
        cut.add(symbol);
      }
    }
    // Between rebalances, exits are the only orders.
    if (barsSeen % REBALANCE_EVERY !== 1) return orders;

    // Eligible names past the trend gate with a positive score,
    // best first; symbol name breaks ties deterministically.
    const ranked = symbols
      .filter((symbol) => !cut.has(symbol))
      .map((symbol) => ({ symbol, track: tracks.get(symbol)! }))
      .filter(({ track }) => track.fast > track.slow * GATE)
      .map(({ symbol, track }) => ({ symbol, score: scoreOf(track) }))
      .filter((entry) => entry.score > 0.004)
      .sort((a, b) => b.score - a.score || (a.symbol < b.symbol ? -1 : 1));

    const target = new Map<string, number>();
    ranked.slice(0, WEIGHTS.length).forEach((entry, i) => target.set(entry.symbol, WEIGHTS[i]));

    // Move holdings toward target weights: pro-rata sells, and
    // buys capped by the target gap, available cash (2% buffer
    // kept) and the harness's per-symbol weight room.
    const buys: OrderInput[] = [];
    let cash = Number(state.cash);
    for (const symbol of symbols) {
      if (cut.has(symbol)) continue;
      const position = state.positions.get(symbol);
      const held = position ? Number(state.value(symbol, position.qty)) : 0;
      const delta = (target.get(symbol) ?? 0) * equity - held;
      if (delta < -dust && position && position.qty > 0n) {
        const sellValue = Math.min(held, -delta);
        const qty = sellValue >= held * 0.98
          ? position.qty
          : (position.qty * BigInt(Math.floor(sellValue))) / BigInt(Math.max(1, Math.floor(held)));
        if (qty > 0n) orders.push({ side: 'sell', symbol, qty, max_slippage_bps: SLIPPAGE_BPS });
      } else if (delta > dust && cash > dust) {
        const spend = Math.min(delta, cash * 0.98, Number(state.weightRoom(symbol)));
        if (spend > dust) {
          buys.push({
            side: 'buy',
            symbol,
            notional_quote_units: BigInt(Math.floor(spend)),
            max_slippage_bps: SLIPPAGE_BPS,
          });
          cash -= spend;
        }
      }
    }
    // Sells before buys, within the per-bar order cap.
    return [...orders, ...buys].slice(0, state.hello.caps.max_orders_per_bar);
  },
});
