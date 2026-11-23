import type { SpinResult } from '../engine/game';
import { comboKey } from '../engine/game';
import type { JackpotTier } from '../config/math';
import { BOOST_NAMES, BOOST_KEYS } from '../config/math';

export interface HallEntry { amount: number; x: number; bet: number; date: string; feature: string }
export interface StatsBlock {
  spins: number; wagered: number; won: number;
  creditsAdded: number; cashOuts: number;
  buysStandard: number; buysRoyal: number; buySpent: number;
  biggestWin: number; biggestWinX: number;
  curWinless: number; longestWinless: number; curWinStreak: number; bestWinStreak: number;
  timeMs: number;
  featNatural: number; featBought: number; featTotalWin: number; featBest: number; gridsFilled: number;
  crowns: { gold: number; blue: number; purple: number; red: number };
  boosts: { castle: number; decree: number; knight: number };
  combos: Record<string, number>;
  fromMeter: number; fromCrown: number; fromBuy: number;
  bestDecree: number; bestKnight: number;
  metersFilled: { blue: number; purple: number; red: number };
  jackpots: Record<JackpotTier, { count: number; biggest: number; last: string | null }>;
  hall: HallEntry[];
  balance: number[];
  winDist: number[];
  debugActions: number;
  startCredits: number;
}

export function newStats(startCredits = 0): StatsBlock {
  return {
    spins: 0, wagered: 0, won: 0, creditsAdded: 0, cashOuts: 0, buysStandard: 0, buysRoyal: 0, buySpent: 0,
    biggestWin: 0, biggestWinX: 0, curWinless: 0, longestWinless: 0, curWinStreak: 0, bestWinStreak: 0, timeMs: 0,
    featNatural: 0, featBought: 0, featTotalWin: 0, featBest: 0, gridsFilled: 0,
    crowns: { gold: 0, blue: 0, purple: 0, red: 0 },
    boosts: { castle: 0, decree: 0, knight: 0 }, combos: {},
    fromMeter: 0, fromCrown: 0, fromBuy: 0, bestDecree: 0, bestKnight: 0,
    metersFilled: { blue: 0, purple: 0, red: 0 },
    jackpots: { MINI: { count: 0, biggest: 0, last: null }, MINOR: { count: 0, biggest: 0, last: null }, MAJOR: { count: 0, biggest: 0, last: null }, GRAND: { count: 0, biggest: 0, last: null } },
    hall: [], balance: [], winDist: [0, 0, 0, 0, 0, 0], debugActions: 0, startCredits,
  };
}

/** Fill missing fields (older saves). */
export function upgradeStats(s: any, start = 0): StatsBlock {
  const base = newStats(start);
  if (!s) return base;
  const merged: any = { ...base, ...s };
  for (const k of ['crowns', 'boosts', 'metersFilled', 'jackpots'] as const) merged[k] = { ...(base as any)[k], ...(s[k] || {}) };
  return merged;
}

export function featureLabel(r: SpinResult): string {
  const f = r.feature;
  if (!f) return 'Base game';
  const active = BOOST_KEYS.filter((b) => f.boosts[b]);
  let s = active.length === 3 ? "King's Feast" : 'Royal Treasury' + (active.length ? ' + ' + active.map((b) => BOOST_NAMES[b]).join(', ') : '');
  if (f.bought) s = (f.bought === 'royal' ? 'Royal Buy: ' : 'Bonus Buy: ') + s;
  if (f.jackpots.length) s += ' · ' + f.jackpots.map((j) => j.tier).join(', ');
  return s;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

export function recordResult(s: StatsBlock, r: SpinResult, balanceAfter: number) {
  const date = new Date().toISOString();
  s.spins += r.feature?.bought ? 0 : 1;
  s.wagered = r2(s.wagered + r.cost);
  s.won = r2(s.won + r.totalWin);
  if (r.feature?.bought) {
    if (r.feature.bought === 'royal') s.buysRoyal++; else s.buysStandard++;
    s.buySpent = r2(s.buySpent + r.cost);
  }
  const x = r.totalWin / r.bet;
  if (r.totalWin > s.biggestWin) { s.biggestWin = r.totalWin; s.biggestWinX = r2(x); }
  if (!r.feature?.bought) {
    if (r.totalWin > 0) {
      s.curWinStreak++; s.curWinless = 0;
      s.bestWinStreak = Math.max(s.bestWinStreak, s.curWinStreak);
    } else {
      s.curWinless++; s.curWinStreak = 0;
      s.longestWinless = Math.max(s.longestWinless, s.curWinless);
    }
    s.winDist[x === 0 ? 0 : x < 1 ? 1 : x < 5 ? 2 : x < 25 ? 3 : x < 100 ? 4 : 5]++;
  }
  for (const g of r.meterGains) if (g.filled) s.metersFilled[g.color]++;
  const f = r.feature;
  if (f) {
    if (f.bought) s.featBought++; else s.featNatural++;
    s.featTotalWin = r2(s.featTotalWin + f.totalWin);
    s.featBest = Math.max(s.featBest, f.totalWin);
    if (f.gridFull) s.gridsFilled++;
    for (const c of f.cells) if (c && c.kind === 'crown') s.crowns[c.color]++;
    for (const b of BOOST_KEYS) {
      if (!f.boosts[b]) continue;
      s.boosts[b]++;
      const src = f.sources[b];
      if (src === 'meter') s.fromMeter++;
      else if (src === 'buy') s.fromBuy++;
      else s.fromCrown++;
    }
    const k = comboKey(f.boosts);
    s.combos[k] = (s.combos[k] || 0) + 1;
    if (f.boosts.decree) s.bestDecree = Math.max(s.bestDecree, f.decreeMult);
    s.bestKnight = Math.max(s.bestKnight, f.bestKnightCollect);
    for (const j of f.jackpots) {
      const e = s.jackpots[j.tier];
      e.count++; e.biggest = Math.max(e.biggest, j.amount); e.last = date;
    }
  }
  if (r.totalWin > 0) {
    s.hall.push({ amount: r.totalWin, x: r2(x), bet: r.bet, date, feature: featureLabel(r) });
    s.hall.sort((a, b) => b.amount - a.amount);
    if (s.hall.length > 10) s.hall.length = 10;
  }
  s.balance.push(r2(balanceAfter));
  if (s.balance.length > 500) s.balance.splice(0, s.balance.length - 500);
}
