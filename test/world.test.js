import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { catchUp, daysBetween, found } from '../scripts/advance.js';
import { GENES, distance, randomGenome } from '../src/genome.js';
import { advanceDay, createWorld, season, seasonName, summarise } from '../src/world.js';

const run = (state, days) => {
  const journal = [];
  for (let d = 0; d < days; d++) journal.push(...advanceDay(state));
  return journal;
};

test('the same seed gives the same world', () => {
  const a = createWorld(7);
  const b = createWorld(7);
  run(a, 40);
  run(b, 40);
  assert.deepEqual(a, b);
});

test('saving and reloading every night changes nothing', () => {
  const straight = createWorld(11);
  const straightJournal = run(straight, 120);
  let nightly = createWorld(11);
  const nightlyJournal = [];
  for (let d = 0; d < 120; d++) {
    nightly = JSON.parse(JSON.stringify(nightly));
    nightlyJournal.push(...advanceDay(nightly));
  }
  assert.deepEqual(nightly, JSON.parse(JSON.stringify(straight)));
  assert.deepEqual(nightlyJournal, straightJournal);
});

test('the simulation uses only arithmetic that every engine agrees on', () => {
  const banned = /Math\.(random|sin|cos|tan|atan2?|exp|log\w*|pow|hypot|cbrt)\b|\*\*|Date\.|new Date/;
  const dir = new URL('../src/', import.meta.url);
  for (const name of readdirSync(dir)) {
    const code = readFileSync(new URL(name, dir), 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
    assert.ok(!banned.test(code), `${name} uses ${code.match(banned)?.[0]}`);
  }
});

test('life goes on for two years and the books stay straight', () => {
  for (const seed of [1009, 2018, 3027]) {
    const state = createWorld(seed);
    for (let d = 0; d < 728; d++) {
      for (const entry of advanceDay(state)) {
        assert.doesNotMatch(entry.text, /undefined|NaN|null|\[object/, entry.text);
      }
      const { total, counts } = summarise(state);
      assert.ok(total > 0 && total <= 520, `seed ${seed} day ${state.day}: ${total} creatures`);
      assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), total);
    }
    assert.ok(state.species.some((s) => s.parent && s.announced), 'something new evolved');
    for (const c of state.creatures) {
      for (const [gene, { min, max }] of Object.entries(GENES)) {
        assert.ok(c.g[gene] >= min && c.g[gene] <= max, `${gene} out of range: ${c.g[gene]}`);
      }
    }
  }
});

test('genome distance behaves', () => {
  const state = { rng: 3 };
  const a = randomGenome(state);
  const b = randomGenome(state);
  assert.equal(distance(a, a), 0);
  assert.equal(distance(a, b), distance(b, a));
  assert.ok(distance({ ...a, hue: 0.01 }, { ...a, hue: 0.99 }) < 0.02, 'hue wraps round');
});

test('seasons follow the calendar from a December start', () => {
  assert.ok(season(2) < -0.99);
  assert.ok(season(184) > 0.99);
  assert.equal(seasonName(0), 'autumn');
  assert.equal(seasonName(3), 'winter');
  assert.equal(seasonName(100), 'spring');
  assert.equal(seasonName(3 + 2922), 'winter', 'no drift after eight calendar years');
});

test('catching up covers missed nights and is safe to repeat', () => {
  const world = found('2026-12-19');
  assert.equal(world.state.seed, 20261219);
  assert.equal(daysBetween('2026-12-19', '2027-01-02'), 14);
  // A different founding date keeps the real pool's future out of the test.
  const other = found('2000-01-01');
  assert.equal(catchUp(other, '2000-01-01'), 0);
  assert.equal(catchUp(other, '2000-01-06'), 5);
  assert.equal(catchUp(other, '2000-01-06'), 0);
  assert.equal(other.history.length, 6);
});
