/**
 * RTP simulator. Usage:
 *   npm run sim                       (10,000,000 base spins + 200,000 of each bonus buy)
 *   npm run sim -- --spins 2000000 --buys 50000 --seed 7
 */
import { playSpin, playBonusBuy, newMathState, comboKey, STRIPS } from '../src/engine/game';
import { makeRng } from '../src/engine/rng';
import { BET_LEVELS, BONUS_BUY } from '../src/config/math';

const args = process.argv.slice(2);
const arg = (name: string, def: number) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? Number(args[i + 1]) : def;
};
const SPINS = arg('spins', 10_000_000);
const BUYS = arg('buys', 200_000);
const SEED = arg('seed', 12345);

const rng = makeRng(SEED);
const bet = 1;
const betIndex = BET_LEVELS.indexOf(1);
const state = newMathState(BET_LEVELS.length);

let wagered = 0, baseWin = 0, featureWin = 0, jackpotWin = 0, hits = 0, triggers = 0;
let featureWinSq = 0, maxWin = 0, gridsFull = 0, meterActs = 0;
const combos: Record<string, number> = {};
const comboWin: Record<string, number> = {};
const jpCount: Record<string, number> = {};
const dist = [0, 0, 0, 0, 0, 0];
const t0 = Date.now();

for (let i = 0; i < SPINS; i++) {
  const r = playSpin(state, betIndex, bet, rng);
  wagered += bet;
  baseWin += r.lineWin;
  if (r.totalWin > 0) hits++;
  const x = r.totalWin / bet;
  dist[x === 0 ? 0 : x < 1 ? 1 : x < 5 ? 2 : x < 25 ? 3 : x < 100 ? 4 : 5]++;
  if (r.totalWin > maxWin) maxWin = r.totalWin;
  if (r.feature) {
    const f = r.feature;
    triggers++;
    featureWin += f.totalWin;
    featureWinSq += f.totalWin * f.totalWin;
    for (const j of f.jackpots) { jackpotWin += j.amount; jpCount[j.tier] = (jpCount[j.tier] || 0) + 1; }
    if (f.gridFull) gridsFull++;
    const k = comboKey(f.boosts);
    combos[k] = (combos[k] || 0) + 1;
    comboWin[k] = (comboWin[k] || 0) + f.totalWin;
    for (const s of Object.values(f.sources)) if (s === 'meter') meterActs++;
  }
  if (i > 0 && i % 2_000_000 === 0) process.stderr.write(`  ${i.toLocaleString()} spins...\n`);
}

const pct = (a: number, b: number) => ((100 * a) / b).toFixed(2) + '%';
const total = baseWin + featureWin;
console.log('================ KING MIKE RTP SIMULATION ================');
console.log(`Spins: ${SPINS.toLocaleString()}  seed ${SEED}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
console.log(`Strip lengths: ${STRIPS.map((s) => s.length).join(', ')}`);
console.log(`TOTAL RTP:          ${pct(total, wagered)}`);
console.log(`  Base game RTP:    ${pct(baseWin, wagered)}`);
console.log(`  Feature RTP:      ${pct(featureWin, wagered)}  (of which jackpots ${pct(jackpotWin, wagered)})`);
console.log(`Hit frequency:      ${pct(hits, SPINS)}  (1 in ${(SPINS / hits).toFixed(2)})`);
console.log(`Feature trigger:    1 in ${(SPINS / triggers).toFixed(1)} spins (${triggers.toLocaleString()} triggers)`);
const mean = featureWin / triggers;
console.log(`Avg feature win:    ${mean.toFixed(2)}x  (std dev ${Math.sqrt(featureWinSq / triggers - mean * mean).toFixed(2)}x)`);
console.log(`Max single win:     ${maxWin.toFixed(2)}x`);
console.log(`Grids filled:       ${gridsFull} (1 in ${(triggers / Math.max(1, gridsFull)).toFixed(0)} features)`);
console.log(`Jackpots:           ${['MINI', 'MINOR', 'MAJOR', 'GRAND'].map((t) => `${t} ${jpCount[t] || 0}`).join(' | ')}`);
console.log(`Boosts from full meters: ${meterActs} (${(meterActs / triggers).toFixed(3)} per trigger)`);
console.log('Boost combinations (share of triggers, avg win):');
const order = ['none', 'castle', 'decree', 'knight', 'castle+decree', 'castle+knight', 'decree+knight', 'castle+decree+knight'];
for (const k of order) {
  const n = combos[k] || 0;
  const label = k === 'castle+decree+knight' ? "KING'S FEAST" : k;
  console.log(`  ${label.padEnd(22)} ${pct(n, triggers).padStart(8)}  avg ${(n ? comboWin[k] / n : 0).toFixed(2)}x`);
}
const feast = combos['castle+decree+knight'] || 0;
console.log(`King's Feast:       1 in ${feast ? (SPINS / feast).toFixed(0) : '∞'} spins`);
const vol = (() => { // spin-level std dev
  return 'see feature std dev';
})();
void vol;
console.log('Win distribution: ' + ['none', '<1x', '1-5x', '5-25x', '25-100x', '100x+'].map((l, i) => `${l} ${pct(dist[i], SPINS)}`).join(' | '));

for (const type of ['standard', 'royal'] as const) {
  const s2 = newMathState(BET_LEVELS.length);
  let cost = 0, win = 0;
  const c2: Record<string, number> = {};
  for (let i = 0; i < BUYS; i++) {
    const r = playBonusBuy(s2, betIndex, bet, rng, type);
    cost += r.cost; win += r.totalWin;
    const k = comboKey(r.feature!.boosts);
    c2[k] = (c2[k] || 0) + 1;
  }
  console.log(`BONUS BUY ${type.toUpperCase()} (${type === 'royal' ? BONUS_BUY.royalCost : BONUS_BUY.standardCost}x): RTP ${pct(win, cost)}  avg win ${(win / BUYS).toFixed(2)}x  over ${BUYS.toLocaleString()} buys`);
  if (type === 'standard') console.log('   combos: ' + order.map((k) => `${k} ${pct(c2[k] || 0, BUYS)}`).join(' | '));
}
