import * as THREE from 'three';
import { createPaperCutout } from '../engine/paperCutout.js';
import { createBoilingCrayonMaterial } from '../engine/shaders.js';
import { createCanvasTexture, createCardboardEdgeTexture } from '../engine/textures.js';

const CYAN = '#00B4D8';
const GOLD = '#F4C430';
const INK = '#24333A';
const CREAM = '#FFF6DF';
const HALF_WIDTH = 0.60;
const SEGMENTS = 36;

function drawDeck(ctx, w, h) {
  ctx.fillStyle = '#19546B';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#38758A';
  for (let i = 0; i < SEGMENTS; i++) ctx.fillRect(i * w / SEGMENTS, 0, 2, h);
  for (let i = 1; i < 6; i++) ctx.fillRect(0, i * h / 6, w, 1);
  ctx.fillStyle = '#A5DEDE';
  for (let i = 0; i < SEGMENTS; i += 2) ctx.fillRect(i * w / SEGMENTS, h / 2, w / SEGMENTS, 3);
}

function drawBanner(ctx, w, h) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 58px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BUSFLOW ARCHITECTURE BRIDGE', w / 2, h / 2, w - 48);
}

function drawStump(ctx, w, h, label, accent) {
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  const stripeH = h * 0.40;
  ctx.fillStyle = accent;
  for (let x = -stripeH; x < w; x += stripeH) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + stripeH / 2, h);
    ctx.lineTo(x + 1.5 * stripeH, h - stripeH);
    ctx.lineTo(x + stripeH, h - stripeH);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h - stripeH);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = CREAM;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 72px system-ui';
  ctx.fillText(label, w / 2, (h - stripeH) / 2, w - 32);
}

export function createSlide07Bridge({ maxAnisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'slide07Bridge';
  const span = new THREE.Group();
  group.add(span);
  // Keep the slide-local footprint. Level entry and exit tangents join the
  // road and the elevated platform without a change in the bus's pitch.
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(-5.8, 0.04, 0.55),
    new THREE.Vector3(-3.68, 0.04, 0.55),
    new THREE.Vector3(-1.57, 2.60, 0.55),
    new THREE.Vector3(0.55, 2.60, 0.55),
  );

  const resources = [];
  function own(resource) {
    resources.push(resource);
    return resource;
  }
  function pigment(color) {
    return own(new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  }
  const cube = own(new THREE.BoxGeometry());
  function block(parent, material, x, y, z, width, height, depth) {
    const mesh = new THREE.Mesh(cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  }
  function paper(parent, draw, width, height, canvasW, canvasH, x, y, z) {
    const cutout = own(createPaperCutout(draw, width, height, {
      canvasW, canvasH, anisotropy: maxAnisotropy,
    }));
    cutout.group.position.set(x, y, z);
    parent.add(cutout.group);
    return cutout;
  }

  // Bend a closed cardboard slab. Its upper face follows the bus path exactly
  // at each sample, and the cross sections keep both ends inside the x limits.
  const deckGeometry = own(new THREE.BoxGeometry(1, 1, 1, SEGMENTS, 1, 1));
  const vertices = deckGeometry.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < vertices.count; i++) {
    curve.getPoint(vertices.getX(i) + 0.5, p);
    vertices.setXYZ(i, p.x, p.y + (vertices.getY(i) - 0.5) * 0.085,
      p.z + vertices.getZ(i) * HALF_WIDTH * 2);
  }
  deckGeometry.computeVertexNormals();
  const options = { anisotropy: maxAnisotropy };
  const blueprint = own(createCanvasTexture(1536, 256, drawDeck, options).texture);
  const deckTop = own(createBoilingCrayonMaterial({ map: blueprint, uvJitter: 0.00035 }));
  const flutes = own(createCardboardEdgeTexture());
  flutes.repeat.x = 12;
  flutes.anisotropy = maxAnisotropy;
  const edge = own(new THREE.MeshBasicMaterial({ map: flutes, toneMapped: false }));
  const kraft = pigment('#BA956D');
  const deck = new THREE.Mesh(deckGeometry, [edge, edge, deckTop, kraft, edge, edge]);
  span.add(deck);
  block(span, edge, 1.48, 2.556, 0.55, 1.84, 0.085, 2 * HALF_WIDTH);
  block(span, deckTop, 1.48, 2.600, 0.55, 1.84, 0.005, 2 * HALF_WIDTH);

  // Batch the folded diagonals and the continuous top chords on both sides.
  const railMatrices = [];
  const foldMatrices = [];
  const beam = new THREE.Object3D();
  const xAxis = new THREE.Vector3(1, 0, 0);
  function beamBetween(batch, start, end, thickness) {
    const direction = end.clone().sub(start);
    beam.scale.set(direction.length(), thickness, thickness);
    beam.quaternion.setFromUnitVectors(xAxis, direction.normalize());
    beam.position.lerpVectors(start, end, 0.5);
    beam.updateMatrix();
    batch.push(beam.matrix.clone());
  }
  for (const side of [-1, 1]) {
    let lastBase, lastTop;
    for (let i = 0; i <= SEGMENTS; i++) {
      const base = curve.getPoint(0.01 + 0.98 * i / SEGMENTS);
      base.z += side * (HALF_WIDTH - 0.02);
      const top = base.clone();
      top.y += 0.18;
      if (i > 0) {
        beamBetween(railMatrices, lastTop, top, 0.035);
        if (i % 2) beamBetween(foldMatrices, lastBase, top, 0.025);
        else beamBetween(foldMatrices, lastTop, base, 0.025);
      }
      if (i % 6 === 0) beamBetween(foldMatrices, base, top, 0.035);
      lastBase = base;
      lastTop = top;
    }
  }
  for (const [batch, color] of [[railMatrices, CYAN], [foldMatrices, '#75C8D0']]) {
    const beams = own(new THREE.InstancedMesh(cube, pigment(color), batch.length));
    batch.forEach((matrix, i) => beams.setMatrixAt(i, matrix));
    span.add(beams);
  }

  const hitMaterial = own(new THREE.MeshBasicMaterial({ visible: false }));
  const glowMap = own(createCanvasTexture(64, 64, (ctx, w, h) => {
    const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    glow.addColorStop(0, 'rgba(0,180,216,0.82)');
    glow.addColorStop(0.4, 'rgba(0,180,216,0.46)');
    glow.addColorStop(1, 'rgba(0,180,216,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }, options).texture);
  const glowMaterial = own(new THREE.MeshBasicMaterial({
    map: glowMap, transparent: true, depthWrite: false, toneMapped: false,
  }));
  const glowGeometry = own(new THREE.PlaneGeometry(0.45, 0.31));
  const hitboxes = [];
  const lamps = [];
  const piers = [0.11, 0.30, 0.50, 0.70, 0.89].map((t, i) => {
    const { x, y, z } = curve.getPoint(t);
    const pier = new THREE.Group();
    pier.name = `criterionPier${i}`;
    pier.position.set(x, 0, z);
    span.add(pier);
    const concrete = pigment('#A49E90');
    const lens = pigment('#BDB6A4');
    const height = y - 0.08;
    block(pier, concrete, 0, height / 2, -0.35, 0.18, height, 0.26);
    block(pier, concrete, 0, 0.05, -0.35, 0.32, 0.10, 0.40);
    block(pier, concrete, 0, height - 0.04, 0, 0.23, 0.09, 2 * HALF_WIDTH);
    block(pier, lens, 0, height - 0.04, HALF_WIDTH, 0.17, 0.065, 0.035);
    const halo = new THREE.Mesh(glowGeometry, glowMaterial);
    halo.position.set(0, height - 0.04, HALF_WIDTH + 0.006);
    pier.add(halo);
    lamps.push({ concrete, lens, halo });
    const hit = block(pier, hitMaterial, 0, y / 2, 0, 0.42, y + 0.12, 1.26);
    hit.userData.criterionIndex = i;
    hitboxes.push(hit);
    return pier;
  });

  const stops = [
    [-3.70, 'SENSORS', '#E85C50'], [-2.65, 'CAR API', '#D97706'], [-1.60, 'SILOS', '#E85C50'],
  ];
  for (const [x, title, accent] of stops) {
    const stump = paper(span, (ctx, w, h) => drawStump(ctx, w, h, title, accent),
      0.80, 0.39, 384, 188, x, 0.035, 1.72);
    stump.setHingeAngle(-Math.PI / 2);
  }

  const mast = pigment('#466D76');
  const bannerY = 4.04;
  for (const t of [0.36, 0.64]) {
    const base = curve.getPoint(t);
    block(span, mast, base.x, (base.y + bannerY) / 2, base.z - HALF_WIDTH + 0.02,
      0.04, bannerY - base.y, 0.045);
  }
  const banner = paper(span, drawBanner, 2.62, 0.34, 1024, 132, -2.65, bannerY, -0.03);

  let active = -1;
  let popAge = 0;
  let disposed = false;
  function highlightCriterion(idx) {
    if (!Number.isInteger(idx) || idx < -1 || idx >= piers.length) return;
    active = idx;
    lamps.forEach(({ concrete, lens, halo }, i) => {
      concrete.color.set(i === idx ? CYAN : '#A49E90');
      lens.color.set(i === idx ? GOLD : '#BDB6A4');
      halo.visible = i === idx;
    });
  }
  function popIn(dt) {
    popAge = THREE.MathUtils.clamp(popAge + dt, 0, 0.8);
    span.scale.y = 0.025 + 0.975 * THREE.MathUtils.smoothstep(popAge, 0, 0.65);
    span.position.y = curve.v0.y * (1 - span.scale.y);
    banner.setHingeAngle((THREE.MathUtils.smoothstep(popAge, 0.42, 0.8) - 1) * Math.PI / 2);
  }
  function update(dt, elapsed, boilTime = elapsed) {
    deckTop.uniforms.uTime.value = boilTime % 3600;
    if (active >= 0) glowMaterial.opacity = 0.8 + 0.2 * Math.cos(elapsed * 4);
  }
  function reset() {
    highlightCriterion(-1);
    popAge = 0;
    popIn(0);
    glowMaterial.opacity = 1;
    deckTop.uniforms.uTime.value = 0;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    resources.forEach(resource => resource.dispose());
    span.clear();
    group.clear();
    hitboxes.length = 0;
    piers.length = 0;
    lamps.length = 0;
    resources.length = 0;
    active = -1;
  }
  reset();
  return {
    group, curve, piers, hitboxes, highlightCriterion, popIn, update, reset, dispose,
    get unfoldScale() { return span.scale.y; },
  };
}
