// Prints the reel strips built from REEL_SYMBOL_COUNTS in src/config/math.ts
import { STRIPS } from '../src/engine/game';
import { SYMBOL_CODES } from '../src/config/math';

STRIPS.forEach((s, i) => {
  console.log(`Reel ${i + 1} (${s.length} stops):`);
  console.log('  ' + s.map((x) => SYMBOL_CODES[x]).join(' '));
});
