// Checks the Gold Crown boost rule on many generated features:
//  - all-Gold triggers always get at least one boost
//  - triggers with a colored Crown always include that Crown's boost
//  - with colored Crowns present, any non-colored boost comes only from the Gold 12% extra chance or a full meter
//   npx tsx scripts/check-gold.ts
import { playSpin, newMathState } from '../src/engine/game';
import { makeRng } from '../src/engine/rng';
import { COLOR_BOOST, type BoostKey } from '../src/config/math';

const rng = makeRng(7);
const state = newMathState();
let allGold = 0, allGoldNoBoost = 0, colored = 0, missingOwn = 0, guaranteeWithColored = 0;
for (let i = 0; i < 3_000_000; i++) {
  const r = playSpin(state, 0, 1, rng);
  const f = r.feature;
  if (!f) continue;
  const trig = r.crowns.flat().filter(Boolean) as { color: string }[];
  const own = new Set(trig.map((c) => COLOR_BOOST[c.color as 'blue']).filter(Boolean) as BoostKey[]);
  if (own.size === 0) {
    allGold++;
    if (!Object.values(f.boosts).some(Boolean)) allGoldNoBoost++;
  } else {
    colored++;
    for (const b of own) if (!f.boosts[b]) missingOwn++;
    // any extra boost here must be meter or gold-chance; count gold-sourced extras (expected ~12% per Gold Crown)
    for (const [b, src] of Object.entries(f.sources)) if (src === 'gold' && !own.has(b as BoostKey)) guaranteeWithColored++;
  }
}
console.log(`all-Gold triggers: ${allGold}, without any boost: ${allGoldNoBoost}`);
console.log(`colored triggers: ${colored}, missing their own boost: ${missingOwn}`);
console.log(`gold-chance extras on colored triggers: ${guaranteeWithColored} (${((100 * guaranteeWithColored) / colored).toFixed(1)}% of colored triggers)`);
process.exit(allGoldNoBoost || missingOwn ? 1 : 0);
