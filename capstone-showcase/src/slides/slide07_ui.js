import { createPaperCutout } from '../engine/paperCutout.js';

const canvasW = 2048;
const canvasH = 1120;
const xStart = 66;
const tableY = 218;
const tableEnd = 830;
const headingH = 93;
const rowH = (tableEnd - tableY - headingH) / 5;
const columns = [66, 442, 823, 1204, 1585, 1982];
const cyan = '#08788e';
const ink = '#18282a';
const sans = 'Inter, Arial, sans-serif';
const mono = '"JetBrains Mono", Consolas, monospace';

const rows = [
  {
    cells: ['Bus retrofit', 'Door hardware', 'Sensor or uplink', 'GPS only', 'Pi + RGB camera'],
    proof: 'The offline ARM64 bundle targets Raspberry Pi 4/5 and a commodity RGB camera.',
    source: 'Report §5 · Raspberry Pi runbook',
  },
  {
    cells: ['Crowding / occlusion', 'Side-by-side risk', 'Setup dependent', 'No count', '6 of 6 on one clip'],
    proof: 'The locked v6 detector and gate matched six reviewed boardings in video5, including a red-dupatta case.',
    source: 'Report §5 · Event crossing validation',
  },
  {
    cells: ['Dwell-aware ETA', 'Outside scope', 'Outside scope', 'Model dependent', 'Run + dwell design'],
    proof: 'Two Kalman filters separate run and dwell. Initial spatial correlation length is 800 m. Field error is unmeasured.',
    source: 'Report §5 · Algorithm 3 · Achar et al. (2020)',
  },
  {
    cells: ['External services', 'Sensor specific', 'Cloud may stream', 'API dependent', 'Onboard video'],
    proof: 'Video processing stays onboard. The ETA design uses no paid directions calls. The UI uses CARTO / OSM tiles.',
    source: 'Report §4 · Data handoff and privacy',
  },
  {
    cells: ['Three-role access', 'Sensor output', 'Counter output', 'Position output', 'Three built portals'],
    proof: 'All three portals built. The BusSnapshot v2 design assigns occupancy and location independent timestamps.',
    source: 'Report §4–5 · Role interfaces and build',
  },
];

function drawMatrix(ctx, w, h, rc, selected, showBridge, visibleRows) {
  ctx.fillStyle = '#f2f7f2';
  ctx.fillRect(0, 0, w, h);
  rc.rectangle(32, 32, w - 64, h - 64, { seed: 29, stroke: ink, strokeWidth: 4, roughness: 0.45 });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = cyan;
  ctx.font = `700 30px ${mono}`;
  ctx.fillText('LITERATURE SURVEY  /  STOP 02', xStart, 94);
  ctx.fillStyle = ink;
  ctx.font = `800 72px ${sans}`;
  ctx.fillText('Where BusFlow closes the gap', xStart, 181);

  ctx.fillStyle = '#deebe7';
  ctx.fillRect(xStart, tableY, columns.at(-1) - xStart, headingH);
  ctx.fillStyle = showBridge ? '#bce8e2' : '#deebe7';
  ctx.fillRect(columns[4], tableY, columns[5] - columns[4], tableEnd - tableY);
  if (selected >= 0) {
    const y = tableY + headingH + rowH * selected;
    ctx.fillStyle = 'rgba(244, 196, 48, .32)';
    ctx.fillRect(xStart, y, columns.at(-1) - xStart, rowH);
    rc.rectangle(xStart, y, columns.at(-1) - xStart, rowH, {
      seed: 71, stroke: cyan, roughness: 0.3, strokeWidth: 4,
    });
  }
  ctx.strokeStyle = '#93aaa3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  columns.forEach((x) => { ctx.moveTo(x, tableY); ctx.lineTo(x, tableEnd); });
  ctx.moveTo(xStart, tableY);
  ctx.lineTo(columns.at(-1), tableY);
  for (let i = 0; i <= rows.length; i += 1) {
    const y = tableY + headingH + i * rowH;
    ctx.moveTo(xStart, y);
    ctx.lineTo(columns.at(-1), y);
  }
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  ctx.font = `750 33px ${sans}`;
  ['Criterion', 'IR / RFID / Pressure', 'LiDAR / Cloud CV', 'GPS / Car maps', 'BusFlow'].forEach((head, i) => {
    ctx.fillText(head, columns[i] + 21, tableY + headingH / 2, columns[i + 1] - columns[i] - 42);
  });
  rows.slice(0, visibleRows).forEach(({ cells }, r) => {
    const y = tableY + headingH + rowH * (r + 0.5);
    cells.forEach((cell, c) => {
      ctx.fillStyle = c === 4 && showBridge ? '#075966' : ink;
      ctx.font = `${c === 0 || c === 4 ? 750 : 500} 34px ${sans}`;
      ctx.fillText(c === 4 && !showBridge ? '—' : cell, columns[c] + 21, y,
        columns[c + 1] - columns[c] - 42);
    });
  });

  const row = rows[selected];
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = cyan;
  ctx.font = `700 27px ${mono}`;
  ctx.fillText(row?.source ?? 'READ THE MATRIX', xStart, 910);
  ctx.fillStyle = ink;
  ctx.font = `600 35px ${sans}`;
  const proof = row?.proof ?? 'Use the right arrow to walk through the five research gaps.';
  let line = '';
  let y = 975;
  for (const word of proof.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > columns.at(-1) - xStart) {
      ctx.fillText(line, xStart, y);
      y += 48;
      line = word;
    } else {
      line = candidate;
    }
  }
  ctx.fillText(line, xStart, y);
}

export function createSlide07GapMatrix(maxAnisotropy) {
  let selected = -1;
  let showBridge = true;
  let visibleRows = 0;
  const cutout = createPaperCutout(
    (ctx, w, h, rc) => drawMatrix(ctx, w, h, rc, selected, showBridge, visibleRows),
    5.3, 5.3 * canvasH / canvasW,
    { thickness: 0.034, canvasW, canvasH, anisotropy: maxAnisotropy },
  );
  cutout.group.position.set(5.55, 0.44, -1.6);
  cutout.group.rotation.y = -0.12;
  cutout.getCriterionAtHit = ({ uv, face } = {}) => {
    if (!uv || face?.materialIndex !== 4) return null;
    const x = uv.x * canvasW;
    const y = (1 - uv.y) * canvasH;
    const index = Math.floor((y - tableY - headingH) / rowH);
    return x >= xStart && x <= columns.at(-1) && rows[index] ? index : null;
  };

  return {
    group: cutout.group,
    cutout,
    setCriterion(index) {
      if (index === selected) return;
      selected = index;
      cutout.redrawFront();
    },
    setVisibleRows(count) {
      if (count === visibleRows) return;
      visibleRows = count;
      cutout.redrawFront();
    },
    toggleBridge() {
      showBridge = !showBridge;
      cutout.redrawFront();
      return showBridge;
    },
    springTo: cutout.springTo,
    setHingeAngle: cutout.setHingeAngle,
    dispose: cutout.dispose,
  };
}
