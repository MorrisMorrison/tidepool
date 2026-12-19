import { between, chance, random, wobble } from './rng.js';
import { GENES, distance, mutate, randomGenome } from './genome.js';
import { newEpithet, newGenus } from './names.js';
import * as journal from './journal.js';

export const WIDTH = 120;
export const HEIGHT = 80;
export const CELL = 4;
export const COLS = WIDTH / CELL;
export const ROWS = HEIGHT / CELL;
export const TICKS_PER_DAY = 24;
export const YEAR = 365.25;

const MAX_CREATURES = 520;
const SPLIT = 0.11; // drift from the founder that makes a child something else
const JOIN = 0.08; // close enough to another species to count as one of them
const ESTABLISHED = 8; // members before the journal takes notice
const SICKNESS = 0.0025;
const BUCKET = 18; // neighbour search grid; no sense reaches further

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// 0 → 1 → 0 once per period, without trigonometry.
const triangle = (t, period) => {
  const p = (t % period) / period;
  return p < 0.5 ? p * 2 : 2 - p * 2;
};
const smooth = (x) => x * x * (3 - 2 * x);

// -1 midwinter, +1 midsummer. Day 0 is 19 December.
export const season = (day) => smooth(triangle(day + YEAR - 2, YEAR)) * 2 - 1;

export const seasonName = (day) => {
  const q = Math.floor((((day + YEAR - 2) % YEAR) / YEAR) * 4);
  return ['winter', 'spring', 'summer', 'autumn'][q];
};

// Water level 0..1; cells shallower than this are exposed.
export function tideLevel(day, tick) {
  const range = 0.1 + 0.16 * smooth(triangle(day, 14.75));
  return range * (1 - smooth(triangle(tick, TICKS_PER_DAY)));
}

export function depthMap(seed) {
  const state = { rng: (seed ^ 0x5eaf00d) >>> 0 };
  const coarse = [];
  for (let i = 0; i < 7 * 5; i++) coarse.push(random(state));
  const at = (x, y) => coarse[y * 7 + x];
  const depth = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const fx = (col / (COLS - 1)) * 5.999;
      const fy = (row / (ROWS - 1)) * 3.999;
      const x = Math.floor(fx);
      const y = Math.floor(fy);
      const tx = smooth(fx - x);
      const ty = smooth(fy - y);
      const top = at(x, y) * (1 - tx) + at(x + 1, y) * tx;
      const low = at(x, y + 1) * (1 - tx) + at(x + 1, y + 1) * tx;
      // Deeper toward the middle: it is a pool.
      const ex = (col - (COLS - 1) / 2) / (COLS / 2);
      const ey = (row - (ROWS - 1) / 2) / (ROWS / 2);
      const bowl = 1 - clamp((ex * ex + ey * ey) / 1.6, 0, 1);
      depth.push(clamp((top * (1 - ty) + low * ty) * 0.6 + bowl * 0.5 - 0.05, 0, 1));
    }
  }
  return depth;
}

const cellAt = (x, y) => Math.floor(y / CELL) * COLS + Math.floor(x / CELL);

const tally = () => ({ born: 0, eaten: 0, starved: 0, aged: 0, swept: 0, kill: null });

export function createWorld(seed) {
  const state = {
    version: 1,
    seed,
    rng: seed >>> 0,
    day: 0,
    nextCreature: 1,
    nextSpecies: 1,
    species: [],
    creatures: [],
    algae: [],
    carrion: [],
    lastStorm: -99,
    lastKill: -99,
    lastLow: -99,
    today: tally(),
    record: { population: 0, populationDay: 0, age: 0, ageNoted: TICKS_PER_DAY * 40 },
    dominant: 0,
  };
  for (let i = 0; i < COLS * ROWS; i++) {
    state.algae.push(between(state, 0.3, 0.9));
    state.carrion.push(0);
  }
  // Two founding kinds of grazer. Everything else has to come from them or the sea.
  for (const count of [36, 24]) {
    const proto = randomGenome(state, {
      size: [0.8, 1.3],
      speed: [0.6, 1.2],
      sense: [6, 10],
      diet: [0.05, 0.2],
      shell: [0.05, 0.4],
      brood: [0.3, 0.7],
    });
    const species = addSpecies(state, proto, null);
    species.announced = true;
    for (let i = 0; i < count; i++) spawn(state, species, mutate(state, proto));
  }
  state.dominant = state.species[0].id;
  state.record.population = state.creatures.length;
  return state;
}

function addSpecies(state, genome, parent) {
  const genera = new Set(state.species.map((s) => s.genus));
  const related = parent && distance(genome, parent.proto) < 0.3;
  const genus = related ? parent.genus : newGenus(state, genera);
  const used = new Set(state.species.filter((s) => s.genus === genus).map((s) => s.epithet));
  const ancestor = parent ? parent.proto : { size: 1.2, speed: 1, sense: 9, diet: 0.3, shell: 0.3, brood: 0.5, hue: 0.5 };
  const species = {
    id: state.nextSpecies++,
    genus,
    epithet: newEpithet(state, genome, ancestor, GENES, used),
    parent: parent ? parent.id : 0,
    born: state.day,
    died: null,
    proto: { ...genome },
    count: 0,
    peak: 0,
    announced: false,
  };
  state.species.push(species);
  return species;
}

function spawn(state, species, genome, where) {
  const x = where ? where.x : between(state, 10, WIDTH - 10);
  const y = where ? where.y : between(state, 10, HEIGHT - 10);
  const creature = {
    id: state.nextCreature++,
    sp: species.id,
    x,
    y,
    dx: wobble(state),
    dy: wobble(state),
    energy: where?.energy ?? genome.size * 45,
    age: where ? 0 : Math.floor(between(state, 0, 200)),
    g: genome,
  };
  species.count++;
  if (species.count > species.peak) species.peak = species.count;
  state.creatures.push(creature);
  return creature;
}

const speciesById = (state) => new Map(state.species.map((s) => [s.id, s]));

function classify(state, byId, genome, parentSpecies) {
  if (distance(genome, parentSpecies.proto) < SPLIT) return parentSpecies;
  let best = null;
  let bestD = JOIN;
  for (const s of byId.values()) {
    if (s.died !== null || s.count === 0) continue;
    const d = distance(genome, s.proto);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  if (best) return best;
  const species = addSpecies(state, genome, parentSpecies);
  byId.set(species.id, species);
  return species;
}

function neighbourGrid(creatures) {
  const cols = Math.ceil(WIDTH / BUCKET);
  const rows = Math.ceil(HEIGHT / BUCKET);
  const buckets = Array.from({ length: cols * rows }, () => []);
  for (const c of creatures) {
    buckets[Math.floor(c.y / BUCKET) * cols + Math.floor(c.x / BUCKET)].push(c);
  }
  return (c, visit) => {
    const bx = Math.floor(c.x / BUCKET);
    const by = Math.floor(c.y / BUCKET);
    for (let y = Math.max(0, by - 1); y <= Math.min(rows - 1, by + 1); y++) {
      for (let x = Math.max(0, bx - 1); x <= Math.min(cols - 1, bx + 1); x++) {
        for (const other of buckets[y * cols + x]) visit(other);
      }
    }
  };
}

// Can a make a meal of b?
function canEat(a, b) {
  if (a.g.diet < 0.35 || a.sp === b.sp) return false;
  return b.g.size * (1 + b.g.shell * 0.7) < a.g.size * (0.55 + a.g.diet * 0.75);
}

const upkeep = (g) =>
  0.16 + 0.2 * g.size + 0.085 * g.speed * g.speed * g.size + 0.012 * g.sense + 0.14 * g.shell + 0.05 * g.diet;

const lifespan = (g) => TICKS_PER_DAY * (14 + 14 * g.size + 8 * g.shell);

export function stepTick(state, tick, depth) {
  const byId = speciesById(state);
  const near = neighbourGrid(state.creatures);
  const tide = tideLevel(state.day, tick);
  const warmth = season(state.day);
  const born = [];

  for (let i = 0; i < state.algae.length; i++) {
    const wet = depth[i] >= tide;
    // Regrowth from almost nothing is slow; a half-grazed mat recovers fast.
    const a = state.algae[i];
    const rate = (wet ? 0.06 : 0.016) * (1 + warmth * 0.45) * (1.25 - depth[i] * 0.5);
    state.algae[i] = Math.min(1, a + rate * (a + 0.04) * (1 - a));
    state.carrion[i] *= 0.96;
  }

  for (const c of state.creatures) {
    if (c.dead) continue;
    const g = c.g;
    let fleeX = 0;
    let fleeY = 0;
    let prey = null;
    let preyD = g.sense * g.sense;
    near(c, (o) => {
      if (o === c || o.dead) return;
      const ox = o.x - c.x;
      const oy = o.y - c.y;
      const d = ox * ox + oy * oy;
      if (d > g.sense * g.sense) return;
      if (canEat(o, c)) {
        fleeX -= ox / (d + 1);
        fleeY -= oy / (d + 1);
      } else if (d < preyD && canEat(c, o)) {
        prey = o;
        preyD = d;
      }
    });

    const hungry = c.energy < g.size * 95;
    let tx = c.dx;
    let ty = c.dy;
    if (fleeX !== 0 || fleeY !== 0) {
      tx = fleeX;
      ty = fleeY;
    } else if (prey && hungry) {
      tx = prey.x - c.x;
      ty = prey.y - c.y;
    } else {
      // Look around for the best patch: algae for grazers, leftovers for flesh eaters.
      const reach = Math.min(g.sense, 9);
      const plant = 1 - g.diet;
      let bestScore = -1;
      for (let k = 0; k < 5; k++) {
        const px = k === 0 ? c.x : clamp(c.x + between(state, -reach, reach), 0, WIDTH - 0.001);
        const py = k === 0 ? c.y : clamp(c.y + between(state, -reach, reach), 0, HEIGHT - 0.001);
        const cell = cellAt(px, py);
        const score =
          state.algae[cell] * plant * plant + state.carrion[cell] * (0.02 + g.diet * 0.08) + (depth[cell] >= tide ? 0.15 : 0);
        if (score > bestScore) {
          bestScore = score;
          tx = k === 0 ? c.dx * 0.2 : px - c.x;
          ty = k === 0 ? c.dy * 0.2 : py - c.y;
        }
      }
      tx += wobble(state) * 0.8;
      ty += wobble(state) * 0.8;
    }

    const len = Math.sqrt(tx * tx + ty * ty) || 1;
    c.dx = tx / len;
    c.dy = ty / len;
    const exposed = depth[cellAt(c.x, c.y)] < tide;
    const pace = (g.speed * (1.25 - g.shell * 0.45) * (exposed ? 0.5 : 1)) / (0.7 + g.size * 0.3);
    c.x += c.dx * pace * 2;
    c.y += c.dy * pace * 2;
    if (c.x < 0 || c.x >= WIDTH) {
      c.dx = -c.dx;
      c.x = clamp(c.x, 0, WIDTH - 0.001);
    }
    if (c.y < 0 || c.y >= HEIGHT) {
      c.dy = -c.dy;
      c.y = clamp(c.y, 0, HEIGHT - 0.001);
    }

    const cell = cellAt(c.x, c.y);
    // Flesh eaters can graze too, only badly.
    const eaten = Math.min(state.algae[cell], 0.09 * g.size) * (1 - g.diet) * (1 + g.diet * 0.5);
    state.algae[cell] -= eaten;
    c.energy += eaten * 26;
    const scrap = Math.min(state.carrion[cell], 3 * g.size);
    state.carrion[cell] -= scrap * g.diet;
    c.energy += scrap * g.diet * 1.3;

    if (prey && !prey.dead && hungry) {
      const ox = prey.x - c.x;
      const oy = prey.y - c.y;
      const reach = 1.2 + g.size;
      if (ox * ox + oy * oy < reach * reach && chance(state, 0.35 + 0.25 * clamp(g.speed - prey.g.speed, -1, 1))) {
        prey.dead = true;
        byId.get(prey.sp).count--;
        state.today.eaten++;
        state.today.kill = [c.sp, prey.sp];
        c.energy += (prey.energy * 0.55 + prey.g.size * 30) * (0.35 + g.diet * 0.65);
        state.carrion[cellAt(prey.x, prey.y)] += prey.g.size * 8;
      }
    }

    // Sickness spreads among close kin, so no one form can take the whole pool.
    c.energy -= upkeep(g) + byId.get(c.sp).count * SICKNESS + (depth[cell] < tide ? 0.35 : 0);
    c.energy = Math.min(c.energy, g.size * 140);
    c.age++;

    const old = c.age > lifespan(g) && chance(state, 0.015);
    if (c.energy <= 0 || old) {
      c.dead = true;
      byId.get(c.sp).count--;
      state.carrion[cell] += g.size * 14;
      if (c.energy <= 0) state.today.starved++;
      else state.today.aged++;
      if (old && c.age > state.record.age) state.record.age = c.age;
      continue;
    }

    const threshold = g.size * (70 + g.brood * 50);
    if (c.energy > threshold && c.age > 3 * TICKS_PER_DAY && state.creatures.length + born.length < MAX_CREATURES) {
      const genome = mutate(state, g);
      const share = c.energy * (0.3 + g.brood * 0.2);
      c.energy -= share + 4;
      born.push({ genome, parent: c.sp, x: c.x, y: c.y, energy: share });
    }
  }

  state.creatures = state.creatures.filter((c) => !c.dead);
  state.today.born += born.length;
  for (const b of born) {
    const species = classify(state, byId, b.genome, byId.get(b.parent));
    spawn(state, species, b.genome, b);
  }
}

// A stranger (or a few) over the rocks.
function driftIn(state, note) {
  const hunter = state.creatures.length > 90 && chance(state, 0.35);
  const proto = randomGenome(
    state,
    hunter
      ? { diet: [0.7, 0.95], size: [1.2, 1.9], speed: [0.9, 1.5], sense: [9, 14], shell: [0, 0.4] }
      : { diet: [0, 0.5], size: [0.6, 1.6], sense: [5, 12] },
  );
  const species = addSpecies(state, proto, null);
  const edge = chance(state, 0.5) ? 2 : WIDTH - 3;
  const y = between(state, 15, HEIGHT - 15);
  const count = hunter ? 5 : 10;
  for (let i = 0; i < count; i++) {
    spawn(state, species, mutate(state, proto), { x: edge, y: y + wobble(state) * 4, energy: proto.size * 80 });
  }
  note.push(journal.arrival(state, species, count));
}

export function beginDay(state) {
  const note = [];
  state.day++;
  state.today = tally();
  if (seasonName(state.day) !== seasonName(state.day - 1)) {
    const kinds = state.species.filter((s) => s.count >= ESTABLISHED).length;
    note.push(journal.turn(state, seasonName(state.day), kinds));
  }
  const warmth = season(state.day);
  const stormOdds = warmth < 0 ? 0.035 : 0.008;

  if (state.day - state.lastStorm > 12 && chance(state, stormOdds)) {
    state.lastStorm = state.day;
    const severity = between(state, 0.15, 0.45);
    const byId = speciesById(state);
    let lost = 0;
    for (const c of state.creatures) {
      if (chance(state, severity * (1 - c.g.shell * 0.7))) {
        c.dead = true;
        byId.get(c.sp).count--;
        lost++;
      }
    }
    state.today.swept = lost;
    state.creatures = state.creatures.filter((c) => !c.dead);
    state.algae = state.algae.map((a) => a * (1 - severity));
    note.push(journal.storm(state, lost));
  } else if (warmth > 0.6 && chance(state, 0.02)) {
    const depth = depthMap(state.seed);
    state.algae = state.algae.map((a, i) => (depth[i] < 0.35 ? a * 0.25 : a));
    note.push(journal.heat(state));
  } else if (warmth > -0.3 && warmth < 0.5 && chance(state, 0.018)) {
    state.algae = state.algae.map((a) => Math.min(1, a + between(state, 0.2, 0.5)));
    note.push(journal.bloom(state));
  }

  const sparse = state.creatures.length < 45;
  if (chance(state, sparse ? 0.3 : 0.018)) driftIn(state, note);
  return note;
}

const round = (v) => Math.round(v * 1000) / 1000;

export function endDay(state) {
  const note = [];
  const living = state.species.filter((s) => s.died === null);

  for (const s of living) {
    if (!s.announced && s.count >= ESTABLISHED) {
      s.announced = true;
      const parent = state.species.find((p) => p.id === s.parent);
      // Strangers from the sea were already introduced on arrival.
      if (parent) note.push(journal.newSpecies(state, s, parent));
    }
    if (s.count === 0) {
      s.died = state.day;
      if (s.announced) note.push(journal.extinction(state, s));
    }
  }
  // Forms that came and went unnoticed leave no record, unless something notable descends from them.
  const ancestors = new Set(state.species.map((s) => s.parent));
  state.species = state.species.filter((s) => s.died === null || s.announced || ancestors.has(s.id));

  const total = state.creatures.length;
  if (total > state.record.population * 1.08 && state.day - state.record.populationDay > 20) {
    state.record.population = total;
    state.record.populationDay = state.day;
    note.push(journal.crowded(state, total));
  }

  // The first kill after a long peace is worth writing down.
  if (state.today.kill) {
    const [hunter, prey] = state.today.kill.map((id) => state.species.find((s) => s.id === id));
    if (hunter && prey && state.day - state.lastKill > 30) note.push(journal.hunt(state, hunter, prey));
    state.lastKill = state.day;
  }

  if (total < 40 && state.day - state.lastLow > 30) {
    state.lastLow = state.day;
    note.push(journal.thin(state, total));
  }

  if (state.record.age > state.record.ageNoted * 1.05) {
    state.record.ageNoted = state.record.age;
    note.push(journal.elder(state, Math.floor(state.record.age / TICKS_PER_DAY)));
  }

  for (const s of state.species) {
    if (s.died === null && s.announced && !s.thriving && s.count >= 70) {
      s.thriving = true;
      note.push(journal.thriving(state, s));
    }
  }

  const leader = state.species
    .filter((s) => s.died === null && s.announced)
    .sort((a, b) => b.count - a.count || a.id - b.id)[0];
  const current = state.species.find((s) => s.id === state.dominant);
  if (leader && leader.id !== state.dominant && leader.count > (current?.count ?? 0) * 1.25 + 5) {
    state.dominant = leader.id;
    note.push(journal.ascendant(state, leader));
  }

  // Trim precision once a day so the saved world stays small. Part of the rules, so replays agree.
  state.algae = state.algae.map(round);
  state.carrion = state.carrion.map((v) => (v < 0.05 ? 0 : round(v)));
  for (const c of state.creatures) {
    c.x = Math.min(round(c.x), WIDTH - 0.001);
    c.y = Math.min(round(c.y), HEIGHT - 0.001);
    c.dx = round(c.dx);
    c.dy = round(c.dy);
    c.energy = round(c.energy);
    for (const name of Object.keys(c.g)) c.g[name] = round(c.g[name]);
  }
  return note;
}

export function summarise(state) {
  const counts = {};
  for (const s of state.species) if (s.count > 0) counts[s.id] = s.count;
  const algae = state.algae.reduce((sum, a) => sum + a, 0) / state.algae.length;
  const { born, eaten, starved, aged, swept } = state.today;
  return { day: state.day, total: state.creatures.length, algae: round(algae), born, eaten, starved, aged, swept, counts };
}

export function advanceDay(state) {
  const depth = depthMap(state.seed);
  const entries = beginDay(state);
  for (let tick = 0; tick < TICKS_PER_DAY; tick++) stepTick(state, tick, depth);
  entries.push(...endDay(state));
  return entries;
}
