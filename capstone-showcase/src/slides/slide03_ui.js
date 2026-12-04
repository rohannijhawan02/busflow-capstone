import { createPaperCutout } from '../engine/paperCutout.js';
import { drawPencilCard } from '../engine/textures.js';

const ink = '#222222';
const coral = '#E63946';
const amber = '#D97706';
const paper = '#F8EDD8';
const lightPaper = '#FFF8E9';
const sans = 'Inter, Arial, sans-serif';
const mono = '"JetBrains Mono", Consolas, monospace';
const margin = 76;

// Copy condensed from projectData.problemContext and report chapter 1.
const actors = [
  { label: 'Passenger', headline: 'ETA: ??? · SEATS: --', detail: 'Can’t plan whether to board.' },
  { label: 'Driver / Crew', headline: 'Manual tally fails', detail: 'During peak doorway surges.' },
  { label: 'Authority', headline: '5,716 Delhi OTD pins', detail: 'Lack onboard load and dwell split.' },
];

const pointFixes = [
  { label: 'Car Maps APIs', detail: ['Ignore stop dwell.'] },
  { label: 'IR beams', detail: ['Miss side-by-side', 'boarding.'] },
  { label: 'Cloud video', detail: ['Drops in cellular', 'dead zones.'] },
];

function drawActors(ctx, rc, width, focus) {
  ctx.font = `800 36px ${sans}`;
  ctx.fillText('Three Blind Actors', margin, 409);

  actors.forEach(({ label, headline, detail }, index) => {
    const y = 427 + index * 80;
    const focused = index === focus;

    ctx.save();
    ctx.fillStyle = lightPaper;
    ctx.fillRect(margin, y, width, 70);
    if (focused) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = amber;
      ctx.fillRect(margin, y, width, 70);
    }
    ctx.globalAlpha = focus === -1 || focused ? 1 : 0.72;
    rc.rectangle(margin, y, width, 70, {
      seed: 47 + index, roughness: 0.5, stroke: focused ? amber : ink, strokeWidth: focused ? 4 : 1.8,
    });
    if (focused) {
      ctx.fillStyle = coral;
      ctx.fillRect(margin + 2, y + 2, 7, 66);
    }

    ctx.fillStyle = ink;
    ctx.font = `700 29px ${mono}`;
    ctx.fillText(`[${index + 1}]`, margin + 21, y + 45);
    ctx.font = `750 31px ${sans}`;
    ctx.fillText(label, margin + 91, y + 45);
    ctx.font = index === 0 ? `700 29px ${mono}` : `750 30px ${sans}`;
    ctx.fillText(headline, margin + 353, y + 30);
    ctx.font = `27px ${sans}`;
    ctx.fillText(detail, margin + 353, y + 59);
    ctx.restore();
  });
}

function drawProblemCard(ctx, w, h, rc, focus) {
  drawPencilCard(ctx, w, h, rc, { fill: paper, border: ink, accent: coral, tape: false });
  const width = w - 2 * margin;
  ctx.fillStyle = ink;
  ctx.font = `700 26px ${mono}`;
  ctx.fillText('STOP 01 · PROBLEM CONTEXT', margin, 114);
  ctx.font = '900 66px "Arial Black", Inter, Arial, sans-serif';
  ctx.fillText('THE BLIND TRANSIT DOMINO', margin, 187, width);

  ctx.fillStyle = lightPaper;
  ctx.fillRect(margin, 219, width, 145);
  rc.rectangle(margin, 219, width, 145, { seed: 53, stroke: ink, strokeWidth: 2, roughness: 0.65 });
  rc.line(margin + 3, 224, margin + 3, 358, { seed: 59, stroke: coral, strokeWidth: 7, roughness: 0.55 });
  ctx.fillStyle = ink;
  ctx.font = `800 36px ${sans}`;
  ctx.fillText('Commuter Uncertainty & Bunching', margin + 24, 263);
  ctx.font = `30px ${sans}`;
  ctx.fillText('Mixed traffic and variable stop dwell create unannounced gaps.', margin + 24, 309, width - 48);
  ctx.fillText('Riders don’t know when the bus will arrive or if there’s room onboard.', margin + 24, 345, width - 48);

  drawActors(ctx, rc, width, focus);

  ctx.font = `800 36px ${sans}`;
  ctx.fillText('Why Point Fixes Fail', margin, 713);
  rc.line(margin, 728, w - margin, 728, { seed: 61, stroke: amber, strokeWidth: 3, roughness: 0.6 });
  const columnWidth = width / pointFixes.length;
  pointFixes.forEach(({ label, detail }, index) => {
    const x = margin + index * columnWidth;
    ctx.font = `750 31px ${sans}`;
    ctx.fillText(label, x, 769);
    ctx.font = `29px ${sans}`;
    detail.forEach((line, lineIndex) => ctx.fillText(line, x, 805 + lineIndex * 33));
  });
}

export function createSlide03ProblemCard(maxAnisotropy = 4) {
  let focus = -1;
  let disposed = false;
  const cutout = createPaperCutout(
    (ctx, w, h, rc) => drawProblemCard(ctx, w, h, rc, focus),
    4.25, 3.28,
    { thickness: 0.034, canvasW: 1152, canvasH: 888, anisotropy: maxAnisotropy },
  );
  cutout.group.position.set(3.38, 0.14, -1.45);
  cutout.group.rotation.y = -0.20;

  function setActorFocus(idx) {
    const next = Number.isInteger(idx) && idx >= 0 && idx < actors.length ? idx : -1;
    if (disposed || next === focus) return;
    focus = next;
    cutout.redrawFront();
  }

  return {
    group: cutout.group,
    cutout,
    setActorFocus,
    springTo: cutout.springTo,
    setHingeAngle: cutout.setHingeAngle,
    reset() {
      if (disposed) return;
      setActorFocus(-1);
      cutout.setHingeAngle(0);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cutout.dispose();
    },
  };
}
