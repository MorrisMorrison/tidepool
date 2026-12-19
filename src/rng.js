// mulberry32 with its whole state in one integer, so it can live inside state.json.
export function random(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const between = (state, lo, hi) => lo + random(state) * (hi - lo);

export const chance = (state, p) => random(state) < p;

export const pick = (state, list) => list[Math.floor(random(state) * list.length)];

// Roughly bell-shaped, in -1.5..1.5.
export const wobble = (state) => random(state) + random(state) + random(state) - 1.5;
