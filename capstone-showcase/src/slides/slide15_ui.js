import { Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import QRCode from 'qrcode';
import { projectData } from '../data/projectData.js';
import { createPaperCutout } from '../engine/paperCutout.js';
import { createCanvasTexture } from '../engine/textures.js';

const CARD_WIDTH = 2.65;
const CARD_HEIGHT = 1.68;
const CARD_PIXELS = 400;
const TICKET_WIDTH = 1.50;
const TICKET_HEIGHT = 1.02;
const TICKET_PIXELS = 500;
const PUNCH_X = [-0.54, -0.18, 0.18, 0.54];
const PUNCH_Y = 0.26;
const PUNCH_RADIUS = 0.048;

const INK = '#18313F';
const PAPER = '#FFF7E8';
const HANDOFF_TEXT = 'BusFlow / CPG 2026-50\ndeploy/raspberry_pi/README.md\nreport/main.tex';
const { video5Crossing: crossing, throughputAndTests: host } = projectData.visionBenchmarks;

const DELIVERABLES = [
  {
    id: 'D1', objectives: 'O3', title: 'Edge counter', ticketLabel: 'Edge', accent: '#83DCE4',
    status: 'Implemented and benchmarked',
    headline: `${crossing.manualTruthIn} reviewed boardings`,
    evidence: [
      'Final v6 ONNX and PyTorch match',
      `${crossing.finalV6OnnxIn} IN / ${crossing.manualTruthOut} OUT on the forward replay`,
      `Controls · ${crossing.emptyControlEvents} empty events · ${crossing.reversedControlOut} OUT reversed`,
    ],
    limit: 'Evidence from one reference clip',
  },
  {
    id: 'D2', objectives: 'O1–O2', title: 'Stop ETA', ticketLabel: 'ETA', accent: '#FFD083',
    status: 'Estimator and ingestion specified',
    headline: 'Route map matching',
    evidence: [
      'GNSS and Delhi OTD ingestion',
      'Temporal and spatial Kalman filters',
      'Stop dwell and schedule fallback',
    ],
    limit: 'Live field ETA remains unmeasured',
  },
  {
    id: 'D3', objectives: 'O5–O6', title: 'Role portals', ticketLabel: 'Portals', accent: '#FFABA9',
    status: 'Client built · Vite build verified',
    headline: 'Passenger · Driver · Authority',
    evidence: [
      'React and Leaflet client',
      'Versioned REST and Socket.IO contracts',
      'MQTT-to-HTTP occupancy bridge contract',
    ],
    limit: 'Connected service acceptance pending',
  },
  {
    id: 'D4', objectives: 'O4 & O7', title: 'Offline handover', ticketLabel: 'Handover', accent: '#A9D9A8',
    status: 'Raspberry Pi ARM64 release verified',
    headline: '36 files',
    evidence: [
      'SHA-256 checksums matched',
      `${host.piArm64Wheels} offline wheels · Runbook`,
      `${host.pytestPassed}/${host.pytestTotal} automated tests passed`,
    ],
    limit: 'Mounted camera acceptance pending',
    handoff: true,
  },
];

function write(ctx, value, x, y, size, { color = INK, weight = 700, align = 'left' } = {}) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawHandoffQR(ctx) {
  // Use whole pixels per module and keep the four-module quiet zone in the sign.
  const { modules } = QRCode.create(HANDOFF_TEXT, { errorCorrectionLevel: 'M' });
  const quietZone = 4;
  const modulePixels = Math.floor(355 / (modules.size + 2 * quietZone));
  const size = (modules.size + 2 * quietZone) * modulePixels;
  const centerX = 828;
  const x = centerX - Math.floor(size / 2);
  const y = 193;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#000000';
  for (let row = 0; row < modules.size; row += 1) {
    for (let column = 0; column < modules.size; column += 1) {
      if (modules.get(row, column)) {
        ctx.fillRect(x + (column + quietZone) * modulePixels,
          y + (row + quietZone) * modulePixels, modulePixels, modulePixels);
      }
    }
  }
  write(ctx, 'Scan for handoff paths', centerX, 556, 29, { align: 'center' });
}

function drawCard(ctx, width, height, card) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = PAPER;
  ctx.fillRect(12, 170, width - 24, 411);
  ctx.fillStyle = card.accent;
  ctx.fillRect(12, 12, width - 24, 9);
  ctx.fillRect(40, 42, 74, 44);
  ctx.fillRect(40, 603, 7, 35);

  write(ctx, card.id, 77, 64, 31, { align: 'center', weight: 850 });
  write(ctx, `REPORT ${card.objectives}`, 137, 64, 30, { color: card.accent, weight: 800 });
  write(ctx, card.title, 40, 124, 68, { color: PAPER, weight: 850 });
  write(ctx, card.status, 40, 225, 30);
  write(ctx, card.headline, 40, 306, 62, { weight: 850 });
  card.evidence.forEach((line, index) => write(ctx, line, 40, 380 + index * 64, 38));
  write(ctx, card.limit, 66, 620, 34, { color: PAPER });

  if (card.handoff) drawHandoffQR(ctx);
}

function drawManifest(ctx, canvasWidth, canvasHeight, punchCount) {
  const width = TICKET_WIDTH * TICKET_PIXELS;
  const height = TICKET_HEIGHT * TICKET_PIXELS;
  const y = (TICKET_HEIGHT / 2 - PUNCH_Y) * TICKET_PIXELS;
  ctx.scale(canvasWidth / width, canvasHeight / height);
  ctx.fillStyle = '#F2D8AE';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, width - 28, height - 28);
  write(ctx, 'DELIVERABLES MANIFEST', width / 2, 56, 36, { align: 'center', weight: 850 });

  const punchCenters = PUNCH_X.map(x => (TICKET_WIDTH / 2 + x) * TICKET_PIXELS);
  punchCenters.forEach((x, index) => {
    const { accent, ticketLabel } = DELIVERABLES[index];
    ctx.beginPath();
    ctx.arc(x, y, 32, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.stroke();
    write(ctx, `G${index + 1}`, x, 206, 42, { align: 'center', weight: 850 });
    write(ctx, ticketLabel, x, 253, 29, { align: 'center' });
  });

  ctx.setLineDash([12, 9]);
  ctx.beginPath();
  ctx.moveTo(44, 304);
  ctx.lineTo(width - 44, 304);
  ctx.stroke();
  write(ctx, 'Slide 5 checkpoint gates', width / 2, 355, 32, { align: 'center' });
  write(ctx, 'BusFlow · CPG 2026-50', width / 2, 429, 44, { align: 'center', weight: 850 });

  ctx.globalCompositeOperation = 'destination-out';
  for (let index = 0; index < punchCount; index += 1) {
    ctx.beginPath();
    ctx.arc(punchCenters[index], y, PUNCH_RADIUS * TICKET_PIXELS, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createSlide15Boards(maxAnisotropy = 4) {
  const cutouts = DELIVERABLES.map(card => {
    const cutout = createPaperCutout(
      (ctx, width, height) => drawCard(ctx, width, height, card),
      CARD_WIDTH, CARD_HEIGHT,
      { canvasW: CARD_WIDTH * CARD_PIXELS, canvasH: CARD_HEIGHT * CARD_PIXELS, anisotropy: maxAnisotropy },
    );
    cutout.group.name = `${card.id} hinge`;
    cutout.mesh.name = `${card.id} ${card.title}`;
    return cutout;
  });
  const cards = cutouts.map(({ group, mesh }) => ({ group, mesh }));

  let punchCount = 0;
  let disposed = false;
  const ticket = createCanvasTexture(1024, 1024,
    (ctx, width, height) => drawManifest(ctx, width, height, punchCount),
    { anisotropy: maxAnisotropy });
  const manifest = new Mesh(
    new PlaneGeometry(TICKET_WIDTH, TICKET_HEIGHT),
    new MeshBasicMaterial({ map: ticket.texture, alphaTest: 0.5, toneMapped: false }),
  );
  manifest.name = 'Conductor manifest';

  return {
    cards,
    manifest,
    getAccessibleText(index) {
      const card = DELIVERABLES[index];
      return [card.title, `Report ${card.objectives}`, card.status, card.headline,
        ...card.evidence, card.limit, card.handoff ? `Handoff repository paths: ${HANDOFF_TEXT}` : '']
        .filter(Boolean).join('. ');
    },
    setPunchCount(count) {
      if (disposed || !Number.isInteger(count) || count < 0 || count > PUNCH_X.length || count === punchCount) return;
      punchCount = count;
      ticket.redraw();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cutouts.forEach(cutout => cutout.dispose());
      manifest.removeFromParent();
      manifest.geometry.dispose();
      manifest.material.dispose();
      ticket.texture.dispose();
    },
  };
}
