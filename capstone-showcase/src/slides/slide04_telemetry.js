import * as THREE from 'three';
import { projectData } from '../data/projectData.js';
import { createPaperCutout } from '../engine/paperCutout.js';
import { createCanvasTexture } from '../engine/textures.js';
import { createSlide03Street } from './slide03_street.js';

const SCOPE_CARD = projectData.problemContext.scope.card;
const CYAN = '#00B4D8';
const EMERALD = '#72b887';
const INK = '#203b39';
const PAPER = '#fff1d2';
const FOLDED = -Math.PI / 2;
const SCAN_DURATION = 1.6;
const ROOF = new THREE.Vector3(-1.4, 2.15, 0.35);

function label(ctx, words, x, y, size, color, width) {
  ctx.font = `bold ${size}px ui-monospace, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(words, x, y, width);
}

function drawPhone(ctx, w, h) {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(2, 2, w - 4, h - 4, 25);
  ctx.fill();
  ctx.fillStyle = '#d8f5eb';
  ctx.fillRect(35, 14, w - 90, h - 28);
  ctx.fillStyle = CYAN;
  ctx.fillRect(35, 14, w - 90, 8);
  ctx.fillStyle = EMERALD;
  ctx.beginPath();
  ctx.arc(w - 28, h / 2, 12, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, SCOPE_CARD.phoneDisplay, w / 2 - 10, h / 2 + 2, 40, INK, w - 114);
}

function drawBadge(ctx, w, h) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PAPER;
  ctx.fillRect(5, 5, w - 10, h - 10);
  ctx.fillStyle = CYAN;
  ctx.fillRect(5, 5, 13, h - 10);
  label(ctx, SCOPE_CARD.telemetryPill, w / 2 + 5, h / 2, 48, INK, w - 48);
}

// The skyline art uses a common 560 x 320 sheet with its hinge at the bottom.
function shape(ctx, path, color) {
  const outline = new Path2D(path);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#594c3a';
  ctx.lineWidth = 3;
  ctx.fill(outline);
  ctx.stroke(outline);
}

function drawCampus(ctx) {
  shape(ctx, 'M78 319 V129 H107 V319 Z M450 319 V129 H480 V319 Z', '#ae895d');
  for (const x of [78, 450]) {
    ctx.save();
    ctx.translate(x, 0);
    shape(ctx, 'M8 134 V54 H13 V134 Z M13 55 L78 60 L58 75 L76 86 L13 83 Z', EMERALD);
    ctx.restore();
  }
  shape(ctx, 'M145 318 V120 H161 V94 L279 35 L397 94 V120 H412 V318 H354 V212 C354 125 203 125 203 212 V318 Z', '#cfac76');
  shape(ctx, 'M154 99 L279 28 L404 99 L398 110 L280 51 L161 110 Z', '#a77850');
  shape(ctx, 'M166 12 H392 V46 H166 Z', '#d8f5eb');
  label(ctx, SCOPE_CARD.deploymentTiers[0], 279, 29, 21, INK, 214);
}

function drawCity(ctx) {
  shape(ctx, 'M12 318 V162 H60 V102 H102 V158 H142 V60 H196 V139 H228 V84 H285 V168 H324 V53 H371 V108 H416 V80 H464 V158 H502 V137 H546 V318 Z', '#b6a17f');
  shape(ctx, 'M8 318 V221 H52 V181 H115 V218 H158 V152 H220 V204 H256 V120 H310 V191 H359 V159 H409 V211 H448 V178 H510 V225 H550 V318 Z', '#8b997f');
  ctx.fillStyle = PAPER;
  for (const [x, y] of [[60, 192], [168, 164], [266, 132], [369, 171], [458, 190]]) {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) ctx.fillRect(x + col * 12, y + row * 14, 6, 8);
    }
  }
  for (const [x, y] of [[90, 85], [348, 39], [472, 124]]) {
    ctx.save();
    ctx.translate(x, y);
    shape(ctx, 'M0 23 C-4 17 -16 6 -16 -4 A16 16 0 1 1 16 -4 C16 6 4 17 0 23 Z', CYAN);
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.arc(0, -5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  shape(ctx, 'M110 10 H450 V46 H110 Z', '#d8f5eb');
  label(ctx, SCOPE_CARD.deploymentTiers[1], 280, 28, 22, INK, 330);
}

function drawRegion(ctx) {
  shape(ctx, 'M14 318 V204 Q135 76 279 80 Q423 84 546 206 V318 H514 V228 Q464 171 402 150 V318 H378 V141 Q280 105 183 141 V318 H159 V150 Q93 175 46 227 V318 Z', '#c4aa80');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.setLineDash([11, 8]);
  ctx.stroke(new Path2D('M23 207 Q278 -20 537 207'));
  ctx.setLineDash([]);
  ctx.strokeStyle = '#2c897c';
  ctx.lineWidth = 7;
  ctx.stroke(new Path2D('M75 128 L234 35 L413 86 L502 41'));
  for (const [x, y] of [[75, 128], [234, 35], [413, 86], [502, 41]]) {
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  shape(ctx, 'M165 10 H395 V46 H165 Z', '#caead7');
  label(ctx, SCOPE_CARD.deploymentTiers[2], 279, 28, 21, INK, 215);
}

function createScan() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: {
      uScan: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(CYAN) },
    },
    vertexShader: `
      varying vec2 vGround;
      void main() {
        vGround = vec2(position.x, -position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uScan;
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vGround;
      void main() {
        vec2 p = vGround - vec2(-1.4, 0.35);
        float trail = 18.0 * uScan - length(p);
        float aa = max(fwidth(trail), 0.018);
        float rings = 1.0 - smoothstep(0.035, 0.035 + aa, abs(trail));
        rings += 0.48 * (1.0 - smoothstep(0.025, 0.025 + aa, abs(trail - 0.42)));
        rings += 0.23 * (1.0 - smoothstep(0.025, 0.025 + aa, abs(trail - 0.84)));
        vec2 gridDist = abs(fract(p + 0.5) - 0.5) / max(fwidth(p), vec2(0.001));
        float grid = 1.0 - smoothstep(0.4, 1.4, min(gridDist.x, gridDist.y));
        float wake = smoothstep(0.0, 0.18, trail) * exp(-1.15 * max(trail, 0.0));
        float alpha = rings * 0.86 + wake * (0.035 + grid * (0.22 + 0.03 * sin(uTime * 5.0)));
        gl_FragColor = vec4(uColor, alpha * (1.0 - smoothstep(0.87, 1.0, uScan)));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), material);
  mesh.name = 'radialScan';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.035;
  mesh.renderOrder = 2;
  return mesh;
}

export function createSlide04Telemetry({ maxAnisotropy = 4, busRig = null } = {}) {
  const group = new THREE.Group();
  group.name = 'slide04Telemetry';
  const street = createSlide03Street({ maxAnisotropy, busRig });
  const scan = createScan();
  group.add(street.group, scan);
  street.group.getObjectByName('waitingPhone').visible = false;
  // Elevate the RTCI corridor and depot slightly into the open sky window for Slide 4 clarity.
  const corridor = street.group.getObjectByName('bunchingCorridor');
  if (corridor) corridor.position.set(-1.75, 1.55, -7.2);
  const depot = street.group.getObjectByName('depot');
  if (depot) depot.position.set(-0.55, 1.35, -7.8);
  // createCorridor builds each miniature body first and gives it its own material.
  const cyanBodies = [1, 3].map(i => street.group.getObjectByName('corridorBus' + i).children[0].material);

  const cutouts = [];
  function card(name, draw, w, h, cw, ch, x, y, z, silhouette = false) {
    const cutout = createPaperCutout(draw, w, h, { canvasW: cw, canvasH: ch, anisotropy: maxAnisotropy });
    cutout.group.name = name;
    cutout.group.position.set(x, y, z);
    if (silhouette) {
      const [edge,,,,front,back] = cutout.mesh.material;
      edge.visible = false;
      front.alphaTest = back.alphaTest = 0.45;
      back.map = cutout.frontTexture;
      const { normal, uv } = cutout.mesh.geometry.attributes;
      for (let i = 0; i < uv.count; i++) {
        if (normal.getZ(i) < 0) uv.setX(i, 1 - uv.getX(i));
      }
    }
    group.add(cutout.group);
    cutouts.push(cutout);
    return cutout;
  }
  const phone = card('livePhone', drawPhone, 2.38, 0.50, 920, 192, -2.55, 2.18, -0.95, true);
  const badge = card('packetBadge', drawBadge, 1.86, 0.30, 620, 100, -0.08, 2.86, -0.45);
  const tiers = [
    [SCOPE_CARD.deploymentTiers[0], drawCampus],
    [SCOPE_CARD.deploymentTiers[1], drawCity],
    [SCOPE_CARD.deploymentTiers[2], drawRegion],
  ].map(([name, draw], i) => card(name, draw, 3.45, 2.75, 560, 320, -4.35, 0.75 + i * 0.04, -5 - i * 0.04, true));

  const resources = new Set([scan.geometry, scan.material]);
  const sphere = new THREE.SphereGeometry(0.059, 12, 10);
  const core = new THREE.MeshBasicMaterial({ color: '#ecfff4', toneMapped: false });
  const { texture: glow } = createCanvasTexture(64, 64, ctx => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.3, 'rgba(255,255,255,0.8)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  });
  resources.add(glow);
  resources.add(sphere);
  resources.add(core);
  const routes = [
    { end: [-1.42, 2.18, -0.95], bend: [-1.38, 2.52, -0.22], color: CYAN },
    { end: [-0.2, 1.35, 0.75], bend: [-0.35, 2.48, 0.68], color: '#16A34A' },
    { end: [-0.55, 2.08, -7.2], bend: [-0.28, 3.22, -2.55], color: CYAN },
  ].map(({ end, bend, color }) => {
    const curve = new THREE.QuadraticBezierCurve3(ROOF, new THREE.Vector3(...bend), new THREE.Vector3(...end));
    const tube = new THREE.TubeGeometry(curve, 48, 0.028, 8, false);
    const ink = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.88 });
    const halo = new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, toneMapped: false });
    resources.add(tube);
    resources.add(ink);
    resources.add(halo);
    group.add(new THREE.Mesh(tube, ink));
    const packets = [0, 1].map(() => {
      const packet = new THREE.Mesh(sphere, core);
      const light = new THREE.Sprite(halo);
      light.scale.set(0.32, 0.32, 1);
      packet.add(light);
      group.add(packet);
      return packet;
    });
    return { curve, packets, length: curve.getLength() };
  });

  let activeTier = 0;
  let packetTime = 0;
  let disposed = false;
  function placePackets() {
    routes.forEach(({ curve, packets, length }, route) => {
      const phase = packetTime * 1.45 / length + route / 6;
      packets.forEach((packet, i) => curve.getPointAt((phase + i * 0.5) % 1, packet.position));
    });
  }
  function triggerScan() {
    scan.material.uniforms.uScan.value = 0;
    scan.material.uniforms.uTime.value = 0;
    scan.visible = true;
  }
  function setScopeTier(tier) {
    if (Number.isInteger(tier) && tier >= 0 && tier < tiers.length) {
      activeTier = tier;
      tiers[tier].group.visible = true;
    }
  }
  function popIn(dt) {
    street.popIn(dt * 4);
  }
  function update(dt, elapsed, boilTime = elapsed) {
    street.update(dt, elapsed, boilTime);
    packetTime += dt;
    placePackets();
    phone.group.position.y = 2.18 + 0.032 * Math.sin(packetTime * 2.3);
    badge.group.position.y = 2.86 + 0.018 * Math.sin(packetTime * 1.7);
    tiers.forEach((tier, i) => {
      if (!tier.group.visible) return;
      const target = i === activeTier ? 0 : FOLDED;
      const angle = tier.springTo(target, dt, 175, 23);
      if (Math.abs(angle - target) < 0.001 && Math.abs(tier.springState.velocity) < 0.01) {
        tier.setHingeAngle(target);
        tier.group.visible = i === activeTier;
      }
    });
    if (scan.visible) {
      const { uScan, uTime } = scan.material.uniforms;
      uScan.value = Math.min(1, uScan.value + dt / SCAN_DURATION);
      uTime.value = uScan.value * SCAN_DURATION;
      scan.visible = uScan.value < 1;
    }
  }
  function reset() {
    street.reset();
    street.corridorSim.setRTCI(true);
    cyanBodies.forEach(material => material.color.set(CYAN));
    street.setRushIntensity(0.65);
    activeTier = 0;
    tiers.forEach((tier, i) => {
      tier.setHingeAngle(FOLDED);
      tier.group.visible = i === activeTier;
    });
    phone.group.position.y = 2.18;
    badge.group.position.y = 2.86;
    packetTime = 0;
    placePackets();
    scan.visible = false;
    scan.material.uniforms.uScan.value = scan.material.uniforms.uTime.value = 0;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    street.dispose();
    cutouts.forEach(cutout => cutout.dispose());
    resources.forEach(resource => resource.dispose());
    group.clear();
  }
  reset();
  return { group, triggerScan, setScopeTier, popIn, update, reset, dispose };
}
