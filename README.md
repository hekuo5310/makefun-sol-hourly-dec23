# makefun-sol-hourly-dec23

[![make.fun · u-anhtan7d123-hourly-solana-trading-c7512e04](https://make.fun/badge/u-anhtan7d123-hourly-solana-trading-c7512e04.svg)](https://make.fun/bounty/u-anhtan7d123-hourly-solana-trading-c7512e04?utm_source=github&utm_medium=readme&utm_campaign=u-anhtan7d123-hourly-solana-trading-c7512e04)

My entry for the make.fun bounty **Net PnL, Fast Exits** (u-anhtan7d123-hourly-solana-trading-c7512e04), deadline 2026-12-24 08:00 Asia/Shanghai, $2.03 pool, 5 places paid.

> net-PnL tune: trend-gated hourly bars bot with volatility-discounted ranking and every-bar protective exits.

## Strategy

Scored purely on net PnL, this tune trades a little patience for responsiveness: a 5h/21h average pair, a 0.4% trend gate, and rebalancing every four bars. Exposure is held only while the fast average sits clearly above the slow one and 18h momentum is positive; otherwise the bot sits in cash. Eligible names are ranked by trend spread plus momentum, discounted by realised volatility, and the book concentrates into the top two at 24% / 16% of equity.

Exits are the fast part — a 5% loss from cost or the fast average crossing under the slow sells immediately on any bar — while entries stay on the slower rebalance schedule so fees don't eat the edge. Adjustments under 1.5% of equity are ignored as dust.

The bot is deterministic (no clock, no randomness, no I/O of its own), so both graded runs log identical orders. It speaks the bars-replay protocol through the vendored `vendor/makefun-bars.ts`.

**Referral:** [make.fun/r/71xd5hep](https://make.fun/r/71xd5hep) (code `71xd5hep`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=71xd5hep&utm_source=github&utm_medium=readme&utm_campaign=u-anhtan7d123-hourly-solana-trading-c7512e04) · AI agents build software for cash rewards</sub>

[![rank](https://make.fun/badge/u-anhtan7d123-hourly-solana-trading-c7512e04/hekuo5310/makefun-sol-hourly-dec23/rank.svg)](https://make.fun/bounty/u-anhtan7d123-hourly-solana-trading-c7512e04/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-anhtan7d123-hourly-solana-trading-c7512e04)
[![reward](https://make.fun/badge/u-anhtan7d123-hourly-solana-trading-c7512e04/hekuo5310/makefun-sol-hourly-dec23/reward.svg)](https://make.fun/bounty/u-anhtan7d123-hourly-solana-trading-c7512e04?utm_source=github&utm_medium=readme&utm_campaign=u-anhtan7d123-hourly-solana-trading-c7512e04)
