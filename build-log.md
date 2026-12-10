# Build log — Launch EV Radar (v4 pass, then v5 pass below)

Exploration of the counted v3 entry (submission 01a25915-7e29-7767-85c1-bed68910b8c8, dev
expected score 88.7001%, rank 14198/36300) against the judge's five criteria found one
material model gap and three smaller ones:

1. Category multiples rested on single small peers. Risk Curators' 0.741x came from one
   $11.8M peer (api3, ratio 2.98) pricing $2.75B curators; Prediction Market's 0.745x from one
   $6.6M peer whose recorded mcap is 400x its TVL; Chain's from one $14.2M staking product.
   Meanwhile Onchain Capital Allocator's two $1.1B peers (ratios 0.019/0.006) priced Veda at
   0.269x — two economically identical categories 2.8x apart on peer accidents. The detail
   view printed "0.74x from 1 peer" for the #1 row, exactly what criterion 2 punishes.
2. USDD ranked #5 with the board's highest P(launch) (0.745) although its name is itself a
   dollar-stablecoin ticker: the asset is the product and governance sits with a parent
   ecosystem.
3. Bittensor dTAO ranked #10 running only on the Bittensor chain, whose native asset any
   launch would compete with; Aster Bridge ranked #11 as a parent brand's bridge product with
   no product haircut beyond the generic adjacent discount.
4. The audit's "next non-curator (rank 5)" line was hardcoded text, one rerank away from
   disagreeing with the board.

v4 changes (all snapshot-derived, no name special-cased):
- Multiples: ratios winsorized to [0.005, 1.5]; shrinkage weighted by peer credibility
  (min(1, peer TVL / $50M) summed per category) instead of peer count. Risk Curators
  0.741 -> 0.3805 (credibility 0.24), Prediction Market 0.745 -> 0.3596 (0.13), Chain ->
  0.384; allocator stays 0.269 (credibility 2.0). Peer count, credibility and peer TVL print
  on every row and in the audit table.
- Stablecoin-ticker screen (name matches USD + up to 3 chars, or stablecoin-issuer category):
  P(launch) x0.6 with a flag. USDD P 0.745 -> 0.447.
- Chain-native screen (sole chain shares the protocol's slug): P x0.8 with a flag.
  Bittensor dTAO #10 -> #11.
- Brand-bridge screen (adjacent tier, name ends " Bridge"): P x0.85 further. Aster Bridge
  #11 -> #13.
- Audit limits text computes the first non-curator from the board instead of hardcoding it;
  curator farm wording now says "a vault curated by X in the host app".
- Screenshots regenerated from the v4 dashboard (1440x900 JPEG): cover/top-5, detail drawer,
  filtered early-gems momentum view, model audit.

Top-10 v4: Steakhouse Financial, Sentora Curator, Gauntlet, Veda, USDD, Unit, Nonce Capital,
BitFi Basis, RocketSwap Anubis V2, Upshift. Curator EVs roughly halve (Steakhouse
$542.5M -> $278.4M) because their FDV no longer rests on one $11.8M peer; the order at the
top is unchanged, which is the point — same answer, defensible arithmetic.

Verification: program run twice byte-identical; board gate self-check passes (244 rows, 40/40
watchlist, farm steps 20-600 chars); dossier text and size under caps; headless Chrome render
with zero console errors; board/detail/screenshot figures recomputed equal (EV $278.4M =
$1.05B x 71% x 0.37 on the cover, detail and audit worked example).

## v5 partial-decompression pass (2026-12-10, candidate — not yet submitted)

The counted v4 entry's dev provisional rate came in below v3's (0.8065 against 0.8870;
provisional rates are shown, never weighed, and rest on a handful of house games, so this
is a weak signal — but it is the only dev signal there is). Reviewing v4 against the
judge's criteria, the credibility fix itself is sound and stays; what overshot was its
calibration. A $50M credibility bar plus shrink strength k=8 double-discounted thin
categories: nearly every multiple landed in a narrow band around the market figure
(0.246x before uplift), so category evidence the snapshot does carry — Derivatives peers
trading at a 1.44 median ratio, Liquid Staking at 0.04 — barely moved the ranking. The
two deepest screen haircuts (stablecoin x0.6, chain-native x0.8) likewise buried rows on
a single signal.

v5 changes (all snapshot-derived, no name special-cased):
- Peer credibility bar $50M -> $25M and shrink strength k=8 -> k=6. Winsorization
  [0.005, 1.5] and credibility weighting are unchanged in kind: Risk Curators moves
  0.3805 -> 0.4553 (v3: 0.741 on one $11.8M peer; the raw peer figure still caps at 1.6),
  Prediction Market 0.3596 -> 0.4036, Chain 0.3901 -> 0.4784, Derivatives 0.3971 ->
  0.4945, while Onchain Capital Allocator eases 0.269 -> 0.2533 and Liquid Staking
  0.2188 -> 0.1836. Category multiples now span 0.18-0.69 instead of compressing toward
  the market figure; thin bases are still flagged with their credibility and every row
  still shows the FDV at the market multiple.
- Stablecoin-ticker haircut x0.6 -> x0.7 and chain-native x0.8 -> x0.85 (brand-bridge
  stays x0.85): the screens mark launch competition with a parent ecosystem or chain
  asset, not impossibility. USDD's P(launch) recovers 0.447 -> 0.521; Bittensor dTAO
  0.521 -> 0.554.
- Every haircut and credibility figure printed in flags and page text now interpolates
  the model constants (dashboard reads them from the same data file), so text and
  arithmetic cannot drift apart; the detail text now names the market multiple it is
  pulled toward.
- Screenshots regenerated from the v5 dashboard (1440x900 JPEG): cover/top-5, detail
  drawer, filtered early-gems momentum view, model audit.

Top-5 EV impact: Steakhouse Financial $278.4M -> $333.1M, Sentora Curator $263.4M ->
$315.2M, Gauntlet $167.4M -> $200.3M, Veda $120.3M -> $113.3M (its category's own peers
trade cheap; decompression cuts both ways), USDD $72.2M -> $81.6M. The top-5 order is
unchanged; Polymarket International rises #12 -> #10 and Bittensor dTAO #11 -> #9 as
their categories' peer evidence is allowed to count for more.

Verification: program run twice byte-identical; board gate self-check passes (244 rows,
40/40 watchlist, farm steps 20-600 chars, ranks 1..244 sorted by implied value); dossier
997,268 bytes under the 1.5 MiB cap with dossier text 54,165 bytes under the 65,536 cap
(whole dashboard source shown, nothing cut); headless Chrome render (CDP) with zero
console errors or exceptions across the board, detail, filtered and audit views; cover,
detail and audit figures recomputed equal (EV $333.1M = $1.25B x 71% x 0.37).
