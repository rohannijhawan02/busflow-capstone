import { Group, Mesh, PlaneGeometry } from 'three';
import { projectData } from '../data/projectData.js';
import { createStaticCanvasMaterial } from '../engine/shaders.js';
import { createCanvasTexture } from '../engine/textures.js';

const CARD_WIDTH = 2.92;
const CARD_HEIGHT = 1.06;
const PIXELS_PER_UNIT = 400;
const CANVAS_WIDTH = CARD_WIDTH * PIXELS_PER_UNIT;
const CANVAS_HEIGHT = CARD_HEIGHT * PIXELS_PER_UNIT;
const INSET = 48;
const INK = '#152C38';
const CYAN = '#87E6EF';
const PAPER = '#FFF7E8';
const RED = '#842C26';
const { video5Crossing, publicSharedSourceGroups } = projectData.visionBenchmarks;

const NOTES = [
  {
    id: 'T1',
    title: 'Audit what you count',
    prompt: ['Can any person box', 'count a boarding?'],
    lesson: ['Correct the bag-as-head label.', 'Check ordered crossing events.', `v6 matched all ${video5Crossing.manualTruthIn} reviewed boardings.`],
    source: 'Report §7.1 and §5.5',
  },
  {
    id: 'T2',
    title: 'Separate pace and dwell',
    prompt: ['Can one speed predict', 'every stop arrival?'],
    lesson: ['Model running pace and stop dwell.', 'Label live ETA from valid fixes', 'and fallback from a usable timetable.'],
    source: 'Report §5.3.2 and §7.3',
  },
  {
    id: 'T3',
    title: 'Split by source video',
    prompt: ['Do held-out images prove', 'the counter transfers?'],
    lesson: ['Public v6/v7 image splits shared', `${publicSharedSourceGroups} train–test source-video groups.`, 'Replay empty and reverse controls.'],
    source: 'Report §§5.2.1, 5.5',
  },
  {
    id: 'P1',
    title: 'Agree on occupancy units',
    prompt: ['Will all screens read', 'occupancy the same way?'],
    lesson: ['Passenger 25%, staff 25/50.', 'The contract shares count and capacity.', 'Cross-view acceptance is pending.'],
    source: 'Report §4.3.3 and TC-22',
  },
  {
    id: 'P2',
    title: 'Test handoffs together',
    prompt: ['Does testing each part', 'prove the handoff works?'],
    lesson: ['Transit defines trip ID and stop order.', 'Telemetry specifies observation time', 'and ETA source in the contract.'],
    source: 'Report §7.3',
  },
  {
    id: 'P3',
    title: 'Package for the Pi',
    prompt: ['Will the laptop build', 'run on the Pi?'],
    lesson: ['Target the Pi OS and ARM64 ABI.', 'Pin wheels and verify hashes.', 'Windows ONNX/PyTorch parity passed.'],
    status: 'Mounted field acceptance pending',
    source: 'Report §§5.3.3, 5.4–5.5 and §7.2',
  },
];

export const SLIDE16_LABELS = Object.freeze(NOTES.map(note => note.title));

function write(ctx, value, x, y, size, color, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawAssumption(ctx, width, height, note) {
  const kraft = ctx.createLinearGradient(0, 0, width, height);
  kraft.addColorStop(0, '#F9E2BA');
  kraft.addColorStop(1, '#EAC391');
  ctx.fillStyle = kraft;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#B76A50';
  ctx.lineWidth = 4;
  ctx.strokeRect(13, 13, width - 26, height - 26);
  ctx.fillStyle = RED;
  ctx.fillRect(INSET, 34, 78, 50);
  write(ctx, note.id, INSET + 39, 59, 34, PAPER, 850, 'center');
  write(ctx, 'EARLY ASSUMPTION', 148, 59, 37, RED, 800);
  note.prompt.forEach((line, index) => write(ctx, line, INSET, 177 + index * 93, 78, RED, 800));
}

function drawLesson(ctx, width, height, note) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = CYAN;
  ctx.fillRect(0, 0, width, 8);
  ctx.fillRect(INSET, 28, 78, 44);
  write(ctx, note.id, INSET + 39, 50, 32, INK, 850, 'center');
  write(ctx, 'ENGINEERING LESSON', 148, 50, 34, CYAN, 800);
  write(ctx, note.title, INSET, 121, 62, CYAN, 850);

  note.lesson.forEach((line, index) => write(ctx, line, INSET, 199 + index * 56, 49, PAPER));
  ctx.fillStyle = '#547582';
  ctx.fillRect(INSET, 346, width - 2 * INSET, 2);
  write(ctx, note.status ?? note.source, INSET, 384, 33, CYAN);
  if (note.status) write(ctx, note.source, width - INSET, 384, 30, PAPER, 700, 'right');
}

export function createSlide16Notes(maxAnisotropy = 4) {
  const options = { anisotropy: maxAnisotropy };
  const cards = NOTES.map(note => {
    const { texture } = createCanvasTexture(CANVAS_WIDTH, CANVAS_HEIGHT,
      (ctx, width, height) => drawLesson(ctx, width, height, note), options);
    const mesh = new Mesh(new PlaneGeometry(CARD_WIDTH, CARD_HEIGHT),
      createStaticCanvasMaterial(texture, { transparent: false }));
    mesh.name = `${note.id} ${note.title}`;
    mesh.position.y = CARD_HEIGHT / 2;

    const group = new Group();
    group.name = `${note.id} hinge`;
    group.add(mesh);
    return { group, mesh };
  });
  const assumptionTextures = NOTES.map(note => createCanvasTexture(CANVAS_WIDTH, CANVAS_HEIGHT,
    (ctx, width, height) => drawAssumption(ctx, width, height, note), options).texture);
  let disposed = false;

  return {
    cards,
    // The curl renderer borrows these maps. Their lifetime belongs to this factory.
    assumptionTextures,
    getAccessibleText(index) {
      const note = NOTES[index];
      if (!note) return '';
      return [`${note.id} ${SLIDE16_LABELS[index]}.`, `Early assumption. ${note.prompt.join(' ')}`,
        `Engineering lesson. ${note.lesson.join(' ')}`, note.status && `${note.status}.`, `${note.source}.`]
        .filter(Boolean).join(' ');
    },
    dispose() {
      if (disposed) return;
      disposed = true;

      cards.forEach(({ group, mesh }) => {
        group.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.map.dispose();
        mesh.material.dispose();
      });
      assumptionTextures.forEach(texture => texture.dispose());
    },
  };
}
