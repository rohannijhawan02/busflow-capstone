import { createPaperCutout } from '../engine/paperCutout.js';

const WIDTH = 1280;
const HEIGHT = 680;
const SCENARIOS = ['Boarding surge', 'Mixed traffic', 'Monsoon'];
const PHASES = { setup: 'Ready at A', run: 'In motion', dwell: 'Dwelling at B', arrived: 'Arrived at C' };
const STEPS = ['Overview', 'Stop dwell', 'Map match & Kalman', 'ETA provenance'];
const PROVENANCE = [
  ['live', 'Fresh route match', 'and usable pace'],
  ['degraded_live', 'Short coast or', 'weaker evidence'],
  ['schedule', 'Timetable for an', 'identified trip'],
  ['unavailable', 'No usable live or', 'timetable estimate'],
];
const INITIAL_STATE = { scenario: 0, peak: true, phase: 'setup', runToB: 3, dwellB: 2, runToC: 4, stage: 0 };
const STATE_FIELDS = Object.keys(INITIAL_STATE);

const INK = '#182b34';
const MUTED = '#485b60';
const CYAN = '#007e98';
const GRAY = '#697579';

function roundedRect(ctx, x, y, w, h, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

function text(ctx, value, x, y, size, {
  color = INK, weight = 600, align = 'left', family = 'system-ui, sans-serif',
} = {}) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function line(ctx, points, color, width, dash = []) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawFlapTotal(ctx, label, minutes, y, accent) {
  const glyphs = minutes.toFixed(1).split('');
  const digitCount = glyphs.length - 1;
  const tileW = Math.min(52, (248 - 22 - digitCount * 5) / digitCount);
  const tileH = 63;
  let x = 64;
  text(ctx, label, x, y - 17, 21, { color: accent });

  for (const glyph of glyphs) {
    const w = glyph === '.' ? 22 : tileW;
    roundedRect(ctx, x, y + 3, w, tileH, 5, '#0d1b21');
    const face = ctx.createLinearGradient(0, y, 0, y + tileH);
    face.addColorStop(0, '#364952');
    face.addColorStop(0.5, '#364952');
    face.addColorStop(0.5, '#263942');
    face.addColorStop(1, '#263942');
    roundedRect(ctx, x, y, w, tileH, 5, face);
    text(ctx, glyph, x + w / 2, y + 33, Math.min(46, tileW * 1.24), {
      color: accent, weight: 700, align: 'center', family: 'Consolas, monospace',
    });
    line(ctx, [[x, y + 31], [x + w, y + 31]], '#111f25b3', 2);
    x += w + 5;
  }
  text(ctx, 'min', 366, y + 43, 23, { color: accent, align: 'right' });
}

function drawMareyChart(ctx, state, motionTotal, dwellTotal) {
  roundedRect(ctx, 422, 130, 814, 312, 13, '#f5fbfa');
  text(ctx, 'Marey chart', 448, 162, 26, { weight: 750 });
  text(ctx, PHASES[state.phase], 1208, 162, 20, { color: CYAN, align: 'right' });

  const x0 = 535;
  const x1 = 1192;
  const yA = 345;
  const yB = 277;
  const yC = 209;
  const axisY = 363;
  const roughStep = Math.max(1, dwellTotal) / 5;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = magnitude * [1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= roughStep);
  const tickCount = Math.ceil(dwellTotal / step + 0.3);
  const timeX = (minutes) => x0 + (x1 - x0) * (minutes / (tickCount * step));

  for (let i = 0; i <= tickCount; i += 1) {
    const minutes = i * step;
    const x = timeX(minutes);
    line(ctx, [[x, 194], [x, axisY]], '#dbe7e7', 1);
    text(ctx, Number(minutes.toFixed(1)).toString(), x, 385, 17, { color: MUTED, align: 'center' });
  }
  for (const [stop, y] of [['Stop A', yA], ['Stop B', yB], ['Stop C', yC]]) {
    text(ctx, stop, 448, y, 20);
    line(ctx, [[x0, y], [x1, y]], '#c8d8da', 1);
  }
  line(ctx, [[x0, 194], [x0, axisY], [x1, axisY]], '#8d9fa1', 2);

  const a = [timeX(0), yA];
  const enterB = [timeX(state.runToB), yB];
  const leaveB = [timeX(state.runToB + state.dwellB), yB];
  const motionC = [timeX(motionTotal), yC];
  const dwellC = [timeX(dwellTotal), yC];
  const spotlightDwell = state.stage === 1 || state.phase === 'dwell';

  ctx.save();
  ctx.lineJoin = 'round';
  if (spotlightDwell && state.dwellB > 0) line(ctx, [enterB, leaveB], '#b0e9ef', 19);
  line(ctx, [a, enterB, leaveB, dwellC], CYAN, 6);
  line(ctx, [a, enterB, motionC], GRAY, 4, [8, 7]);
  if (state.dwellB > 0) dot(ctx, ...motionC, 5, GRAY);
  line(ctx, [enterB, leaveB], '#00a9c4', 7);
  if (state.phase === 'arrived') dot(ctx, ...dwellC, 11, '#b0e9ef');
  for (const point of [a, enterB, leaveB, dwellC]) dot(ctx, ...point, 5, CYAN);
  ctx.restore();

  line(ctx, [[448, 418], [479, 418]], GRAY, 4, [8, 5]);
  text(ctx, 'Motion-only baseline', 491, 418, 19, { color: MUTED });
  line(ctx, [[727, 418], [758, 418]], CYAN, 5);
  text(ctx, 'Dwell-aware', 770, 418, 19, { color: CYAN });
  text(ctx, 'Elapsed minutes', 1208, 418, 19, { color: MUTED, align: 'right' });
}

function drawDetail(ctx, state) {
  const stepX = 44;
  const stepW = 289;
  const gap = 12;
  for (const [index, title] of STEPS.entries()) {
    const x = stepX + index * (stepW + gap);
    const active = index === state.stage;
    roundedRect(ctx, x, 460, stepW, 49, 9, active ? CYAN : '#eae1cc');
    text(ctx, title, x + stepW / 2, 485, 21, {
      color: active ? '#ffffff' : MUTED, align: 'center', weight: 700,
    });
  }
  roundedRect(ctx, 44, 521, 1192, 117, 10, '#fffaf0');
  ctx.fillStyle = CYAN;
  ctx.fillRect(62, 539, 4, 81);

  switch (state.stage) {
    case 0:
      text(ctx, 'Two ways to read the same trip from Stop A to Stop C', 86, 554, 25, { weight: 750 });
      text(ctx, 'Motion-only adds the two running times. Dwell-aware also adds the time spent at Stop B.', 86, 592, 22);
      break;
    case 1: {
      const { runToB, dwellB, runToC } = state;
      const total = runToB + dwellB + runToC;
      const equation = `${runToB.toFixed(1)} min run A→B + ${dwellB.toFixed(1)} min dwell at B + ${runToC.toFixed(1)} min run B→C = ${total.toFixed(1)} min`;
      text(ctx, equation, 86, 545, 25, { weight: 750 });
      text(ctx, 'Confirm arrival within 25 m and the route window with consecutive low-speed fixes.', 86, 579, 22);
      text(ctx, 'Departure uses forward progress beyond 40 m or a corroborated moving hint.', 86, 611, 22);
      break;
    }
    case 2:
      text(ctx, 'Algorithm 3 matches GPS fixes to the directed route.', 86, 545, 25, { weight: 750 });
      text(ctx, 'Time-domain Kalman tracks [s, v], along-route distance and speed.', 86, 579, 22);
      text(ctx, 'Spatial pace Kalman updates link pace in s/m. The traffic residual decays downstream.', 86, 611, 22);
      break;
    case 3:
      for (const [index, [mode, firstLine, secondLine]] of PROVENANCE.entries()) {
        const x = 86 + index * 283;
        text(ctx, mode, x, 543, 23, { color: CYAN, weight: 700, family: 'Consolas, monospace' });
        text(ctx, firstLine, x, 568, 21);
        text(ctx, secondLine, x, 592, 21);
      }
      text(ctx, 'Field arrival error remains unmeasured.', 86, 620, 20, { color: MUTED, weight: 700 });
      break;
  }
}

function drawBoard(ctx, width, height, state) {
  const motionTotal = state.runToB + state.runToC;
  const dwellTotal = motionTotal + state.dwellB;
  ctx.scale(width / WIDTH, height / HEIGHT);
  ctx.fillStyle = '#d9c49e';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  roundedRect(ctx, 12, 12, WIDTH - 24, HEIGHT - 24, 18, '#f8f1e0');
  for (const [x, y] of [[25, 25], [1255, 25], [25, 655], [1255, 655]]) {
    dot(ctx, x, y, 5, '#a99777');
    line(ctx, [[x - 2, y + 2], [x + 2, y - 2]], '#f8ecd0', 1);
  }

  text(ctx, 'Stop-to-stop ETA', 44, 60, 44, { weight: 800 });
  text(ctx, `${SCENARIOS[state.scenario]}  ·  ${state.peak ? 'Peak' : 'Off-peak'}`, 46, 104, 26, { color: MUTED });
  roundedRect(ctx, 968, 39, 268, 49, 10, '#eae1cc');
  text(ctx, 'Illustrative timings', 1102, 64, 23, { align: 'center', weight: 700 });

  roundedRect(ctx, 44, 130, 362, 312, 13, '#182b34');
  text(ctx, 'A → C TRAVEL TIME', 64, 161, 21, { color: '#edf3ef', weight: 750 });
  drawFlapTotal(ctx, 'Motion-only', motionTotal, 216, '#e1e9e9');
  line(ctx, [[64, 298], [386, 298]], '#40525a', 1);
  drawFlapTotal(ctx, 'Dwell-aware', dwellTotal, 337, '#8aebf3');
  drawMareyChart(ctx, state, motionTotal, dwellTotal);
  drawDetail(ctx, state);
}

export function createSlide12Board(maxAnisotropy) {
  let state = INITIAL_STATE;
  const cutout = createPaperCutout((ctx, w, h) => drawBoard(ctx, w, h, state), 6.4, 3.4, {
    canvasW: WIDTH * 2,
    canvasH: HEIGHT * 2,
    anisotropy: maxAnisotropy,
  });

  return {
    group: cutout.group,
    cutout,
    setState(next) {
      if (!state || STATE_FIELDS.every((field) => state[field] === next[field])) return;
      state = { ...next };
      cutout.redrawFront();
    },
    dispose() {
      state = null;
      cutout.dispose();
    },
  };
}
