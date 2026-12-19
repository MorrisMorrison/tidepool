// How a genome looks. Every feature is a trait, so evolution is visible.

// One hue angle per colour name in src/names.js, so "teal" looks teal.
const ANGLES = [12, 36, 50, 70, 115, 155, 180, 210, 238, 270, 305, 342];

export const colour = (genome, light = 62) =>
  `hsl(${ANGLES[Math.floor(genome.hue * ANGLES.length) % ANGLES.length]} 68% ${light}%)`;

// Draws at the origin of ctx's transform, facing along (dx, dy). Units are pool units.
export function drawCreature(ctx, genome, x, y, dx, dy, phase) {
  const { size, speed, sense, diet, shell } = genome;
  const length = 1 + size * 1.1;
  const width = length * (0.72 - diet * 0.28);
  const heading = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.lineCap = 'round';

  // Tail: longer on quick ones.
  const tail = speed * 1.5;
  ctx.strokeStyle = colour(genome, 48);
  ctx.lineWidth = 0.3 + size * 0.12;
  ctx.beginPath();
  ctx.moveTo(-length * 0.8, 0);
  ctx.quadraticCurveTo(-length - tail * 0.5, Math.sin(phase) * 0.8, -length - tail, Math.sin(phase + 1.4) * 0.9);
  ctx.stroke();

  // Body: round grazers, pointed hunters.
  ctx.fillStyle = colour(genome);
  ctx.beginPath();
  const nose = length * (1 + diet * 0.45);
  ctx.moveTo(nose, 0);
  ctx.bezierCurveTo(length * (0.9 - diet * 0.6), width, -length, width * 1.15, -length, 0);
  ctx.bezierCurveTo(-length, -width * 1.15, length * (0.9 - diet * 0.6), -width, nose, 0);
  ctx.fill();

  if (shell > 0.3) {
    ctx.strokeStyle = colour(genome, 84);
    ctx.lineWidth = shell * 0.55;
    ctx.stroke();
    if (shell > 0.6) {
      ctx.lineWidth = 0.22;
      for (const at of [-0.45, 0.05]) {
        ctx.beginPath();
        ctx.moveTo(length * at, -width * 0.75);
        ctx.quadraticCurveTo(length * (at + 0.25), 0, length * at, width * 0.75);
        ctx.stroke();
      }
    }
  }

  // Jaws.
  if (diet > 0.5) {
    ctx.strokeStyle = '#f7f1e3';
    ctx.lineWidth = 0.3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(nose * 0.85, side * width * 0.28);
      ctx.quadraticCurveTo(nose * 1.35, side * width * 0.55, nose * 1.3, side * 0.08);
      ctx.stroke();
    }
  }

  // Feelers on the watchful.
  if (sense > 11) {
    ctx.strokeStyle = colour(genome, 72);
    ctx.lineWidth = 0.18;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(length * 0.7, side * width * 0.4);
      ctx.quadraticCurveTo(length * 1.3, side * width * 1.3, length * (1 + sense / 20), side * width * 1.5);
      ctx.stroke();
    }
  }

  const eye = 0.18 + sense * 0.022;
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#fdfaf2';
    ctx.beginPath();
    ctx.arc(length * 0.45, side * width * 0.42, eye, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10222a';
    ctx.beginPath();
    ctx.arc(length * 0.45 + eye * 0.3, side * width * 0.42, eye * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function portrait(genome) {
  const canvas = document.createElement('canvas');
  const scale = window.devicePixelRatio || 1;
  canvas.width = 220 * scale;
  canvas.height = 90 * scale;
  canvas.style.width = '220px';
  canvas.style.maxWidth = '100%';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  ctx.scale(scale * 9, scale * 9);
  drawCreature(ctx, genome, 13, 5, 1, 0, 1);
  return canvas;
}
