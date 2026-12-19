import { pick } from './rng.js';

const HEADS = ['Ve', 'Or', 'Lu', 'Ca', 'Mi', 'Ne', 'Pe', 'Sa', 'Tho', 'Ael', 'Bri', 'Cor', 'Del', 'Fen', 'Gly', 'Hal', 'Is', 'Ky', 'Mor', 'Ny', 'Pha', 'Rho', 'Syl', 'Zo'];
const MIDS = ['', '', '', 'li', 'ra', 'no', 'the', 'vi', 'ma', 'lo'];
const TAILS = ['ra', 'lis', 'nia', 'dium', 'xis', 'ella', 'opsis', 'ina', 'ula', 'ax', 'on', 'ys'];

export function newGenus(state, taken) {
  for (;;) {
    const name = pick(state, HEADS) + pick(state, MIDS) + pick(state, TAILS);
    if (!taken.has(name)) return name;
  }
}

// The second word says what sets this form apart from the one it came from.
const EPITHETS = {
  size: [['minor', 'pusilla', 'minuta', 'exigua'], ['major', 'grandis', 'ampla', 'robusta']],
  speed: [['lenta', 'pigra', 'quieta', 'sedula'], ['velox', 'celer', 'agilis', 'fugax']],
  sense: [['caeca', 'surda', 'obtusa', 'simplex'], ['vigil', 'sagax', 'arguta', 'cauta']],
  diet: [['mitis', 'herbida', 'placida', 'pascens'], ['vorax', 'ferox', 'rapax', 'mordax']],
  shell: [['nuda', 'mollis', 'tenera', 'levis'], ['armata', 'testacea', 'dura', 'loricata']],
  brood: [['fecunda', 'numerosa', 'prodiga', 'crebra'], ['parca', 'gravida', 'rara', 'tarda']],
  hue: [['varia', 'picta', 'mutata', 'discolor'], ['tincta', 'fucata', 'versicolor', 'nova']],
};

export function newEpithet(state, genome, ancestor, genes, taken) {
  const deltas = Object.entries(genes)
    .map(([gene, { min, max }]) => [gene, (genome[gene] - ancestor[gene]) / (max - min)])
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  for (const [gene, delta] of deltas) {
    const free = EPITHETS[gene][delta > 0 ? 1 : 0].filter((e) => !taken.has(e));
    if (free.length) return pick(state, free);
  }
  return `${pick(state, ['altera', 'secunda', 'tertia', 'ultima'])} ${pick(state, HEADS).toLowerCase()}${pick(state, TAILS)}`;
}

const HUES = ['coral', 'amber', 'ochre', 'olive', 'green', 'jade', 'teal', 'blue', 'indigo', 'violet', 'plum', 'rose'];

export const colourName = (hue) => HUES[Math.floor(hue * HUES.length) % HUES.length];

export function habit(genome) {
  if (genome.diet > 0.62) return 'hunter';
  if (genome.diet > 0.34) return 'forager';
  return 'grazer';
}

// Plain-language description: "small, armoured violet grazer".
export function describe(genome) {
  const traits = [];
  if (genome.size < 0.85) traits.push('small');
  else if (genome.size > 1.55) traits.push('large');
  if (genome.shell > 0.6) traits.push('armoured');
  if (genome.speed > 1.45) traits.push('quick');
  else if (genome.speed < 0.6) traits.push('slow');
  if (genome.sense > 13) traits.push('watchful');
  const lead = traits.slice(0, 2).join(', ');
  return `${lead ? `${lead} ` : ''}${colourName(genome.hue)} ${habit(genome)}`;
}
