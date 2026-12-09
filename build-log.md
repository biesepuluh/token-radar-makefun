# Build log — Launch EV Radar v4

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
