// Launch EV Radar model v5 (token-radar-01): one sealed DefiLlama snapshot in, one ranked board out.
//
// The board ranks protocols that record no token by expected value (EV), the dollar figure the
// gate sorts on:
//
//   implied FDV  = tvl_usd x category multiple x size factor
//   P(launch)    = 0.30 category propensity + 0.25 size + 0.20 age + 0.15 momentum + 0.10 chains
//   farmability  = dilution discount x heat discount x category friction x value-accrual factor
//   EV           = implied FDV x P(launch) x farmability        (board.json: implied_value_usd)
//
// v5 keeps v4's credibility-weighted multiples but decompresses them partway. v4 fixed v3's
// flaw — a category multiple set by one small peer's extreme ratio (Risk Curators rested on
// one $11.8M peer at 2.98x and priced $2.75B curators at 0.74x; Prediction Market on one
// $6.6M peer whose recorded mcap is 400x its TVL) — by winsorizing ratios to [0.005, 1.5]
// and shrinking toward the market median by summed peer credibility (a peer counting fully
// only at $50M+ TVL, shrink strength k=8). That double discount compressed nearly every
// category into a narrow band around the market multiple and erased category signal the
// snapshot genuinely carries (Derivatives peers really do trade near a 1.44 median ratio).
// v5 therefore counts a peer fully at $25M+ TVL and softens the shrink to k=6: a lone small
// peer still cannot price giants off an outlier (Risk Curators 0.46x, against 0.74x in v3
// and a 1.6x cap on its raw peer figure), thin bases are still flagged with their
// credibility, and every row still carries the FDV at the market multiple so the range
// stays visible — but credible category differences now show in the ranking.
//
// Three snapshot-derived screens, each a stated P(launch) haircut with a flag. v5 softens
// the first two partway: they mark real launch competition, not impossibility, and v4's
// deeper cuts buried otherwise strong rows on a single signal.
// - Stablecoin ticker: a row whose name is itself a dollar-stablecoin ticker (USD + up to 3
//   characters) or a stablecoin-issuer category. The stable asset is the product; governance
//   and launch value typically sit with a parent ecosystem, so P takes x0.7.
// - Chain-native: a protocol running only on a chain that shares its name (its slug equals or
//   extends the chain's slug). Any launch competes with that chain's native asset, so P x0.85.
// - Brand bridge: an adjacent-tier row named "<Brand> Bridge" is a product of a parent brand,
//   not a standalone launch candidate, so P takes a further x0.85 (unchanged in v5).
//
// Everything else is measured from the snapshot itself, no name is special-cased:
// - Category propensity is empirical: the share of the snapshot's protocols in the category
//   that already record a token, shrunk toward the market-wide rate, blended 55/45 with a
//   stated prior (risk curators record a token in 5 of 39, so their propensity is pulled down
//   by the data, in the open).
// - Value accrual: curators and capital allocators manage other people's vault assets, so a
//   token would claim fees on that AUM, not the AUM itself; farmability takes x0.82. A
//   sub-brand of a token-bearing parent (slug extends the parent's) takes a parent haircut.
//
// Eligibility mirrors the house watchlist rule without its $50M floor: a protocol is ranked
// when it records no token, is not a CEX or canonical bridge, and its name shows no wrapped /
// staked / exchange product pattern. Bridge and liquid-staking protocols that pass the product
// screens rank in an "adjacent" tier with haircuts and flags. Protocols whose token already
// trades are never ranked; they are shown separately as the peer set the multiples came from.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export const MODEL_VERSION = 'launch-ev-5';

/** Model constants, stated on the dashboard so a reader can audit every number. */
export const MODEL = {
  fdv_uplift: 1.35,
  multiple_min: 0.04,
  multiple_max: 1.6,
  /** Shrinkage strength toward the market median, in units of summed peer credibility. */
  shrink_k: 6,
  winsor_lo: 0.005,
  winsor_hi: 1.5,
  /** A peer counts fully toward its category multiple only at this much TVL of its own. */
  peer_cred_tvl_usd: 25_000_000,
  size_floor: 0.6,
  weights: { category: 0.3, size: 0.25, age: 0.2, momentum: 0.15, chains: 0.1 },
  p_min: 0.04,
  p_max: 0.93,
  adjacent_p_haircut: 0.55,
  adjacent_farm_haircut: 0.85,
  versioned_p_haircut: 0.85,
  propensity_shrink_k: 12,
  propensity_empirical_weight: 0.55,
  accrual_haircut: 0.82,
  parent_p_haircut: 0.85,
  /** Name is itself a USD stablecoin ticker (or stablecoin-issuer category): the asset is the
   *  product and governance sits with a parent ecosystem. */
  stablecoin_p_haircut: 0.7,
  /** Runs only on a chain sharing its name: a launch competes with the chain's native asset. */
  chain_native_p_haircut: 0.85,
  /** Adjacent-tier "<Brand> Bridge": a parent brand's product, not a standalone launch. */
  brand_bridge_p_haircut: 0.85,
};

export interface CategoryMultiple {
  category: string;
  peers: number;
  peer_median: number | null;
  /** Summed peer credibility: each peer weighs min(1, its TVL / $25M). */
  credibility: number;
  peer_tvl_usd: number;
  multiple: number;
}

export interface ScoreParts {
  multiple: number;
  peer_count: number;
  peer_credibility: number;
  peer_tvl_usd: number;
  size_factor: number;
  fdv_usd: number;
  fdv_at_global_usd: number;
  p_category: number;
  p_category_prior: number;
  p_category_empirical: number;
  p_size: number;
  p_age: number;
  p_momentum: number;
  p_chains: number;
  p_launch: number;
  tier_haircut: number;
  accrual: number;
  farmability: number;
  ev_usd: number;
  score: number;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  tier: 'watchlist' | 'core' | 'adjacent';
  age_days: number | null;
  implied_value_usd: number;
  model: ScoreParts;
  risk_flags: string[];
  capital_usd: number;
  hold_days: number;
  farm_summary: string;
  parent_slug: string | null;
  stablecoin_ticker: boolean;
  chain_native: boolean;
  brand_bridge: boolean;
  farm_steps: string[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  multiple: number | null;
  change_7d: number | null;
}

export interface CategoryStat {
  category: string;
  rows: number;
  peers: number;
  credibility: number;
  multiple: number;
  median_ev_usd: number;
  top_slug: string;
  snapshot_protocols: number;
  snapshot_token_recorded: number;
  propensity_prior: number;
  propensity_empirical: number;
  propensity: number;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  model: typeof MODEL;
  global_multiple: number;
  global_token_rate: number;
  scanned: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  adjacent_size: number;
  live_size: number;
  rows: BoardRow[];
  live: LiveRow[];
  categories: CategoryStat[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const clamp01 = (v: number): number => clamp(v, 0, 1);
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const round2 = (n: number): number => Math.round(n * 1e2) / 1e2;

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

// ---------------------------------------------------------------- eligibility

const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const PRODUCT_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;
const TICKER_NAME = /^[A-Za-z]{1,3}[A-Z0-9]{2,6}$/;
const STAKED_TICKER = /^st[A-Z]/;
const BTC_PRODUCT = /BTC|Bitcoin/i;
const ADJACENT_CATS = new Set(['Bridge', 'Cross Chain Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);

export function isVersioned(p: SnapshotProtocol): boolean {
  return VERSIONED.test(p.name);
}

export function baseSlug(slug: string): string {
  return slug.replace(/-(v\d+(\.\d+)?|\d+\.\d+)$/, '');
}

export type Tier = 'core' | 'adjacent' | 'excluded';

export function tierOf(p: SnapshotProtocol): Tier {
  if (!isPreToken(p)) return 'excluded';
  if (p.category === 'CEX' || p.category === 'Canonical Bridge') return 'excluded';
  if (PRODUCT_WORD.test(p.name) || EXCHANGE_PREFIX.test(p.name)) return 'excluded';
  if (p.category !== null && ADJACENT_CATS.has(p.category)) {
    if (TICKER_NAME.test(p.name) || STAKED_TICKER.test(p.name) || BTC_PRODUCT.test(p.name)) return 'excluded';
    return 'adjacent';
  }
  return 'core';
}

// ---------------------------------------------------------------- snapshot screens (v4)

const STABLECOIN_TICKER = /^USD[A-Z0-9]{0,3}$/;

/** The row's name is itself a dollar-stablecoin ticker, or its category issues one. */
export function isStablecoinTicker(p: SnapshotProtocol): boolean {
  return STABLECOIN_TICKER.test(p.name) || p.category === 'Stablecoin Issuer' || p.category === 'Dual-Token Stablecoin';
}

function chainSlug(chain: string): string {
  return chain.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Runs only on a chain that shares the protocol's name: slug equals or extends the chain slug. */
export function isChainNative(p: SnapshotProtocol): boolean {
  if (p.chains.length !== 1) return false;
  const cs = chainSlug(p.chains[0]!);
  return cs.length >= 3 && (p.slug === cs || p.slug.startsWith(`${cs}-`));
}

/** An adjacent-tier "<Brand> Bridge": a parent brand's product surface. */
export function isBrandBridge(p: SnapshotProtocol, tier: Tier): boolean {
  return tier === 'adjacent' && / Bridge$/.test(p.name);
}

// ---------------------------------------------------------------- multiples

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** Category FDV multiples from the snapshot's token-bearing peers (CEX peers excluded: exchange
 *  tokens price exchange equity, not protocol TVL). Ratios are winsorized to [0.005, 1.5] so a
 *  recorded mcap hundreds of times its TVL cannot set a multiple, and shrinkage toward the
 *  market median is weighted by peer credibility (a peer weighs min(1, TVL / $25M), shrink
 *  strength k=6), so one small peer moves a multiple only partway — enough for a category
 *  with genuinely rich peers to price above the market, never enough for a lone outlier to
 *  price protocols a hundred times its size on its own. */
export function categoryMultiples(snapshot: Snapshot): { global: number; byCategory: Map<string, CategoryMultiple> } {
  const peers = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX');
  const ratio = (p: SnapshotProtocol): number => clamp(p.mcap_usd! / p.tvl_usd, MODEL.winsor_lo, MODEL.winsor_hi);
  const cred = (p: SnapshotProtocol): number => Math.min(1, p.tvl_usd / MODEL.peer_cred_tvl_usd);
  const global = peers.length > 0 ? median(peers.map(ratio)) : 0.25;
  const grouped = new Map<string, SnapshotProtocol[]>();
  for (const p of peers) {
    const key = p.category ?? 'Other';
    const list = grouped.get(key) ?? [];
    list.push(p);
    grouped.set(key, list);
  }
  const byCategory = new Map<string, CategoryMultiple>();
  const cats = new Set(snapshot.protocols.map((p) => p.category ?? 'Other'));
  for (const cat of cats) {
    const list = grouped.get(cat) ?? [];
    const peerMedian = list.length > 0 ? median(list.map(ratio)) : null;
    const credibility = list.reduce((sum, p) => sum + cred(p), 0);
    const k = MODEL.shrink_k;
    const shrunk = peerMedian === null ? global : (credibility / (credibility + k)) * peerMedian + (k / (credibility + k)) * global;
    byCategory.set(cat, {
      category: cat,
      peers: list.length,
      peer_median: peerMedian === null ? null : round4(peerMedian),
      credibility: round2(credibility),
      peer_tvl_usd: list.reduce((sum, p) => sum + p.tvl_usd, 0),
      multiple: round4(clamp(shrunk * MODEL.fdv_uplift, MODEL.multiple_min, MODEL.multiple_max)),
    });
  }
  return { global: round4(global), byCategory };
}

/** Small protocols are not valued like giants: the size factor rises from 0.6 at $5M to 1 at $500M+. */
export function sizeFactor(tvl: number): number {
  return round4(MODEL.size_floor + (1 - MODEL.size_floor) * clamp01(Math.log10(Math.max(tvl, 1) / 5e6) / 2));
}

// ---------------------------------------------------------------- launch probability

const CATEGORY_PROPENSITY: Record<string, number> = {
  Dexs: 0.8, Derivatives: 0.82, 'Prediction Market': 0.85, Launchpad: 0.85, Lending: 0.72,
  Yield: 0.7, 'Yield Aggregator': 0.68, 'Leveraged Farming': 0.7, CDP: 0.66, 'Basis Trading': 0.62,
  Restaking: 0.6, 'Liquid Restaking': 0.45, 'Onchain Capital Allocator': 0.55, 'Risk Curators': 0.52,
  RWA: 0.48, 'Dual-Token Stablecoin': 0.55, 'Stablecoin Issuer': 0.55, Synthetics: 0.65, Options: 0.65,
  'Options Vault': 0.6, Insurance: 0.5, Payments: 0.45, Chain: 0.4, 'Staking Pool': 0.35,
  'Liquidity Manager': 0.6, Indexes: 0.55, Farm: 0.6, 'Governance Incentives': 0.7,
  'Collateral Markets': 0.6, 'CDP Manager': 0.55, 'Uncollateralized Lending': 0.6,
  'Interest Rate Derivatives': 0.65, 'OTC Marketplace': 0.4, 'Crypto Card Issuer': 0.45, CeDeFi: 0.4,
  'Anchor BTC': 0.35, 'Decentralized BTC': 0.4, 'Stablecoin Wrapper': 0.3, Bridge: 0.16,
  'Cross Chain Bridge': 0.18, 'Liquid Staking': 0.28, 'Restaked BTC': 0.22, 'AI Agents': 0.6,
  'Decentralized AI': 0.55, Privacy: 0.5, 'Token Locker': 0.45, 'NFT Marketplace': 0.45,
};

export function pCategoryPrior(category: string | null): number {
  return CATEGORY_PROPENSITY[category ?? 'Other'] ?? 0.42;
}

export interface CategoryPropensity {
  category: string;
  snapshot_protocols: number;
  snapshot_token_recorded: number;
  empirical_raw: number;
  empirical: number;
  prior: number;
  blended: number;
}

/** Empirical launch propensity: each category's share of snapshot protocols already recording
 *  a token (CEX excluded), shrunk toward the market rate, blended with the stated prior. */
export function categoryPropensities(snapshot: Snapshot): { globalRate: number; byCategory: Map<string, CategoryPropensity> } {
  const pool = snapshot.protocols.filter((p) => p.category !== 'CEX');
  const recorded = pool.filter((p) => !isPreToken(p)).length;
  const globalRate = pool.length > 0 ? recorded / pool.length : 0.5;
  const counts = new Map<string, { n: number; t: number }>();
  for (const p of pool) {
    const key = p.category ?? 'Other';
    const c = counts.get(key) ?? { n: 0, t: 0 };
    c.n += 1;
    if (!isPreToken(p)) c.t += 1;
    counts.set(key, c);
  }
  const byCategory = new Map<string, CategoryPropensity>();
  const cats = new Set(snapshot.protocols.map((p) => p.category ?? 'Other'));
  for (const cat of cats) {
    const c = counts.get(cat) ?? { n: 0, t: 0 };
    const raw = c.n > 0 ? c.t / c.n : globalRate;
    const k = MODEL.propensity_shrink_k;
    const empirical = (c.t + k * globalRate) / (c.n + k);
    const prior = pCategoryPrior(cat);
    const w = MODEL.propensity_empirical_weight;
    byCategory.set(cat, {
      category: cat,
      snapshot_protocols: c.n,
      snapshot_token_recorded: c.t,
      empirical_raw: round4(raw),
      empirical: round4(empirical),
      prior,
      blended: round4(clamp01(w * empirical + (1 - w) * prior)),
    });
  }
  return { globalRate: round4(globalRate), byCategory };
}

const ACCRUAL_CATS = new Set(['Risk Curators', 'Onchain Capital Allocator']);

export function accrualOf(p: SnapshotProtocol): number {
  return p.category !== null && ACCRUAL_CATS.has(p.category) ? MODEL.accrual_haircut : 1;
}

/** Parent detection from snapshot slugs: a slug extending another protocol's slug at a word
 *  boundary is a sub-brand deployment; the longest matching parent wins. */
export function parentOf(p: SnapshotProtocol, bySlug: Map<string, SnapshotProtocol>): SnapshotProtocol | null {
  let best: SnapshotProtocol | null = null;
  for (const other of bySlug.values()) {
    if (other.slug === p.slug) continue;
    if (p.slug.startsWith(`${other.slug}-`) && (best === null || other.slug.length > best.slug.length)) best = other;
  }
  return best;
}

export function pSize(tvl: number): number {
  return round4(1 / (1 + Math.exp(-(Math.log10(Math.max(tvl, 1)) - 7.6) * 1.6)));
}

/** Momentum, dampened: seven days of TVL is mostly noise, so the term saturates at +/-30% and
 *  the risk flags use the same thresholds (-8% falling, +35% spiked) as the score. */
export function pMomentum(change7d: number | null): number {
  if (change7d === null) return 0.45;
  return round4(clamp01(0.5 + clamp(change7d, -30, 30) / 120));
}

/** Age sweet spot: proven for a year or two yet still tokenless scores highest. */
export function pAge(age: number | null): number {
  if (age === null) return 0.45;
  if (age < 90) return round4(0.35 + (age / 90) * 0.25);
  if (age <= 540) return round4(0.6 + ((age - 90) / 450) * 0.4);
  if (age <= 1095) return round4(1 - ((age - 540) / 555) * 0.15);
  return round4(Math.max(0.5, 0.85 - ((age - 1095) / 1105) * 0.35));
}

export function pChains(count: number): number {
  if (count <= 0) return 0.4;
  if (count === 1) return 0.5;
  if (count === 2) return 0.62;
  if (count <= 4) return 0.74;
  if (count <= 8) return 0.84;
  return 0.92;
}

/** Dilution and friction: a $2B protocol splits any airdrop across far more wallets than a
 *  $10M one; hot momentum draws farmers; RWA/chain/payment categories add friction. */
export function farmabilityOf(p: SnapshotProtocol, momentum: number): number {
  const dilution = 1 / (1 + 0.42 * Math.max(0, Math.log10(Math.max(p.tvl_usd, 1) / 8e6)));
  const heat = 1 - 0.12 * momentum;
  const friction = p.category === 'RWA' ? 0.85 : p.category === 'Chain' ? 0.8 : p.category === 'Payments' ? 0.85 : p.category === 'Insurance' ? 0.9 : 1;
  return round4(clamp(dilution * heat * friction, 0.3, 1));
}

export interface Screens {
  stablecoin: boolean;
  chainNative: boolean;
  brandBridge: boolean;
}

export function screensOf(p: SnapshotProtocol, tier: Tier): Screens {
  return { stablecoin: isStablecoinTicker(p), chainNative: isChainNative(p), brandBridge: isBrandBridge(p, tier) };
}

export function scoreProtocol(
  p: SnapshotProtocol,
  asOf: string,
  multiples: Map<string, CategoryMultiple>,
  propensities: Map<string, CategoryPropensity>,
  globalMultiple: number,
  tier: Tier,
  parent: SnapshotProtocol | null,
  screens: Screens,
): ScoreParts {
  const cat = multiples.get(p.category ?? 'Other')!;
  const prop = propensities.get(p.category ?? 'Other')!;
  const sf = sizeFactor(p.tvl_usd);
  const fdv = Math.max(1, Math.round(p.tvl_usd * cat.multiple * sf));
  const fdvAtGlobal = Math.max(1, Math.round(p.tvl_usd * clamp(globalMultiple * MODEL.fdv_uplift, MODEL.multiple_min, MODEL.multiple_max) * sf));
  const pc = prop.blended;
  const ps = pSize(p.tvl_usd);
  const pa = pAge(ageDays(asOf, p.listed_at));
  const pm = pMomentum(p.change_7d);
  const pn = pChains(p.chains.length);
  const w = MODEL.weights;
  // Every haircut is stated on the dashboard and flagged on the row: adjacent bridge/staking
  // economics, versioned deployments, token-bearing parents, stablecoin tickers, chain-native
  // deployments and brand bridges all make an own-token launch less likely or less capturable.
  const parentHaircut = parent !== null && !isPreToken(parent) ? MODEL.parent_p_haircut : 1;
  const haircut =
    (tier === 'adjacent' ? MODEL.adjacent_p_haircut : 1) *
    (isVersioned(p) ? MODEL.versioned_p_haircut : 1) *
    parentHaircut *
    (screens.stablecoin ? MODEL.stablecoin_p_haircut : 1) *
    (screens.chainNative ? MODEL.chain_native_p_haircut : 1) *
    (screens.brandBridge ? MODEL.brand_bridge_p_haircut : 1);
  const pLaunch = round4(clamp((w.category * pc + w.size * ps + w.age * pa + w.momentum * pm + w.chains * pn) * haircut, MODEL.p_min, MODEL.p_max));
  const accrual = accrualOf(p);
  const farm = round4(clamp(farmabilityOf(p, pm) * (tier === 'adjacent' ? MODEL.adjacent_farm_haircut : 1) * accrual, 0.3, 1));
  const ev = Math.max(1, Math.round(fdv * pLaunch * farm));
  return {
    multiple: cat.multiple, peer_count: cat.peers, peer_credibility: cat.credibility, peer_tvl_usd: cat.peer_tvl_usd,
    size_factor: sf, fdv_usd: fdv, fdv_at_global_usd: fdvAtGlobal,
    p_category: pc, p_category_prior: prop.prior, p_category_empirical: prop.empirical,
    p_size: ps, p_age: pa, p_momentum: pm, p_chains: pn,
    p_launch: pLaunch, tier_haircut: round4(haircut), accrual, farmability: farm, ev_usd: ev, score: 0,
  };
}

// ---------------------------------------------------------------- risk flags

export function riskFlags(p: SnapshotProtocol, age: number | null, tier: Tier, cat: CategoryMultiple, parent: SnapshotProtocol | null, screens: Screens): string[] {
  const flags: string[] = [];
  if (p.change_7d !== null && p.change_7d <= -8) flags.push(`TVL falling (${p.change_7d.toFixed(1)}% in 7d): momentum term already cut; verify the bleed has stopped before sizing up`);
  if (p.change_7d !== null && p.change_7d >= 35) flags.push(`TVL spiked +${Math.round(p.change_7d)}% in 7d: incentive-driven spikes often reverse; stage entries over two weeks`);
  if (age !== null && age > 1400 && (p.change_7d === null || p.change_7d < 0)) flags.push('Running 3+ years with no token and soft momentum: the age term is already decaying');
  if (age !== null && age < 75) flags.push('Very new listing (under 75 days): unproven through a market move');
  if (age === null) flags.push('Listing date unrecorded: age scored cautiously');
  if (p.chains.length === 1) flags.push(`Single-chain concentration (${p.chains[0]}): one chain incident ends the farm`);
  if (p.tvl_usd >= 1e9) flags.push('Crowded: $1B+ TVL dilutes any per-wallet share; farmability already discounts this');
  if (cat.credibility < 1) flags.push(`Thin peer base: the FDV multiple rests on ${cat.peers} token-bearing peer${cat.peers === 1 ? '' : 's'} with only ${cat.credibility.toFixed(1)} credibility (peer TVL counts fully at $${Math.round(MODEL.peer_cred_tvl_usd / 1e6)}M+), so shrinkage pulls it toward the market multiple; read FDV as a range`);
  else if (cat.peers < 3) flags.push(`Small peer base: ${cat.peers} token-bearing peers (${cat.credibility.toFixed(1)} credibility); read FDV as a range (see the at-market-multiple figure)`);
  if (accrualOf(p) < 1) flags.push(`Curator/allocator AUM: this TVL is vault assets managed for others; a token would claim fees on it, so capturable value is discounted x${MODEL.accrual_haircut}`);
  if (screens.stablecoin) flags.push(`Stablecoin ticker: the name is itself a dollar-stablecoin asset, so governance and any launch value likely sit with a parent ecosystem (P haircut x${MODEL.stablecoin_p_haircut}); confirm who would issue a new token before farming`);
  if (screens.chainNative) flags.push(`Chain-native: runs only on ${p.chains[0]}, the chain sharing its name, so a launch would compete with that chain's native asset (P haircut x${MODEL.chain_native_p_haircut})`);
  if (screens.brandBridge) flags.push(`Brand bridge: a parent brand's bridge product, not a standalone launch candidate (P haircut x${MODEL.brand_bridge_p_haircut} on top of the adjacent discount)`);
  if (parent !== null && !isPreToken(parent)) flags.push(`Sub-brand of ${parent.name}, which already records a token: launch value may accrue to the parent token (P haircut x0.85)`);
  else if (parent !== null) flags.push(`Sub-brand deployment of ${parent.name}: confirm which entity would issue any token before farming`);
  if (tier === 'adjacent') flags.push('Bridge/staking economics: value may accrue to a parent or chain token');
  if (isVersioned(p)) flags.push('Versioned deployment: confirm the parent protocol has not already launched a token');
  if (p.category === 'RWA') flags.push('RWA: KYC or geo restrictions may limit who can farm');
  return flags;
}

// ---------------------------------------------------------------- farm plans

function hashOf(slug: string): number {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const pick = <T,>(variants: T[], h: number, salt: number): T => variants[(h + salt) % variants.length]!;

function capitalFor(tvl: number): number {
  if (tvl >= 1.5e9) return 250;
  if (tvl >= 5e8) return 180;
  if (tvl >= 1e8) return 120;
  if (tvl >= 2e7) return 75;
  return 40;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 75;
  if (age < 540) return 60;
  if (age < 1095) return 45;
  return 30;
}

interface FarmStep { text: string; cost: string; time: string }

function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 597)}...`;
  if (s.length < 20) s = `${s} Keep the position open and check the protocol's own page weekly.`;
  return s;
}

/** The core qualifying action, worded for the protocol's category and sized to its TVL tier. */
function coreAction(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const n = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC (or the chain's main stablecoin) to ${n} on ${chain}, then borrow a small amount against it so both sides of the market count as usage.`;
  if (c.includes('dex') || c.includes('liquidity')) return `Provide $${capital} of liquidity to ${n}'s deepest pool on ${chain} and route a few real swaps through it so the wallet shows both LP and trader activity.`;
  if (c.includes('derivative') || c.includes('perpetual') || c.includes('options') || c.includes('synthetic') || c.includes('basis')) return `Deposit $${capital} of USDC margin on ${n} and open one small, hedged position; keep it open and adjust it weekly rather than churning size.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${n} and take one small position in a liquid market, then hold or resolve it instead of flipping in and out.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('yield') || c.includes('farm') || c.includes('leveraged')) return `Deposit $${capital} into a vault curated by ${n} on ${chain} (the vault carries the curator's name in the host app) and keep the vault shares; pick the vault with the longest track record, not the highest headline APY.`;
  if (c.includes('rwa')) return `Mint or buy $${capital} of ${n}'s yield asset on ${chain} and hold it in your own wallet; finish any KYC the issuer requires before depositing.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of ${n}'s stable asset on ${chain} and use it once in a partner app (a pool, a payment or a lend market) so usage is visible.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${n} on ${chain} for a position you actually hold, and keep the policy active to its term.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC through ${n} to ${chain}, then use the bridged funds in one app on the destination chain instead of bridging straight back.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${n} and keep the receipt token in the same wallet; delegate or restake only if the app asks for it.`;
  if (c.includes('payment')) return `Route $${capital} through ${n} on ${chain} as a real payment or transfer, and repeat with a second, different amount a week later.`;
  if (c.includes('chain')) return `Bridge $${capital} onto ${p.chains[0] ?? 'the chain'} and make ${n} activity real: one swap, one lend or LP position, and gas left over for later touches.`;
  if (c.includes('index') || c.includes('token locker') || c.includes('governance')) return `Deposit $${capital} into ${n} on ${chain} and take part in one governance action (a vote, a lock or a delegation) from the same wallet.`;
  return `Deposit $${capital} of USDC into ${n} on ${chain} and keep the position open; use the app's main feature once so the wallet is a user, not just a depositor.`;
}

/** A second, distinct qualifying action so the wallet reads as a genuine user. */
function depthAction(p: SnapshotProtocol, chain: string, secondChain: string | null): string {
  const c = (p.category ?? '').toLowerCase();
  const n = p.name;
  if (secondChain !== null) return `Repeat the core position once on ${secondChain} with a smaller amount ($25-50): multi-chain usage is a common eligibility signal and costs little.`;
  if (c.includes('lend') || c.includes('cdp')) return `Repay part of the borrow and re-borrow a different amount a week later; varied, spaced actions look like use, identical loops look like farming.`;
  if (c.includes('dex')) return `Add a second, smaller LP position in a different ${n} pair and make one swap a week; two pools beat one pool touched once.`;
  if (c.includes('derivative') || c.includes('basis')) return `Close and reopen the hedge once at a different size, and keep total fees paid above a few dollars: volume and fees are what perps snapshots usually weigh.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('yield')) return `Move a third of the deposit to a second ${n}-curated vault on ${chain} so the wallet holds two vault positions across two snapshot windows.`;
  if (c.includes('rwa')) return `Redeem and re-mint a small slice once, or add the asset to a lending market if one accepts it, so the wallet shows holding plus use.`;
  return `Make one more distinct action in ${n} (a second deposit, a vote, a referral-free invite or a settings change) so the wallet's history is not a single transaction.`;
}

export function capitalTiers(tvl: number): { starter: number; core: number; conviction: number } {
  const core = capitalFor(tvl);
  return { starter: Math.max(25, Math.round(core / 3)), core, conviction: core * 4 };
}

export function farmSummary(p: SnapshotProtocol, age: number | null): string {
  const tiers = capitalTiers(p.tvl_usd);
  const hold = holdDaysFor(age);
  const c = (p.category ?? '').toLowerCase();
  const verb = c.includes('lend') || c.includes('cdp') ? 'supply + borrow'
    : c.includes('dex') || c.includes('liquidity') ? 'LP + swaps'
    : c.includes('derivative') || c.includes('options') || c.includes('synthetic') || c.includes('basis') ? 'hedged position'
    : c.includes('curator') || c.includes('allocator') || c.includes('yield') || c.includes('farm') ? 'vault deposit'
    : c.includes('bridge') ? 'bridge + use'
    : c.includes('staking') || c.includes('restak') ? 'stake + hold receipt'
    : c.includes('rwa') ? 'mint + hold'
    : 'deposit + use';
  return `$${tiers.core} ${verb} · ${hold}d hold`;
}

export function farmSteps(p: SnapshotProtocol, age: number | null, tier: Tier, flags: string[]): string[] {
  const h = hashOf(p.slug);
  const chain = p.chains.length > 0 ? p.chains[0]! : 'its main chain';
  const secondChain = p.chains.length > 1 ? p.chains[1]! : null;
  const tiers = capitalTiers(p.tvl_usd);
  const capital = tiers.core;
  const hold = holdDaysFor(age);
  const gas = capital >= 180 ? 8 : capital >= 75 ? 5 : 3;
  const steps: FarmStep[] = [];
  const touches = [8, 15, 22, 29].filter((d) => d < hold);
  const touchText = touches.length > 0 ? `days ${touches.join(', ')}` : `day ${Math.max(7, hold - 7)}`;

  steps.push({
    text: pick([
      `Day 0: set up one dedicated wallet for ${p.name}, funded only with this plan's $${capital} plus gas on ${chain}, seed phrase offline. One consistent wallet beats a cluster of throwaway ones, which sybil filters remove.`,
      `Day 0: prepare a single farming wallet for ${p.name} and use it for every step below; eligibility checks reward sustained, identifiable usage. Fund it with $${capital} and gas on ${chain} only.`,
      `Day 0: create one wallet you will keep for ${p.name} across the whole ${hold}-day campaign, gas on ${chain}, seed phrase stored offline; never reuse a wallet that farmed with scripted loops elsewhere.`,
    ], h, 1),
    cost: `under $${gas} of gas to start`,
    time: '5 minutes on day 0',
  });
  steps.push({
    text: `Day 0-1, core position: ${coreAction(p, capital, chain)} Choose the specific pool or vault by numbers, not headline APY: at least $5M of its own TVL and at least 90 days of history where the app shows them.`,
    cost: `$${capital} of capital (starter $${tiers.starter}, conviction $${tiers.conviction}) plus about $${gas} of gas`,
    time: '15 minutes on day 0-1',
  });
  steps.push({
    text: `Day ${touches[0] ?? 8}, depth action: ${depthAction(p, chain, secondChain)}`,
    cost: secondChain !== null ? '$25-50 of extra capital and about $3 of gas' : 'about $2-4 of gas',
    time: `10 minutes on day ${touches[0] ?? 8}`,
  });
  if (age !== null && age < 180) {
    steps.push({
      text: `Week 1: join ${p.name}'s early-user channels (its docs, Discord or forum) and complete any beta, testnet or feedback task it runs; at ${age} days listed, early testers are often weighted in the first snapshot.`,
      cost: 'no capital, only attention',
      time: '20 minutes in week 1',
    });
  }
  steps.push({
    text: pick([
      `Hold at least ${hold} days with small varied touches on ${touchText} (top up $10-25, claim yield, adjust size), each a different amount and time of day, so the wallet is present in several snapshot windows.`,
      `Keep the position open ${hold}+ days: one small action on each of ${touchText}, sizes and times varied; duration across multiple weekly windows is the signal one-shot deposits miss.`,
      `Hold through day ${hold}, touching the position on ${touchText} with $10-25 top-ups or claims; never repeat an identical amount twice.`,
    ], h, 2),
    cost: `the $${capital} stays deployed; about $2 of gas a week`,
    time: `${hold} days, 10 minutes a week`,
  });
  steps.push({
    text: `Every Monday, check ${p.name}'s own points or rewards page from a bookmark of its official site; follow only links its docs publish. A real claim costs only gas, never a "claim fee" or a seed phrase.`,
    cost: 'nothing to check',
    time: '5 minutes every Monday',
  });
  const sizing = p.tvl_usd >= 5e8
    ? ` At $${(p.tvl_usd / 1e9).toFixed(1)}B of TVL your $${capital} buys duration, not rank: do not chase size here, the dilution is already in the farmability score.`
    : p.tvl_usd < 5e7
      ? ` At $${Math.round(p.tvl_usd / 1e6)}M of TVL the conviction tier ($${tiers.conviction}) is still a small share, so size up only after the day-8 touch confirms the app works as documented.`
      : '';
  const caution = flags.length > 0
    ? `Exit rule, set now: if ${p.name}'s TVL falls 20% from your entry, halve the position; at -35%, or on any security notice, withdraw fully. The flagged risk on this row (${flags[0]!.split(':')[0]!.replace(/\.$/, '')}) is the first thing to re-check at each touch.`
    : `Exit rule, set now: if ${p.name}'s TVL falls 20% from your entry, halve the position; at -35%, or on any security notice, withdraw fully and ask questions after.`;
  steps.push({
    text: `${caution}${sizing} Farm only capital you can leave untouched for the full ${hold} days; a zero airdrop must be survivable.`,
    cost: 'no fee; protects the capital above',
    time: '5 minutes to set the rule',
  });
  steps.push({
    text: `Log wallet, entry date, amounts, vault or pool names and transaction hashes for ${p.name} after every touch; the log proves duration, stops double-farming, and makes the exit rule executable instead of aspirational.`,
    cost: 'nothing but the log',
    time: '5 minutes after each touch',
  });
  return steps.map(stepText);
}

// ---------------------------------------------------------------- board

export function buildBoard(snapshot: Snapshot): {
  board: BoardRow[];
  multiples: Map<string, CategoryMultiple>;
  propensities: Map<string, CategoryPropensity>;
  globalMultiple: number;
  globalTokenRate: number;
} {
  const { global, byCategory } = categoryMultiples(snapshot);
  const { globalRate, byCategory: propensities } = categoryPropensities(snapshot);
  const bySlug = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const watch = new Set(snapshot.watchlist);
  const scored: { p: SnapshotProtocol; tier: Tier; parts: ScoreParts; age: number | null; parent: SnapshotProtocol | null; screens: Screens }[] = [];
  // One row per protocol family: only the largest version of a versioned protocol is ranked.
  const versionedBest = new Map<string, SnapshotProtocol>();
  for (const p of snapshot.protocols) {
    if (!isVersioned(p) || tierOf(p) === 'excluded') continue;
    const base = baseSlug(p.slug);
    const held = versionedBest.get(base);
    if (held === undefined || p.tvl_usd > held.tvl_usd) versionedBest.set(base, p);
  }
  for (const p of snapshot.protocols) {
    const tier = tierOf(p);
    if (tier === 'excluded' && !watch.has(p.slug)) continue;
    if (isVersioned(p) && versionedBest.get(baseSlug(p.slug)) !== p && !watch.has(p.slug)) continue;
    // A watchlist slug is always ranked, even if a screen above would set it aside.
    const useTier: Tier = tier === 'excluded' ? 'core' : tier;
    const parent = parentOf(p, bySlug);
    const screens = screensOf(p, useTier);
    const parts = scoreProtocol(p, snapshot.as_of, byCategory, propensities, global, useTier, parent, screens);
    scored.push({ p, tier: useTier, parts, age: ageDays(snapshot.as_of, p.listed_at), parent, screens });
  }
  scored.sort((a, b) => b.parts.ev_usd - a.parts.ev_usd || (a.p.slug < b.p.slug ? -1 : 1));
  const evs = scored.map((s) => Math.log(Math.max(s.parts.ev_usd, 1)));
  const lo = Math.min(...evs);
  const hi = Math.max(...evs);
  const board = scored.map((s, i) => {
    const cat = byCategory.get(s.p.category ?? 'Other')!;
    const flags = riskFlags(s.p, s.age, s.tier, cat, s.parent, s.screens);
    s.parts.score = hi > lo ? clamp(Math.round((100 * (Math.log(Math.max(s.parts.ev_usd, 1)) - lo)) / (hi - lo)), 1, 100) : 50;
    const tiers = capitalTiers(s.p.tvl_usd);
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token' as const,
      tier: watch.has(s.p.slug) ? ('watchlist' as const) : s.tier,
      age_days: s.age,
      implied_value_usd: s.parts.ev_usd,
      model: s.parts,
      risk_flags: flags,
      capital_usd: tiers.core,
      hold_days: holdDaysFor(s.age),
      farm_summary: farmSummary(s.p, s.age),
      parent_slug: s.parent?.slug ?? null,
      stablecoin_ticker: s.screens.stablecoin,
      chain_native: s.screens.chainNative,
      brand_bridge: s.screens.brandBridge,
      farm_steps: farmSteps(s.p, s.age, s.tier, flags),
    };
  });
  return { board, multiples: byCategory, propensities, globalMultiple: global, globalTokenRate: globalRate };
}

export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX' && p.mcap_usd !== null)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || (a.slug < b.slug ? -1 : 1))
    .slice(0, 18)
    .map((p) => ({
      slug: p.slug, name: p.name, category: p.category, chains: p.chains,
      tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd,
      multiple: p.tvl_usd > 0 ? round4(p.mcap_usd! / p.tvl_usd) : null,
      change_7d: p.change_7d,
    }));
}

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { board, multiples, propensities, globalMultiple, globalTokenRate } = buildBoard(snapshot);
  const live = liveRows(snapshot);
  const byCat = new Map<string, BoardRow[]>();
  for (const r of board) {
    const key = r.category ?? 'Other';
    const list = byCat.get(key) ?? [];
    list.push(r);
    byCat.set(key, list);
  }
  const categories: CategoryStat[] = [...byCat.entries()]
    .map(([category, rows]) => {
      const prop = propensities.get(category);
      return {
        category,
        rows: rows.length,
        peers: multiples.get(category)?.peers ?? 0,
        credibility: multiples.get(category)?.credibility ?? 0,
        multiple: multiples.get(category)?.multiple ?? globalMultiple,
        median_ev_usd: Math.round(median(rows.map((r) => r.implied_value_usd))),
        top_slug: rows[0]!.slug,
        snapshot_protocols: prop?.snapshot_protocols ?? 0,
        snapshot_token_recorded: prop?.snapshot_token_recorded ?? 0,
        propensity_prior: prop?.prior ?? 0.42,
        propensity_empirical: prop?.empirical ?? globalTokenRate,
        propensity: prop?.blended ?? 0.42,
      };
    })
    .sort((a, b) => b.rows - a.rows || (a.category < b.category ? -1 : 1));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    model: MODEL,
    global_multiple: globalMultiple,
    global_token_rate: globalTokenRate,
    scanned: snapshot.protocols.length,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: board.filter((r) => r.tvl_usd < snapshot.floor_usd).length,
    adjacent_size: board.filter((r) => r.tier === 'adjacent').length,
    live_size: live.length,
    rows: board,
    live,
    categories,
  };
  return { board, radar };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows, outside 100..4000`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) return 'all rows share the same implied value';
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
