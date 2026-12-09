# Launch EV Radar — token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/biesepuluh/token-radar-makefun/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/biesepuluh/token-radar-makefun/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Entry for the [make.fun "Build the best token launch radar" bounty](https://make.fun/bounty/token-radar-01), built with an AI coding agent.

Launch EV Radar answers one question: **which protocols that record no token are worth farming, and what exactly should a farmer do?** It ranks 244 pre-token protocols from the sealed DefiLlama snapshot (758 protocols scanned, all 40 watchlist protocols covered, 169 early protocols below the $50M floor) by **expected value**:

```
Expected value = Implied FDV x P(launch) x Farmability
```

- **Implied FDV** = TVL x category multiple x size factor. Multiples are measured from the snapshot's own token-bearing peers: each category's median mcap/TVL (winsorized, shrunk toward the 0.246x market median by peer count), lifted x1.35 from circulating mcap to launch FDV. Every row also shows its FDV at the market multiple, so a multiple resting on one peer reads as a range. A size factor (0.6x at $5M rising to 1x at $500M+) keeps small protocols from absurd valuations.
- **P(launch)** = a weighted score from snapshot fields only: category propensity (0.30), size (0.25), age with no token (0.20; the 1-2 year sweet spot scores highest), dampened 7-day momentum (0.15), chain footprint (0.10). Category propensity is empirical: the share of the snapshot's protocols in the category already recording a token, shrunk toward the market rate and blended 55% data / 45% stated prior (risk curators record a token in only 5 of 39 snapshot protocols, so their propensity is 36%, not a table's assertion). Bridge/staking "adjacent" protocols, versioned deployments, and sub-brands of token-bearing parents take stated haircuts; wrapped/staked products, CEXs and canonical bridges are screened out entirely.
- **Farmability** discounts crowded TVL (dilution), hot momentum (crowds), category friction (RWA KYC, chain activity), and value accrual: curators and allocators manage vault assets for others, so a token would claim fees on that AUM, not the AUM itself (x0.82).

Every row carries a category-tailored farm plan (7-8 steps on named days, with capital tiers, gas, hold duration and numeric exit rules), risk flags that explain themselves, and a full score breakdown. Protocols whose token already trades are never ranked; they are shown as the peer set the multiples were measured from.

## The dashboard

`dashboard/` is a static, offline page (no network, no fonts, no CDN), board-first: a top-5 strip showing each pick's farm (capital, hold, first action), then the filterable/sortable board with a farm-plan column on every row, then a model audit (worked arithmetic for the top row, the category propensity table with the snapshot's own counts, and the ranking's stated limits), category and size-vs-probability charts, and a per-protocol detail drawer that leads with capital tiers and the farm plan, recomputes the row's expected value in-page against `board.json`, and states what could make the row wrong. Deep links work via hash (`#p=<slug>`, `#tier=early&sort=momentum`, `#view=audit`).

## Run

Requires Node 22+. No installs, no network, deterministic.

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|input-dir>
# then open out/dashboard/index.html
```

In the grader's container the program reads `/input/snapshot.json` and writes `/output/board.json`, `/output/data.js`, `/output/dashboard/`, `/output/screenshots/` and `/output/dossier.json` (via `buildDossier` from `vendor/makefun-board.ts`, copied byte-for-byte from the kit).

## Layout

- `main.ts` — entry program: snapshot in, board + dashboard data + dossier out
- `lib/model.ts` — the Launch EV model (eligibility screens, peer multiples, P(launch), farmability, risk flags, farm plans)
- `dashboard/` — `index.html`, `app.css`, `app.js` (65 KB total, fully offline, inside the dossier text cap)
- `screenshots/` — board, detail, filtered and model-audit views at 1440x900
- `vendor/makefun-board.ts` — make.fun's dossier library, unmodified

Implied values are model estimates derived from the snapshot's fields, not prices or promises. "Records no token" describes the snapshot's record, not proof that no token exists. Airdrops are never guaranteed; this is not financial advice.
