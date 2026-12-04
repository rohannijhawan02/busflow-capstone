import { Group } from 'three';
import { createPaperCutout } from '../engine/paperCutout.js';

const WIDTH = 1024;
const HEIGHT = 726;
const SCALE = 2;

const INK = {
  paper: '#0B2234',
  panel: '#102D40',
  band: '#143447',
  border: '#3A6074',
  white: '#F3FAFC',
  text: '#CEE3EC',
  cyan: '#79E3F4',
  amber: '#FFD28B',
};

const SCENARIOS = ['Normal crossing', 'Scarf occlusion', 'Child and crowd'];
const METRICS = [
  ['entered', 'Entered'],
  ['exited', 'Exited'],
  ['occupancy', 'Occupancy'],
];
const EMPTY_COUNTS = { entered: 0, exited: 0, occupancy: 0 };

function label(ctx, value, x, y, size, color, weight = 600, maxWidth) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  if (maxWidth === undefined) ctx.fillText(value, x, y);
  else ctx.fillText(value, x, y, maxWidth);
}

function panel(ctx, x, y, width, height, fill, stroke, lineWidth = 1) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.strokeRect(x, y, width, height);
}

function drawTrack(ctx, x, title, counts, active, accent) {
  const headingColor = active ? accent : INK.text;
  panel(ctx, x, 178, 462, 269, active ? INK.band : INK.panel,
    active ? accent : INK.border, active ? 3 : 1);
  label(ctx, title, x + 24, 198, 39, headingColor, 750);

  ctx.fillStyle = INK.border;
  ctx.fillRect(x + 24, 262, 414, 1);
  ctx.textAlign = 'center';
  METRICS.forEach(([key, name], index) => {
    const center = x + 93 + index * 138;
    label(ctx, String(counts[key]), center, 273, 100, INK.white, 750, 126);
    label(ctx, name, center, 395, 26, INK.text, 650);
  });
  ctx.textAlign = 'left';
}

function drawStatus(ctx, { paused, complete, status }) {
  panel(ctx, 42, 622, 940, 76, INK.band, INK.border);
  label(ctx, complete ? 'Finished' : paused ? 'Paused' : 'Playing', 64, 642, 28, INK.white, 700);
  ctx.fillStyle = INK.border;
  ctx.fillRect(184, 641, 1, 38);

  const message = status || 'Waiting for a crossing';
  ctx.font = '600 28px system-ui, sans-serif';
  const maxWidth = 746;
  if (ctx.measureText(message).width <= maxWidth) {
    label(ctx, message, 208, 642, 28, INK.text);
    return;
  }

  const words = message.trim().split(/\s+/);
  let line = words.shift();
  while (words.length && ctx.measureText(`${line} ${words[0]}`).width <= maxWidth) {
    line += ` ${words.shift()}`;
  }
  label(ctx, line, 208, words.length ? 628 : 642, 28, INK.text, 600, maxWidth);
  if (words.length) label(ctx, words.join(' '), 208, 659, 28, INK.text, 600, maxWidth);
}

function drawBoard(ctx, state) {
  ctx.scale(SCALE, SCALE);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  panel(ctx, 0, 0, WIDTH, HEIGHT, INK.paper, INK.paper);
  ctx.strokeStyle = INK.border;
  ctx.strokeRect(16, 16, WIDTH - 32, HEIGHT - 32);

  label(ctx, 'Illustrative simulation', 42, 32, 34, INK.cyan, 750);
  ctx.textAlign = 'right';
  label(ctx, `Research density ${state.density ? 'on' : 'off'}`, 978, 36, 28,
    state.density ? INK.cyan : INK.text);
  ctx.textAlign = 'left';
  label(ctx, SCENARIOS[state.scenario], 42, 85, 65, INK.white, 750);

  drawTrack(ctx, 42, 'Baseline tracks', state.counts.baseline, state.baseline, INK.amber);
  drawTrack(ctx, 520, 'Tuned tracks', state.counts.pilot, !state.baseline, INK.cyan);

  label(ctx, 'Observed origin → finite doorway crossing', 42, 473, 35, INK.white, 700);
  label(ctx, '→ two opposite-side observations', 42, 518, 35, INK.white, 700);
  label(ctx, 'Pi pilot uses discrete tracks. Density alone yields no signed event.', 42, 575, 28, INK.text);
  drawStatus(ctx, state);
}

export function createSlide11Board(maxAnisotropy) {
  let state = {
    scenario: 0,
    baseline: false,
    paused: false,
    complete: false,
    density: false,
    counts: { baseline: EMPTY_COUNTS, pilot: EMPTY_COUNTS },
    status: '',
  };
  let disposed = false;
  const cutout = createPaperCutout((ctx) => drawBoard(ctx, state), 3.5, 2.48, {
    canvasW: WIDTH * SCALE,
    canvasH: HEIGHT * SCALE,
    anisotropy: maxAnisotropy,
    thickness: 0.04,
  });
  const group = new Group();
  group.add(cutout.group);

  return {
    group,
    cutout,
    setState({ scenario, baseline, paused, complete, density, counts, status }) {
      if (disposed) return;
      const countsMatch = METRICS.every(([key]) => counts.baseline[key] === state.counts.baseline[key]
        && counts.pilot[key] === state.counts.pilot[key]);
      if (scenario === state.scenario && baseline === state.baseline && paused === state.paused && complete === state.complete
        && density === state.density && status === state.status && countsMatch) return;

      state = {
        scenario,
        baseline,
        paused,
        complete,
        density,
        counts: { baseline: { ...counts.baseline }, pilot: { ...counts.pilot } },
        status,
      };
      cutout.redrawFront();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cutout.dispose();
      group.removeFromParent();
    },
  };
}
