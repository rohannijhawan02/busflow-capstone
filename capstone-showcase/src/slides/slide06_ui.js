import { projectData } from '../data/projectData.js';
import { createPaperCutout } from '../engine/paperCutout.js';
import { drawPencilCard } from '../engine/textures.js';

const ink = '#222222';
const mutedInk = '#554738';
const paper = '#F8EDD8';
const lightPaper = '#FFF8E9';
const sans = 'Inter, Arial, sans-serif';
const mono = '"JetBrains Mono", Consolas, monospace';
const canvasW = 1152;
const canvasH = 888;
const margin = 68;
const contentWidth = canvasW - 2 * margin;
const tabY = 180;
const tabHeight = 56;
const tabGap = 12;
const lanes = [
  {
    label: 'Counting Sensors',
    accent: '#E63946',
    sources: 'Redmon / Jocher · Peng · Zhang · Ma / Li · Arthurs',
    summary: 'Doorway occlusion confuses person detectors, density cannot tell IN from OUT, and cellular drops interrupt cloud video.',
  },
  {
    label: 'Generic ETA',
    accent: '#D97706',
    sources: 'Vanajakshi / Achar · Paliwal / Petersen / Kam · Newson & Krumm',
    summary: 'Car APIs skip bus stop dwell, deep models need route history, and nearest-point matching can pick the wrong branch.',
  },
  {
    label: 'Platform Silos',
    accent: '#00B4D8',
    sources: 'OneBusAway · TransitClock · Chartr',
    summary: 'Separate portals can disagree on occupancy units, hide stale observations, and leave drivers without a safe interface.',
  },
];

const citationsByLane = lanes.map((_, index) =>
  projectData.literatureCitations.filter(({ lane }) => lane === index + 1),
);
const [platformCitation] = citationsByLane[2];
const platformNames = platformCitation.key.split('; ');
const platformGaps = [
  {
    label: 'Rider information',
    gap: 'Without shared count and capacity, rider and crew views can disagree on units (25% vs 25/50, which is 50%).',
  },
  {
    label: 'Arrival predictions',
    gap: 'Stale-timestamp blindness hides when the position feeding an ETA was last observed.',
  },
  {
    label: 'Agency fleet tracking',
    gap: 'The fleet view leaves a gap for a Driver Safe-HMI with a glanceable load display and count correction.',
  },
];

const tabWidth = (contentWidth - 2 * tabGap) / lanes.length;
const tabs = lanes.map(({ label, accent }, index) => ({
  label, accent, x: margin + index * (tabWidth + tabGap), width: tabWidth,
}));

function drawWrappedText(ctx, value, x, y, maxWidth, lineHeight) {
  const words = value.split(' ');
  let line = words[0];
  for (const word of words.slice(1)) {
    const candidate = `${line} ${word}`;
    if (ctx.measureText(candidate).width > maxWidth) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = word;
    } else {
      line = candidate;
    }
  }
  ctx.fillText(line, x, y);
}

function drawTabs(ctx, rc, activeLane) {
  tabs.forEach(({ label, accent, x, width }, index) => {
    const active = index === activeLane;
    ctx.fillStyle = active ? accent : lightPaper;
    ctx.fillRect(x, tabY, width, tabHeight);
    ctx.fillStyle = active ? ink : accent;
    ctx.fillRect(x, tabY + tabHeight - 6, width, 6);
    rc.rectangle(x, tabY, width, tabHeight, {
      seed: 42 + index, stroke: ink, strokeWidth: active ? 3 : 1.7, roughness: 0.45,
    });
    ctx.fillStyle = ink;
    ctx.font = `800 27px ${sans}`;
    ctx.textAlign = 'center';
    ctx.fillText(`[${index + 1}] ${label}`, x + width / 2, tabY + 35);
    ctx.textAlign = 'left';
  });
}

function drawRows(ctx, rc, rows, compact, h) {
  const gap = compact ? 10 : 14;
  const top = 255;
  const height = (h - 50 - top - (rows.length - 1) * gap) / rows.length;
  const inset = 22;
  const x = margin + inset;

  rows.forEach(({ title, subtitle, body, accent }, index) => {
    const y = top + index * (height + gap);
    ctx.fillStyle = lightPaper;
    ctx.fillRect(margin, y, contentWidth, height);
    ctx.fillStyle = accent;
    ctx.fillRect(margin, y, 7, height);
    rc.rectangle(margin, y, contentWidth, height, {
      seed: 51 + index, stroke: ink, strokeWidth: 1.8, roughness: 0.5,
    });

    ctx.fillStyle = ink;
    ctx.font = `800 ${compact ? 27 : 34}px ${sans}`;
    ctx.fillText(title, x, y + (compact ? 33 : 46));

    ctx.fillStyle = mutedInk;
    ctx.font = `650 ${compact ? 23 : 26}px ${sans}`;
    if (compact) ctx.textAlign = 'right';
    ctx.fillText(subtitle, compact ? margin + contentWidth - inset : x, y + (compact ? 33 : 80));
    ctx.textAlign = 'left';

    ctx.fillStyle = ink;
    ctx.font = `${compact ? 28 : 31}px ${sans}`;
    drawWrappedText(ctx, body, x, y + (compact ? 64 : 123), contentWidth - 2 * inset, compact ? 29 : 37);
  });
}

function drawLiteratureCard(ctx, w, h, rc, activeLane) {
  const accent = lanes[activeLane]?.accent ?? lanes[0].accent;
  drawPencilCard(ctx, w, h, rc, { fill: paper, border: ink, accent, tape: false });
  ctx.fillStyle = ink;
  ctx.font = `700 25px ${mono}`;
  ctx.fillText('STOP 02 · LITERATURE SURVEY (PART 1)', margin, 105);
  ctx.font = '900 54px "Arial Black", Inter, Arial, sans-serif';
  ctx.fillText('THREE RESEARCH ROADBLOCKS', margin, 156, contentWidth);
  drawTabs(ctx, rc, activeLane);

  let rows;
  if (activeLane === -1) {
    rows = lanes.map(({ label, sources, summary, accent }) => ({
      title: label, subtitle: sources, body: summary, accent,
    }));
  } else if (activeLane === 2) {
    rows = platformGaps.map(({ label, gap }, index) => ({
      title: platformNames[index], subtitle: label, body: gap, accent,
    }));
  } else {
    rows = citationsByLane[activeLane].map(({ key, focus, limitation }) => ({
      title: key, subtitle: focus, body: limitation, accent,
    }));
  }
  drawRows(ctx, rc, rows, activeLane === 0, h);
}

export function createSlide06LiteratureCard(maxAnisotropy = 4) {
  let activeLane = -1;
  let disposed = false;
  const cutout = createPaperCutout(
    (ctx, w, h, rc) => drawLiteratureCard(ctx, w, h, rc, activeLane),
    4.20, 3.24,
    { thickness: 0.034, canvasW, canvasH, anisotropy: maxAnisotropy },
  );
  cutout.group.position.set(3.55, 0.14, -1.35);
  cutout.group.rotation.y = -0.22;
  // The card's left edge clears x = 2 while retaining the requested hinge position.
  cutout.mesh.position.x = 0.55;

  // Slide pointer handlers can route front-face tab hits through their lane controls.
  cutout.getLaneAtHit = ({ uv, face } = {}) => {
    if (disposed || !uv || face?.materialIndex !== 4) return null;
    const y = (1 - uv.y) * canvasH;
    if (y < tabY || y > tabY + tabHeight) return null;
    const x = uv.x * canvasW;
    const index = tabs.findIndex(tab => x >= tab.x && x <= tab.x + tab.width);
    return index === -1 ? null : index;
  };

  function setActiveLane(idx) {
    if (disposed || idx === activeLane || !Number.isInteger(idx) || idx < -1 || idx >= lanes.length) return;
    activeLane = idx;
    cutout.redrawFront();
  }

  return {
    group: cutout.group,
    cutout,
    setActiveLane,
    springTo: cutout.springTo,
    setHingeAngle: cutout.setHingeAngle,
    reset() {
      if (disposed) return;
      setActiveLane(-1);
      cutout.setHingeAngle(0);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cutout.dispose();
    },
  };
}
