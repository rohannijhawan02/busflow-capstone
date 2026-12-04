import {
  BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
} from 'three';
import { projectData } from '../data/projectData.js';
import { createPaperCutout } from '../engine/paperCutout.js';
import { ETA_RUN_SECONDS, etaExample, sampleEtaExample } from './slide12_examples.js';

const { visionBenchmarks, etaBenchmarks } = projectData;
const { video5Crossing: crossing, throughputAndTests: host } = visionBenchmarks;
const literature = Object.fromEntries(etaBenchmarks.literatureComparison
  .filter(({ id }) => id)
  .map(({ id, valueSec }) => [id, valueSec]));

const BOARD_WIDTH = 3.65;
const BOARD_HEIGHT = 2.75;
const WIDTH = 1022;
const HEIGHT = 770;
const LEFT = 36;
const RIGHT = WIDTH - LEFT;
const PANEL_WIDTH = (RIGHT - LEFT - 20) / 2;
const SECOND_PANEL = RIGHT - PANEL_WIDTH;

const INK = '#182f3f';
const MUTED = '#4a5b61';
const PAPER = '#faf4e8';
const PANEL = '#fffaf1';
const LIGHT = '#fdf6e9';
const LIGHT_MUTED = '#dce9e7';
const BASELINE = '#78858a';
const PLOT = { left: 408, right: 934, top: 653, bottom: 706, steps: 72 };
const PLOT_EXAMPLE = etaExample(0, true);

function text(ctx, value, x, y, size, { color = INK, weight = 600, align = 'left' } = {}) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function box(ctx, x, y, width, height, fill, border) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 9);
  ctx.fillStyle = fill;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawFrame(ctx, rc, title, detail, accent) {
  ctx.fillStyle = '#d1b88e';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  box(ctx, 10, 10, WIDTH - 20, HEIGHT - 20, PAPER);
  rc.rectangle(20, 20, WIDTH - 40, HEIGHT - 40, {
    seed: 14, stroke: '#ae9973', strokeWidth: 1.5, roughness: 0.65,
  });
  box(ctx, LEFT, 35, RIGHT - LEFT, 104, INK);
  rc.line(56, 57, 56, 117, {
    seed: 26, stroke: accent, strokeWidth: 5, roughness: 0.7,
  });
  text(ctx, title, 76, 73, 52, { color: LIGHT, weight: 800 });
  text(ctx, detail, 78, 116, 24, { color: LIGHT_MUTED });
}

function drawPair(ctx, x, title, details, rows, { max, axisEnd, accent, digits, unit = '' }) {
  const start = x + 25;
  const end = x + PANEL_WIDTH - 25;
  const barWidth = end - start;
  box(ctx, x, 157, PANEL_WIDTH, 293, PANEL, '#d9cfbc');
  text(ctx, title, start, 190, 32, { weight: 780 });
  details.forEach((detail, index) => text(ctx, detail, start, 225 + index * 26, 23, { color: MUTED }));

  rows.forEach(([method, value], index) => {
    const y = 291 + index * 74;
    const color = index === 0 ? BASELINE : accent;
    text(ctx, method, start, y, 28, { weight: 700 });
    text(ctx, `${value.toFixed(digits)}${unit}`, end, y, 35, { weight: 800, align: 'right' });
    ctx.fillStyle = '#eae4d7';
    ctx.fillRect(start, y + 25, barWidth, 13);
    ctx.fillStyle = color;
    ctx.fillRect(start, y + 25, barWidth * value / max, 13);
  });

  text(ctx, '0', start, 424, 22, { color: MUTED });
  text(ctx, axisEnd, end, 424, 22, { color: MUTED, align: 'right' });
}

function drawFooter(ctx, title) {
  box(ctx, LEFT, 519, RIGHT - LEFT, 214, INK);
  text(ctx, title, 62, 561, 31, { color: LIGHT, weight: 800 });
}

function visionScores(results) {
  const v6 = results.find(({ model }) => model === 'v6 (Pilot)');
  const v7 = results.find(({ model }) => model === 'v7 (Research)');
  return [['v6', v6.mAP50], ['v7', v7.mAP50]];
}

function drawVision(ctx, rc) {
  drawFrame(ctx, rc, 'Vision', 'Head detection mAP50 and doorway replay · Report Table 9', '#83d6c3');

  const chart = { max: 1, axisEnd: '1.0', accent: '#177365', digits: 4 };
  drawPair(ctx, LEFT, 'Public test set', ['216 images · 640 px'], visionScores(visionBenchmarks.public216_640px), chart);
  drawPair(ctx, SECOND_PANEL, 'SCUT-HEAD Part B', ['500 images · 416 px'], visionScores(visionBenchmarks.partB500_416px), chart);
  text(ctx, `Public train and test sets share ${visionBenchmarks.publicSharedSourceGroups} source-video groups.`, LEFT, 483, 25, { color: MUTED, weight: 700 });

  drawFooter(ctx, 'Doorway replay · one reference clip');
  text(ctx, `Manual review, v6 PyTorch and v6 ONNX each found ${crossing.finalV6OnnxIn} IN`, 62, 605, 26, { color: LIGHT });
  text(ctx, `${crossing.emptyControlEvents} events on empty control`, 62, 648, 27, { color: '#ace8d8', weight: 750 });
  text(ctx, `${crossing.reversedControlOut} OUT on reversed clip`, 537, 648, 27, { color: '#ace8d8', weight: 750 });
  text(ctx, 'Reference clip informed training corrections. Cohort accuracy unmeasured.', 62, 698, 23, { color: LIGHT_MUTED });
}

function drawThroughput(ctx, x, label, rate) {
  box(ctx, x, 157, PANEL_WIDTH, 173, PANEL, '#d9cfbc');
  text(ctx, label, x + 25, 199, 30, { weight: 700 });
  text(ctx, `${rate} FPS`, x + 25, 269, 60, { weight: 800, color: '#8f4f16' });
}

function drawHostAndPi(ctx, rc) {
  drawFrame(ctx, rc, 'Host & Pi', 'Packaged v6 ONNX replay · Windows i7-12700H', '#f1bd72');
  drawThroughput(ctx, LEFT, 'Processing throughput', host.onnxProcessingFps.toFixed(2));
  drawThroughput(ctx, SECOND_PANEL, 'End-to-end throughput', host.onnxEndToEndFps.toFixed(2));

  box(ctx, LEFT, 350, PANEL_WIDTH, 151, PANEL, '#d9cfbc');
  text(ctx, 'Automated edge tests', LEFT + 25, 387, 29, { weight: 750 });
  text(ctx, `${host.pytestPassed}/${host.pytestTotal} passed`, LEFT + 25, 431, 37, { weight: 800 });
  text(ctx, `${host.pytestDurationSec} s total`, LEFT + 25, 474, 24, { color: MUTED });

  box(ctx, SECOND_PANEL, 350, PANEL_WIDTH, 151, PANEL, '#d9cfbc');
  text(ctx, 'Offline Pi package', SECOND_PANEL + 25, 387, 29, { weight: 750 });
  text(ctx, `${host.piArm64Wheels} ARM64 wheels`, SECOND_PANEL + 25, 431, 37, { weight: 800 });
  text(ctx, 'SHA-256 manifest verified', SECOND_PANEL + 25, 474, 24, { color: MUTED });

  drawFooter(ctx, 'Unmeasured in the field');
  text(ctx, 'Sustained mounted Pi FPS and thermals', 62, 619, 35, { color: LIGHT, weight: 750 });
  text(ctx, 'Camera-to-UI latency', 62, 679, 35, { color: LIGHT, weight: 750 });
}

function drawEta(ctx, rc) {
  drawFrame(ctx, rc, 'ETA benchmarks', 'Published mean absolute error (MAE) · Report Table 12', '#a9c9fa');

  const chart = { accent: '#4968a2', digits: 2 };
  drawPair(ctx, LEFT, 'Delhi Route 1', ['Paliwal & Biyani (2019)'],
    [['LSTM', literature['delhi-lstm']], ['Masked CNN', literature['delhi-masked-cnn']]], {
    ...chart, max: 40, axisEnd: '40 s', unit: ' s',
  });
  drawPair(ctx, SECOND_PANEL, 'Copenhagen 4A', ['Petersen et al. (2019)', '15 min forecast horizon'],
    [['LSTM', literature['copenhagen-lstm'] / 60], ['ConvLSTM', literature['copenhagen-convlstm'] / 60]],
    { ...chart, max: 3, axisEnd: '3 min', unit: ' min' });
  text(ctx, 'Compare methods within each study only.', LEFT, 483, 25, { color: MUTED, weight: 700 });

  drawFooter(ctx, 'BusFlow stop-arrival error');
  text(ctx, 'Field MAE and RMSE unmeasured', 62, 605, 35, { color: LIGHT, weight: 800 });
  text(ctx, 'Illustrative corridor', 62, 662, 25, { color: LIGHT, weight: 750 });
  text(ctx, 'Running time + stop dwell', 62, 702, 22, { color: LIGHT_MUTED });
  ['C', 'B', 'A'].forEach((stop, i) => {
    const y = PLOT.top + i * (PLOT.bottom - PLOT.top) / 2;
    ctx.fillStyle = '#596b74';
    ctx.fillRect(PLOT.left, y, PLOT.right - PLOT.left, 1);
    text(ctx, stop, PLOT.right + 11, y, 17, { color: LIGHT_MUTED });
  });
}

function plotPoint(progress) {
  const { actualProgress } = sampleEtaExample(progress * ETA_RUN_SECONDS, PLOT_EXAMPLE);
  return {
    x: ((PLOT.left + (PLOT.right - PLOT.left) * progress) / WIDTH - 0.5) * BOARD_WIDTH,
    y: (0.5 - (PLOT.bottom - (PLOT.bottom - PLOT.top) * actualProgress) / HEIGHT) * BOARD_HEIGHT,
  };
}

function mountPlotter(board) {
  const coordinates = [];
  for (let i = 0; i < PLOT.steps; i++) {
    const a = plotPoint(i / PLOT.steps);
    const b = plotPoint((i + 1) / PLOT.steps);
    const lowA = [a.x, a.y - 0.006, 0.023];
    const highA = [a.x, a.y + 0.006, 0.023];
    const lowB = [b.x, b.y - 0.006, 0.023];
    const highB = [b.x, b.y + 0.006, 0.023];
    coordinates.push(...lowA, ...lowB, ...highB, ...lowA, ...highB, ...highA);
  }
  const traceGeometry = new BufferGeometry();
  traceGeometry.setAttribute('position', new Float32BufferAttribute(coordinates, 3));
  const ink = new MeshBasicMaterial({ color: '#82e7db' });
  const brass = new MeshBasicMaterial({ color: '#e2b977' });
  const trace = new Mesh(traceGeometry, ink);
  trace.name = 'Illustrative ETA trace';
  const stylus = new Group();
  stylus.name = 'Plotter stylus';
  const nib = new Mesh(new CylinderGeometry(0.015, 0.003, 0.064, 8), ink);
  nib.position.y = 0.032;
  const carriage = new Mesh(new BoxGeometry(0.052, 0.036, 0.042), brass);
  carriage.position.y = 0.065;
  stylus.add(nib, carriage);
  board.add(trace, stylus);
  let previousProgress = -1;

  function update(progress) {
    if (progress === previousProgress) return;
    previousProgress = progress;
    traceGeometry.setDrawRange(0, Math.floor(progress * PLOT.steps) * 6);
    const point = plotPoint(progress);
    stylus.position.set(point.x, point.y, 0.051);
  }

  update(0);
  return {
    update,
    dispose() {
      board.remove(trace, stylus);
      traceGeometry.dispose();
      nib.geometry.dispose();
      carriage.geometry.dispose();
      ink.dispose();
      brass.dispose();
    },
  };
}

export function createSlide14Boards(maxAnisotropy = 1) {
  const cutouts = [
    ['slide14VisionBoard', drawVision],
    ['slide14HostAndPiBoard', drawHostAndPi],
    ['slide14EtaBoard', drawEta],
  ].map(([name, draw]) => {
    const cutout = createPaperCutout((ctx, w, h, rc) => {
      ctx.scale(w / WIDTH, h / HEIGHT);
      draw(ctx, rc);
    }, BOARD_WIDTH, BOARD_HEIGHT, {
      canvasW: WIDTH * 2,
      canvasH: HEIGHT * 2,
      anisotropy: maxAnisotropy,
    });
    cutout.group.name = name;
    return cutout;
  });

  const plotter = mountPlotter(cutouts[2].mesh);
  let disposed = false;
  return {
    cards: cutouts.map(({ group, mesh }) => ({ group, mesh })),
    updatePlotter: plotter.update,
    dispose() {
      if (disposed) return;
      disposed = true;
      plotter.dispose();
      for (const cutout of cutouts) cutout.dispose();
    },
  };
}
