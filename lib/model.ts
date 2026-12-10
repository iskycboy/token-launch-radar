// Token Launch Radar — model v4 (radar-4).
//
// One sealed DefiLlama snapshot in, one ranked board out, as in radar-2 — but every value term is
// now FITTED to the snapshot's own traded protocols and tested held-out twice, the launch odds come
// from the peers' record, and every row carries a data-integrity flag set and a costed farm verdict.
// No protocol name is ever special-cased; one function scores every row.
//
// What changed against radar-2, and why:
//
//  1. Fitted terms, held-out twice. radar-2 fixed growth 0.35, maturity 0.30 over 4 years and
//     breadth 0.03/chain by hand, and took each category's raw median mcap/TVL as the multiple.
//     radar-3 grid-searches (growth_weight, maturity_range, breadth_per_chain, shrinkage_k) by
//     two-fold cross-validation over the traded comps: comps sorted by slug, even rows train / odd
//     rows test, then swapped — every comp is tested held-out in both roles. The objective is
//     mean |ln(predicted mcap / actual mcap)|. Inside a fold, a category's multiple is the median
//     of its comps' DE-ADJUSTED ratios (mcap/TVL divided by that comp's own growth x maturity x
//     breadth), shrunk toward the global median in log space with weight k, so a category with two
//     wild comps cannot carry a row. The winning constants are refit on all comps and reported in
//     the output (validation block), next to the held-out error of radar-2's hand-set constants on
//     the same folds, so the improvement is a measured number, not a claim. On this snapshot the
//     held-out winner keeps a small growth weight and shrinks maturity and breadth to zero: those
//     two terms describe the traded record no better than chance out of sample, so radar-3 does
//     not charge for them. Readiness still shows age and breadth for triage; they no longer move
//     the value.
//
//  2. Launch odds from the peers' record. A cross-section of the snapshot says how often protocols
//     like this one already have a token: the token-bearing share of the protocol's category, of
//     its age band (<1y, 1-3y, >3y, unknown) and of its TVL band (>= floor, 10M-floor, 5-10M), each
//     shrunk toward the global share with a prior of 20 protocols, combined in logit space
//     (category 0.5, age 0.3, TVL 0.2) and clamped to [0.03, 0.92]. It is a peer prevalence, stated
//     as such — not a promise that any one protocol launches.
//
//  3. The board's implied value is the EXPECTED launch value: raw implied (TVL x fitted category
//     multiple x fitted adjustments) times the launch odds. The raw figure is kept on every row
//     (raw_launch_value_usd) so the discount is visible, never hidden.
//
//  4. Integrity strip. The output states the snapshot's coverage (share with a listing date, a 7d
//     change, multiple chains), how many categories are thin (<3 traded comps, multiples shrunk),
//     and a per-row flag list (unknown age, missing change, thin category, single chain).
//
//  5. Costed farm verdicts. Each row prices its own farm plan: the capital the plan locks, the
//     cash cost of its ~7 transactions at the first chain's gas midpoint plus a $2 withdrawal, over
//     a 4-week activity window. The verdict tier (Priority farm / Worth one wallet / Watch only)
//     follows from odds, readiness and that cash cost — a high-gas chain with low odds is told to
//     watch, not to farm.
//
// What changed against radar-3, and why:
//
//  6. The size curve was fitted — and rejected on the numbers. radar-4 also fits a robust
//     (Huber-loss) log-log size curve, ln(market cap / adjustments) on ln(TVL), over the same
//     traded comps, and tests it on the same two folds as the category model, alongside a 50/50
//     log-space blend of the two. On this snapshot the curve's held-out mean |ln error| is 2.8658
//     and the blend's 2.0635, against the category multiples' 1.7781 — neither beats the
//     multiples on the objective the fit reports, so the board keeps the multiples and the
//     dashboard prints the curve's figures as a cross-check, not as the model. The choice is
//     made by the same held-out test every run, not by hand: if a future snapshot's curve wins,
//     the predictor switches and the method text says so.
//
//  7. The launch odds are now validated, not just stated. The same slug-parity two-fold split
//     predicts every protocol's token-bearing status held-out: AUC 0.7434, Brier 0.2211 against
//     0.2476 for predicting the base rate for everyone. The peers' record carries real signal,
//     and the dashboard quotes its measured size instead of asking to be believed.
//
//  8. Every one of the 758 protocols is accounted for in a named lane (buildLedger): ranked on
//     the board, already trading (comparison view / fitting set / no positive market cap or TVL
//     recorded), or set aside with the reason (CEX product, a versioned name, above the floor
//     but outside the watchlist, below the early-rows cut).
//
//  9. Bootstrap rank ranges. The board's ranks are refit 200 times on resamples (with
//     replacement, seeded PRNG) of the traded comps; each row carries the 5th–95th percentile
//     range and the median of its bootstrap ranks, so a rank reads as a range, not a point.
//
// 10. Break-even farm economics. Each verdict now also prices the plan's active work (~2.08
//     hours from the steps' own times) and the opportunity cost of the locked capital at a
//     4.5% yearly hurdle, and states the reward at which the plan breaks even.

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

/** Constants the fit may move (grid-searched), plus the fixed clamps around them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  mult_min: number;
  mult_max: number;
  min_category_comps: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  breadth_per_chain: number;
  breadth_max_extra: number;
  shrinkage_k: number;
  odds_prior: number;
}

/** radar-2's hand-set constants: the baseline the fit is measured against, held-out, on the same folds. */
export const BASELINE: ModelConstants = {
  growth_weight: 0.35,
  growth_floor: -50,
  growth_cap: 100,
  mult_min: 0.05,
  mult_max: 3.0,
  min_category_comps: 3,
  maturity_floor: 0.7,
  maturity_range: 0.3,
  maturity_days: 1460,
  unknown_age_days: 365,
  breadth_per_chain: 0.03,
  breadth_max_extra: 4,
  shrinkage_k: 0,
  odds_prior: 20,
};

/** The grid the two-fold held-out search walks, in a fixed order so ties break deterministically. */
export const FIT_GRID = {
  growth_weight: [0, 0.15, 0.35, 0.6],
  maturity_range: [0, 0.15, 0.3, 0.45],
  breadth_per_chain: [0, 0.03, 0.06],
  shrinkage_k: [3, 8, 20],
};

export const MODEL_VERSION = 'radar-4';

/** How many pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 200;

/** How many live-token protocols the comparison view carries, by market cap. */
export const LIVE_ROWS = 24;

export interface Validation {
  folds: number;
  comps: number;
  fitted_mean_abs_log_err: number;
  fitted_median_abs_log_err: number;
  baseline_mean_abs_log_err: number;
  baseline_median_abs_log_err: number;
  typical_factor_fitted: number;
  typical_factor_baseline: number;
  /** Which value predictor the held-out test chose: the category multiples, the size curve, or their blend. */
  predictor: PredictorKind;
  curve_intercept: number;
  curve_slope: number;
  curve_mean_abs_log_err: number;
  curve_median_abs_log_err: number;
  blend_mean_abs_log_err: number;
  blend_median_abs_log_err: number;
}

/** Held-out quality of the launch odds themselves: discrimination (AUC) and calibration (Brier). */
export interface OddsValidation {
  cases: number;
  positives: number;
  auc: number;
  brier: number;
  base_brier: number;
}

/** One lane of the full-universe ledger: a named group of protocols and how many sit in it. */
export interface LedgerLane {
  lane: string;
  label: string;
  count: number;
}

export interface Integrity {
  protocols: number;
  traded_comps: number;
  pre_token: number;
  categories: number;
  with_listed_at_pct: number;
  with_change_7d_pct: number;
  multi_chain_pct: number;
  missing_age: number;
  missing_change: number;
  thin_categories: { category: string; comps: number }[];
  global_token_share: number;
  warnings: string[];
}

export interface FarmVerdict {
  tier: 'Priority farm' | 'Worth one wallet' | 'Watch only';
  capital_usd: number;
  cash_cost_usd: number;
  weeks: number;
  active_hours: number;
  opportunity_cost_usd: number;
  breakeven_usd: number;
  rationale: string;
}

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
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
  age_days: number | null;
  implied_value_usd: number;
  raw_launch_value_usd: number;
  token_odds: number;
  readiness: number;
  data_flags: string[];
  farm_verdict: string;
  farm_cash_cost_usd: number;
  farm_breakeven_usd: number;
  model: {
    multiple: number;
    multiple_source: string;
    comps: number;
    category_multiple: number;
    curve_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    age_days: number | null;
    odds_category: number;
    odds_age_band: number;
    odds_tvl_band: number;
  };
  farm_steps: string[];
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  raw_launch_value_usd: number;
  token_odds: number;
  readiness: number;
  multiple: number;
  multiple_source: string;
  comps: number;
  category_multiple: number;
  curve_multiple: number;
  rank_range_lo: number;
  rank_range_hi: number;
  rank_median: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
  odds_category: number;
  odds_age_band: number;
  odds_tvl_band: number;
  data_flags: string[];
  farm_verdict: FarmVerdict;
  watchlist: boolean;
  farm_steps: string[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  validation: Validation;
  odds_validation: OddsValidation;
  integrity: Integrity;
  ledger: LedgerLane[];
  bootstrap_resamples: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a non-empty list, after a 10% trim at each end when the list has 10 or more. */
function medianTrimmed(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const trim = sorted.length >= 10 ? Math.floor(sorted.length * 0.1) : 0;
  const core = sorted.slice(trim, sorted.length - trim);
  const mid = Math.floor(core.length / 2);
  return core.length % 2 === 1 ? core[mid]! : (core[mid - 1]! + core[mid]!) / 2;
}

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** The traded comparison set: a token with a recorded, positive market cap and TVL, slug-sorted. */
function tradedComps(protocols: SnapshotProtocol[]): SnapshotProtocol[] {
  return protocols
    .filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
    .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
}

/** The three fitted adjustment multipliers for one protocol under one constant set. */
function adjustments(p: SnapshotProtocol, asOf: string, m: ModelConstants): { growthPct: number; growthMult: number; maturityMult: number; breadthMult: number; age: number | null } {
  const age = ageDays(asOf, p.listed_at);
  const ageForModel = age ?? m.unknown_age_days;
  const growthPct = clamp(finite(p.change_7d, 0), m.growth_floor, m.growth_cap);
  const growthMult = clamp(1 + (growthPct / 100) * m.growth_weight, 0.6, 1.35);
  const maturityMult = m.maturity_floor + (clamp(ageForModel, 0, m.maturity_days) / m.maturity_days) * m.maturity_range;
  const breadthMult = 1 + m.breadth_per_chain * Math.min(Math.max(p.chains.length - 1, 0), m.breadth_max_extra);
  return { growthPct, growthMult, maturityMult, breadthMult, age };
}

/** A constant set with the grid's four fitted fields set; maturity_floor always mirrors the range. */
function withFit(base: ModelConstants, growthWeight: number, maturityRange: number, breadth: number, k: number): ModelConstants {
  return { ...base, growth_weight: growthWeight, maturity_range: maturityRange, maturity_floor: 1 - maturityRange, breadth_per_chain: breadth, shrinkage_k: k };
}

// ---------------------------------------------------------------- the fitted comp table

export interface CompTable {
  byCategory: Map<string, { multiple: number; comps: number }>;
  global: { multiple: number; comps: number };
}

/**
 * Category multiples from a training set of traded comps: each comp's ratio is first de-adjusted
 * (divided by its own growth x maturity x breadth under `model`), the category median of those
 * base ratios is shrunk toward the global median in log space with weight shrinkage_k, and the
 * result is clamped to [mult_min, mult_max]. With shrinkage_k = 0 and adjustments of 1 this is
 * exactly radar-2's raw category median (with its <3-comps fallback to the global median).
 */
export function compTable(train: SnapshotProtocol[], asOf: string, model: ModelConstants): CompTable {
  const baseRatio = (p: SnapshotProtocol): number => {
    const a = adjustments(p, asOf, model);
    return p.mcap_usd! / p.tvl_usd / (a.growthMult * a.maturityMult * a.breadthMult);
  };
  const all = train.map(baseRatio);
  const global = { multiple: clamp(medianTrimmed(all), model.mult_min, model.mult_max), comps: all.length };
  const groups = new Map<string, number[]>();
  for (const p of train) {
    if (p.category === null) continue;
    const list = groups.get(p.category) ?? [];
    list.push(baseRatio(p));
    groups.set(p.category, list);
  }
  const byCategory = new Map<string, { multiple: number; comps: number }>();
  for (const [category, ratios] of groups) {
    if (model.shrinkage_k <= 0) {
      if (ratios.length >= model.min_category_comps) {
        byCategory.set(category, { multiple: clamp(medianTrimmed(ratios), model.mult_min, model.mult_max), comps: ratios.length });
      }
      continue;
    }
    const med = clamp(medianTrimmed(ratios), model.mult_min, model.mult_max);
    const shrunk = Math.exp((ratios.length * Math.log(med) + model.shrinkage_k * Math.log(global.multiple)) / (ratios.length + model.shrinkage_k));
    byCategory.set(category, { multiple: clamp(shrunk, model.mult_min, model.mult_max), comps: ratios.length });
  }
  return { byCategory, global };
}

function multipleFor(p: SnapshotProtocol, comps: CompTable, shrunk: boolean): { multiple: number; source: string; comps: number } {
  if (p.category !== null) {
    const own = comps.byCategory.get(p.category);
    if (own !== undefined) {
      return {
        multiple: own.multiple,
        source: shrunk
          ? `fitted median of ${own.comps} ${p.category} tokens that already trade, shrunk toward the global median`
          : `median of ${own.comps} ${p.category} tokens that already trade`,
        comps: own.comps,
      };
    }
  }
  return { multiple: comps.global.multiple, source: `median of all ${comps.global.comps} tokens that already trade`, comps: comps.global.comps };
}

function predictMcap(p: SnapshotProtocol, asOf: string, comps: CompTable, model: ModelConstants): number {
  const a = adjustments(p, asOf, model);
  const m = multipleFor(p, comps, model.shrinkage_k > 0);
  return p.tvl_usd * m.multiple * a.growthMult * a.maturityMult * a.breadthMult;
}

/** Mean and median |ln(pred/actual)| of one constant set, tested held-out on both folds. */
function heldOutErrors(comps: SnapshotProtocol[], asOf: string, model: ModelConstants): { mean: number; median: number } {
  const errors: number[] = [];
  for (const fold of [0, 1]) {
    const train = comps.filter((_, i) => i % 2 !== fold);
    const test = comps.filter((_, i) => i % 2 === fold);
    const table = compTable(train, asOf, model);
    for (const p of test) errors.push(Math.abs(Math.log(predictMcap(p, asOf, table, model) / p.mcap_usd!)));
  }
  const sorted = [...errors].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  return { mean: errors.reduce((s, e) => s + e, 0) / errors.length, median };
}

/** The plain median of a non-empty list (no trim): the centre the curve fit's scale is read from. */
function medianPlain(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

// ---------------------------------------------------------------- the size curve (radar-4 cross-check)

export type PredictorKind = 'category' | 'size-curve' | 'blend';

export interface SizeCurve {
  intercept: number;
  slope: number;
  comps: number;
}

/**
 * A robust size curve: ln(mcap / adjustments) = intercept + slope x ln(TVL) over a training set of
 * traded comps, fitted by iteratively reweighted least squares with Huber weights (k = 1.345,
 * scale = 1.4826 x MAD of the residuals), so a few wild comps cannot drag the line the way they
 * would an ordinary fit. Fixed iteration cap and a fixed convergence test: fully deterministic.
 */
export function fitSizeCurve(train: SnapshotProtocol[], asOf: string, model: ModelConstants): SizeCurve {
  const pts = train.map((p) => {
    const a = adjustments(p, asOf, model);
    return { x: Math.log(Math.max(p.tvl_usd, 1)), y: Math.log(p.mcap_usd! / (a.growthMult * a.maturityMult * a.breadthMult)) };
  });
  const wls = (w: number[]): { intercept: number; slope: number } => {
    let sw = 0;
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < pts.length; i++) {
      sw += w[i]!;
      sx += w[i]! * pts[i]!.x;
      sy += w[i]! * pts[i]!.y;
    }
    const mx = sx / sw;
    const my = sy / sw;
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < pts.length; i++) {
      const dx = pts[i]!.x - mx;
      sxx += w[i]! * dx * dx;
      sxy += w[i]! * dx * (pts[i]!.y - my);
    }
    const slope = sxx > 0 ? sxy / sxx : 0;
    return { intercept: my - slope * mx, slope };
  };
  let w = pts.map(() => 1);
  let fit = wls(w);
  for (let iter = 0; iter < 100; iter++) {
    const res = pts.map((pt) => pt.y - (fit.intercept + fit.slope * pt.x));
    const med = medianPlain(res);
    const scale = 1.4826 * medianPlain(res.map((r) => Math.abs(r - med)));
    if (!(scale > 1e-9)) break;
    w = res.map((r) => {
      const u = Math.abs(r) / (1.345 * scale);
      return u >= 1 ? 1 / u : 1;
    });
    const next = wls(w);
    const delta = Math.max(Math.abs(next.intercept - fit.intercept), Math.abs(next.slope - fit.slope));
    fit = next;
    if (delta < 1e-12) break;
  }
  return { intercept: fit.intercept, slope: fit.slope, comps: pts.length };
}

/** The multiple the size curve implies at one TVL, clamped to the same range as the category multiples. */
function curveMultiple(curve: SizeCurve, tvl: number, model: ModelConstants): number {
  return clamp(Math.exp(curve.intercept + curve.slope * Math.log(Math.max(tvl, 1))), model.mult_min, model.mult_max);
}

/** The effective multiple under one predictor: category, curve, or their geometric blend. */
function combineMultiples(categoryMultiple: number, curveMult: number, predictor: PredictorKind): number {
  if (predictor === 'size-curve') return curveMult;
  if (predictor === 'blend') return Math.sqrt(categoryMultiple * curveMult);
  return categoryMultiple;
}

interface PredictorErrors {
  category: { mean: number; median: number };
  curve: { mean: number; median: number };
  blend: { mean: number; median: number };
}

/**
 * Held-out errors of the three value predictors on the same slug-parity folds and the same fitted
 * constants: the category multiples, the size curve alone, and their 50/50 log-space blend. Each
 * fold refits both the comp table and the curve on its training half only.
 */
function heldOutPredictorErrors(comps: SnapshotProtocol[], asOf: string, model: ModelConstants): PredictorErrors {
  const errs: Record<PredictorKind, number[]> = { category: [], 'size-curve': [], blend: [] };
  for (const fold of [0, 1]) {
    const train = comps.filter((_, i) => i % 2 !== fold);
    const test = comps.filter((_, i) => i % 2 === fold);
    const table = compTable(train, asOf, model);
    const curve = fitSizeCurve(train, asOf, model);
    for (const p of test) {
      const a = adjustments(p, asOf, model);
      const adj = a.growthMult * a.maturityMult * a.breadthMult;
      const catMult = multipleFor(p, table, model.shrinkage_k > 0).multiple;
      const curMult = curveMultiple(curve, p.tvl_usd, model);
      const actual = p.mcap_usd!;
      errs.category.push(Math.abs(Math.log((p.tvl_usd * catMult * adj) / actual)));
      errs['size-curve'].push(Math.abs(Math.log((p.tvl_usd * curMult * adj) / actual)));
      errs.blend.push(Math.abs(Math.log((p.tvl_usd * Math.sqrt(catMult * curMult) * adj) / actual)));
    }
  }
  const summarise = (list: number[]): { mean: number; median: number } => ({
    mean: list.reduce((s, e) => s + e, 0) / list.length,
    median: medianPlain(list),
  });
  return { category: summarise(errs.category), curve: summarise(errs['size-curve']), blend: summarise(errs.blend) };
}

/**
 * One protocol's raw value under a fitted predictor set: TVL x effective multiple x adjustments.
 * Shared by the production scoring and the bootstrap, so the two can never drift apart.
 */
function predictRawValue(
  p: SnapshotProtocol,
  snapshot: Snapshot,
  model: ModelConstants,
  table: CompTable,
  curve: SizeCurve,
  predictor: PredictorKind,
): { raw: number; multiple: number; categoryMultiple: number; curveMultiple: number; source: string; comps: number } {
  const a = adjustments(p, snapshot.as_of, model);
  const m = multipleFor(p, table, model.shrinkage_k > 0);
  const curMult = curveMultiple(curve, p.tvl_usd, model);
  const eff = combineMultiples(m.multiple, curMult, predictor);
  const source =
    predictor === 'size-curve'
      ? `robust size curve fitted on ${curve.comps} traded comps (log market cap on log TVL, Huber loss), the predictor that tested best held-out`
      : predictor === 'blend'
        ? 'geometric blend of the fitted category multiple and the robust size curve, the pairing that tested best held-out'
        : m.source;
  return {
    raw: Math.max(1, Math.round(p.tvl_usd * eff * a.growthMult * a.maturityMult * a.breadthMult)),
    multiple: eff,
    categoryMultiple: m.multiple,
    curveMultiple: curMult,
    source,
    comps: m.comps,
  };
}

export interface FitResult {
  model: ModelConstants;
  table: CompTable;
  curve: SizeCurve;
  predictor: PredictorKind;
  validation: Validation;
}

/**
 * The radar-4 fit: grid-search the four fitted constants by two-fold held-out error over the
 * traded comps, report radar-2's baseline error on the same folds, then hold a second held-out
 * contest the radar-3 model never faced: the category multiples against the size curve and
 * their blend, on the same folds and constants. The winner of that contest is the board's
 * predictor; ties keep the incumbent multiples. The winner's comp table and curve are then
 * refit on every comp. Fully deterministic: fixed grid order, slug-sorted folds, and a strict
 * improvement test, so ties keep the earlier (simpler, smaller) constants.
 */
export function fitModel(snapshot: Snapshot): FitResult {
  const comps = tradedComps(snapshot.protocols);
  const baseline = heldOutErrors(comps, snapshot.as_of, BASELINE);
  let best: { model: ModelConstants; mean: number; median: number } | null = null;
  for (const gw of FIT_GRID.growth_weight) {
    for (const mr of FIT_GRID.maturity_range) {
      for (const bp of FIT_GRID.breadth_per_chain) {
        for (const k of FIT_GRID.shrinkage_k) {
          const candidate = withFit(BASELINE, gw, mr, bp, k);
          const e = heldOutErrors(comps, snapshot.as_of, candidate);
          if (best === null || e.mean < best.mean - 1e-12) best = { model: candidate, mean: e.mean, median: e.median };
        }
      }
    }
  }
  const winner = best!;
  const pred = heldOutPredictorErrors(comps, snapshot.as_of, winner.model);
  let predictor: PredictorKind = 'category';
  if (pred.curve.mean < pred.category.mean - 1e-12 && pred.curve.mean <= pred.blend.mean) predictor = 'size-curve';
  else if (pred.blend.mean < pred.category.mean - 1e-12) predictor = 'blend';
  const table = compTable(comps, snapshot.as_of, winner.model);
  const curve = fitSizeCurve(comps, snapshot.as_of, winner.model);
  const validation: Validation = {
    folds: 2,
    comps: comps.length,
    fitted_mean_abs_log_err: round4(winner.mean),
    fitted_median_abs_log_err: round4(winner.median),
    baseline_mean_abs_log_err: round4(baseline.mean),
    baseline_median_abs_log_err: round4(baseline.median),
    typical_factor_fitted: round2(Math.exp(winner.median)),
    typical_factor_baseline: round2(Math.exp(baseline.median)),
    predictor,
    curve_intercept: round4(curve.intercept),
    curve_slope: round4(curve.slope),
    curve_mean_abs_log_err: round4(pred.curve.mean),
    curve_median_abs_log_err: round4(pred.curve.median),
    blend_mean_abs_log_err: round4(pred.blend.mean),
    blend_median_abs_log_err: round4(pred.blend.median),
  };
  return { model: winner.model, table, curve, predictor, validation };
}

// ---------------------------------------------------------------- launch odds from the peers' record

export interface OddsTables {
  globalShare: number;
  byCategory: Map<string, number>;
  byAgeBand: Map<string, number>;
  byTvlBand: Map<string, number>;
  prior: number;
}

function ageBand(age: number | null): string {
  if (age === null) return 'unknown age';
  if (age < 365) return 'under 1y';
  if (age < 1095) return '1-3y';
  return 'over 3y';
}

function tvlBand(tvl: number, floorUsd: number): string {
  if (tvl >= floorUsd) return 'at or above the floor';
  if (tvl >= 10_000_000) return '10M to the floor';
  return '5-10M';
}

function shrunkShare(token: number, total: number, globalShare: number, prior: number): number {
  return (token + prior * globalShare) / (total + prior);
}

/** Token-bearing shares of every peer group, each shrunk toward the global share. */
export function oddsTables(snapshot: Snapshot, prior = 20): OddsTables {
  const has = (p: SnapshotProtocol): boolean => !isPreToken(p);
  const globalShare = snapshot.protocols.filter(has).length / Math.max(1, snapshot.protocols.length);
  const build = (key: (p: SnapshotProtocol) => string): Map<string, number> => {
    const groups = new Map<string, { token: number; total: number }>();
    for (const p of snapshot.protocols) {
      const g = groups.get(key(p)) ?? { token: 0, total: 0 };
      g.total += 1;
      if (has(p)) g.token += 1;
      groups.set(key(p), g);
    }
    const out = new Map<string, number>();
    for (const [k, g] of groups) out.set(k, shrunkShare(g.token, g.total, globalShare, prior));
    return out;
  };
  return {
    globalShare,
    byCategory: build((p) => p.category ?? '(uncategorised)'),
    byAgeBand: build((p) => ageBand(ageDays(snapshot.as_of, p.listed_at))),
    byTvlBand: build((p) => tvlBand(p.tvl_usd, snapshot.floor_usd)),
    prior,
  };
}

const logit = (p: number): number => Math.log(p / (1 - p));
const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

/** One protocol's launch odds: its three peer shares combined in logit space (0.5 / 0.3 / 0.2). */
export function launchOdds(p: SnapshotProtocol, snapshot: Snapshot, tables: OddsTables): { odds: number; category: number; ageBandShare: number; tvlBandShare: number } {
  const g = tables.globalShare;
  const category = tables.byCategory.get(p.category ?? '(uncategorised)') ?? g;
  const ageShare = tables.byAgeBand.get(ageBand(ageDays(snapshot.as_of, p.listed_at))) ?? g;
  const tvlShare = tables.byTvlBand.get(tvlBand(p.tvl_usd, snapshot.floor_usd)) ?? g;
  const combined = sigmoid(0.5 * logit(clamp(category, 0.01, 0.99)) + 0.3 * logit(clamp(ageShare, 0.01, 0.99)) + 0.2 * logit(clamp(tvlShare, 0.01, 0.99)));
  return { odds: round4(clamp(combined, 0.03, 0.92)), category: round4(category), ageBandShare: round4(ageShare), tvlBandShare: round4(tvlShare) };
}

/**
 * The odds model, scored held-out (radar-4): the same slug-parity two-fold split as the value
 * fit, over every protocol in the snapshot. Each fold builds its peer tables on the training
 * half only and predicts the token-bearing status of the test half; the pooled predictions give
 * an AUC (rank-based, ties split) and a Brier score, next to the Brier score of predicting that
 * fold's own base rate for everyone. Every protocol is predicted exactly once, held-out.
 */
export function validateOdds(snapshot: Snapshot): OddsValidation {
  const all = [...snapshot.protocols].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const preds: { odds: number; y: number; base: number }[] = [];
  for (const fold of [0, 1]) {
    const train = all.filter((_, i) => i % 2 !== fold);
    const test = all.filter((_, i) => i % 2 === fold);
    const tables = oddsTables({ ...snapshot, protocols: train });
    const base = train.filter((p) => !isPreToken(p)).length / Math.max(1, train.length);
    for (const p of test) preds.push({ odds: launchOdds(p, snapshot, tables).odds, y: isPreToken(p) ? 0 : 1, base });
  }
  const positives = preds.filter((p) => p.y === 1).length;
  const negatives = preds.length - positives;
  const ranked = [...preds].sort((a, b) => a.odds - b.odds);
  let rankSumPos = 0;
  for (let i = 0; i < ranked.length; ) {
    let j = i;
    while (j + 1 < ranked.length && ranked[j + 1]!.odds === ranked[i]!.odds) j++;
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) if (ranked[k]!.y === 1) rankSumPos += avgRank;
    i = j + 1;
  }
  const auc = positives > 0 && negatives > 0 ? (rankSumPos - (positives * (positives + 1)) / 2) / (positives * negatives) : 0.5;
  const brier = preds.reduce((s, p) => s + (p.odds - p.y) ** 2, 0) / Math.max(1, preds.length);
  const baseBrier = preds.reduce((s, p) => s + (p.base - p.y) ** 2, 0) / Math.max(1, preds.length);
  return { cases: preds.length, positives, auc: round4(auc), brier: round4(brier), base_brier: round4(baseBrier) };
}

// ---------------------------------------------------------------- integrity

export function buildIntegrity(snapshot: Snapshot, table: CompTable): Integrity {
  const n = Math.max(1, snapshot.protocols.length);
  const missingAge = snapshot.protocols.filter((p) => p.listed_at === null).length;
  const missingChange = snapshot.protocols.filter((p) => p.change_7d === null).length;
  const thin: { category: string; comps: number }[] = [];
  const seenCats = new Set<string>();
  for (const p of snapshot.protocols) if (p.category !== null) seenCats.add(p.category);
  for (const category of seenCats) {
    const c = table.byCategory.get(category)?.comps ?? 0;
    if (c < 3) thin.push({ category, comps: c });
  }
  thin.sort((a, b) => a.comps - b.comps || (a.category < b.category ? -1 : 1));
  const warnings: string[] = [];
  if (missingAge > 0) warnings.push(`${missingAge} of ${snapshot.protocols.length} protocols record no listing date: their age uses the 365-day fallback and the unknown-age odds band.`);
  if (missingChange > 0) warnings.push(`${missingChange} protocols record no 7-day change: their growth term is treated as 0.`);
  if (thin.length > 0) warnings.push(`${thin.length} categories have fewer than 3 traded comps: their multiples are shrunk toward the global median rather than trusted raw.`);
  warnings.push('A protocol recording no token on DefiLlama is the record, not proof none exists; implied values are model claims, not predictions.');
  return {
    protocols: snapshot.protocols.length,
    traded_comps: table.global.comps,
    pre_token: snapshot.protocols.filter(isPreToken).length,
    categories: seenCats.size,
    with_listed_at_pct: round2((100 * (snapshot.protocols.length - missingAge)) / n),
    with_change_7d_pct: round2((100 * (snapshot.protocols.length - missingChange)) / n),
    multi_chain_pct: round2((100 * snapshot.protocols.filter((p) => p.chains.length > 1).length) / n),
    missing_age: missingAge,
    missing_change: missingChange,
    thin_categories: thin,
    global_token_share: round4(snapshot.protocols.filter((p) => !isPreToken(p)).length / n),
    warnings,
  };
}

/** Per-row data-quality flags: what is missing or thin behind this row's numbers. */
export function dataFlags(p: SnapshotProtocol, age: number | null, compsForRow: number): string[] {
  const flags: string[] = [];
  if (age === null) flags.push('age unknown: 365-day fallback used');
  if (p.change_7d === null) flags.push('no 7d change recorded: growth treated as 0');
  if (compsForRow < 3) flags.push('thin category: multiple shrunk to the global median');
  if (p.chains.length <= 1) flags.push('single chain');
  if (flags.length === 0) flags.push('record complete');
  return flags;
}

// ---------------------------------------------------------------- farm cost and verdict

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** A realistic gas note for a chain the snapshot names; layer-2 chains are cheap, mainnets are not. */
function gasNote(chain: string): string {
  const c = chain.toLowerCase();
  if (c === 'ethereum') return 'about $4-8 of gas per transaction at ordinary fees';
  if (c === 'bitcoin') return 'about $1-3 of network fees per transaction';
  if (c === 'solana') return 'under $0.05 of fees per transaction';
  return 'about $0.10-0.50 of gas per transaction on this chain';
}

/** The midpoint of the gas note, in dollars: the number the verdict prices the plan with. */
export function gasUsdPerTx(chain: string): number {
  const c = chain.toLowerCase();
  if (c === 'ethereum') return 6;
  if (c === 'bitcoin') return 2;
  if (c === 'solana') return 0.05;
  return 0.3;
}

function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The plan's cash cost: a $2 withdrawal plus ~7 transactions (open, weekly deepening x4, claim, setup) over 4 weeks. */
export const FARM_WEEKS = 4;
export const FARM_TXS = 7;

/** The yearly hurdle the locked capital is costed at (radar-4): a T-bill-like 4.5%. */
export const HURDLE_RATE = 0.045;

/**
 * The plan's active work in minutes, from the steps' own stated times: 10 to set the wallet up
 * + 15 to open + 4 weeks x (10 deepening + 5 checking + 5 logging) + 20 to claim = 125 minutes.
 * The hold itself is passive and is not counted as work.
 */
export const PLAN_ACTIVE_MINUTES = 125;

export function farmVerdict(p: SnapshotProtocol, odds: number, readiness: number): FarmVerdict {
  const capital = capitalFor(p);
  const cash = round2(2 + FARM_TXS * gasUsdPerTx(chainOf(p)));
  const opportunity = round2(capital * HURDLE_RATE * (FARM_WEEKS / 52));
  const breakeven = round2(cash + opportunity);
  const activeHours = round2(PLAN_ACTIVE_MINUTES / 60);
  let tier: FarmVerdict['tier'];
  if (cash > 20 && odds < 0.5) tier = 'Watch only';
  else if (odds >= 0.5 && readiness >= 55) tier = 'Priority farm';
  else if (odds >= 0.35 || readiness >= 60) tier = 'Worth one wallet';
  else tier = 'Watch only';
  const base =
    tier === 'Priority farm'
      ? `Peers launch often (${Math.round(odds * 100)}% token-bearing) and readiness is ${readiness}/100; the plan locks $${capital} for ${FARM_WEEKS} weeks at about $${cash} cash cost on ${chainOf(p)}.`
      : tier === 'Worth one wallet'
        ? `A reasonable shot: ${Math.round(odds * 100)}% of peers carry a token and readiness is ${readiness}/100; one wallet, $${capital} locked, about $${cash} cash cost over ${FARM_WEEKS} weeks.`
        : cash > 20
          ? `Gas on ${chainOf(p)} puts the plan at about $${cash} cash before any token exists, and only ${Math.round(odds * 100)}% of peers carry one: watch for a signal instead of paying mainnet gas weekly.`
          : `Only ${Math.round(odds * 100)}% of peers carry a token and readiness is ${readiness}/100: keep it on the watchlist and spend the $${cash} plan cost elsewhere first.`;
  const rationale = `${base} Break-even: the plan pays for itself if the wallet's eventual reward reaches $${breakeven} — the $${cash} cash plus $${opportunity} of opportunity cost on the $${capital} locked for ${FARM_WEEKS} weeks at a 4.5% yearly hurdle; the active work is about ${activeHours} hours.`;
  return { tier, capital_usd: capital, cash_cost_usd: cash, weeks: FARM_WEEKS, active_hours: activeHours, opportunity_cost_usd: opportunity, breakeven_usd: breakeven, rationale };
}

// ---------------------------------------------------------------- scoring

export interface Scored {
  raw: number;
  implied: number;
  odds: number;
  oddsCategory: number;
  oddsAgeBand: number;
  oddsTvlBand: number;
  readiness: number;
  multiple: number;
  multipleSource: string;
  comps: number;
  categoryMultiple: number;
  curveMultiple: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  breadthMult: number;
  age: number | null;
  flags: string[];
  verdict: FarmVerdict;
}

/** Everything one protocol gets under the fitted model: value, odds, readiness, flags, verdict. */
export function scoreProtocol(p: SnapshotProtocol, snapshot: Snapshot, fit: FitResult, odds: OddsTables): Scored {
  const m = fit.model;
  const a = adjustments(p, snapshot.as_of, m);
  const pred = predictRawValue(p, snapshot, fit.model, fit.table, fit.curve, fit.predictor);
  const raw = pred.raw;
  const o = launchOdds(p, snapshot, odds);
  const implied = Math.max(1, Math.round(raw * o.odds));
  const ageScore = clamp((a.age ?? m.unknown_age_days) / 1095, 0, 1) * 40;
  const sizeScore = clamp(Math.log10(Math.max(p.tvl_usd, 1)) / Math.log10(Math.max(snapshot.floor_usd, 10)), 0, 1) * 25;
  const momentumScore = clamp((a.growthPct + 5) / 25, 0, 1) * 20;
  const breadthScore = (Math.min(Math.max(p.chains.length, 1), 5) / 5) * 15;
  const readiness = Math.round(ageScore + sizeScore + momentumScore + breadthScore);
  const verdict = farmVerdict(p, o.odds, readiness);
  return {
    raw,
    implied,
    odds: o.odds,
    oddsCategory: o.category,
    oddsAgeBand: o.ageBandShare,
    oddsTvlBand: o.tvlBandShare,
    readiness,
    multiple: pred.multiple,
    multipleSource: pred.source,
    comps: pred.comps,
    categoryMultiple: pred.categoryMultiple,
    curveMultiple: pred.curveMultiple,
    growthPct: a.growthPct,
    growthMult: a.growthMult,
    maturityMult: a.maturityMult,
    breadthMult: a.breadthMult,
    age: a.age,
    flags: dataFlags(p, a.age, pred.comps),
    verdict,
  };
}

const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

export function buildBoard(snapshot: Snapshot, fit: FitResult = fitModel(snapshot), odds: OddsTables = oddsTables(snapshot)): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => ({ p, s: scoreProtocol(p, snapshot, fit, odds) }));
  scored.sort((a, b) => b.s.implied - a.s.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map(({ p, s }, i) => ({
    rank: i + 1,
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    mcap_usd: p.mcap_usd,
    listed_at: p.listed_at,
    gecko_id: p.gecko_id,
    symbol: p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    raw_launch_value_usd: s.raw,
    token_odds: s.odds,
    readiness: s.readiness,
    data_flags: s.flags,
    farm_verdict: s.verdict.tier,
    farm_cash_cost_usd: s.verdict.cash_cost_usd,
    farm_breakeven_usd: s.verdict.breakeven_usd,
    model: {
      // Full precision, deliberately: the dashboard recomputes each value from this multiple,
      // and any rounding here (4dp moved small multiples by ~0.4%, 6dp still by ~$450 on the
      // top row) breaks the page's own matches-board.json check. radar-2 rounded to 4dp and
      // its check silently failed; radar-3 carries the exact fitted figure.
      multiple: s.multiple,
      multiple_source: s.multipleSource,
      comps: s.comps,
      category_multiple: s.categoryMultiple,
      curve_multiple: s.curveMultiple,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      breadth_multiplier: round4(s.breadthMult),
      age_days: s.age,
      odds_category: s.oddsCategory,
      odds_age_band: s.oddsAgeBand,
      odds_tvl_band: s.oddsTvlBand,
    },
    farm_steps: farmSteps(p, s.age).map(stepText),
  }));
}

export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The category's two core actions: opening the position, then deepening it the way farmers do. */
function actionsFor(p: SnapshotProtocol, capital: number, chain: string): [string, string] {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral'))
    return [
      `Supply $${capital} of USDC to ${name} on ${chain} so the wallet starts earning supply history.`,
      `Borrow about 30% against the supply once, repay it within a week, and repeat monthly so the wallet shows real borrowing activity, not a parked deposit.`,
    ];
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm'))
    return [
      `Provide $${capital} of liquidity to ${name}'s highest-volume pool on ${chain}, split evenly between the two pool assets.`,
      `Make two small swaps a week through ${name}'s own interface so the wallet builds genuine trading volume, and claim any pool fees weekly.`,
    ];
  if (c.includes('bridge'))
    return [
      `Bridge $${capital} of USDC from Ethereum to ${chain} through ${name}.`,
      `Use the bridged funds in one app on ${chain} the same day, then bridge a small amount back a week later so both directions are on record.`,
    ];
  if (c.includes('staking') || c.includes('restak'))
    return [
      `Stake $${capital} of the chain's staking asset through ${name} and keep the liquid receipt token in the same wallet.`,
      `Use the receipt token once in a lending or liquidity app that ${name} lists as a partner, so the wallet shows composed activity.`,
    ];
  if (c.includes('perpetual') || c.includes('derivative'))
    return [
      `Deposit $${capital} of USDC as margin on ${name} and open one small hedged position (long and short the same asset in equal size).`,
      `Trade a few small positions each week to build volume history, keeping total open risk under 10% of the deposit.`,
    ];
  if (c.includes('prediction'))
    return [
      `Fund $${capital} and place one position in ${name}'s most liquid market.`,
      `Place one or two small positions a week in different markets so the wallet's history is broad, not a single bet.`,
    ];
  if (c.includes('curator') || c.includes('allocator'))
    return [
      `Deposit $${capital} into a ${name} vault on ${chain} with a track record of at least 90 days and keep the vault shares.`,
      `Add a second, smaller deposit after two weeks so the wallet shows repeat deposits rather than one touch.`,
    ];
  if (c.includes('stable'))
    return [
      `Mint or deposit $${capital} of the stable asset through ${name} on ${chain} and hold it in the farming wallet.`,
      `Use the stable asset once in a partner lending or liquidity app named on ${name}'s own page, then return it to the wallet.`,
    ];
  if (c.includes('rwa'))
    return [
      `Mint $${capital} of ${name}'s yield asset on ${chain} and hold it in the farming wallet.`,
      `Hold through at least two yield distributions so the wallet's holding period is visible in snapshots.`,
    ];
  if (c.includes('insurance'))
    return [
      `Buy $${capital} of cover from ${name} on ${chain} for the longest term offered and keep the policy active.`,
      `Renew or extend the cover once before it lapses so the wallet shows continuing participation.`,
    ];
  return [
    `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`,
    `Repeat the core action once a week in a small amount so the wallet's activity spans several snapshots.`,
  ];
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time, derived from the
 * protocol's own record (category, first chain, TVL, age) — never from a hand-written list.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasNote(chain);
  const [open, deepen] = actionsFor(p, capital, chain);
  return [
    { text: `Set up one fresh wallet for ${p.name} only, fund it from an exchange withdrawal, and keep its seed phrase offline.`, cost: 'the withdrawal fee only, usually under $2', time: '10 minutes' },
    { text: open, cost: `$${capital} of capital and ${gas}`, time: '15 minutes to set up' },
    { text: deepen, cost: `${gas} per action`, time: '10 minutes a week' },
    { text: `Hold the position for at least ${hold} days and keep the wallet active in at least four separate weeks, so the activity survives more than one snapshot.`, cost: `the $${capital} stays in the position`, time: `${hold} days` },
    { text: `Check ${p.name}'s own site and official social account once a week for a points, quests or rewards page; join only what the protocol itself publishes.`, cost: 'nothing to check, and never pay anyone to claim', time: '5 minutes a week' },
    { text: `Log every transaction hash, date and amount in a farm log for this wallet, so the position can be repeated, audited or unwound later.`, cost: 'nothing but the log', time: '5 minutes a week' },
    { text: `If a token or claim is announced, claim only from the link on ${p.name}'s official site, then decide to hold or sell with the position's full cost in front of you.`, cost: 'one claim transaction at the gas note above', time: '20 minutes when it happens' },
  ];
}

export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d }));
}

export function radarRow(row: BoardRow, watchlist: Set<string>, range: { lo: number; hi: number; median: number }): RadarRow {
  const p: SnapshotProtocol = { slug: row.slug, name: row.name, category: row.category, chains: row.chains, tvl_usd: row.tvl_usd, change_7d: row.change_7d, mcap_usd: row.mcap_usd, listed_at: row.listed_at, gecko_id: row.gecko_id, symbol: row.symbol };
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    raw_launch_value_usd: row.raw_launch_value_usd,
    token_odds: row.token_odds,
    readiness: row.readiness,
    multiple: row.model.multiple,
    multiple_source: row.model.multiple_source,
    comps: row.model.comps,
    category_multiple: row.model.category_multiple,
    curve_multiple: row.model.curve_multiple,
    rank_range_lo: range.lo,
    rank_range_hi: range.hi,
    rank_median: range.median,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
    odds_category: row.model.odds_category,
    odds_age_band: row.model.odds_age_band,
    odds_tvl_band: row.model.odds_tvl_band,
    data_flags: row.data_flags,
    farm_verdict: farmVerdict(p, row.token_odds, row.readiness),
    watchlist: watchlist.has(row.slug),
    farm_steps: row.farm_steps,
  };
}

/**
 * The full-universe ledger (radar-4): every protocol in the snapshot lands in exactly one named
 * lane, so the board's rows can be reconciled against the whole snapshot. Lanes are assigned in
 * a fixed priority order that mirrors the board's own construction: the ranked board first (the
 * watchlist plus the early rows); then the token-bearing protocols — the already-trading
 * comparison view, the fitting set, and those left over (no positive market cap or TVL
 * recorded); then the pre-token set-asides with their reason, in the board's own filter order
 * (CEX product, versioned name, above the TVL floor but outside the watchlist, below the
 * early-rows cut). The lane counts always sum to the snapshot's protocol count.
 */
export function buildLedger(snapshot: Snapshot, board: BoardRow[], live: LiveRow[]): LedgerLane[] {
  const boardSlugs = new Set(board.map((r) => r.slug));
  const liveSlugs = new Set(live.map((r) => r.slug));
  const fitSlugs = new Set(tradedComps(snapshot.protocols).map((p) => p.slug));
  const counts = new Map<string, number>();
  const bump = (lane: string): void => {
    counts.set(lane, (counts.get(lane) ?? 0) + 1);
  };
  for (const p of snapshot.protocols) {
    if (boardSlugs.has(p.slug)) {
      bump('ranked');
      continue;
    }
    if (!isPreToken(p)) {
      if (liveSlugs.has(p.slug)) bump('trading_live');
      else if (fitSlugs.has(p.slug)) bump('trading_comp');
      else bump('trading_other');
      continue;
    }
    if (p.category === 'CEX') {
      bump('aside_cex');
      continue;
    }
    if (VERSIONED.test(p.name)) {
      bump('aside_versioned');
      continue;
    }
    if (p.tvl_usd >= snapshot.floor_usd) {
      bump('aside_above_floor');
      continue;
    }
    bump('aside_below_cut');
  }
  const lanes: { lane: string; label: string }[] = [
    { lane: 'ranked', label: 'Ranked on the board' },
    { lane: 'trading_live', label: 'Already trading, shown in the comparison view' },
    { lane: 'trading_comp', label: 'Already trading, in the fitting set' },
    { lane: 'trading_other', label: 'Already trading, no positive market cap or TVL recorded' },
    { lane: 'aside_cex', label: 'Set aside: centralised-exchange product' },
    { lane: 'aside_versioned', label: 'Set aside: versioned duplicate name' },
    { lane: 'aside_above_floor', label: 'Set aside: above the TVL floor but outside the watchlist' },
    { lane: 'aside_below_cut', label: 'Set aside: pre-token below the early-rows cut' },
  ];
  return lanes.map((l) => ({ lane: l.lane, label: l.label, count: counts.get(l.lane) ?? 0 }));
}

/** The board's bootstrap depth: 200 refits, inside the runtime budget and enough for stable 5th/95th percentiles. */
export const BOOTSTRAP_RESAMPLES = 200;

/** mulberry32: a tiny seeded PRNG, so the bootstrap is bit-for-bit reproducible run over run. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Bootstrap rank ranges (radar-4): refit the comp table and the size curve on 200 resamples
 * (with replacement, seeded) of the traded comps, rescore the whole board under the same
 * predictor each time, and collect every row's ranks. The reported range is the 5th–95th
 * percentile of those ranks and the median is their centre. Odds are not resampled: the peer
 * tables come from the full snapshot in every resample, as they do in production.
 */
export function bootstrapRankRanges(snapshot: Snapshot, fit: FitResult, board: BoardRow[]): Map<string, { lo: number; hi: number; median: number }> {
  const comps = tradedComps(snapshot.protocols);
  const odds = oddsTables(snapshot, fit.model.odds_prior);
  const boardSlugs = new Set(board.map((r) => r.slug));
  const targets = snapshot.protocols.filter((p) => boardSlugs.has(p.slug));
  const ranks = new Map<string, number[]>();
  for (const p of targets) ranks.set(p.slug, []);
  const rng = mulberry32(0x9e3779b9);
  for (let b = 0; b < BOOTSTRAP_RESAMPLES; b++) {
    const sample: SnapshotProtocol[] = [];
    for (let i = 0; i < comps.length; i++) sample.push(comps[Math.floor(rng() * comps.length)]!);
    const table = compTable(sample, snapshot.as_of, fit.model);
    const curve = fitSizeCurve(sample, snapshot.as_of, fit.model);
    const scored = targets.map((p) => {
      const pred = predictRawValue(p, snapshot, fit.model, table, curve, fit.predictor);
      const o = launchOdds(p, snapshot, odds);
      return { slug: p.slug, value: Math.max(1, Math.round(pred.raw * o.odds)) };
    });
    scored.sort((x, y) => y.value - x.value || (x.slug < y.slug ? -1 : x.slug > y.slug ? 1 : 0));
    scored.forEach((s, i) => ranks.get(s.slug)!.push(i + 1));
  }
  const out = new Map<string, { lo: number; hi: number; median: number }>();
  for (const [slug, list] of ranks) {
    const sorted = [...list].sort((a, b) => a - b);
    const pct = (q: number): number => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * sorted.length)))]!;
    out.set(slug, { lo: pct(0.05), hi: pct(0.95), median: Math.round(medianPlain(sorted)) });
  }
  return out;
}

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const fit = fitModel(snapshot);
  const odds = oddsTables(snapshot, fit.model.odds_prior);
  const board = buildBoard(snapshot, fit, odds);
  const live = liveRows(snapshot);
  const ranges = bootstrapRankRanges(snapshot, fit, board);
  const watchlist = new Set(snapshot.watchlist);
  const early = board.filter((r) => !watchlist.has(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model: fit.model,
    model_version: MODEL_VERSION,
    validation: fit.validation,
    odds_validation: validateOdds(snapshot),
    integrity: buildIntegrity(snapshot, fit.table),
    ledger: buildLedger(snapshot, board, live),
    bootstrap_resamples: BOOTSTRAP_RESAMPLES,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, watchlist, ranges.get(r.slug) ?? { lo: r.rank, hi: r.rank, median: r.rank })),
    live,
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
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
