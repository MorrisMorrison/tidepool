import { between, chance, wobble } from './rng.js';

export const GENES = {
  size: { min: 0.5, max: 2.4, step: 0.09 },
  speed: { min: 0.2, max: 2.2, step: 0.11 },
  sense: { min: 3, max: 18, step: 0.9 },
  diet: { min: 0, max: 1, step: 0.07 },
  shell: { min: 0, max: 1, step: 0.07 },
  brood: { min: 0, max: 1, step: 0.07 },
  hue: { min: 0, max: 1, step: 0.04 },
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function fit(name, v) {
  if (name === 'hue') return v - Math.floor(v); // hue is a circle
  return clamp(v, GENES[name].min, GENES[name].max);
}

export function randomGenome(state, overrides = {}) {
  const g = {};
  for (const [name, { min, max }] of Object.entries(GENES)) {
    const [lo, hi] = overrides[name] ?? [min, max];
    g[name] = between(state, lo, hi);
  }
  return g;
}

export function mutate(state, parent) {
  const g = {};
  for (const [name, { step }] of Object.entries(GENES)) {
    let v = parent[name];
    if (chance(state, 0.5)) v += wobble(state) * step;
    if (chance(state, 0.004)) v += wobble(state) * step * 6; // a freak
    g[name] = fit(name, v);
  }
  return g;
}

// 0 for identical genomes. Around 0.25 is visibly a different animal.
export function distance(a, b) {
  let sum = 0;
  for (const [name, { min, max }] of Object.entries(GENES)) {
    let d = Math.abs(a[name] - b[name]) / (max - min);
    if (name === 'hue' && d > 0.5) d = 1 - d;
    const weight = name === 'diet' ? 2.5 : name === 'hue' ? 1.5 : 1;
    sum += d * d * weight;
  }
  return Math.sqrt(sum / 9);
}
