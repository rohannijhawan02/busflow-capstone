import { Group } from 'three';
import { projectData } from '../data/projectData.js';
import { createPaperCutout } from '../engine/paperCutout.js';

const PRINT_WIDTH = 1024;
const PRINT_HEIGHT = 568;
const PRINT_SCALE = 2;

const INK = {
  paper: '#0B2234',
  grid: '#133044',
  panel: '#102D40',
  border: '#365C71',
  white: '#F2F9FB',
  text: '#C5DDE8',
  cyan: '#73DAF0',
  amber: '#FFD079',
};

const TIER_PRINTS = [
  { title: 'Edge Vision', status: 'Built doorway counter', accent: INK.cyan, summary: 'Onboard head tracking and directional counts' },
  { title: 'Route ETA', status: 'Documented ETA design', accent: INK.amber, summary: 'Route matching, dual Kalman filters, and dwell' },
  { title: 'Core Sync', status: 'Documented backend design', accent: INK.amber, summary: 'Versioned snapshots and separate freshness clocks' },
  { title: 'Portals', status: 'Built role views', accent: INK.cyan, summary: 'One web app for all three roles' },
];

function textStyle(ctx, size, color, weight) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
}

function label(ctx, value, x, y, size, color = INK.text, weight = 500) {
  textStyle(ctx, size, color, weight);
  ctx.fillText(value, x, y);
}

function paragraph(ctx, value, x, y, width, size, lineHeight, color = INK.text, weight = 500) {
  textStyle(ctx, size, color, weight);
  let line = '';
  for (const word of value.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = word;
    } else {
      line = next;
    }
  }
  ctx.fillText(line, x, y);
  return y + lineHeight;
}

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = INK.panel;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = INK.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);
}

function drawBlueprint(ctx, width, height) {
  ctx.scale(PRINT_SCALE, PRINT_SCALE);
  ctx.textBaseline = 'top';
  ctx.fillStyle = INK.paper;
  ctx.fillRect(0, 0, width, height);

  ctx.beginPath();
  for (let x = 20; x < width; x += 24) {
    ctx.moveTo(x, 20);
    ctx.lineTo(x, height - 20);
  }
  for (let y = 20; y < height; y += 24) {
    ctx.moveTo(20, y);
    ctx.lineTo(width - 20, y);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK.grid;
  ctx.stroke();
  ctx.strokeStyle = INK.border;
  ctx.strokeRect(20, 20, width - 40, height - 40);
}

function statusBadge(ctx, { status, accent }, x, y, alignRight = false) {
  textStyle(ctx, 15, accent, 700);
  const width = Math.ceil(ctx.measureText(status).width) + 24;
  const left = alignRight ? x - width : x;
  ctx.fillStyle = INK.paper;
  ctx.fillRect(left, y, width, 30);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.strokeRect(left, y, width, 30);
  label(ctx, status, left + 12, y + 6, 15, accent, 700);
}

function drawOverview(ctx, tiers) {
  tiers.forEach((tier, index) => {
    const x = index % 2 === 0 ? 44 : 522;
    const y = index < 2 ? 146 : 317;
    panel(ctx, x, y, 458, 156);
    ctx.fillStyle = tier.accent;
    ctx.fillRect(x, y, 4, 156);
    label(ctx, tier.title, x + 22, y + 15, 31, INK.white, 750);
    statusBadge(ctx, tier, x + 23, y + 56);
    paragraph(ctx, tier.summary, x + 23, y + 99, 410, 22, 26);
  });
}

function drawDetail(ctx, tier) {
  panel(ctx, 44, 146, 520, 144);
  label(ctx, 'Techniques & tooling', 64, 163, 17, INK.cyan, 700);
  paragraph(ctx, tier.chosen, 64, 198, 480, 24, 30, INK.white, 660);

  panel(ctx, 44, 306, 520, 167);
  label(ctx, 'Why this approach', 64, 323, 17, INK.cyan, 700);
  paragraph(ctx, tier.why, 64, 357, 480, 21, 27);

  panel(ctx, 582, 146, 398, 107);
  label(ctx, 'Alternatives considered', 602, 163, 17, INK.cyan, 700);
  paragraph(ctx, tier.rejected, 602, 195, 358, 20, 24);

  panel(ctx, 582, 269, 398, 204);
  label(ctx, 'Technical details', 602, 286, 17, INK.cyan, 700);
  let y = 319;
  for (const spec of tier.specs) {
    ctx.fillStyle = INK.cyan;
    ctx.fillRect(603, y + 8, 4, 4);
    y = paragraph(ctx, spec, 617, y, 343, 18, 22) + 6;
  }
}

function drawIndex(ctx, tiers, selectedTier) {
  const titles = ['Overview', ...tiers.map(({ title }, index) => `${index + 1}  ${title}`)];
  titles.forEach((title, index) => {
    const x = 44 + index * 188;
    const selected = index === selectedTier + 1;
    ctx.fillStyle = selected ? INK.cyan : INK.border;
    ctx.fillRect(x, 500, 184, selected ? 3 : 1);
    label(ctx, title, x + 8, 514, 17, selected ? INK.white : INK.text, selected ? 750 : 500);
  });
}

function drawQuickDecision(ctx, tier) {
  panel(ctx, 44, 146, 936, 141);
  label(ctx, 'Selected approach', 67, 161, 27, tier.accent, 700);
  paragraph(ctx, tier.chosen, 67, 203, 886, 33, 39, INK.white, 660);
  panel(ctx, 44, 304, 936, 195);
  label(ctx, 'Why this approach', 67, 321, 27, tier.accent, 700);
  paragraph(ctx, tier.why, 67, 368, 886, 31, 37);
  label(ctx, 'Right arrow opens the full decision boards', 48, 519, 20);
}

export function createSlide09DecisionBoard(maxAnisotropy) {
  const tiers = TIER_PRINTS.map((print, index) => {
    const tier = projectData.architectureTiers[index];
    return { ...tier, ...print, status: tier.statusLabel || tier.status || print.status };
  });
  let selectedTier = -1;
  let quickDecision = false;
  let disposed = false;
  const cutout = createPaperCutout((ctx) => {
    const tier = tiers[selectedTier];
    drawBlueprint(ctx, PRINT_WIDTH, PRINT_HEIGHT);
    label(ctx, 'TECHNIQUES & TOOLS', 46, 36, 16, INK.cyan, 750);
    label(ctx, tier?.title ?? 'Architecture decisions', 44, 61, 50, INK.white, 750);
    if (tier) {
      statusBadge(ctx, tier, 980, 80, true);
      if (quickDecision) drawQuickDecision(ctx, tier);
      else drawDetail(ctx, tier);
    } else {
      drawOverview(ctx, tiers);
    }
    if (!quickDecision) drawIndex(ctx, tiers, selectedTier);
  }, 6.5, 3.6, {
    canvasW: PRINT_WIDTH * PRINT_SCALE,
    canvasH: PRINT_HEIGHT * PRINT_SCALE,
    anisotropy: maxAnisotropy,
    thickness: 0.04,
  });

  const group = new Group();
  group.add(cutout.group);

  return {
    group,
    cutout,
    setTier(index, quick = false) {
      if (disposed || !Number.isInteger(index) || index < -1 || index >= tiers.length) return;
      if (index === selectedTier && quick === quickDecision) return;
      selectedTier = index;
      quickDecision = quick;
      cutout.redrawFront();
    },
    setHingeAngle: cutout.setHingeAngle,
    springTo: cutout.springTo,
    dispose() {
      disposed = true;
      cutout.dispose();
      group.removeFromParent();
    },
  };
}
