// The field journal. Every sentence is built from what actually happened.
import { describe, habit } from './names.js';

export const binomial = (s) => `${s.genus} ${s.epithet}`;

// Phrasing varies by day and subject without touching the world's random stream.
const vary = (state, salt, options) => options[(state.day * 7 + salt * 13) % options.length];

const entry = (state, kind, text, species) => ({
  day: state.day,
  kind,
  text,
  ...(species ? { species: species.id } : {}),
});

const article = (phrase) => (/^[aeiou]/i.test(phrase) ? `an ${phrase}` : `a ${phrase}`);

const days = (n) => (n === 1 ? '1 day' : `${n} days`);

export function founding(state) {
  const names = state.species.map((s) => `${binomial(s)}, ${article(describe(s.proto))}`);
  return entry(state, 'founding', `The pool is filled. Its first residents are ${names.join(', and ')}. Nobody will interfere from here on.`);
}

export function arrival(state, s, count) {
  const what = describe(s.proto);
  return entry(
    state,
    'arrival',
    vary(state, s.id, [
      `A high wave left strangers behind: ${count} of ${binomial(s)}, ${article(what)}.`,
      `${count} newcomers washed over the rim. I am calling them ${binomial(s)}; ${article(what)}.`,
      `Something new came in from the open sea — ${binomial(s)}, ${article(what)}. I counted ${count}.`,
    ]),
    s,
  );
}

function difference(child, parent) {
  const c = child.proto;
  const p = parent.proto;
  if (habit(c) !== habit(p)) return `it lives as a ${habit(c)} where its ancestors were ${habit(p)}s`;
  const notes = [
    [(c.size - p.size) / 1.9, 'larger', 'smaller'],
    [(c.speed - p.speed) / 2, 'quicker', 'slower'],
    [(c.shell - p.shell) / 1, 'more heavily armoured', 'softer-bodied'],
    [(c.sense - p.sense) / 15, 'more watchful', 'duller-sensed'],
  ].sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  const [delta, more, less] = notes[0];
  if (Math.abs(delta) < 0.08) return 'the difference is mostly in its colour and habits';
  return `it is ${delta > 0 ? more : less} than its forebears`;
}

export function newSpecies(state, s, parent) {
  return entry(
    state,
    'species',
    vary(state, s.id, [
      `A new form has established itself: ${binomial(s)}, ${article(describe(s.proto))} descended from ${binomial(parent)}; ${difference(s, parent)}.`,
      `I can no longer call these ${binomial(parent)}. ${binomial(s)} it is: ${difference(s, parent)}.`,
      `${binomial(s)} has split from ${binomial(parent)}: ${difference(s, parent)}.`,
    ]),
    s,
  );
}

export function extinction(state, s) {
  const span = state.day - s.born;
  return entry(
    state,
    'extinction',
    vary(state, s.id, [
      `The last ${binomial(s)} is gone. The line lasted ${days(span)} and numbered ${s.peak} at its height.`,
      `No ${binomial(s)} found today, and I do not expect to find one again. ${days(span)}, at most ${s.peak} at once.`,
      `${binomial(s)} is extinct after ${days(span)}.`,
    ]),
    s,
  );
}

export function storm(state, lost) {
  return entry(
    state,
    'storm',
    lost === 0
      ? 'A storm went over. By some luck everyone held on.'
      : vary(state, lost, [
          `A storm broke over the pool. ${lost} were swept out and the rocks are scoured.`,
          `Rough seas in the night. I count ${lost} fewer this morning.`,
        ]),
  );
}

export function heat(state) {
  return entry(state, 'heat', 'A spell of hard heat. The shallows have bleached.');
}

export function bloom(state) {
  return entry(state, 'bloom', 'The algae have bloomed. The whole pool is green.');
}

export function crowded(state, total) {
  return entry(state, 'record', `${total} creatures in the pool, more than I have ever counted.`);
}

export function ascendant(state, s) {
  return entry(
    state,
    'ascendant',
    vary(state, s.id, [
      `${binomial(s)} is now the most numerous kind, with ${s.count}.`,
      `The pool belongs to ${binomial(s)} for now: ${s.count} of them.`,
    ]),
    s,
  );
}

export function turn(state, seasonName, kinds) {
  const line = {
    winter: 'Winter has come. Expect storms and thin algae.',
    spring: 'Spring. The algae are stirring.',
    summer: 'Summer. Long days, warm water, and the risk of heat in the shallows.',
    autumn: 'Autumn. The water is cooling.',
  }[seasonName];
  return entry(state, 'season', `${line} ${state.creatures.length} creatures, ${kinds === 1 ? '1 established kind' : `${kinds} established kinds`}.`);
}

export function hunt(state, hunter, prey) {
  return entry(
    state,
    'hunt',
    vary(state, hunter.id, [
      `Saw ${binomial(hunter)} take one of the ${binomial(prey)}. The peace is over.`,
      `${binomial(hunter)} has started hunting. Today's meal was a ${binomial(prey)}.`,
    ]),
    hunter,
  );
}

export function thin(state, total) {
  return entry(state, 'thin', `Thin times. Only ${total} creatures left in the pool.`);
}

export function elder(state, age) {
  return entry(state, 'record', `An old one has died at ${days(age)}, the longest life I have recorded.`);
}

export function thriving(state, s) {
  return entry(state, 'thriving', `${binomial(s)} is thriving: ${s.count} of them, ${article(describe(s.proto))}.`, s);
}
