# Launch EV Radar (token-radar-01)

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/biesepuluh/token-radar-makefun/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/biesepuluh/token-radar-makefun/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_campaign=token-radar-01)

A token launch radar: it reads the sealed DefiLlama snapshot, ranks every protocol that
records no token by expected value — implied FDV x P(launch) x farmability — and writes a
static dashboard with the board, a detail view per protocol, charts, a model audit, and a
concrete farm plan (capital tiers, day-by-day touches, exit rule) for every row.

Model v4 (`launch-ev-4`) measures category FDV multiples from the snapshot's own
token-bearing peers with credibility-weighted shrinkage: a peer counts fully only at $50M+ of
its own TVL and ratios are winsorized to [0.005, 1.5], so a single small peer with an extreme
mcap/TVL cannot price protocols a hundred times its size. Launch probability blends an
empirical category propensity (the snapshot's own token-recorded rate) with a stated prior,
plus size, age, dampened 7-day momentum and chain count; stated haircuts cover bridge/staking
economics, versioned deployments, token-bearing parents, stablecoin tickers, chain-native
deployments and brand bridges. Curator/allocator AUM takes a x0.82 value-accrual factor.
Every input is printed on the dashboard's model audit with a worked example.

Run it:

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

The dashboard renders with no network from `out/dashboard/index.html` plus `out/data.js`.
Implied values are this entry's model claims; "records no token" is the snapshot's record,
not proof. Not financial advice.
