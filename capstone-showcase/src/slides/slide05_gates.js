import * as THREE from 'three';
import { projectData } from '../data/projectData.js';
import { createPaperCutout } from '../engine/paperCutout.js';
import { createBoilingCrayonMaterial } from '../engine/shaders.js';
import { createCanvasTexture, createCardboardEdgeTexture, createCrayonHatchTexture } from '../engine/textures.js';

export const GATE_XS = [2.0, 8.8, 15.6, 22.4];
export const SUBSYSTEMS = ['vision', 'eta', 'app', 'validate'];

const INK = '#24333A';
const CREAM = '#FFF6DF';
const FOLDED = -Math.PI / 2;
const GATES = [
  { title: 'GATE 01 · O3 EDGE CV', accent: '#00B4D8', ids: ['O3'],
    lines: ['6/6 IN (video5 f344-709)', '· 0 empty · v6 mAP50 0.7665'] },
  { title: 'GATE 02 · O1–O2 KALMAN ETA', accent: '#F4C430', ids: ['O1', 'O2'],
    lines: ['Time [s,v] + Spatial Pace KF', '(l=800m) + OTD/GNSS tags'] },
  { title: 'GATE 03 · O5–O6 SYNC & UI', accent: '#E63946', ids: ['O5', 'O6'],
    lines: ['BusSnapshot v2 + React/Leaflet', 'build (8.31s, 272.62 kB)'] },
  { title: 'GATE 04 · O4 & O7 PI QA', accent: '#16A34A', ids: ['O4', 'O7'],
    lines: ['36-file SHA-256 Pi ZIP', '+ 83/83 pytest (4.67s)', '10.71 proc / 9.22 e2e FPS'] },
];

function drawBanner(ctx, w, h, gate) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = gate.accent;
  ctx.fillRect(0, 0, w, 21);
  ctx.strokeStyle = '#A1A99D';
  ctx.strokeRect(12, 32, w - 24, h - 44);
  ctx.fillStyle = CREAM;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px system-ui';
  ctx.fillText(gate.title, w / 2, h * 0.55, w - 56);
}

function drawProof(ctx, w, h, gate) {
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = gate.accent;
  ctx.fillRect(0, 0, 15, h);
  ctx.fillStyle = INK;
  ctx.font = 'bold 30px system-ui';
  ctx.fillText('HOW WE MEASURE IT', 38, 61);
  ctx.fillRect(38, 79, w - 78, 2);
  ctx.font = '600 37px system-ui';
  gate.lines.forEach((line, i) => ctx.fillText(line, 38, 150 + i * 54, w - 76));
  if (gate.ids.includes('O7')) {
    ctx.font = '24px system-ui';
    ctx.fillText('FPS measured on the host CPU', 38, h - 28);
  }
}

function drawObjectiveNotes(ctx, w, h, objectives) {
  ctx.fillStyle = '#EDDFC3';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = INK;
  ctx.font = '23px system-ui';
  let y = 42;
  for (const { id, measure } of objectives) {
    let line = id + ' ·';
    for (const word of measure.split(' ')) {
      const next = line + ' ' + word;
      if (ctx.measureText(next).width > w - 64) {
        ctx.fillText(line, 32, y);
        y += 30;
        line = word;
      } else {
        line = next;
      }
    }
    ctx.fillText(line, 32, y);
    y += 46;
  }
}

export function createSlide05Gates({ maxAnisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'slide05Gates';
  const resources = new Set();
  const cutouts = [];
  const hitboxes = [];
  const options = { anisotropy: maxAnisotropy };
  function own(resource) {
    resources.add(resource);
    return resource;
  }
  function paper(draw, width, height, settings) {
    const cutout = createPaperCutout(draw, width, height, { ...options, ...settings });
    cutouts.push(cutout);
    return cutout;
  }
  function basic(color, map = null) {
    return own(new THREE.MeshBasicMaterial({ color, map, toneMapped: false }));
  }
  function place(parent, node, x, y, z) {
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  const cube = own(new THREE.BoxGeometry());
  function box(parent, material, x, y, z, w, h, d) {
    const mesh = place(parent, new THREE.Mesh(cube, material), x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }

  const asphalt = own(createCanvasTexture(256, 256, (ctx, w, h, rc) => {
    ctx.fillStyle = '#49545A';
    ctx.fillRect(0, 0, w, h);
    rc.rectangle(-10, -10, w + 20, h + 20, { seed: 71, stroke: 'none',
      fill: '#536065', fillStyle: 'hachure', hachureGap: 4, fillWeight: 1, roughness: 1.3 });
    rc.line(42, h / 2, 208, h / 2, { seed: 73, stroke: '#F4C430', strokeWidth: 5 });
    ctx.fillStyle = '#BCB99F';
    ctx.fillRect(0, 10, w, 2);
    ctx.fillRect(0, h - 12, w, 2);
  }, options).texture);
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.repeat.x = 17;
  const road = place(group, new THREE.Mesh(own(new THREE.PlaneGeometry(34, 2.5)),
    basic('#FFFFFF', asphalt)), 12, 0.02, 0);
  road.rotation.x = -Math.PI / 2;
  road.name = 'inspectionHighway';

  const edgeMap = own(createCardboardEdgeTexture());
  edgeMap.repeat.x = 52;
  edgeMap.anisotropy = maxAnisotropy;
  const curb = basic('#DAC299', edgeMap);
  for (const z of [-1.29, 1.29]) box(group, curb, 12, 0.045, z, 34, 0.09, 0.08);

  const kraft = basic('#C7A578');
  const dark = basic(INK);
  for (let i = 0; i < 5; i++) {
    const x = -1.4 + i * 6.8;
    box(group, kraft, x, 0.16, 1.68, 0.075, 0.32, 0.07);
    const marker = paper((ctx, w, h) => {
      ctx.fillStyle = '#E6DBBE';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#52605C';
      ctx.textAlign = 'center';
      ctx.font = 'bold 34px system-ui';
      ctx.fillText(i * 50 + 'm', w / 2, 43);
    }, 0.58, 0.25, { canvasW: 144, canvasH: 62 });
    place(group, marker.group, x, 0.27, 1.68);
  }

  const stripeMap = own(createCanvasTexture(512, 48, (ctx, w, h) => {
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#C94141';
    for (let x = -64; x < w; x += 84) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 30, h);
      ctx.lineTo(x + 64, 0);
      ctx.lineTo(x + 34, 0);
      ctx.fill();
    }
  }, options).texture);
  const stripes = basic('#FFFFFF', stripeMap);
  const bolt = own(new THREE.CylinderGeometry(0.095, 0.095, 0.16, 12));
  // The two sloped faces meet at the crease along the full span of the gantry.
  const profile = new THREE.Shape();
  profile.moveTo(-0.16, 0);
  profile.lineTo(0, 0.16);
  profile.lineTo(0.16, 0);
  profile.closePath();
  const cap = own(new THREE.ExtrudeGeometry(profile, { depth: 2.78, bevelEnabled: false }));
  const hatch = own(createCrayonHatchTexture('#FFFFFF', '#776643'));
  hatch.anisotropy = maxAnisotropy;
  hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping;
  const hitGeometry = own(new THREE.BoxGeometry(2.8, 3.25, 3.0));
  const hitMaterial = own(new THREE.MeshBasicMaterial({ visible: false }));
  const gates = GATES.map((gate, i) => {
    const x = GATE_XS[i];
    const pillars = place(group, new THREE.Group(), x, 0, 0);
    const accent = own(createBoilingCrayonMaterial({ color: gate.accent, map: hatch }));
    for (const z of [-1.25, 1.25]) {
      box(pillars, kraft, 0, 1.225, z, 0.2, 2.45, 0.18);
      box(pillars, accent, 0, 1.225, z + 0.093, 0.12, 2.45, 0.012);
      box(pillars, dark, 0, 0.12, z, 0.28, 0.24, 0.24);
    }
    const crossbar = place(pillars, new THREE.Group(), 0, 2.45, 0);
    box(crossbar, kraft, 0, -0.07, 0, 0.24, 0.14, 2.78);
    place(crossbar, new THREE.Mesh(cap, accent), 0, 0, -1.39);
    box(crossbar, kraft, 0, 0.158, 0, 0.028, 0.018, 2.78);
    const banner = paper((ctx, w, h) => drawBanner(ctx, w, h, gate), 2.6, 0.72,
      { canvasW: 640, canvasH: 180 });
    // The crossbar spans the road. The sign faces the side-tracking camera.
    place(crossbar, banner.group, 0, 0.025, 1.25);

    box(pillars, kraft, -0.13, 0.95, -1.18, 0.30, 0.21, 0.20);
    const socket = place(pillars, new THREE.Group(), -0.23, 0.95, -1.10);
    socket.rotation.y = -Math.PI / 2; // Local +X runs across the road towards +Z.
    const armPivot = place(socket, new THREE.Group(), 0, 0, 0);
    armPivot.name = 'armPivot';
    box(armPivot, stripes, 1.10, 0, 0, 2.20, 0.135, 0.085);
    const pin = place(socket, new THREE.Mesh(bolt, dark), 0, 0, 0);
    pin.rotation.x = Math.PI / 2;

    const objectives = gate.ids.map(id => projectData.objectives.find(objective => objective.id === id));
    const flap = paper((ctx, w, h) => drawProof(ctx, w, h, gate), 2.50, 1.32,
      { canvasW: 640, canvasH: 346, backDrawFn: (ctx, w, h) => drawObjectiveNotes(ctx, w, h, objectives) });
    // Post the proof flap left-clear and high above busRig so neither bus nor banner clips it.
    box(group, kraft, x - 2.85, 0.88, -1.78, 0.09, 1.76, 0.09);
    place(group, flap.group, x - 2.85, 1.76, -1.75);
    flap.group.name = 'proofFlap';
    const hitbox = place(group, new THREE.Mesh(hitGeometry, hitMaterial), x, 1.60, 0);
    hitbox.name = 'gateHitbox';
    hitbox.userData.gateIndex = i;
    hitboxes.push(hitbox);
    return { pillars, crossbar, armPivot, flap, accent, armVelocity: 0 };
  });

  let activeGate = -1;
  let popAge = 0;
  let disposed = false;
  function setActiveGate(idx) {
    if (Number.isInteger(idx)) activeGate = THREE.MathUtils.clamp(idx, -1, gates.length - 1);
  }
  function popIn(dt) {
    popAge += Math.max(0, dt);
    gates.forEach(({ pillars, crossbar }, i) => {
      const age = popAge - i * 0.20;
      pillars.rotation.z = (1 - THREE.MathUtils.smoothstep(age, 0, 0.48)) * Math.PI / 2;
      crossbar.rotation.x = (1 - THREE.MathUtils.smoothstep(age, 0.32, 0.80)) * -Math.PI / 2;
    });
  }
  function update(dt, elapsed, boilTime = elapsed) {
    const step = Math.max(0, dt);
    const decay = Math.exp(-12 * step);
    gates.forEach((gate, i) => {
      gate.accent.uniforms.uTime.value = boilTime % 3600;
      const unlocked = activeGate >= i;
      const target = unlocked ? 1.22 : 0;
      // Analytic critically damped spring preserves velocity if the target reverses.
      const offset = gate.armPivot.rotation.z - target;
      const slope = gate.armVelocity + 12 * offset;
      gate.armPivot.rotation.z = target + (offset + slope * step) * decay;
      gate.armVelocity = (gate.armVelocity - 12 * slope * step) * decay;
      const targetAngle = unlocked ? 0 : FOLDED;
      gate.flap.springTo(targetAngle, step, 150, 22);
      gate.flap.group.visible = unlocked || Math.abs(gate.flap.springState.angle - FOLDED) > 0.04;
    });
  }
  function reset() {
    activeGate = -1;
    popAge = 0;
    popIn(0);
    for (const gate of gates) {
      gate.armPivot.rotation.z = 0;
      gate.armVelocity = 0;
      gate.flap.setHingeAngle(FOLDED);
      gate.flap.group.visible = false;
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    cutouts.forEach(cutout => cutout.dispose());
    resources.forEach(resource => resource.dispose());
    group.clear();
  }
  reset();
  return { group, hitboxes, setActiveGate, popIn, update, reset, dispose };
}
