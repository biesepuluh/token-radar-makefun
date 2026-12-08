# Build log — Launch EV Radar (token-radar-01)

Built locally 2026-12-08 from the token-radar-01 kit starter layout. The starter's flat
`TVL x 0.25 x growth x maturity` model and plain dashboard were replaced wholesale; only the
program shape (snapshot in, board/data/dashboard/screenshots/dossier out) and the vendored
`vendor/makefun-board.ts` (byte-identical to the kit, sha256 verified) were kept.

## What was built

- `lib/model.ts` — the Launch EV model (`launch-ev-2`):
  - **Eligibility**: protocols recording no token, screened like the house watchlist rule but
    without the $50M floor — CEXs, canonical bridges, wrapped/staked/exchange products (name
    patterns incl. bare-ticker and `st*`/BTC product names) excluded; bridge/liquid-staking
    protocols that pass the screens ranked in an "adjacent" tier; versioned deployments ranked
    once per protocol family (largest version) with a haircut and flag. Watchlist slugs are
    always ranked regardless of screens.
  - **Implied FDV** = TVL x category multiple x size factor. Category multiples are medians of
    token-bearing peers' mcap/TVL from the snapshot itself (120 peers ex-CEX, ratios winsorized
    to [0.005, 3]), shrunk toward the 0.246x market median with k=8, lifted x1.35 to launch
    FDV, clamped to [0.04, 1.6]. Size factor 0.6x at $5M rising to 1x at $500M+.
  - **P(launch)** = 0.30 category propensity + 0.25 size (logistic on log TVL) + 0.20 age
    (1-2y sweet spot) + 0.15 momentum + 0.10 chains; adjacent tier x0.55, versioned x0.85;
    clamped [0.04, 0.93].
  - **Farmability** = dilution discount on log TVL x heat discount x category friction
    (RWA 0.85, Chain 0.8, Payments 0.85, Insurance 0.9), adjacent x0.85, clamped [0.3, 1].
  - **Expected value** = FDV x P(launch) x farmability = `implied_value_usd`; board sorted by
    EV desc, ties by slug. Risk flags: fast TVL decline/spike, stale 3y+, very new, unknown
    listing date, single-chain, $1B+ crowding, adjacent economics, RWA KYC.
  - **Farm plans**: 7-8 steps per protocol, generated from category action library + TVL-tier
    capital ($40-$250) + age-tier hold (30-75 days) + chain/multichain depth action +
    eligibility cadence (sustained varied usage, anti-sybil) + flag-aware exit rule; phrasing
    variants rotate by deterministic slug hash. Step lengths 167-393 chars.
- `dashboard/` (53,711 bytes total, zero network references): dark instrument theme; hero with
  formula and coverage stats; 3-card methodology; top-10 pick cards with P/farmability bars;
  category bars + SVG size-vs-P scatter (244 dots, tier colors); filterable/sortable board
  (search, category, chain, tier, min-P slider, 8 sorts, pagination); detail drawer with EV
  equation (recomputed in-page, checked against board.json), P breakdown bars, FDV inputs,
  risk flags, numbered farm plan with cost/time chips; "how to farm safely" cards; live-peer
  multiples tables; hash deep links (`#p=`, `#tier=early&sort=momentum`).
- `screenshots/` — 4 PNGs at 1440x900 from headless Chromium (CDP): `1-board.png` (324,755 B),
  `2-detail.png` (276,259 B), `3-filtered.png` (180,190 B), `4-charts.png` (179,652 B).
- `main.ts` — starter-shaped runner with the same caps; `README.md` with the three live
  make.fun badges; MIT `LICENSE`; `.makefun/owner.json`.

## Verification (local, sealed snapshot of 2026-11-14)

- Board: **244 rows** (40 watchlist + 167 core + 37 adjacent; 169 below the $50M floor),
  watchlist coverage **40/40**, ranks 1..244, implied values strictly ordered (244 distinct),
  farm steps 7-8 per row, all 167-393 chars. `board.json` 583,727 B.
- Top 5 by expected value:
  1. Steakhouse Financial — EV $705,149,633 (FDV $2.04B, P 76%, farmability 0.46)
  2. Sentora Curator — EV $670,325,541 (FDV $2.04B, P 72%, farmability 0.45)
  3. Gauntlet — EV $424,633,827 (FDV $1.17B, P 77%, farmability 0.47)
  4. Veda — EV $151,757,100 (FDV $420.6M, P 74%, farmability 0.49)
  5. USDD — EV $122,394,986 (FDV $320.5M, P 76%, farmability 0.50)
- Gate simulation (all 7 rows): dashboard files ok (3 files, no http/https anywhere);
  board rows/slugs ok; sorted-by-value ok; coverage 40/40; farm steps ok; screenshots 4x
  1440x900, each <=512 KiB; dossier **1,336,705 B** (<=1.5 MiB), text 53,977 B (<=65,536,
  nothing cut), byte-identical to a fresh `buildDossier` rebuild with scorer caps.
- Determinism: two runs produce identical `board.json` and `dossier.json` sha256.
- Browser: headless Chromium over `file://` — 10 picks, 50 table rows rendered (244 counted),
  244 scatter dots, detail drawer opens with 7 farm steps and "matches board.json" recompute,
  early-gems filter shows 146 rows; **zero console errors/exceptions, zero non-file requests**
  (only index.html, app.css, data.js, app.js).
- Entry code contains no `Date.now`/`Math.random`/`fetch`/URL strings; Node standard library
  only; vendor file sha256 matches the kit copy.

## Gate risks not verifiable locally

- The sealed scorer's exact no-network scan is approximated here by "no http/https strings in
  dashboard files at all" (stricter than the stated rule), so this should be safe.
- Screenshot/dossier caps were verified against the kit's stated limits and the vendored
  `buildDossier` rebuild; the sealed scorer's image parser (whole-PNG check) was approximated
  with PNG header/dimension reads plus successful dossier construction.
