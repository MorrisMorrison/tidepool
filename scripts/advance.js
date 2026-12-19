// Bring the world up to today. Run nightly; safe to run again, and it catches up on missed nights.
// usage: node scripts/advance.js [--found]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { advanceDay, createWorld, summarise } from '../src/world.js';
import { founding } from '../src/journal.js';

const file = (name) => new URL(`../data/${name}`, import.meta.url);
const read = (name) => JSON.parse(readFileSync(file(name), 'utf8'));
const rows = (list) => `[\n${list.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`;

export const daysBetween = (from, to) => Math.floor((Date.parse(to) - Date.parse(from)) / 86400000);

export function found(today) {
  // The seed is the founding date, so nobody got to shop for a nice world.
  const state = createWorld(Number(today.replaceAll('-', '')));
  state.started = today;
  return { state, history: [summarise(state)], journal: [founding(state)] };
}

export function catchUp(world, today) {
  const target = daysBetween(world.state.started, today);
  let added = 0;
  while (world.state.day < target) {
    world.journal.push(...advanceDay(world.state));
    world.history.push(summarise(world.state));
    added++;
  }
  return added;
}

function save({ state, history, journal }) {
  writeFileSync(file('state.json'), `${JSON.stringify(state)}\n`);
  writeFileSync(file('history.json'), rows(history));
  writeFileSync(file('journal.json'), rows(journal));
}

function commitMessage({ state, history, journal }) {
  const now = history[history.length - 1];
  const news = journal.filter((e) => e.day === state.day).map((e) => e.text);
  const head = `day ${state.day}: ${now.total} creatures (+${now.born} born, -${now.eaten + now.starved + now.aged + now.swept} died)`;
  return news.length ? `${head}\n\n${news.join('\n')}` : head;
}

function main() {
  const today = new Date().toISOString().slice(0, 10);
  let world;
  if (process.argv.includes('--found')) {
    if (existsSync(file('state.json'))) throw new Error('The pool already exists. It is not refounded.');
    world = found(today);
  } else {
    world = { state: read('state.json'), history: read('history.json'), journal: read('journal.json') };
    if (catchUp(world, today) === 0) {
      console.log(`Already at day ${world.state.day}.`);
      return;
    }
  }
  save(world);
  const message = commitMessage(world);
  writeFileSync(new URL('../.tide-message', import.meta.url), `${message}\n`);
  console.log(message);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
