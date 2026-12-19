// Run many worlds for years and report how they fare. Used for tuning; never touches data/.
// usage: node scripts/soak.js [days] [seeds]
import { advanceDay, createWorld, summarise } from '../src/world.js';
import { habit } from '../src/names.js';

const DAYS = Number(process.argv[2] ?? 728);
const SEEDS = Number(process.argv[3] ?? 6);

for (let seed = 1; seed <= SEEDS; seed++) {
  const state = createWorld(seed * 1009);
  const totals = [];
  const kinds = {};
  let hunterDays = 0;
  let kindSum = 0;
  let size = 0;
  const started = Date.now();
  for (let d = 0; d < DAYS; d++) {
    for (const e of advanceDay(state)) kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
    totals.push(summarise(state).total);
    const living = state.species.filter((s) => s.died === null && s.count >= 8);
    kindSum += living.length;
    if (living.some((s) => habit(s.proto) === 'hunter')) hunterDays++;
    size = Math.max(size, JSON.stringify(state).length);
  }
  totals.sort((a, b) => a - b);
  const q = (p) => totals[Math.floor(p * (totals.length - 1))];
  console.log(
    `seed ${seed}: pop min ${q(0)} p10 ${q(0.1)} med ${q(0.5)} p90 ${q(0.9)} max ${q(1)} | ` +
      `kinds avg ${(kindSum / DAYS).toFixed(1)} | hunters ${((100 * hunterDays) / DAYS).toFixed(0)}% of days | ` +
      `state ${(size / 1024).toFixed(0)}KB | ${((Date.now() - started) / 1000).toFixed(0)}s`,
  );
  console.log('   journal', JSON.stringify(kinds));
}
