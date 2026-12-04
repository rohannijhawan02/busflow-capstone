import { Group } from 'three';
import { createPaperCutout } from '../engine/paperCutout.js';
import { architectureDetails } from '../data/projectData.js';

const BOARD_WIDTH = 6.5;
const BOARD_HEIGHT = 3.6;
const CANVAS_WIDTH = 2048;
const CANVAS_HEIGHT = 1136;

const INK = {
  paper: '#0B2234',
  panel: '#102D40',
  inset: '#0C2638',
  border: '#365C71',
  grid: '#133044',
  white: '#F2F9FB',
  text: '#C5DDE8',
  cyan: '#73DAF0',
  amber: '#FFD079',
  coral: '#FFAC9F',
  identity: '#D1C5F7',
};

function label(ctx, value, x, y, size, color = INK.text, weight = 500) {
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function paragraph(ctx, value, x, y, width) {
  ctx.font = '500 38px Inter, system-ui, sans-serif';
  ctx.fillStyle = INK.text;
  let line = '';
  for (const word of value.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      ctx.fillText(line, x, y);
      y += 52;
      line = word;
    } else {
      line = next;
    }
  }
  ctx.fillText(line, x, y);
}

function panel(ctx, x, y, width, height, fill = INK.panel, stroke = INK.border, dashed = false) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = stroke;
  ctx.setLineDash(dashed ? [14, 9] : []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function segment(ctx, x1, y1, x2, y2, color, dashed = false) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.setLineDash(dashed ? [9, 8] : []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function arrow(ctx, x1, y1, x2, y2, color, dashed = false) {
  segment(ctx, x1, y1, x2, y2, color, dashed);
  ctx.save();
  ctx.translate(x2, y2);
  ctx.rotate(Math.atan2(y2 - y1, x2 - x1));
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-17, -9);
  ctx.lineTo(-17, 9);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function uplink(ctx, x1, x2, y, color, offline) {
  if (!offline) {
    arrow(ctx, x1, y, x2, y, color);
    return;
  }

  const middle = (x1 + x2) / 2;
  segment(ctx, x1, y, middle - 20, y, INK.coral);
  segment(ctx, middle + 20, y, x2, y, INK.border);
  segment(ctx, middle - 7, y - 8, middle + 7, y + 8, INK.coral);
  segment(ctx, middle - 7, y + 8, middle + 7, y - 8, INK.coral);
}

function drawBlueprint(ctx, width, height, title, subtitle) {
  ctx.textBaseline = 'top';
  ctx.fillStyle = INK.paper;
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  for (let x = 48; x < width - 32; x += 48) {
    ctx.moveTo(x, 32);
    ctx.lineTo(x, height - 32);
  }
  for (let y = 48; y < height - 32; y += 48) {
    ctx.moveTo(32, y);
    ctx.lineTo(width - 32, y);
  }
  ctx.strokeStyle = INK.grid;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = INK.border;
  ctx.strokeRect(32, 32, width - 64, height - 64);
  label(ctx, title, 80, 62, 76, INK.white, 750);
  label(ctx, subtitle, 84, 161, 35);
  segment(ctx, 80, 220, 1968, 220, INK.border);
}

function drawOverview(ctx, { offline, tracing }) {
  const countColor = tracing ? INK.amber : INK.cyan;
  const bridgeColor = offline ? INK.border : countColor;

  panel(ctx, 80, 250, 520, 508);
  panel(ctx, 690, 250, 730, 508);
  panel(ctx, 1510, 250, 458, 508);
  label(ctx, 'Onboard edge', 108, 279, 49, INK.white, 700);
  label(ctx, 'Central design', 718, 279, 49, INK.white, 700);
  label(ctx, 'BusFlow portals', 1538, 283, 43, INK.white, 700);
  label(ctx, 'Raspberry Pi 4/5 target', 110, 343, 30);
  label(ctx, 'NestJS · PostgreSQL', 720, 343, 30);
  label(ctx, 'Built React web app', 1540, 343, 30);

  panel(ctx, 104, 408, 472, 151, INK.inset, countColor, true);
  label(ctx, 'EDGE PRIVACY BOUNDARY', 126, 425, 25, countColor, 700);
  label(ctx, 'Raw frames stay onboard', 126, 464, 30, INK.white, 650);
  label(ctx, 'Head tracks → doorway events', 126, 509, 28);

  panel(ctx, 104, 607, 472, 115, INK.inset);
  label(ctx, 'Separate GNSS fixes', 126, 624, 35, INK.white, 650);
  label(ctx, 'HTTPS uplink · UTC fix time', 126, 673, 29);

  panel(ctx, 716, 408, 383, 151, INK.inset, bridgeColor);
  label(ctx, 'Count bridge', 736, 425, 36, INK.white, 700);
  label(ctx, 'MQTT → HTTP', 736, 477, 31);
  label(ctx, '1 Hz JSON · QoS 0', 736, 517, 28, countColor);

  panel(ctx, 716, 591, 383, 131, INK.inset);
  label(ctx, 'Custom ETA', 736, 603, 36, INK.white, 700);
  label(ctx, 'Metric map matching', 736, 650, 28);
  label(ctx, 'Dual Kalman + dwell', 736, 685, 28);

  panel(ctx, 1157, 408, 237, 314, INK.inset, INK.cyan);
  label(ctx, 'Versioned', 1178, 433, 29, INK.cyan, 650);
  label(ctx, 'snapshot', 1178, 473, 39, INK.white, 700);
  segment(ctx, 1178, 536, 1372, 536, INK.border);
  label(ctx, 'Occupancy', 1178, 556, 30, countColor);
  label(ctx, 'Position', 1178, 601, 30);
  label(ctx, 'ETA', 1178, 646, 30);

  label(ctx, 'Passenger', 1538, 432, 37, INK.white, 650);
  label(ctx, 'Driver', 1538, 504, 37, INK.white, 650);
  label(ctx, 'Authority', 1538, 576, 37, INK.white, 650);
  segment(ctx, 1538, 637, 1939, 637, INK.border);
  label(ctx, 'REST + Socket.IO', 1538, 667, 33, INK.cyan);

  uplink(ctx, 576, 716, 523, countColor, offline);
  uplink(ctx, 576, 716, 662, INK.cyan, offline);
  arrow(ctx, 1099, 523, 1157, 523, bridgeColor);
  arrow(ctx, 1099, 662, 1157, 662, INK.cyan);
  arrow(ctx, 1394, 546, 1510, 546, INK.cyan);

  panel(ctx, 80, 812, 1888, 163);
  label(ctx, 'External services', 108, 844, 42, INK.white, 700);
  label(ctx, 'Transit data and identity', 110, 903, 31);
  segment(ctx, 660, 840, 660, 947, INK.border);
  label(ctx, 'Delhi Open Transit Data', 720, 844, 39, INK.white, 700);
  label(ctx, 'Authorized GTFS-RT + static GTFS', 722, 903, 31);
  segment(ctx, 1479, 840, 1479, 947, INK.border);
  label(ctx, 'Setu identity', 1538, 844, 39, INK.white, 700);
  label(ctx, 'DigiLocker / Aadhaar eKYC', 1540, 904, 29);
  arrow(ctx, 914, 812, 914, 722, INK.cyan);
  arrow(ctx, 1738, 812, 1738, 758, INK.identity, true);
}

function drawDetail(ctx, { sections }) {
  sections.forEach(([title, copy], index) => {
    const x = index % 2 === 0 ? 80 : 1044;
    const y = index < 2 ? 250 : 622;
    panel(ctx, x, y, 924, 353);
    label(ctx, title, x + 32, y + 27, 44, INK.white, 700);
    segment(ctx, x + 32, y + 91, x + 130, y + 91, INK.cyan);
    paragraph(ctx, copy, x + 32, y + 119, 860);
  });
}

function drawStatus(ctx, { offline, tracing }, summary) {
  panel(ctx, 80, 997, 1888, 91, INK.inset);
  if (offline) {
    label(ctx, 'Simulated outage · Local counting continues. The GNSS design queues fixes for replay.',
      108, 1024, 33, INK.coral, 650);
  } else if (tracing) {
    label(ctx, 'Count JSON · entered, exited, net_delta, occupancy → count bridge → snapshot',
      108, 1024, 34, INK.amber, 650);
  } else {
    label(ctx, summary, 108, 1024, 34);
  }
}

export function createSlide08ArchitectureBoard(maxAnisotropy) {
  const state = { tier: -1, offline: false, tracing: false };
  const cutout = createPaperCutout((ctx, width, height) => {
    const detail = architectureDetails[state.tier];
    drawBlueprint(ctx, width, height, detail?.title ?? 'System architecture',
      detail?.subtitle ?? 'Three physical stages · Four logical layers');
    if (detail) drawDetail(ctx, detail);
    else drawOverview(ctx, state);
    drawStatus(ctx, state, detail?.summary ?? 'The snapshot keeps independent timestamps for occupancy, position, and ETA.');
  }, BOARD_WIDTH, BOARD_HEIGHT, {
    canvasW: CANVAS_WIDTH,
    canvasH: CANVAS_HEIGHT,
    anisotropy: maxAnisotropy,
    thickness: 0.04,
  });

  const group = new Group();
  group.add(cutout.group);

  return {
    group,
    cutout,
    setState({ tier = state.tier, offline = state.offline, tracing = state.tracing } = {}) {
      if (tier === state.tier && offline === state.offline && tracing === state.tracing) return;
      Object.assign(state, { tier, offline, tracing });
      cutout.redrawFront();
    },
    springTo: cutout.springTo,
    setHingeAngle: cutout.setHingeAngle,
    dispose() {
      cutout.dispose();
      group.removeFromParent();
    },
  };
}
