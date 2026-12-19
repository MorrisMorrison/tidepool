const NS = 'http://www.w3.org/2000/svg';

export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

const tooltip = () => document.getElementById('tooltip');

export function showTip(event, text) {
  const tip = tooltip();
  tip.textContent = text;
  tip.hidden = false;
  const x = Math.min(event.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
  tip.style.left = `${Math.max(8, x)}px`;
  tip.style.top = `${event.clientY + 14}px`;
}

export const hideTip = () => {
  tooltip().hidden = true;
};

// The day under the pointer, given where the plot starts and ends in viewBox units.
function dayAt(event, node, left, right, last) {
  const box = node.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * node.viewBox.baseVal.width;
  return Math.round(Math.max(0, Math.min(1, (x - left) / (right - left))) * last);
}

const niceCeiling = (v) => Math.max(50, Math.ceil(v / 50) * 50);

export function populationChart(container, history, dateOf) {
  const W = Math.max(300, container.clientWidth - 24);
  const H = 220;
  const left = 34;
  const right = W - 12;
  const bottom = H - 22;
  const last = history.length - 1;
  const top = niceCeiling(Math.max(...history.map((r) => r.total)));
  const x = (day) => (last === 0 ? (left + right) / 2 : left + (day / last) * (right - left));
  const y = (v) => bottom - (v / top) * (bottom - 8);

  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Creatures in the pool, day by day' });
  for (const value of [0, top / 2, top]) {
    chart.append(
      svg('line', { class: 'grid', x1: left, x2: right, y1: y(value), y2: y(value) }),
      svg('text', { x: left - 6, y: y(value) + 4, 'text-anchor': 'end' }, String(value)),
    );
  }
  chart.append(svg('text', { x: x(0), y: H - 4, 'text-anchor': last === 0 ? 'middle' : 'start' }, dateOf(0)));
  if (last > 0) chart.append(svg('text', { x: right, y: H - 4, 'text-anchor': 'end' }, dateOf(last)));
  chart.append(
    svg('path', { class: 'series', d: history.map((r, i) => `${i ? 'L' : 'M'}${x(i)} ${y(r.total)}`).join('') }),
    svg('circle', { class: 'dot', cx: x(last), cy: y(history[last].total), r: 4 }),
  );

  const cross = svg('line', { class: 'cross', y1: 8, y2: bottom, visibility: 'hidden' });
  const dot = svg('circle', { class: 'dot', r: 4, visibility: 'hidden' });
  chart.append(cross, dot);
  chart.addEventListener('pointermove', (event) => {
    const day = dayAt(event, chart, left, right, last);
    const row = history[day];
    cross.setAttribute('x1', x(day));
    cross.setAttribute('x2', x(day));
    dot.setAttribute('cx', x(day));
    dot.setAttribute('cy', y(row.total));
    cross.setAttribute('visibility', 'visible');
    dot.setAttribute('visibility', 'visible');
    showTip(event, `Day ${row.day} · ${dateOf(day)}\n${row.total} creatures`);
  });
  chart.addEventListener('pointerleave', () => {
    cross.setAttribute('visibility', 'hidden');
    dot.setAttribute('visibility', 'hidden');
    hideTip();
  });
  container.replaceChildren(chart);
}

// One band per species; thickness is how many were alive. Names carry identity, colour only echoes it.
export function fossilChart(container, species, history, dateOf, colourOf) {
  const W = Math.max(300, container.clientWidth - 24);
  const ROW = 34;
  const left = Math.min(180, W * 0.4);
  const right = W - 8;
  const last = history.length - 1;
  const H = species.length * ROW + 22;
  const most = Math.max(1, ...history.flatMap((r) => Object.values(r.counts)));
  const x = (day) => (last === 0 ? left : left + (day / last) * (right - left));

  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Population of each kind over time' });
  species.forEach((s, i) => {
    const mid = i * ROW + ROW / 2;
    const end = Math.min(last, s.died ?? last);
    const points = [];
    for (let day = s.born; day <= end; day++) {
      const count = history[day].counts[s.id] ?? 0;
      points.push([x(day), count === 0 ? 0 : Math.max(1, Math.sqrt(count / most) * (ROW / 2 - 3))]);
    }
    if (points.length === 1) points.push([points[0][0] + 6, points[0][1]]);
    const upper = points.map(([px, h]) => `${px} ${mid - h}`);
    const lower = points.map(([px, h]) => `${px} ${mid + h}`).reverse();
    const row = svg(
      'g',
      {},
      svg('line', { class: 'grid', x1: left, x2: right, y1: mid, y2: mid }),
      svg('path', { d: `M${upper.join('L')}L${lower.join('L')}Z`, fill: colourOf(s) }),
      svg('text', { class: 'label', x: 0, y: mid + 4 }, `${s.genus} ${s.epithet}${s.died === null ? '' : ' †'}`),
      svg('rect', { x: 0, y: mid - ROW / 2, width: W, height: ROW, fill: 'transparent' }),
    );
    row.addEventListener('pointermove', (event) => {
      const day = Math.max(s.born, Math.min(end, dayAt(event, chart, left, right, last)));
      showTip(event, `${s.genus} ${s.epithet}\nDay ${day} · ${dateOf(day)}\n${history[day].counts[s.id] ?? 0} alive`);
    });
    row.addEventListener('pointerleave', hideTip);
    chart.append(row);
  });
  chart.append(svg('text', { x: left, y: H - 4 }, dateOf(0)));
  if (last > 0) chart.append(svg('text', { x: right, y: H - 4, 'text-anchor': 'end' }, dateOf(last)));
  container.replaceChildren(chart);
}
