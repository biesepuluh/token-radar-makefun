# Build log — Launch EV Radar v3 candidate (token-radar-01)

Candidate built 2026-12-09 as an improvement pass over the submitted `launch-ev-2` entry
(submission 01a253af-30af-74bf-95bf-ebe261331652, dev rate 88.2790%, 12W/0D/0L, rank
#14816/35,934; a reward place needs >96.4%). NOT submitted; the parent decides.

## Judge-criteria audit of v2 (what a pairwise judge could mark down)

The judge reads screenshots first, then the dashboard source (the dossier text); it never sees
`lib/model.ts`. Against the five published criteria, in order:

1. **Working radar** — strong (244 rows, 40/40 watchlist, screenshots agree with code), but
   screenshot 1 showed no board table at all: hero + three methodology cards filled the first
   screen, and screenshot 2's detail drawer was captured scrolled past the protocol name and EV
   equation (focus() scrolled it). A judge comparing first screens would mark both down.
2. **Value model** — the weakest criterion. Category propensity was a hardcoded table (Risk
   Curators 0.52) while the snapshot itself shows curators recording a token in only 5 of 39
   protocols; the top 5 were curator/allocator AUM taken at face value with no value-accrual
   reasoning (Sentora Curator is a sub-brand; curator TVL is vault assets managed for others);
   the #1 FDV multiple rested on 1 peer with no sensitivity shown; momentum saturated at +40%
   while the spike flag fired at +60%, so score and flags disagreed.
3. **Farm plans** — concrete in the drawer, invisible before it: top-pick cards and the board
   showed no capital, hold or first action, so the judge's first two screenshots carried no
   farm evidence. Steps were day-less ("hold 45+ days") with a single capital figure.
4. **Dashboard as a page** — the board sat below hero, methodology, picks and charts; no farm
   column; methodology text lived where the board should be.
5. **Looks made** — adequate; kept the palette, tightened spacing.

Local judge probe: not available for this entry. The dev kit ships no judge directory or
anchors and no judge keys are configured on this machine; `grade-local --panel-probe` targets
playoff-panel bundles, not entries. The audit above is criteria-based, as the task allowed.

## What changed in v3 (`launch-ev-3`)

Model (`lib/model.ts`), all snapshot-derived and deterministic:

- **Empirical category propensity**: token-recorded rate per category from the snapshot
  (CEX excluded), shrunk toward the 57% market rate (k=12), blended 55% data / 45% prior.
  Risk Curators: prior 52% → used 36% (snapshot 5/39, shrunk 23%). Dexs: 80% → 76%.
  Bridge: 16% → 35% (the data says bridges often record tokens; the adjacent x0.55 haircut
  still prices accrual). Both numbers are shown per row and in the audit table.
- **Value-accrual factor x0.82** for Risk Curators and Onchain Capital Allocators in
  farmability, with an explanatory flag: a curator token claims fees on AUM, not the AUM.
- **Parent detection from slugs**: a protocol extending a token-bearing parent's slug takes a
  x0.85 P haircut and a flag (fires on Gate SOL → gate in this snapshot; Sentora's parent is
  not itself in the snapshot, so Sentora carries the curator-AUM flag instead).
- **Momentum dampened and aligned**: saturates at +/-30% (max P swing 4 points); risk flags
  now fire at -8% / +35%, the same thresholds the score uses. Shift DeFi (+4,448% 7d) reads
  P 58% with a spike flag, not a momentum buy.
- **Thin-peer transparency**: rows carry FDV at the market multiple; peer counts under 3 are
  flagged; the detail view states the EV range explicitly.
- **Farm plans**: named-day cadence (day 0 setup, day 0-1 core, day 8 depth, touches on
  days 8/15/22/29 inside the hold), capital tiers (starter/core/conviction), numeric
  pool/vault selection criteria (>= $5M own TVL, >= 90 days history), numeric exit rule
  (-20% halve, -35% exit), sizing-vs-TVL note for crowded and early rows. Board rows now
  carry `capital_usd`, `hold_days`, `farm_summary` ("$250 vault deposit · 45d hold").

Effect on the board (same 244 rows, 40/40 coverage): top-5 order unchanged but EVs compress
and separate on stated grounds — Steakhouse $705M → $543M (P 76% → 71%, farmability
0.46 → 0.37 with accrual), Sentora $670M → $513M, Gauntlet $425M → $326M, Veda $152M →
$120M, USDD $122M → $119M. Bittensor dTAO (Dexs, 11 peers) rises #12 → #10; bridges rise on
their empirical rate while keeping the adjacent haircut. The ranking now punishes exactly
what the audit flagged, with the arithmetic on the page.

Dashboard (`dashboard/`, 64,795 B; dossier text 65,061 B of 65,536, nothing cut):

- Board-first layout: compact hero, "Top 5: farm these first" cards each showing the farm
  line (capital · hold · steps) and the first action, then the board with a Farm Plan
  column on every row. Screenshot 1 now shows picks with farms and the board controls.
- New **Model audit** section (screenshot 4): worked arithmetic for the #1 row (FDV, P
  blend with prior vs snapshot, EV with accrual), the category propensity table with the
  snapshot's own token-recorded counts, and "What would change this ranking" limits.
- Detail drawer reordered reader-first: EV equation (recomputed in-page), why-it-ranks,
  capital tiers, farm plan steps, then P breakdown (with prior/empirical split), FDV inputs
  (incl. at-market-multiple FDV), risk flags, and "What could make this wrong" sensitivity
  (EV at market multiple, EV without accrual, same-category alternatives).
- Screenshot capture fixed: drawer focus no longer scrolls (preventScroll + scrollTop reset),
  so screenshot 2 shows name, EV equation, tiers and farm steps. Screenshots are JPEG
  (138-188 KB each) so the dossier sits at 952,814 B with 620 KB of margin under the cap
  (the PNG set left only 6.7 KB).

## Verification (local, sealed snapshot of 2026-11-14)

- Program runs clean; board 244 rows (40 watchlist + 167 core + 37 adjacent; 169 below the
  $50M floor), coverage 40/40, ranks 1..244, 244 distinct EVs, farm steps 7-8 per row at
  197-588 chars. Two runs produce identical `board.json` and `dossier.json` sha256.
- Gate simulation (all 7 rows pass): dashboard 3 files, no http/https strings; no invented
  slugs; sorted-by-value; coverage 40/40; farm steps in range; 4 JPEGs 1440x900, each
  <= 512 KiB; dossier 952,814 B (<= 1.5 MiB), text 65,061 B (<= 65,536, complete).
- Headless Chromium (CDP) over `file://`: 5 picks, 50 board rows with farm cells, audit
  table 12 rows, 244 scatter dots, detail drawer opens at top with 3 capital tiers, 7 farm
  steps, 3 sensitivity lines, in-page recompute "matches board.json"; zero console errors.
- Kit `check` (worktree): the only failed check is `transcripts_present`, expected before
  the parent bundles this session's transcripts at submit time; intake notes (commit pushed,
  duplicate snapshot) resolve at submission. Grading is server-side; no local judge grade
  exists for this competition.

## Verdict

Materially stronger on the judge's criteria 1-4: the first screenshot now carries farm
evidence and the board, the value model is snapshot-measured where v2 asserted a table
(curator propensity 52% → 36% on the snapshot's own 5/39, accrual priced and explained,
thin-peer ranges shown), farm plans state days/tiers/exits and appear on the board itself,
and the audit section puts the worked arithmetic in front of the judge. Criterion 5 is
unchanged-to-slightly-tighter. The top-5 names did not change — the snapshot's largest
pre-token AUM still leads — but their EVs now survive the obvious pairwise attack ("curator
AUM at face value, propensity from a hardcoded table") because the discount and its evidence
are on the page.
