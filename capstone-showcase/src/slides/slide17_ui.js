import { Group, Mesh, PlaneGeometry } from 'three';
import { createStaticCanvasMaterial } from '../engine/shaders.js';
import { createCanvasTexture } from '../engine/textures.js';

const PASS_WIDTH = 1.55;
const PASS_HEIGHT = 2.15;
const FACE_OFFSET = 0.026;
const WIDTH = 1024;
const HEIGHT = 1420;
const RADIUS = 0.11 * WIDTH / PASS_WIDTH;
const INSET = 80;
const CONTENT_WIDTH = WIDTH - INSET * 2;
const INK = '#17353d';
const MUTED = '#415d63';
const PAPER = '#fcf6e9';
const RULE = '#cbcbb9';
const SANS = 'system-ui, sans-serif';
const MONO = 'Consolas, monospace';

function font(ctx, size, weight, family = SANS) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function label(ctx, value, x, y, size, {
  color = INK, weight = 700, family = SANS, align = 'left', width = CONTENT_WIDTH,
} = {}) {
  font(ctx, size, weight, family);
  while (ctx.measureText(value).width > width && size > 1) {
    size -= 1;
    font(ctx, size, weight, family);
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawStatements(ctx, statements, x, top, width, height, {
  size, color = INK, weight = 600, gap = 0, bullets = false,
}) {
  const indent = bullets ? 48 : 0;
  const textWidth = width - indent;
  let blocks;
  let lineHeight;
  // Fit complete statements at their natural proportions, including long technical terms.
  while (size > 0) {
    font(ctx, size, weight);
    lineHeight = size * 1.16;
    blocks = statements.map(statement => wrap(ctx, statement, textWidth));
    const lineCount = blocks.reduce((count, lines) => count + lines.length, 0);
    const fitsWidth = blocks.every(lines => lines.every(line => ctx.measureText(line).width <= textWidth));
    if (fitsWidth && lineCount * lineHeight + Math.max(0, blocks.length - 1) * gap <= height) break;
    size -= 1;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  let y = top + lineHeight / 2;
  for (const lines of blocks) {
    if (bullets) {
      ctx.beginPath();
      ctx.arc(x + 11, y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const line of lines) {
      ctx.fillText(line, x + indent, y);
      y += lineHeight;
    }
    y += gap;
  }
}

function drawFrame(ctx, accent) {
  ctx.beginPath();
  ctx.roundRect(0, 0, WIDTH, HEIGHT, RADIUS);
  ctx.clip();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, WIDTH, 458);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 452, WIDTH, 10);
  label(ctx, 'BusFlow', INSET, 131, 49, { color: PAPER, weight: 800 });
  label(ctx, 'CREW PASS', WIDTH - INSET, 131, 34, { color: PAPER, family: MONO, align: 'right' });
}

function drawPortrait(ctx, name, accent) {
  const initials = name.trim().split(/\s+/, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(292, 369);
  ctx.lineTo(535, 369);
  ctx.lineTo(645, 257);
  ctx.lineTo(842, 257);
  ctx.stroke();

  for (const [x, y] of [[535, 369], [645, 257], [842, 257]]) {
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(208, 319, 108, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(208, 319, 96, 0, Math.PI * 2);
  ctx.fillStyle = PAPER;
  ctx.fill();
  label(ctx, initials, 208, 319, 100, { align: 'center', width: 166, weight: 800 });
}

function drawIdentity(ctx, member, nameSize) {
  label(ctx, member.name, INSET, 549, nameSize, { weight: 800 });
  label(ctx, `Roll no. ${member.rollNo}`, INSET, 655, 43, { color: MUTED, family: MONO });
}

function drawFront(ctx, member, modules) {
  drawFrame(ctx, member.color);
  drawPortrait(ctx, member.name, member.color);
  drawIdentity(ctx, member, 103);

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = member.color;
  ctx.fillRect(INSET, 727, CONTENT_WIDTH, 174);
  ctx.restore();
  ctx.fillStyle = member.color;
  ctx.fillRect(INSET, 727, 12, 174);
  drawStatements(ctx, [member.role], INSET + 35, 747, CONTENT_WIDTH - 65, 140,
    { size: 59, weight: 750 });

  label(ctx, 'Owned modules', INSET, 968, 44, { color: MUTED });
  drawStatements(ctx, modules, INSET, 1026, CONTENT_WIDTH, 302,
    { size: 57, gap: 18, bullets: true });
}

function drawBack(ctx, member, outcomes) {
  drawFrame(ctx, member.color);
  label(ctx, 'Learning outcomes', INSET, 307, 102, { color: PAPER, weight: 800 });
  drawIdentity(ctx, member, 94);

  ctx.fillStyle = RULE;
  ctx.fillRect(INSET, 727, CONTENT_WIDTH, 4);
  drawStatements(ctx, outcomes, INSET, 788, CONTENT_WIDTH, 340,
    { size: 62, gap: 32, bullets: true });
  label(ctx, 'LITERATURE REVIEW · REPORT TABLE 2', INSET, 1180, 36,
    { color: MUTED, family: MONO });
  label(ctx, `Five papers · Rows ${member.literatureRows}`, INSET, 1268, 49);
}

function announce(parts) {
  return parts.map(part => /[.!?]$/.test(part) ? part : `${part}.`).join(' ');
}

export function createSlide17Passes({ team, maxAnisotropy = 1 }) {
  const geometry = new PlaneGeometry(PASS_WIDTH, PASS_HEIGHT);
  const resources = [];
  const accessible = [];

  function createFace(name, draw, reverse) {
    const { texture } = createCanvasTexture(WIDTH, HEIGHT, draw, { anisotropy: maxAnisotropy });
    const material = createStaticCanvasMaterial(texture, { transparent: false });
    // Keep opaque depth testing so the clip and beveled hull can occlude the printed face.
    material.alphaTest = 0.5;
    material.alphaToCoverage = true;
    resources.push({ material, texture });

    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.position.z = reverse ? -FACE_OFFSET : FACE_OFFSET;
    if (reverse) mesh.rotation.y = Math.PI;
    return mesh;
  }

  const cards = team.map(member => {
    const modules = member.ownedModules.slice(0, 2);
    const outcomes = member.learningOutcomes.slice(0, 2);
    const identity = `${member.name}. Roll number ${member.rollNo}`;
    accessible.push({
      front: announce([identity, member.role, 'Owned modules', ...modules]),
      back: announce(['Learning outcomes', identity, ...outcomes,
        `Literature review. Five papers, report Table 2 rows ${member.literatureRows}`]),
    });

    const group = new Group();
    group.name = `${member.name} crew pass`;
    const front = createFace(`${member.name} front`, ctx => drawFront(ctx, member, modules), false);
    const back = createFace(`${member.name} back`, ctx => drawBack(ctx, member, outcomes), true);
    group.add(front, back);
    return { group, front, back };
  });

  let disposed = false;
  return {
    cards,
    getAccessibleText(index, reverse = false) {
      return accessible[index]?.[reverse ? 'back' : 'front'] ?? '';
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const { group } of cards) group.removeFromParent();
      for (const { material, texture } of resources) {
        texture.dispose();
        material.dispose();
      }
      geometry.dispose();
    },
  };
}
