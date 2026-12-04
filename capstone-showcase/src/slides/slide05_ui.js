import { MathUtils } from 'three';
import { projectData } from '../data/projectData.js';
import { createPaperCutout } from '../engine/paperCutout.js';
import { drawPencilCard } from '../engine/textures.js';

const ink = '#222222';
const paper = '#F8EDD8';
const lightPaper = '#FFF8E9';
const trackPaper = '#EBDCC0';
const sans = 'Inter, Arial, sans-serif';
const mono = '"JetBrains Mono", Consolas, monospace';
const margin = 76;
const defaultX = 3.38;

const { objectives, visionBenchmarks, etaBenchmarks } = projectData;
const { video5Crossing, throughputAndTests } = visionBenchmarks;
const v6Pilot = visionBenchmarks.public216_640px.find(({ model }) => model === 'v6 (Pilot)');
const objectiveRange = `${objectives[0].id}–${objectives.at(-1).id}`;

// The four cards condense the seven objectives into their engineering gates.
const gates = [
  {
    title: 'GATE 01 · O3 EDGE CV',
    accent: '#00B4D8',
    summary: 'Head-only YOLOv8n + ByteTrack + finite doorway gate',
    proof: `${video5Crossing.finalV6OnnxIn}/${video5Crossing.manualTruthIn} IN (video5), ${video5Crossing.emptyControlEvents} empty, v6 mAP50 ${v6Pilot.mAP50}`,
  },
  {
    title: 'GATE 02 · O1–O2 KALMAN ETA',
    accent: '#D97706',
    summary: 'GNSS & Delhi OTD ingest + Time/Spatial Pace Kalman',
    proof: `Map-matching + ${etaBenchmarks.kalmanSpecs.spatialCorrelationM}m spatial decay + fallback tags`,
  },
  {
    title: 'GATE 03 · O5–O6 SYNC & UI',
    accent: '#E63946',
    summary: 'Versioned NestJS/PG/Redis + 3-role React/Leaflet UI',
    proof: `BusSnapshot v2 + Vite build ${throughputAndTests.viteBuildSec}s (${throughputAndTests.jsBundleGzipKb} kB)`,
  },
  {
    title: 'GATE 04 · O4 & O7 PI QA',
    accent: '#16A34A',
    summary: 'Offline ARM64 Pi bundle + 83-test audit suite',
    proof: `36 SHA-256 files + ${throughputAndTests.pytestPassed}/${throughputAndTests.pytestTotal} pytest (${throughputAndTests.pytestDurationSec}s), ${throughputAndTests.onnxProcessingFps}/${throughputAndTests.onnxEndToEndFps} FPS`,
  },
];

function drawGate(ctx, gate, index, width, active) {
  const y = 216 + index * 139;
  const height = 120;
  const textX = margin + 27;
  const textWidth = width - 54;

  ctx.fillStyle = lightPaper;
  ctx.fillRect(margin, y, width, height);
  if (active) {
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = gate.accent;
    ctx.fillRect(margin, y, width, height);
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = active ? gate.accent : ink;
  ctx.lineWidth = active ? 5 : 2;
  ctx.strokeRect(margin, y, width, height);
  ctx.fillStyle = gate.accent;
  ctx.fillRect(margin + 2, y + 2, active ? 10 : 6, height - 4);

  ctx.fillStyle = ink;
  ctx.font = `800 32px ${mono}`;
  ctx.fillText(`[${index + 1}] ${gate.title}`, textX, y + 35, textWidth);
  ctx.font = `650 30px ${sans}`;
  ctx.fillText(gate.summary, textX, y + 72, textWidth);
  ctx.fillStyle = '#474039';
  ctx.font = `28px ${sans}`;
  ctx.fillText(`Proof: ${gate.proof}`, textX, y + 104, textWidth);
}

function drawObjectivesCard(ctx, w, h, rc, activeGate) {
  drawPencilCard(ctx, w, h, rc, { fill: paper, border: ink, accent: gates[0].accent, tape: false });
  const width = w - 2 * margin;
  ctx.fillStyle = ink;
  ctx.font = `700 26px ${mono}`;
  ctx.fillText(`STOP 01 · VERIFIED OBJECTIVES (${objectiveRange})`, margin, 114, width);
  ctx.font = '900 64px "Arial Black", Inter, Arial, sans-serif';
  ctx.fillText('FOUR CHECKPOINT GATES', margin, 185, width);

  gates.forEach((gate, index) => drawGate(ctx, gate, index, width, index === activeGate));

  const unlocked = activeGate + 1;
  ctx.fillStyle = ink;
  ctx.font = `700 27px ${mono}`;
  ctx.fillText(`[UNLOCKED: ${unlocked} / ${gates.length} GATES]`, margin, 815);

  const gap = 8;
  const barX = margin + 450;
  const segmentWidth = (w - margin - barX - (gates.length - 1) * gap) / gates.length;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  gates.forEach(({ accent }, index) => {
    const x = barX + index * (segmentWidth + gap);
    ctx.fillStyle = index < unlocked ? accent : trackPaper;
    ctx.fillRect(x, 791, segmentWidth, 29);
    ctx.strokeRect(x, 791, segmentWidth, 29);
  });
}

export function createSlide05ObjectivesCard(maxAnisotropy = 4) {
  let activeGate = -1;
  let targetX = defaultX;
  let disposed = false;
  const cutout = createPaperCutout(
    (ctx, w, h, rc) => drawObjectivesCard(ctx, w, h, rc, activeGate),
    4.0, 3.08,
    { thickness: 0.034, canvasW: 1152, canvasH: 888, anisotropy: maxAnisotropy },
  );
  const { group } = cutout;
  group.position.set(defaultX, 0.14, -1.65);
  group.rotation.y = -0.18;

  function setActiveGate(idx) {
    if (disposed || idx === activeGate || !Number.isInteger(idx) || idx < -1 || idx >= gates.length) return;
    activeGate = idx;
    cutout.redrawFront();
  }

  // The slide supplies world-space X positions with clearance from the gantries.
  function setTargetX(x) {
    if (disposed || !Number.isFinite(x)) return;
    targetX = x;
  }

  function snapToX(x) {
    if (disposed || !Number.isFinite(x)) return;
    targetX = x;
    group.position.x = x;
  }

  return {
    group,
    cutout,
    setActiveGate,
    setTargetX,
    snapToX,
    springTo: cutout.springTo,
    setHingeAngle: cutout.setHingeAngle,
    update(dt) {
      if (disposed || !Number.isFinite(dt) || dt <= 0) return;
      group.position.x = MathUtils.damp(group.position.x, targetX, 8, dt);
    },
    reset() {
      if (disposed) return;
      setActiveGate(-1);
      snapToX(defaultX);
      cutout.setHingeAngle(0);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cutout.dispose();
    },
  };
}
