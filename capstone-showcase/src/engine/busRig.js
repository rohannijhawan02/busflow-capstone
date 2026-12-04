import * as THREE from 'three';
import {
  createBoilingCrayonMaterial, createBoilingOutlineMaterial, createStaticCanvasMaterial, updateShaderTime,
} from './shaders.js';

const INK = 0x222222;
const CYAN = 0x00b4d8;
export const WHEEL_RADIUS = 0.275;
const HALF_PI = Math.PI / 2;
const clamp01 = (value) => THREE.MathUtils.clamp(value, 0, 1);

function group(parent, name, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const node = new THREE.Mesh(geometry, material);
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function box(parent, material, w, h, d, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
}

const basic = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

function canvasMap(w, h, anisotropy, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

function hatchMap(anisotropy) {
  const map = canvasMap(128, 128, anisotropy, (ctx, w, h) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      const x = (i * 47 + i * i * 7) % w;
      const y = (i * 83 + Math.floor(i / 7) * 13) % h;
      ctx.strokeStyle = i % 3 ? '#79523218' : '#513f2a24';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 5 + i % 13, y + (i % 3 ? -5 : 8));
      ctx.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function hubMap(anisotropy) {
  return canvasMap(128, 128, anisotropy, (ctx) => {
    ctx.translate(64, 64);
    ctx.fillStyle = '#d4c2a3';
    ctx.fillRect(-64, -64, 128, 128);
    ctx.strokeStyle = '#504b43';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 53, 51, 0.14, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.fillStyle = '#373a38';
      ctx.beginPath();
      ctx.ellipse(32, 0, 8, 5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f4c430';
    ctx.fillRect(-11, -9, 22, 18);
  });
}

// A single side stamping contains the open windows, wheel arches and boarding door.
function sideProfile(doorSide, windows) {
  const s = new THREE.Shape();
  s.moveTo(-1.74, 0.32);
  for (const axle of [-1.12, 1.12]) {
    s.lineTo(axle - 0.36, 0.32);
    s.absarc(axle, 0.32, 0.36, Math.PI, 0, true);
    if (doorSide && axle < 0) {
      s.lineTo(0.075, 0.32);
      s.lineTo(0.075, 1.44);
      s.lineTo(0.655, 1.44);
      s.lineTo(0.655, 0.32);
    }
  }
  s.lineTo(1.72, 0.32);
  s.quadraticCurveTo(1.81, 0.34, 1.78, 0.61);
  s.lineTo(1.69, 1.39);
  s.quadraticCurveTo(1.67, 1.54, 1.49, 1.54);
  s.lineTo(-1.57, 1.54);
  s.quadraticCurveTo(-1.75, 1.54, -1.75, 1.37);
  s.closePath();
  for (const [left, right] of windows) {
    const hole = new THREE.Path();
    hole.moveTo(left, 0.89);
    hole.lineTo(left, 1.42);
    hole.lineTo(right, 1.42);
    hole.lineTo(right, 0.89);
    hole.closePath();
    s.holes.push(hole);
  }
  return s;
}

function buildCabin(body, paint, outline, ink) {
  const windowTint = new THREE.MeshBasicMaterial({
    color: 0x608493, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const windows = [[-1.60, -0.91], [-0.82, -0.02], [0.75, 1.55]];
    if (side < 0) windows.push([0.075, 0.655]);
    const geometry = new THREE.ExtrudeGeometry(sideProfile(side > 0, windows), {
      depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.014,
      bevelSegments: 2, curveSegments: 12,
    });
    const panel = mesh(body, geometry, paint, 0, 0, side * 0.628 - 0.0225);
    panel.add(new THREE.Mesh(geometry, outline));
    panel.castShadow = true;
    for (const [left, right] of windows) {
      mesh(body, new THREE.PlaneGeometry(right - left, 0.53), windowTint, (left + right) / 2, 1.155, side * 0.61);
    }
    // Side livery stops at the doorway and clears the tops of the wheel arches.
    const strips = side > 0 ? [[-0.84, 1.76], [1.18, 0.98]] : [[0, 3.45]];
    for (const [x, length] of strips) {
      box(body, ink, length, 0.038, 0.012, x, 0.766, side * 0.673);
    }
  }
  box(body, paint, 0.15, 0.52, 1.25, 1.70, 0.61, 0);
  box(body, paint, 0.12, 1.13, 1.23, -1.67, 0.92, 0);
  box(body, ink, 0.12, 0.092, 1.32, 1.75, 0.37, 0);
  box(body, ink, 0.11, 0.087, 1.29, -1.73, 0.37, 0);
  const glazing = new THREE.MeshBasicMaterial({
    color: 0x294452, transparent: true, opacity: 0.77, depthWrite: false,
  });
  const glass = box(body, glazing, 0.025, 0.58, 1.20, 1.656, 1.155, 0);
  glass.name = 'windshield';
  glass.rotation.z = 0.105;
  box(body, ink, 0.03, 0.58, 0.022, 1.678, 1.155, 0).rotation.z = glass.rotation.z;
  box(body, ink, 0.044, 0.054, 1.23, 1.701, 0.87, 0);
  box(body, ink, 0.10, 0.08, 1.27, 1.64, 1.465, 0);
  for (const z of [-0.31, 0.31]) {
    box(body, ink, 0.018, 0.017, 0.31, 1.704, 0.982, z).rotation.x = -0.19;
  }
  for (const y of [0.48, 0.53, 0.58]) box(body, ink, 0.017, 0.018, 0.41, 1.783, y, 0);
}

function buildInterior(body, ink) {
  const deck = basic(0x99826a);
  const canvas = basic(0xd8b68b);
  const blue = basic(0x39718a);
  const floor = new THREE.Shape();
  floor.moveTo(-1.66, -0.59);
  floor.lineTo(0.075, -0.59);
  floor.lineTo(0.075, -0.376);
  floor.lineTo(0.655, -0.376);
  floor.lineTo(0.655, -0.59);
  floor.lineTo(1.63, -0.59);
  floor.lineTo(1.63, 0.59);
  floor.lineTo(-1.66, 0.59);
  floor.closePath();
  const deckShape = new THREE.ExtrudeGeometry(floor, { depth: 0.085, bevelEnabled: false });
  mesh(body, deckShape, deck, 0, 0.6125, 0).rotation.x = -HALF_PI;
  box(body, canvas, 3.15, 0.018, 0.32, -0.02, 0.708, 0);
  for (const side of [-1, 1]) {
    const rows = side > 0 ? [-1.32, -0.76, -0.24] : [-1.24, -0.44, 0.46];
    for (const x of rows) {
      const seat = group(body, 'seat', x, 0.70, side * 0.385);
      box(seat, ink, 0.075, 0.13, 0.17, 0, 0.065, 0);
      box(seat, canvas, 0.31, 0.07, 0.29, 0, 0.16, 0);
      box(seat, blue, 0.067, 0.27, 0.30, -0.133, 0.295, 0).rotation.z = 0.09;
    }
  }
  for (let step = 0; step < 3; step++) {
    box(body, step === 0 ? ink : deck, 0.54, 0.115, 0.115, 0.365, 0.34 + step * 0.115, 0.666 - step * 0.115);
  }
  mesh(body, new THREE.CylinderGeometry(0.015, 0.015, 0.83, 10), ink, 0.63, 0.995, 0.53);
  box(body, ink, 0.18, 0.105, 0.45, 1.53, 0.858, -0.31);
  const steeringWheel = new THREE.TorusGeometry(0.087, 0.012, 8, 18);
  mesh(body, steeringWheel, ink, 1.415, 0.934, -0.31).rotation.y = 1.02;
  const pod = group(body, 'doorwayCamera', 0.37, 1.435, 0.43);
  box(pod, ink, 0.09, 0.052, 0.25, 0, 0.015, 0.125);
  box(pod, basic(0x317459), 0.23, 0.046, 0.14, 0, 0, 0);
  box(pod, ink, 0.057, 0.012, 0.052, -0.031, 0.027, -0.008);
  box(pod, canvas, 0.038, 0.03, 0.057, -0.102, 0.030, 0.023);
  box(pod, ink, 0.094, 0.053, 0.077, 0, -0.036, 0.018);
  const lens = mesh(pod, new THREE.CylinderGeometry(0.027, 0.027, 0.022, 14), basic(0x678998), 0, -0.068, 0.018);
  lens.rotation.x = -0.18;
  mesh(pod, new THREE.SphereGeometry(0.015, 8, 6), basic(0x7efffa), 0.078, 0.027, 0.045);
}

function roofFlap(body, side, paint, ink) {
  const pivot = group(body, side < 0 ? 'leftRoofFlap' : 'rightRoofFlap', 0, 1.56, side * 0.66);
  const panel = box(pivot, paint, 3.30, 0.054, 0.655, -0.025, 0, -side * 0.33);
  panel.castShadow = true;
  for (const x of [-1.25, -0.46, 0.38, 1.16]) {
    box(pivot, ink, 0.014, 0.012, 0.59, x, 0.028, -side * 0.33);
  }
  return pivot;
}

function routeBoard(body, anisotropy, ink) {
  const arch = new THREE.Shape();
  arch.moveTo(-0.52, 0);
  arch.lineTo(0.52, 0);
  arch.lineTo(0.52, 0.14);
  arch.quadraticCurveTo(0.50, 0.235, 0, 0.235);
  arch.quadraticCurveTo(-0.50, 0.235, -0.52, 0.14);
  arch.closePath();
  const header = mesh(body, new THREE.ExtrudeGeometry(arch, {
    depth: 0.06, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 2,
  }), ink, 1.62, 1.448, 0);
  header.rotation.y = HALF_PI;
  function draw(ctx, text) {
    ctx.fillStyle = '#282e2c';
    ctx.fillRect(0, 0, 512, 80);
    ctx.fillStyle = '#fff0bc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(text, 256, 42, 494);
  }
  const texture = canvasMap(512, 80, anisotropy, ctx => draw(ctx, 'CITY BUS'));
  const face = mesh(header, new THREE.PlaneGeometry(0.96, 0.15), createStaticCanvasMaterial(texture, { transparent: false }), 0, 0.092, 0.074);
  face.name = 'destinationBoard';
  return (text) => {
    draw(texture.image.getContext('2d'), String(text));
    texture.needsUpdate = true;
  };
}

function buildWheels(rig, anisotropy, ink) {
  const spins = [];
  const steering = [];
  const tires = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.17, 32);
  tires.rotateX(HALF_PI);
  const capShape = new THREE.CircleGeometry(0.163, 28);
  const cap = createStaticCanvasMaterial(hubMap(anisotropy), { transparent: false });
  const front = group(rig, 'frontSteerPivots', 1.12, WHEEL_RADIUS, 0);
  for (const x of [-1.12, 1.12]) {
    for (const side of [-1, 1]) {
      const pivot = x > 0
        ? group(front, 'steeringKnuckle', 0, 0, side * 0.613)
        : group(rig, 'rearAxle', x, WHEEL_RADIUS, side * 0.613);
      if (x > 0) steering.push(pivot);
      const wheel = mesh(pivot, tires, ink);
      wheel.name = 'wheel';
      wheel.castShadow = true;
      spins.push(wheel);
      const hub = mesh(wheel, capShape, cap, 0, 0, side * 0.088);
      if (side < 0) hub.rotation.y = Math.PI;
    }
  }
  return { spins, steering };
}

function crowdSprites(body, anisotropy) {
  // All poses live on one strip. Changing the offset never uploads new pixels.
  const atlas = canvasMap(768, 96, anisotropy, ctx => {
    const shirts = ['#3c7287', '#b76c51', '#6f8470', '#ad853d'];
    const skin = ['#c88e63', '#a86e4c', '#dab289', '#aa7958'];
    for (let frame = 0; frame < 3; frame++) {
      ctx.save();
      ctx.translate(frame * 256, 0);
      ctx.beginPath();
      ctx.rect(0, 0, 256, 96);
      ctx.clip();
      for (let i = 0; i < 8; i++) {
        const x = 15 + i * 32 + Math.sin(i + frame * 2) * 2;
        const y = 32 + (i % 3) * 7 + Math.cos(i + frame * 2) * 2;
        ctx.strokeStyle = '#332f2c';
        ctx.lineWidth = 2.5;
        ctx.fillStyle = shirts[i % 4];
        ctx.beginPath();
        ctx.ellipse(x, y + 48, 22, 29, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = skin[(i * 3) % 4];
        ctx.beginPath();
        ctx.ellipse(x, y, 13, 17, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#332f2c';
        ctx.beginPath();
        ctx.ellipse(x, y - 6, 13, 11, 0.08, Math.PI, 2 * Math.PI);
        ctx.fill();
        ctx.fillRect(x - 7, y, 3, 3);
        ctx.fillRect(x + 4, y, 3, 3);
      }
      ctx.restore();
    }
  });
  atlas.repeat.x = 1 / 3;
  const sprites = group(body, 'windowCrowdSprite');
  const material = createStaticCanvasMaterial(atlas, { side: THREE.DoubleSide });
  material.alphaTest = 0.35;
  material.transparent = false;
  // Keep the printed faces behind the pillars and out of the open doorway.
  for (const side of [-1, 1]) {
    const spans = side > 0 ? [[-0.816, 1.60], [1.148, 0.82]] : [[0, 3.22]];
    for (const [x, width] of spans) {
      mesh(sprites, new THREE.PlaneGeometry(width, 0.51), material, x, 1.148, side * 0.572);
    }
  }
  sprites.visible = false;
  return { sprites, atlas };
}

function highlights(rig, body, anisotropy) {
  const translucent = (color, opacity) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
  });
  const vision = group(body, 'vision', 0.37, 1.36, 0.448);
  const height = 0.95;
  // The cone tip stays at the lens while its footprint tilts toward the threshold.
  vision.rotation.x = -0.27;
  mesh(vision, new THREE.ConeGeometry(0.29, height, 20, 1, true), translucent(CYAN, 0.25), 0, -height / 2, 0);
  const eta = group(rig, 'eta', 1.81, 0.29, 0);
  const ribbon = new THREE.Shape();
  ribbon.moveTo(0, -0.055);
  ribbon.lineTo(2.80, -0.09);
  ribbon.lineTo(2.73, -0.20);
  ribbon.lineTo(3.2, 0);
  ribbon.lineTo(2.73, 0.20);
  ribbon.lineTo(2.80, 0.09);
  ribbon.lineTo(0, 0.055);
  ribbon.closePath();
  mesh(eta, new THREE.ShapeGeometry(ribbon), translucent(CYAN, 0.72)).rotation.x = -HALF_PI;
  box(eta, basic(0xa0f8ff), 2.80, 0.012, 0.027, 1.44, 0.012, 0);

  const app = group(body, 'app', 0, 1.95, 0);
  const roles = [['DRIVER', '#a44e34'], ['PASSENGER', '#397258'], ['AUTHORITY', '#316280']];
  roles.forEach(([label, color], i) => {
    const map = canvasMap(256, 80, anisotropy, (ctx, w, h) => {
      ctx.fillStyle = '#273432';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = color;
      ctx.fillRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#fff8e7';
      ctx.font = 'bold 35px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, w / 2, h / 2, w - 20);
    });
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map, toneMapped: false }));
    badge.name = label;
    badge.position.set((i - 1) * 0.88, i === 1 ? 0.16 : 0, 0);
    badge.scale.set(0.81, 0.253, 1);
    app.add(badge);
  });
  const validate = group(rig, 'validate', 0, 0.04, 0);
  const ring = mesh(validate, new THREE.RingGeometry(1, 1.032, 72), translucent(0x16a34a, 0.90));
  ring.rotation.x = -HALF_PI;
  ring.scale.set(2.18, 1.12, 1);
  const modes = { vision, eta, app, validate };
  return (mode) => {
    for (const [key, node] of Object.entries(modes)) node.visible = key === mode;
  };
}

function exhaustPool(rig, tailpipe) {
  const pool = group(rig, 'exhaustPool');
  const geometry = new THREE.RingGeometry(0.064, 0.079, 19);
  const particles = Array.from({ length: 18 }, () => {
    const material = new THREE.MeshBasicMaterial({
      color: 0xfff4d8, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
    });
    const ring = mesh(pool, geometry, material);
    ring.visible = false;
    return { ring, age: 0, origin: new THREE.Vector3(), drift: new THREE.Vector3(), yaw: 0 };
  });
  let next = 0;
  let credit = 0;
  const lifetime = 1.15;
  const worldRotation = new THREE.Quaternion();
  const inverseWorld = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const releasePoint = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const ringRotation = new THREE.Quaternion();
  return (dt, intensity) => {
    // Anchor emitted chalk in the scene so it trails the bus through turns.
    tailpipe.getWorldPosition(releasePoint);
    rig.getWorldQuaternion(worldRotation);
    facing.set(-1, 0, 0).applyQuaternion(worldRotation);
    worldRotation.invert();
    inverseWorld.copy(rig.matrixWorld).invert();
    const heavy = intensity > 0.35;
    const rate = heavy ? 10 : 5;
    credit += Math.min(dt, lifetime) * rate;
    while (credit >= 1) {
      credit--;
      const p = particles[next];
      next = (next + 1) % particles.length;
      p.origin.copy(releasePoint);
      p.drift.copy(facing).multiplyScalar(0.67).addScaledVector(up, 0.38 + (next % 3) * 0.045);
      p.yaw = Math.atan2(facing.x, facing.z) + (next % 3 - 1) * 0.18;
      p.age = -dt + credit / rate;
      p.ring.material.color.setHex(heavy ? 0x393733 : 0xfff4d8);
      p.ring.visible = true;
    }
    for (const p of particles) {
      if (!p.ring.visible) continue;
      p.age += dt;
      const phase = p.age / lifetime;
      if (phase >= 1) {
        p.ring.visible = false;
        continue;
      }
      p.ring.position.copy(p.origin).addScaledVector(p.drift, p.age).applyMatrix4(inverseWorld);
      ringRotation.setFromAxisAngle(up, p.yaw);
      p.ring.quaternion.multiplyQuaternions(worldRotation, ringRotation);
      p.ring.scale.setScalar(0.60 + 2.35 * phase);
      p.ring.material.opacity = 0.84 * (1 - phase) ** 2;
    }
  };
}

export function createBusRig({ maxAnisotropy = 4, onHonk = null } = {}) {
  const rig = new THREE.Group();
  rig.name = 'busRig';
  const body = group(rig, 'bodyPivot');
  const ink = basic(INK);
  const paint = createBoilingCrayonMaterial({ color: 0xf4c430, map: hatchMap(maxAnisotropy) });
  const outline = createBoilingOutlineMaterial({ thickness: 0.016 });
  buildCabin(body, paint, outline, ink);
  buildInterior(body, ink);
  const left = roofFlap(body, -1, paint, ink);
  const right = roofFlap(body, 1, paint, ink);
  const wheels = buildWheels(rig, maxAnisotropy, ink);
  rig.setDestinationText = routeBoard(body, maxAnisotropy, ink);
  const { sprites, atlas } = crowdSprites(body, maxAnisotropy);
  rig.highlightSubsystem = highlights(rig, body, maxAnisotropy);
  rig.highlightSubsystem(null);

  const lamp = new THREE.MeshStandardMaterial({
    color: 0xffe0a0, emissive: 0xffdb86, emissiveIntensity: 0.3,
  });
  const bezel = new THREE.CylinderGeometry(0.103, 0.103, 0.043, 20);
  const bulb = new THREE.SphereGeometry(0.078, 16, 10);
  for (const side of [-1, 1]) {
    mesh(body, bezel, ink, 1.785, 0.646, side * 0.482).rotation.z = HALF_PI;
    mesh(body, bulb, lamp, 1.81, 0.646, side * 0.482).scale.x = 0.34;
  }
  const tailpipe = mesh(body, new THREE.CylinderGeometry(0.047, 0.047, 0.20, 14), ink, -1.75, 0.31, 0.43);
  tailpipe.rotation.z = HALF_PI;
  const outlet = group(tailpipe, 'exhaustOutlet', 0, 0.106, 0);
  const updateExhaust = exhaustPool(rig, outlet);

  let overload = 0;
  let brakeAge = Infinity;
  let flashAge = Infinity;
  let lastCurve = null;
  let lastProgress = 0;
  const tangent = new THREE.Vector3();
  const target = new THREE.Vector3();

  rig.brakeBounce = () => { brakeAge = 0; };
  rig.honk = () => {
    flashAge = 0;
    lamp.emissiveIntensity = 3.5;
    onHonk?.();
  };
  rig.spinWheels = (angle) => {
    for (const wheel of wheels.spins) wheel.rotation.z += angle;
    return wheels.spins[0].rotation.z;
  };
  rig.driveAlongCurve = (curve, t) => {
    const progress = clamp01(t);
    curve.getPointAt(progress, rig.position);
    curve.getTangentAt(progress, tangent);
    rig.rotation.y = Math.atan2(-tangent.z, tangent.x);
    if (curve === lastCurve) {
      let delta = progress - lastProgress;
      if (curve.closed && Math.abs(delta) > 0.5) delta -= Math.sign(delta);
      const spin = -delta * curve.getLength() / WHEEL_RADIUS;
      rig.spinWheels(spin);
    }
    lastCurve = curve;
    lastProgress = progress;
  };
  rig.lookAtTarget = (worldTarget) => {
    rig.worldToLocal(target.copy(worldTarget));
    const yaw = THREE.MathUtils.clamp(Math.atan2(-target.z, target.x), -Math.PI / 10, Math.PI / 10);
    for (const pivot of wheels.steering) pivot.rotation.y = yaw;
  };
  rig.setOverload = (intensity) => {
    overload = clamp01(intensity);
    body.position.y = -0.16 * overload;
    sprites.visible = overload > 0.35;
    if (!overload) body.rotation.x = 0;
  };
  rig.setRoofPeel = (progress) => {
    const angle = 2.15 * THREE.MathUtils.smoothstep(progress, 0, 1);
    left.rotation.x = -angle;
    // Keep the doorway approach clear in the overhead cutaway.
    right.rotation.x = angle * (1.66 / 2.15);
  };
  rig.update = (dt, elapsed, boilTime = elapsed) => {
    brakeAge += dt;
    flashAge += dt;
    const bounce = brakeAge < 1.1 ? Math.sin(brakeAge * 20) * Math.exp(-brakeAge * 5) : 0;
    body.rotation.z = -0.10 * bounce;
    body.scale.set(1 + 0.036 * bounce, 1 - 0.09 * bounce, 1);
    body.rotation.x = Math.sin(elapsed * 6.5) * 0.055 * overload;
    lamp.emissiveIntensity = 0.3 + 3.2 * Math.max(0, 1 - flashAge / 0.27);
    if (sprites.visible) atlas.offset.x = (Math.floor((boilTime % 3600) * 8) % 3) / 3;
    updateShaderTime(body, boilTime);
    updateExhaust(dt, overload);
  };

  // Capture ownership now, including shared maps and shader uniforms. Slides can
  // attach their own children later without handing the rig their GPU resources.
  const resources = new Set();
  rig.traverse(node => {
    if (node.isMesh || node.isSprite) resources.add(node.geometry);
    if (!node.material) return;
    resources.add(node.material);
    if (node.material.map) resources.add(node.material.map);
    if (node.material.uniforms?.uMap?.value) resources.add(node.material.uniforms.uMap.value);
  });
  rig.dispose = () => {
    for (const resource of resources) resource.dispose();
    resources.clear();
  };
  return rig;
}
