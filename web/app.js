import { TICKS_PER_DAY, seasonName } from './src/world.js';
import { describe } from './src/names.js';
import { fossilChart, populationChart } from './charts.js';
import { colour, portrait } from './draw.js';
import { startPool } from './pool.js';

const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const load = async (name) => {
  const response = await fetch(`data/${name}.json`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response.json();
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

async function main() {
  const [state, history, journal] = await Promise.all(['state', 'history', 'journal'].map(load));
  const start = Date.parse(state.started);
  const dateOf = (day) =>
    new Date(start + day * 86400000).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  const nameOf = (s) => `${s.genus} ${s.epithet}`;
  const byId = new Map(state.species.map((s) => [s.id, s]));

  $('now').textContent =
    `Day ${state.day} · ${dateOf(state.day)} · ${seasonName(state.day)} · ${plural(state.creatures.length, 'creature')}`;

  // Pool
  const pool = startPool($('pool'), state, {
    onClock(day, tick, total) {
      $('clock').textContent = `Day ${day}, hour ${tick} of ${TICKS_PER_DAY} · ${plural(total, 'creature')}`;
    },
    onPick(creature, live) {
      const box = $('inspect');
      box.hidden = !creature;
      if (!creature) return;
      const s = live.species.find((k) => k.id === creature.sp);
      const age = Math.floor(creature.age / TICKS_PER_DAY);
      box.replaceChildren(
        el('div', { className: 'name', textContent: nameOf(s) }),
        el('p', { textContent: `No. ${creature.id}, a ${describe(creature.g)}.` }),
        el('p', { textContent: `${age === 0 ? 'Born today' : `${plural(age, 'day')} old`} · ${Math.round(creature.energy)} energy in reserve` }),
      );
    },
  });
  const pause = $('pause');
  const label = () => {
    pause.textContent = pool.paused ? 'Play' : 'Pause';
  };
  pause.addEventListener('click', () => {
    pool.toggle();
    label();
  });
  label();

  // Residents
  const living = state.species.filter((s) => s.announced && s.died === null).sort((a, b) => b.count - a.count);
  $('residents').replaceChildren(
    ...living.map((s) => {
      const parent = byId.get(s.parent);
      return el(
        'article',
        { className: 'card' },
        portrait(s.proto),
        el('div', { className: 'name', textContent: nameOf(s) }),
        el('p', { textContent: `${s.count} alive · ${describe(s.proto)}` }),
        el('p', { textContent: `Since ${dateOf(s.born)}${parent ? `, from ${nameOf(parent)}` : ''}` }),
      );
    }),
  );
  if (!living.length) $('residents').textContent = 'Nothing established just now. The sea will send someone.';

  // Journal
  let shown = 20;
  const newest = [...journal].reverse();
  const showJournal = () => {
    $('journal').replaceChildren(
      ...newest.slice(0, shown).map((e) =>
        el('li', {}, el('time', { textContent: `Day ${e.day} · ${dateOf(e.day)}` }), el('span', { textContent: e.text })),
      ),
    );
    $('more-journal').hidden = shown >= newest.length;
  };
  $('more-journal').addEventListener('click', () => {
    shown += 40;
    showJournal();
  });
  showJournal();

  // Table view of the chart
  const columns = ['Day', 'Creatures', 'Born', 'Eaten', 'Starved', 'Old age', 'Swept away'];
  $('table').replaceChildren(
    el('tr', {}, ...columns.map((c) => el('th', { textContent: c }))),
    ...[...history].reverse().slice(0, 120).map((r) =>
      el('tr', {}, ...[r.day, r.total, r.born, r.eaten, r.starved, r.aged, r.swept].map((v) => el('td', { textContent: v }))),
    ),
  );

  // Charts
  const known = state.species.filter((s) => s.announced).sort((a, b) => a.born - b.born || a.id - b.id);
  const recent = () => {
    const extinct = known.filter((s) => s.died !== null).sort((a, b) => b.died - a.died).slice(0, 12);
    return known.filter((s) => s.died === null || extinct.includes(s));
  };
  let all = false;
  const drawCharts = () => {
    populationChart($('population'), history, dateOf);
    const list = all ? known : recent();
    fossilChart($('fossils'), list, history, dateOf, (s) => colour(s.proto, 55));
    $('more-fossils').hidden = all || list.length === known.length;
  };
  $('more-fossils').addEventListener('click', () => {
    all = true;
    drawCharts();
  });
  drawCharts();
  let width = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    drawCharts();
  });
}

main().catch((error) => {
  console.error(error);
  $('now').textContent = 'The pool could not be loaded. Try again in a moment.';
});
