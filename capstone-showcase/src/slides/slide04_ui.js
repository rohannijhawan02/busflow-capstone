import { projectData } from '../data/projectData.js';
import { createPaperCutout } from '../engine/paperCutout.js';
import { drawPencilCard } from '../engine/textures.js';

const scope = projectData.problemContext.scope.card;
const ink = '#222222';
const paper = '#F8EDD8';
const lightPaper = '#FFF8E9';
const cyan = '#00B4D8';
const lightCyan = '#DDF5F8';
const emerald = '#16A34A';
const coral = '#E63946';
const sans = 'Inter, Arial, sans-serif';
const mono = '"JetBrains Mono", Consolas, monospace';
const margin = 76;
const defaultTier = 0;

function drawPill(ctx, x, y, width, height, fill, stroke, lineWidth) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, height / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawScopeColumn(ctx, x, width, title, accent, bullets) {
  const top = 320;
  const height = 386;
  ctx.fillStyle = lightPaper;
  ctx.fillRect(x, top, width, height);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, top, width, height);

  ctx.fillStyle = accent;
  ctx.fillRect(x + 1, top + 1, 8, height - 2);
  ctx.fillStyle = ink;
  ctx.font = `800 34px ${mono}`;
  ctx.fillText(title, x + 30, 372);

  ctx.font = `650 32px ${sans}`;
  bullets.forEach((bullet, index) => {
    const baseline = 422 + 68 * index;
    ctx.fillStyle = accent;
    ctx.fillRect(x + 30, baseline - 15, 8, 8);
    ctx.fillStyle = ink;

    bullet.split('\n').forEach((line, lineIndex) => {
      ctx.fillText(line, x + 50, baseline + lineIndex * 33, width - 68);
    });
  });
}

function drawDeploymentTiers(ctx, width, activeTier) {
  const top = 735;
  const height = 82;
  const gap = 14;
  const firstWidth = 294;
  const lastWidth = 312;
  const tierWidths = [firstWidth, width - firstWidth - lastWidth - 2 * gap, lastWidth];
  let x = margin;
  ctx.save();
  ctx.textAlign = 'center';
  scope.deploymentTiers.forEach((label, index) => {
    const tierWidth = tierWidths[index];
    const active = index === activeTier;
    drawPill(ctx, x, top, tierWidth, height, active ? lightCyan : lightPaper,
      active ? cyan : ink, active ? 6 : 2);
    if (active) {
      ctx.fillStyle = cyan;
      ctx.fillRect(x + tierWidth / 2 - 15, top + 13, 30, 5);
    }
    ctx.fillStyle = ink;
    ctx.font = `750 29px ${sans}`;
    ctx.fillText(`[${index + 1}] ${label}`, x + tierWidth / 2, top + 57, tierWidth - 28);
    x += tierWidth + gap;
  });
  ctx.restore();
}

function drawScopeCard(ctx, w, h, rc, activeTier) {
  drawPencilCard(ctx, w, h, rc, { fill: paper, border: ink, accent: cyan, tape: false });
  const width = w - 2 * margin;

  ctx.fillStyle = ink;
  ctx.font = `700 26px ${mono}`;
  ctx.fillText('STOP 01 · SCOPE & UTILITY', margin, 114);
  ctx.font = '900 64px "Arial Black", Inter, Arial, sans-serif';
  ctx.fillText('CYAN TELEMETRY AWAKENING', margin, 187, width);

  drawPill(ctx, margin, 222, width, 66, lightCyan, cyan, 3);
  ctx.save();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.font = `700 25px ${mono}`;
  ctx.fillText(scope.privacyFlow, w / 2, 264, width - 42);
  ctx.restore();

  const gap = 22;
  const columnWidth = (width - gap) / 2;
  const rightX = margin + columnWidth + gap;
  drawScopeColumn(ctx, margin, columnWidth, 'IN SCOPE', emerald, scope.inScope);
  drawScopeColumn(ctx, rightX, columnWidth, 'OUT OF SCOPE', coral, scope.outOfScope);

  drawPill(ctx, rightX + 23, 620, columnWidth - 46, 62, lightCyan, cyan, 2);
  ctx.save();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.font = `800 26px ${sans}`;
  ctx.fillText(scope.utilityBadge, rightX + columnWidth / 2, 660, columnWidth - 66);
  ctx.restore();

  drawDeploymentTiers(ctx, width, activeTier);
}

export function createSlide04ScopeCard(maxAnisotropy = 4) {
  let activeTier = defaultTier;
  let disposed = false;
  const cutout = createPaperCutout(
    (ctx, w, h, rc) => drawScopeCard(ctx, w, h, rc, activeTier),
    4.25, 3.28,
    { thickness: 0.034, canvasW: 1152, canvasH: 888, anisotropy: maxAnisotropy },
  );
  cutout.group.position.set(3.38, 0.14, -1.45);
  cutout.group.rotation.y = -0.20;

  function setScopeTier(idx) {
    if (disposed || typeof idx !== 'number' || Number.isNaN(idx)) return;
    const next = Math.max(0, Math.min(scope.deploymentTiers.length - 1, Math.trunc(idx)));
    if (next === activeTier) return;
    activeTier = next;
    cutout.redrawFront();
  }

  return {
    group: cutout.group,
    cutout,
    setScopeTier,
    springTo: cutout.springTo,
    setHingeAngle: cutout.setHingeAngle,
    reset() {
      if (disposed) return;
      setScopeTier(defaultTier);
      cutout.setHingeAngle(0);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cutout.dispose();
    },
  };
}
