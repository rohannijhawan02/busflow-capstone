import * as THREE from 'three';
import { createPaperCutout } from '../engine/paperCutout.js';

const ink = '#263340';
const mono = '"JetBrains Mono", monospace';
const sans = 'Inter, system-ui, sans-serif';
const foldedAngle = -Math.PI / 2;
const stopAngle = -0.38;
const highlightDuration = 0.18;
const frontMaterialIndex = 4;
const defaultSummary = 'Use the right arrow to read each stop · Click a stop to jump';

function titleLines(ctx, label, maxWidth) {
  const words = label.trim().split(/\s+/);
  if (words.length < 2) return words;

  let bestSplit = 1;
  let shortestWidth = Infinity;
  for (let split = 1; split < words.length; split += 1) {
    if (words[split - 1] === '&') continue;
    const first = words.slice(0, split).join(' ');
    const second = words.slice(split).join(' ');
    const width = Math.max(ctx.measureText(first).width, ctx.measureText(second).width);
    if (words[split] === '&' && width <= maxWidth) return [first, second];
    if (width < shortestWidth) {
      shortestWidth = width;
      bestSplit = split;
    }
  }
  return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
}

function drawStop(ctx, w, h, rc, stop, idx, accent) {
  ctx.fillStyle = '#FAF1DE';
  ctx.fillRect(0, 0, w, h);
  rc.rectangle(11, 11, w - 22, h - 22, {
    seed: 21, roughness: 0.6, stroke: ink, strokeWidth: 2.5,
  });
  rc.line(31, h - 30, w - 31, h - 30, {
    seed: 27, roughness: 0.65, stroke: accent, strokeWidth: 6,
  });

  const number = String(idx + 1).padStart(2, '0');
  const range = String(stop.slideRange).replace(/^\[|\]$/g, '');
  ctx.font = `700 29px ${mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.roundRect(29, 29, 158, 45, 22);
  ctx.fill();
  ctx.fillStyle = '#FFF8E9';
  ctx.fillText(`STOP ${number}`, 108, 52);

  const badge = `[${range}]`;
  const badgeWidth = ctx.measureText(badge).width + 22;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(w - 29 - badgeWidth, 29, badgeWidth, 45);
  ctx.fillStyle = ink;
  ctx.fillText(badge, w - 29 - badgeWidth / 2, 52);

  ctx.font = `800 51px ${sans}`;
  const titleWidth = w - 58;
  const lines = titleLines(ctx, stop.label, titleWidth);
  lines.forEach((line, lineIdx) => {
    const y = 147 + (lineIdx - (lines.length - 1) / 2) * 54;
    ctx.fillText(line, w / 2, y, titleWidth);
  });
}

export function createSlide02StopSignposts(stops, maxAnisotropy = 4) {
  const group = new THREE.Group();
  const cutouts = stops.map((stop, idx) => {
    const accent = new THREE.Color(stop.color).getStyle();
    const cutout = createPaperCutout(
      (ctx, w, h, rc) => drawStop(ctx, w, h, rc, stop, idx, accent),
      1.95, 0.96,
      { thickness: 0.032, canvasW: 512, canvasH: 256, anisotropy: maxAnisotropy },
    );
    cutout.group.position.set(stop.x, 0.05, stop.z + 1.32);
    cutout.mesh.userData.stopIndex = idx;
    group.add(cutout.group);
    return cutout;
  });

  let activeIndex = -1;
  let highlight = null;
  let disposed = false;

  function reset() {
    if (disposed) return;
    highlight = null;
    activeIndex = -1;
    for (const cutout of cutouts) {
      cutout.group.visible = false;
      cutout.group.scale.setScalar(1);
      cutout.mesh.material[frontMaterialIndex].color.setScalar(1);
      cutout.setHingeAngle(foldedAngle);
    }
  }

  reset();

  return {
    group,
    hitTargets: cutouts.map((c) => c.mesh),
    popStop(idx, dt) {
      const cutout = Number.isInteger(idx) ? cutouts[idx] : null;
      if (disposed || !cutout) return;
      cutout.group.visible = true;
      if (cutout.group.rotation.x === stopAngle) return;

      const angle = cutout.springTo(stopAngle, dt);
      if (Math.abs(angle - stopAngle) < 0.001 && Math.abs(cutout.springState.velocity) < 0.01) {
        cutout.setHingeAngle(stopAngle);
      }
    },
    highlightStop(idx) {
      const nextIndex = Number.isInteger(idx) && cutouts[idx] ? idx : -1;
      if (disposed || activeIndex === nextIndex) return;
      activeIndex = nextIndex;
      highlight = {
        age: 0,
        initial: cutouts.map((cutout) => ({
          scale: cutout.group.scale.x,
          brightness: cutout.mesh.material[frontMaterialIndex].color.r,
        })),
      };
    },
    updateHighlight(dt) {
      if (!highlight) return;
      highlight.age += dt;
      const progress = Math.min(highlight.age / highlightDuration, 1);
      const eased = 1 - (1 - progress) ** 3;
      cutouts.forEach((cutout, index) => {
        const { scale, brightness } = highlight.initial[index];
        cutout.group.scale.setScalar(THREE.MathUtils.lerp(scale, index === activeIndex ? 1.12 : 1, eased));
        const target = activeIndex === -1 || index === activeIndex ? 1 : 0.78;
        cutout.mesh.material[frontMaterialIndex].color.setScalar(THREE.MathUtils.lerp(brightness, target, eased));
      });
      if (progress === 1) highlight = null;
    },
    reset,
    dispose() {
      if (disposed) return;
      disposed = true;
      highlight = null;
      group.removeFromParent();
      for (const cutout of cutouts) cutout.dispose();
    },
  };
}

function drawPreview(ctx, w, h, rc, summary) {
  ctx.fillStyle = '#102940';
  ctx.fillRect(0, 0, w, h);

  ctx.beginPath();
  for (let x = 30; x < w; x += 30) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 30; y < h; y += 30) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.strokeStyle = '#20425A';
  ctx.lineWidth = 1;
  ctx.stroke();

  const rule = { seed: 39, roughness: 0.5, stroke: '#6BCDE0', strokeWidth: 2 };
  rc.rectangle(12, 12, w - 24, h - 24, rule);
  rc.line(40, 78, w - 40, 78, rule);

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9DE8F5';
  ctx.font = `700 30px ${mono}`;
  ctx.fillText('BUSFLOW ROUTE DIRECTORY · 17 SLIDES', 42, 51);
  ctx.fillStyle = '#F0F9FE';
  ctx.font = `700 44px ${sans}`;
  ctx.fillText(summary, 42, 121, w - 84);
}

export function createSlide02PreviewBanner(maxAnisotropy = 4) {
  let activeStopId = null;
  let summary = defaultSummary;
  let disposed = false;
  const cutout = createPaperCutout(
    (ctx, w, h, rc) => drawPreview(ctx, w, h, rc, summary),
    8.4, 1.05,
    { thickness: 0.032, canvasW: 1400, canvasH: 180, anisotropy: maxAnisotropy },
  );
  cutout.group.position.set(0, 0.25, -4.35);
  cutout.setHingeAngle(-0.35);

  return {
    group: cutout.group,
    mesh: cutout.mesh,
    setPreview(stopOrNull) {
      const nextStopId = stopOrNull?.id ?? null;
      if (disposed || activeStopId === nextStopId) return;
      activeStopId = nextStopId;
      summary = stopOrNull?.summary ?? defaultSummary;
      cutout.redrawFront();
    },
    update(_dt) {},
    dispose() {
      if (disposed) return;
      disposed = true;
      cutout.dispose();
    },
  };
}
