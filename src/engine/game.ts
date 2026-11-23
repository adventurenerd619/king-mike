import {
  SYM, REELS, ROWS, EXPANDED_ROWS, PAYTABLE, PAYING_SYMBOLS, REEL_SYMBOL_COUNTS, STRIP_SEED,
  CROWN_COLOR_WEIGHTS, CROWN_VALUES, FEATURE, BOOSTS, METERS, JACKPOT_SEEDS, JACKPOT_CONTRIB,
  BONUS_BUY, COLOR_BOOST, BOOST_KEYS, JACKPOT_TIERS,
  type CrownColor, type JackpotTier, type BoostKey,
} from '../config/math';
import { makeRng, pickWeighted, type Rng } from './rng';

// ================= Types =================
export interface Crown { color: CrownColor; value: number; jackpot?: JackpotTier }
export type GlowColor = 'blue' | 'purple' | 'red';
export interface MeterLevels { blue: number; purple: number; red: number }
export interface MathState {
  /** bonus meters, kept separately per bet amount (key = bet.toFixed(2)) */
  meters: Record<string, MeterLevels>;
  /** progressive pool above seed, in x bet */
  jackpotExtra: Record<JackpotTier, number>;
}
export interface WayWin { sym: number; reels: number; ways: number; pay: number; cells: [number, number][] }
export interface MeterGain { color: GlowColor; amount: number; reel: number; row: number; level: number; filled: boolean }

export interface FeatureCell {
  kind: 'crown' | 'knight';
  color: CrownColor;
  value: number; // x bet (credit value)
  jackpot?: JackpotTier;
}
export interface KnightEvent {
  pos: number;
  type: 'upgrade' | 'collect';
  amount: number; // upgrade: x bet added to each crown; collect: total collected x bet
  affected: number[]; // positions affected
}
export interface FeatureStep {
  respinsBefore: number;
  landings: { pos: number; cell: FeatureCell }[];
  knight?: KnightEvent;
  respinsAfter: number;
}
export type BoostSource = 'crown' | 'gold' | 'meter' | 'buy' | 'debug';
export interface CollectEntry { pos: number; credits: number; jackpot?: JackpotTier; kind: 'crown' | 'knight' }
export interface FeatureResult {
  boosts: Record<BoostKey, boolean>;
  sources: Partial<Record<BoostKey, BoostSource>>;
  rows: number; // 3 or 6
  initial: { pos: number; cell: FeatureCell }[];
  steps: FeatureStep[];
  decreeMult: number; // 1 if not active
  cells: (FeatureCell | null)[];
  gridFull: boolean;
  collect: CollectEntry[];
  creditTotal: number; // crown + knight values in credits, after decree
  jackpots: { tier: JackpotTier; amount: number }[];
  totalWin: number;
  bought?: 'standard' | 'royal';
  bestKnightCollect: number; // credits
}
export interface SpinResult {
  bet: number;
  betIndex: number;
  stops: number[];
  grid: number[][]; // [reel][row]
  crowns: (Crown | null)[][];
  glows: (GlowColor | null)[][];
  wins: WayWin[];
  lineWin: number;
  crownCount: number;
  meterGains: MeterGain[];
  feature?: FeatureResult;
  totalWin: number;
  cost: number;
  debug: boolean;
}

export interface ForceOptions {
  trigger?: boolean;
  boosts?: BoostKey[]; // exact boost set
  jackpot?: JackpotTier;
}

// ================= Reel strips =================
function buildStrip(counts: number[], rng: Rng): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  const strip: number[] = new Array(total).fill(-1);
  // place Crowns evenly with jitter, at least 3 apart (max one visible per reel)
  const placeSpread = (sym: number, n: number, minGap: number) => {
    if (n <= 0) return;
    const step = total / n;
    const offset = Math.floor(rng() * total);
    for (let i = 0; i < n; i++) {
      let p = Math.floor(offset + i * step + (rng() - 0.5) * Math.max(0, step - minGap * 2)) % total;
      if (p < 0) p += total;
      let tries = 0;
      while (!isFree(p, minGap) && tries < total) { p = (p + 1) % total; tries++; }
      strip[p] = sym;
    }
  };
  const isFree = (p: number, gap: number) => {
    for (let d = -gap + 1; d < gap; d++) {
      const q = (p + d + total) % total;
      if (strip[q] !== -1) return false;
    }
    return true;
  };
  placeSpread(SYM.CROWN, counts[SYM.CROWN], 3);
  placeSpread(SYM.WILD, counts[SYM.WILD], 2);
  const rest: number[] = [];
  for (let s = 0; s < PAYING_SYMBOLS; s++) for (let i = 0; i < counts[s]; i++) rest.push(s);
  // shuffle
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  // avoid long runs of the same symbol where possible
  let k = 0;
  for (let i = 0; i < total; i++) if (strip[i] === -1) strip[i] = rest[k++];
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < total; i++) {
      const a = strip[i], b = strip[(i + 1) % total];
      if (a === b && a < PAYING_SYMBOLS) {
        for (let t = 0; t < total; t++) {
          const j = (i + 2 + t) % total;
          const c = strip[j];
          if (c < PAYING_SYMBOLS && c !== a && strip[(j - 1 + total) % total] !== a && strip[(j + 1) % total] !== a) {
            strip[(i + 1) % total] = c; strip[j] = a; break;
          }
        }
      }
    }
  }
  return strip;
}

export const STRIPS: number[][] = (() => {
  const rng = makeRng(STRIP_SEED);
  return REEL_SYMBOL_COUNTS.map((c) => buildStrip(c, rng));
})();

// ================= Helpers =================
const round2 = (x: number) => Math.round(x * 100) / 100;
const colorItems = (Object.keys(CROWN_COLOR_WEIGHTS) as CrownColor[]).map((c) => ({ c, weight: CROWN_COLOR_WEIGHTS[c] }));
const colorTotal = colorItems.reduce((s, x) => s + x.weight, 0);
const valueTotal = CROWN_VALUES.reduce((s, x) => s + x.weight, 0);
const decreeTotal = BOOSTS.decreeMultipliers.reduce((s, x) => s + x.weight, 0);
const upgradeTotal = BOOSTS.knightUpgradeValues.reduce((s, x) => s + x.weight, 0);

export function randomCrown(rng: Rng, color?: CrownColor): Crown {
  const c = color ?? pickWeighted(rng, colorItems, colorTotal).c;
  const v = pickWeighted(rng, CROWN_VALUES, valueTotal);
  return v.jackpot ? { color: c, value: 0, jackpot: v.jackpot } : { color: c, value: v.value };
}

export const betKey = (bet: number) => bet.toFixed(2);

/** The meter set for a bet amount (created on first use). */
export function metersFor(state: MathState, bet: number): MeterLevels {
  const k = betKey(bet);
  return state.meters[k] ?? (state.meters[k] = { blue: 0, purple: 0, red: 0 });
}

export function newMathState(_betLevels?: number): MathState {
  return {
    meters: {},
    jackpotExtra: { MINI: 0, MINOR: 0, MAJOR: 0, GRAND: 0 },
  };
}

export function jackpotValue(state: MathState, tier: JackpotTier, bet: number): number {
  return round2((JACKPOT_SEEDS[tier] + state.jackpotExtra[tier]) * bet);
}

export function meterFillAmount(level: number, base: number): number {
  for (const seg of METERS.fillCurve) if (level < seg.below) return base * seg.factor;
  return base * 0.5;
}

function addMeter(m: MeterLevels, color: GlowColor, base: number): { amount: number; filled: boolean } {
  const before = m[color];
  if (before >= METERS.max) return { amount: 0, filled: false };
  const amt = meterFillAmount(before, base);
  m[color] = Math.min(METERS.max, before + amt);
  return { amount: m[color] - before, filled: m[color] >= METERS.max };
}

// ================= Base spin =================
function evaluateWays(grid: number[][], bet: number, detail: boolean): WayWin[] {
  const wins: WayWin[] = [];
  for (let s = 0; s < PAYING_SYMBOLS; s++) {
    let ways = 1;
    let n = 0;
    for (let r = 0; r < REELS; r++) {
      let c = 0;
      const col = grid[r];
      for (let y = 0; y < ROWS; y++) if (col[y] === s || col[y] === SYM.WILD) c++;
      if (c === 0) break;
      ways *= c;
      n++;
    }
    if (n >= 3) {
      const pay = round2(PAYTABLE[s][n - 3] * ways * bet);
      const cells: [number, number][] = [];
      if (detail) {
        for (let r = 0; r < n; r++) for (let y = 0; y < ROWS; y++) {
          const v = grid[r][y];
          if (v === s || v === SYM.WILD) cells.push([r, y]);
        }
      }
      wins.push({ sym: s, reels: n, ways, pay, cells });
    }
  }
  return wins;
}

function chooseBoosts(
  rng: Rng, trigger: Crown[], meters: MeterLevels | null,
): { boosts: Record<BoostKey, boolean>; sources: Partial<Record<BoostKey, BoostSource>> } {
  const boosts: Record<BoostKey, boolean> = { castle: false, decree: false, knight: false };
  const sources: Partial<Record<BoostKey, BoostSource>> = {};
  for (const c of trigger) {
    const b = COLOR_BOOST[c.color];
    if (b && !boosts[b]) { boosts[b] = true; sources[b] = 'crown'; }
  }
  if (meters) {
    for (const b of BOOST_KEYS) {
      const col = ({ castle: 'blue', decree: 'purple', knight: 'red' } as const)[b];
      if (!boosts[b] && meters[col] >= METERS.max) {
        boosts[b] = true; sources[b] = 'meter'; meters[col] = 0;
      }
    }
  }
  const grantRandom = () => {
    const inactive = BOOST_KEYS.filter((b) => !boosts[b]);
    if (!inactive.length) return;
    const b = inactive[Math.floor(rng() * inactive.length)];
    boosts[b] = true; sources[b] = 'gold';
  };
  // Gold Crowns guarantee a boost only when the trigger has no colored Crowns
  // (colored Crowns always grant their own boosts instead)
  const hasColored = trigger.some((c) => c.color !== 'gold');
  if (BOOSTS.goldGuaranteesBoost && !hasColored && trigger.some((c) => c.color === 'gold')) grantRandom();
  // ...and each Gold Crown also has a chance to grant an extra random boost
  for (const c of trigger) {
    if (c.color !== 'gold') continue;
    if (rng() < BOOSTS.goldCrownBoostChance) grantRandom();
  }
  return { boosts, sources };
}

function spinStops(rng: Rng): { stops: number[]; grid: number[][] } {
  const stops: number[] = [];
  const grid: number[][] = [];
  for (let r = 0; r < REELS; r++) {
    const strip = STRIPS[r];
    const L = strip.length;
    const s = Math.floor(rng() * L);
    stops.push(s);
    grid.push([strip[s % L], strip[(s + 1) % L], strip[(s + 2) % L]]);
  }
  return { stops, grid };
}

/** Plays one base-game spin. Mutates `state` (meters, jackpots). Does not touch balance. */
export function playSpin(
  state: MathState, betIndex: number, bet: number, rng: Rng, opts: { detail?: boolean; force?: ForceOptions } = {},
): SpinResult {
  const detail = !!opts.detail;
  const force = opts.force;
  for (const t of JACKPOT_TIERS) state.jackpotExtra[t] += JACKPOT_CONTRIB[t];

  const { stops, grid } = spinStops(rng);
  const crowns: (Crown | null)[][] = [];
  const glows: (GlowColor | null)[][] = [];
  let crownCount = 0;
  for (let r = 0; r < REELS; r++) {
    crowns.push([null, null, null]);
    glows.push([null, null, null]);
    for (let y = 0; y < ROWS; y++) {
      const s = grid[r][y];
      if (s === SYM.CROWN) { crowns[r][y] = randomCrown(rng); crownCount++; }
      else if (s < PAYING_SYMBOLS && rng() < METERS.glowChance) {
        const g = rng();
        glows[r][y] = g < 1 / 3 ? 'blue' : g < 2 / 3 ? 'purple' : 'red';
      }
    }
  }

  if (force && (force.trigger || force.boosts || force.jackpot)) {
    crownCount = forceTriggerGrid(rng, grid, crowns, glows, force);
  }

  const wins = evaluateWays(grid, bet, detail || true);
  const lineWin = round2(wins.reduce((s, w) => s + w.pay, 0));
  const meters = metersFor(state, bet);

  let feature: FeatureResult | undefined;
  if (crownCount >= FEATURE.triggerCount) {
    const trig: { pos: number; crown: Crown }[] = [];
    for (let r = 0; r < REELS; r++) for (let y = 0; y < ROWS; y++) {
      const c = crowns[r][y];
      if (c) trig.push({ pos: y * REELS + r, crown: c });
    }
    let boosts: Record<BoostKey, boolean>, sources: Partial<Record<BoostKey, BoostSource>>;
    if (force && force.boosts) {
      boosts = { castle: false, decree: false, knight: false };
      sources = {};
      for (const b of force.boosts) { boosts[b] = true; sources[b] = 'debug'; }
    } else {
      ({ boosts, sources } = chooseBoosts(rng, trig.map((t) => t.crown), meters));
    }
    feature = runFeature(rng, state, bet, trig, boosts, sources, { forceGrand: force?.jackpot === 'GRAND' });
  }

  // meter fills (after the boost check, so this spin's crowns don't self-guarantee)
  const meterGains: MeterGain[] = [];
  for (let r = 0; r < REELS; r++) for (let y = 0; y < ROWS; y++) {
    const c = crowns[r][y];
    if (c && c.color !== 'gold') {
      const res = addMeter(meters, c.color, METERS.crownFill);
      if (res.amount > 0) meterGains.push({ color: c.color, amount: res.amount, reel: r, row: y, level: meters[c.color], filled: res.filled });
    }
  }
  if (wins.length) {
    const inWin = new Set<number>();
    for (const w of wins) for (const [r, y] of w.cells) inWin.add(r * 3 + y);
    for (let r = 0; r < REELS; r++) for (let y = 0; y < ROWS; y++) {
      const g = glows[r][y];
      if (g && inWin.has(r * 3 + y)) {
        const res = addMeter(meters, g, METERS.glowFill);
        if (res.amount > 0) meterGains.push({ color: g, amount: res.amount, reel: r, row: y, level: meters[g], filled: res.filled });
      }
    }
  }

  const totalWin = round2(lineWin + (feature ? feature.totalWin : 0));
  return {
    bet, betIndex, stops, grid, crowns, glows, wins, lineWin, crownCount, meterGains, feature, totalWin,
    cost: bet, debug: !!force,
  };
}

function forceTriggerGrid(
  rng: Rng, grid: number[][], crowns: (Crown | null)[][], glows: (GlowColor | null)[][], force: ForceOptions,
): number {
  // clear existing crowns
  for (let r = 0; r < REELS; r++) for (let y = 0; y < ROWS; y++) {
    if (grid[r][y] === SYM.CROWN) { grid[r][y] = SYM.TEN + 0; crowns[r][y] = null; }
  }
  const colors: CrownColor[] = [];
  const bs = force.boosts ?? [];
  for (const b of bs) colors.push(b === 'castle' ? 'blue' : b === 'decree' ? 'purple' : 'red');
  while (colors.length < 3) colors.push('gold');
  if (!force.boosts) {
    // natural colors for a plain forced trigger
    for (let i = 0; i < colors.length; i++) colors[i] = pickWeighted(rng, colorItems, colorTotal).c;
  }
  const reels = [0, 1, 2, 3, 4].sort(() => rng() - 0.5).slice(0, colors.length);
  reels.forEach((r, i) => {
    const y = Math.floor(rng() * ROWS);
    grid[r][y] = SYM.CROWN;
    glows[r][y] = null;
    const c = randomCrown(rng, colors[i]);
    if (i === 0 && force.jackpot && force.jackpot !== 'GRAND') { c.value = 0; c.jackpot = force.jackpot; }
    crowns[r][y] = c;
  });
  return colors.length;
}

// ================= Royal Treasury =================
export function runFeature(
  rng: Rng, state: MathState, bet: number,
  trigger: { pos: number; crown: Crown }[],
  boosts: Record<BoostKey, boolean>, sources: Partial<Record<BoostKey, BoostSource>>,
  opts: { forceGrand?: boolean; bought?: 'standard' | 'royal' } = {},
): FeatureResult {
  const rows = boosts.castle ? EXPANDED_ROWS : ROWS;
  const offset = boosts.castle ? (EXPANDED_ROWS - ROWS) * REELS : 0;
  const total = rows * REELS;
  const cells: (FeatureCell | null)[] = new Array(total).fill(null);
  const initial: { pos: number; cell: FeatureCell }[] = [];
  for (const t of trigger) {
    const cell: FeatureCell = { kind: 'crown', color: t.crown.color, value: t.crown.value, jackpot: t.crown.jackpot };
    cells[t.pos + offset] = cell;
    initial.push({ pos: t.pos + offset, cell });
  }
  let filled = initial.length;
  const decreeMult = boosts.decree ? pickWeighted(rng, BOOSTS.decreeMultipliers, decreeTotal).mult : 1;
  const p = opts.forceGrand ? 0.35 : boosts.castle ? FEATURE.crownLandChance6 : FEATURE.crownLandChance3;
  const steps: FeatureStep[] = [];
  let respins = FEATURE.respins;
  let bestKnight = 0;

  while (respins > 0 && filled < total) {
    const before = respins;
    respins--;
    const landings: { pos: number; cell: FeatureCell }[] = [];
    // final stretch: when only a few positions are empty, Crowns land on them more often (makes the GRAND reachable)
    const nearFull = rows === EXPANDED_ROWS ? FEATURE.nearFull6 : FEATURE.nearFull3;
    const pStep = !opts.forceGrand && total - filled <= nearFull.emptiesAtMost ? Math.max(p, nearFull.landChance) : p;
    for (let i = 0; i < total; i++) {
      if (cells[i]) continue;
      if (rng() < pStep) {
        const c = randomCrown(rng);
        const cell: FeatureCell = { kind: 'crown', color: c.color, value: c.value, jackpot: c.jackpot };
        cells[i] = cell; filled++;
        landings.push({ pos: i, cell });
      }
    }
    if (opts.forceGrand && landings.length === 0 && filled < total) {
      const empties = cells.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
      const i = empties[Math.floor(rng() * empties.length)];
      const c = randomCrown(rng);
      const cell: FeatureCell = { kind: 'crown', color: c.color, value: c.value, jackpot: c.jackpot };
      cells[i] = cell; filled++; landings.push({ pos: i, cell });
    }
    let knight: KnightEvent | undefined;
    if (boosts.knight && filled < total && rng() < BOOSTS.knightChancePerRespin) {
      const empties: number[] = [];
      for (let i = 0; i < total; i++) if (!cells[i]) empties.push(i);
      const pos = empties[Math.floor(rng() * empties.length)];
      const isCollect = rng() * (BOOSTS.knightUpgradeWeight + BOOSTS.knightCollectWeight) >= BOOSTS.knightUpgradeWeight;
      const affected: number[] = [];
      if (isCollect) {
        let sum = 0;
        for (let i = 0; i < total; i++) {
          const c = cells[i];
          if (c && c.kind === 'crown' && !c.jackpot) { sum += c.value; affected.push(i); }
        }
        cells[pos] = { kind: 'knight', color: 'red', value: sum };
        filled++;
        knight = { pos, type: 'collect', amount: sum, affected };
        bestKnight = Math.max(bestKnight, sum);
      } else {
        const add = pickWeighted(rng, BOOSTS.knightUpgradeValues, upgradeTotal).value;
        for (let i = 0; i < total; i++) {
          const c = cells[i];
          if (c && c.kind === 'crown' && !c.jackpot) { c.value += add; affected.push(i); }
        }
        knight = { pos, type: 'upgrade', amount: add, affected };
      }
    }
    if (landings.length > 0 || knight) respins = FEATURE.respins;
    steps.push({ respinsBefore: before, landings, knight, respinsAfter: respins });
  }

  const gridFull = filled >= total;
  const collect: CollectEntry[] = [];
  const jackpots: { tier: JackpotTier; amount: number }[] = [];
  let creditTotal = 0;
  for (let i = 0; i < total; i++) {
    const c = cells[i];
    if (!c) continue;
    if (c.jackpot) {
      const amount = jackpotValue(state, c.jackpot, bet);
      state.jackpotExtra[c.jackpot] = 0;
      jackpots.push({ tier: c.jackpot, amount });
      collect.push({ pos: i, credits: amount, jackpot: c.jackpot, kind: 'crown' });
    } else {
      const credits = round2(c.value * bet * decreeMult);
      creditTotal += credits;
      collect.push({ pos: i, credits, kind: c.kind });
    }
  }
  if (gridFull) {
    const amount = jackpotValue(state, 'GRAND', bet);
    state.jackpotExtra.GRAND = 0;
    jackpots.push({ tier: 'GRAND', amount });
  }
  creditTotal = round2(creditTotal);
  const totalWin = round2(creditTotal + jackpots.reduce((s, j) => s + j.amount, 0));
  return {
    boosts, sources, rows, initial, steps, decreeMult, cells, gridFull, collect, creditTotal, jackpots, totalWin,
    bought: opts.bought, bestKnightCollect: round2(bestKnight * bet * decreeMult),
  };
}

/** Bonus buy: builds a trigger grid and runs the feature. Bought features ignore (and keep) meters. */
export function playBonusBuy(
  state: MathState, betIndex: number, bet: number, rng: Rng, type: 'standard' | 'royal', debug = false,
): SpinResult {
  const cost = round2(bet * (type === 'royal' ? BONUS_BUY.royalCost : BONUS_BUY.standardCost));
  for (const t of JACKPOT_TIERS) state.jackpotExtra[t] += JACKPOT_CONTRIB[t];
  const { stops, grid } = spinStops(rng);
  const crowns: (Crown | null)[][] = [];
  const glows: (GlowColor | null)[][] = [];
  for (let r = 0; r < REELS; r++) {
    crowns.push([null, null, null]); glows.push([null, null, null]);
    for (let y = 0; y < ROWS; y++) if (grid[r][y] === SYM.CROWN || grid[r][y] === SYM.WILD) grid[r][y] = SYM.TEN - Math.floor(rng() * 5);
  }
  const n = pickWeighted(rng, type === 'royal' ? BONUS_BUY.royalCrownCountWeights : BONUS_BUY.crownCountWeights).count;
  // any n distinct cells of the 5x3 grid
  const cells = Array.from({ length: REELS * ROWS }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const trig: { pos: number; crown: Crown }[] = [];
  for (const cell of cells.slice(0, n).sort((a, b) => a - b)) {
    const r = cell % REELS, y = Math.floor(cell / REELS);
    grid[r][y] = SYM.CROWN;
    const c = randomCrown(rng);
    crowns[r][y] = c;
    trig.push({ pos: y * REELS + r, crown: c });
  }
  let boosts: Record<BoostKey, boolean>, sources: Partial<Record<BoostKey, BoostSource>>;
  if (type === 'royal') {
    boosts = { castle: true, decree: true, knight: true };
    sources = { castle: 'buy', decree: 'buy', knight: 'buy' };
  } else {
    ({ boosts, sources } = chooseBoosts(rng, trig.map((t) => t.crown), null));
  }
  const feature = runFeature(rng, state, bet, trig, boosts, sources, { bought: type });
  return {
    bet, betIndex, stops, grid, crowns, glows, wins: [], lineWin: 0, crownCount: n, meterGains: [], feature,
    totalWin: feature.totalWin, cost, debug,
  };
}

export function bonusBuyCost(bet: number, type: 'standard' | 'royal') {
  return round2(bet * (type === 'royal' ? BONUS_BUY.royalCost : BONUS_BUY.standardCost));
}

export function comboKey(b: Record<BoostKey, boolean>): string {
  const k = BOOST_KEYS.filter((x) => b[x]);
  return k.length ? k.join('+') : 'none';
}
