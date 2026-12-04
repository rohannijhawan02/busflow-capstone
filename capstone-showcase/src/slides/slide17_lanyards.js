import * as THREE from 'three';
import { createCanvasTexture } from '../engine/textures.js';

const MEMBERS = ['Yash', 'Manthan', 'Rohan', 'Piyush'];
const STEP = 1 / 120;
const NODES = 8;
const LENGTH = 1.22;
const LINK = LENGTH / (NODES - 1);
const GRAVITY = LENGTH * (2 * Math.PI / 1.86) ** 2;
const clamp = THREE.MathUtils.clamp;

// A centered 32 mm section including the bevel. Both layout planes clear the lip.
function cardBlank() {
  const bevel = 0.006;
  const x = 1.55 / 2 - bevel;
  const y = 2.15 / 2 - bevel;
  const r = 0.105;
  const s = new THREE.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return new THREE.ExtrudeGeometry(s, {
    depth: 0.02, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 2, curveSegments: 8, steps: 1,
  }).translate(0, 0, -0.01);
}

// Cylinder UVs run around the barrel in u and along its length in v.
function drawRail(ctx, w, h) {
  ctx.fillStyle = '#edb637';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 280; i++) {
    const x = (i * 79) % w;
    const y = (i * 97) % h;
    ctx.strokeStyle = i % 3 ? 'rgba(92,67,33,.20)' : 'rgba(255,248,205,.65)';
    ctx.lineWidth = 0.45 + i % 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 1.5 * Math.sin(i), y + 6 + i % 25);
    ctx.stroke();
  }
  for (const [x, ink, width] of [[0.16, '#ffe399', 3], [0.55, '#a87c37', 2]]) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let y = 0; y <= h; y += 8) ctx.lineTo(x * w + 0.9 * Math.sin(y * Math.PI / 64), y);
    ctx.stroke();
  }
}

function drawWebbing(ctx, w, h, yellow) {
  ctx.fillStyle = yellow ? '#f5c44b' : '#24b9c1';
  ctx.fillRect(0, 0, w, h);
  // Crossed warp and weft, selvage, then a running stitch on both edges.
  ctx.strokeStyle = 'rgba(41,52,54,.30)';
  ctx.lineWidth = 1.4;
  for (let y = -w; y < h + w; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + w * 0.5);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,228,.30)';
  for (let x = 2; x < w; x += 4) ctx.fillRect(x, 0, 1, h);
  ctx.fillStyle = yellow ? '#92682f' : '#19616b';
  ctx.fillRect(0, 0, 5, h);
  ctx.fillRect(w - 5, 0, 5, h);
  ctx.fillStyle = '#fff0b9';
  for (let y = 1; y < h; y += 16) {
    ctx.fillRect(8, y, 2, 8);
    ctx.fillRect(w - 10, y, 2, 8);
  }
  ctx.fillStyle = yellow ? '#258286' : '#ffd260';
  ctx.beginPath();
  ctx.moveTo(w * 0.30, h * 0.44);
  ctx.lineTo(w * 0.50, h * 0.50);
  ctx.lineTo(w * 0.70, h * 0.44);
  ctx.lineTo(w * 0.70, h * 0.50);
  ctx.lineTo(w * 0.50, h * 0.56);
  ctx.lineTo(w * 0.30, h * 0.50);
  ctx.fill();
}

function ribbonGeometry() {
  const geometry = new THREE.BufferGeometry();
  const uv = [], index = [];
  for (let i = 0; i < NODES; i++) {
    uv.push(0, 1 - i / (NODES - 1), 1, 1 - i / (NODES - 1));
    const a = i * 2;
    if (i + 1 < NODES) index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NODES * 6), 3)
    .setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

export function createSlide17Lanyards({ maxAnisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'Terminal crew passes';
  const rack = new THREE.Group();
  group.add(rack);
  const mounts = [], blanks = [], hitboxes = [], chains = [];
  const resources = new Set();
  function own(resource) {
    resources.add(resource);
    return resource;
  }
  function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const object = new THREE.Mesh(own(geometry), material);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function ink(color, options) {
    return own(new THREE.MeshBasicMaterial({ color, ...options }));
  }
  function texture(w, h, paint) {
    return own(createCanvasTexture(w, h, paint, { anisotropy: maxAnisotropy }).texture);
  }
  const paper = ink(0xfff6de);
  const graphite = ink(0x38454a);
  const brass = ink(0xd9aa5d);
  const railMap = texture(128, 512, drawRail);
  railMap.wrapT = THREE.RepeatWrapping;
  railMap.repeat.y = 6;
  const railMaterial = own(new THREE.MeshStandardMaterial({
    map: railMap, roughness: 0.95, emissive: 0x4a330c, emissiveIntensity: 0.3,
  }));
  const ribbons = [false, true].map(yellow => {
    const map = texture(64, 128, (ctx, w, h) => drawWebbing(ctx, w, h, yellow));
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.y = 4;
    return ink(0xffffff, { map, side: THREE.DoubleSide });
  });
  const pickOnly = ink(0xffffff, { visible: false });
  const blank = own(cardBlank());
  const railY = 5.55, railZ = -1.1;
  const rail = mesh(rack, new THREE.CylinderGeometry(0.09, 0.09, 9.4, 20),
    railMaterial, 0, railY, railZ);
  rail.rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    const x = side * 4.58;
    // Short return to the ceiling plate, with an ink ferrule around the joint.
    mesh(rack, new THREE.CylinderGeometry(0.06, 0.07, 0.32, 12), brass, x, railY + 0.19, railZ);
    mesh(rack, new THREE.BoxGeometry(0.38, 0.065, 0.36), graphite, x, railY + 0.37, railZ);
    mesh(rack, new THREE.CylinderGeometry(0.103, 0.103, 0.16, 16), graphite,
      x, railY, railZ).rotation.z = Math.PI / 2;
  }

  const clasp = own(new THREE.TorusGeometry(0.069, 0.014, 6, 20));
  const cuff = own(new THREE.CylinderGeometry(0.105, 0.105, 0.18, 20));
  const crimp = own(new THREE.BoxGeometry(0.176, 0.056, 0.056));
  for (const [index, name] of MEMBERS.entries()) {
    const anchor = new THREE.Vector3((index - 1.5) * 2.5, railY - 0.015, railZ + 0.097);
    mesh(rack, cuff, ribbons[index % 2], anchor.x, railY, railZ).rotation.z = Math.PI / 2;
    const points = Array.from({ length: NODES }, (_, i) => anchor.clone().add(
      new THREE.Vector3((index % 2 ? 0.14 : -0.14) * i / (NODES - 1), -LINK * i, 0)
    ));
    const ribbon = mesh(rack, ribbonGeometry(), ribbons[index % 2]);
    ribbon.frustumCulled = false;
    const pivot = new THREE.Group();
    rack.add(pivot);
    const accent = ink(0xe3d8a5);
    mesh(pivot, crimp, graphite);
    mesh(pivot, clasp, accent, 0, -0.083, 0).scale.y = 1.23;
    mesh(pivot, crimp, brass, 0, -0.17, 0);
    const mount = new THREE.Group();
    mount.name = name + ' pass';
    mount.position.y = -1.075 - 0.177;
    pivot.add(mount);
    blanks.push(mesh(mount, blank, [paper, graphite]));
    const proxy = mesh(mount, blank, pickOnly);
    proxy.name = name + ' pick proxy';
    proxy.userData.member = index;
    hitboxes.push(proxy);
    mounts.push(mount);
    chains.push({
      anchor, points, previous: points.map(p => p.clone()), pivot, ribbon, accent,
      yaw: 0, yawVelocity: 0,
    });
  }

  // Folded paper in a low roadside bin beyond the rightmost pass.
  const bin = new THREE.Group();
  bin.position.set(4.52, 0.35, -1.9);
  group.add(bin);
  mesh(bin, new THREE.CylinderGeometry(0.23, 0.17, 0.50, 10), ink(0x728a88));
  mesh(bin, new THREE.CylinderGeometry(0.24, 0.24, 0.046, 10), graphite, 0, 0.25);
  const scrap = mesh(bin, new THREE.IcosahedronGeometry(0.16), own(new THREE.MeshStandardMaterial({
    color: 0xa9a9a3, roughness: 1, flatShading: true,
  })), -0.02, 0.29);
  scrap.scale.set(1.13, 0.76, 0.88);
  scrap.rotation.set(0.45, 0.75, -0.2);

  const delta = new THREE.Vector3(), velocity = new THREE.Vector3();
  const grabOffset = new THREE.Vector3(), target = new THREE.Vector3();
  let dragging = -1, remainder = 0, disposed = false;
  let pendingDrag = false;

  function beginDrag(index, worldPoint) {
    if (disposed || !chains[index] || !worldPoint) return;
    dragging = index;
    pendingDrag = false;
    target.copy(chains[index].points[NODES - 1]);
    rack.worldToLocal(grabOffset.copy(worldPoint)).sub(target);
  }
  function dragTo(worldPoint) {
    if (dragging < 0 || !worldPoint) return;
    rack.worldToLocal(target.copy(worldPoint)).sub(grabOffset);
    const a = chains[dragging].anchor;
    target.x = clamp(target.x, a.x - 0.28, a.x + 0.28);
    target.y = clamp(target.y, a.y - LENGTH - 0.02, a.y - LENGTH + 0.32);
    target.z = clamp(target.z, a.z - 0.28, a.z + 0.28);
    pendingDrag = true;
  }
  function releaseDrag() {
    if (pendingDrag && dragging >= 0) {
      const { points, previous } = chains[dragging];
      velocity.subVectors(target, points[NODES - 1]).multiplyScalar(0.4).clampLength(0, 0.045);
      previous[NODES - 1].sub(velocity);
    }
    pendingDrag = false;
    dragging = -1;
  }
  function step(chain, held) {
    const { points, previous, anchor } = chain;
    const tip = points[NODES - 1];
    for (let i = 1; i < NODES; i++) {
      const p = points[i];
      velocity.subVectors(p, previous[i]).multiplyScalar(0.992);
      previous[i].copy(p);
      p.add(velocity);
      p.y -= GRAVITY * STEP * STEP;
    }
    if (held) {
      tip.lerp(target, 0.09);
      pendingDrag = false;
    }
    // An off-centre grab can turn the swivel. With the hand released its
    // damped torsion spring returns to zero on either printed side.
    const torque = held ? 48 * (grabOffset.z * (target.x - tip.x)
      - grabOffset.x * (target.z - tip.z)) : 0;
    chain.yawVelocity += (torque - 26 * chain.yaw - 6 * chain.yawVelocity) * STEP;
    chain.yaw = clamp(chain.yaw + chain.yawVelocity * STEP, -0.14, 0.14);
    for (let k = 0; k < 4; k++) {
      for (let i = 1; i < NODES; i++) {
        const a = points[i - 1], b = points[i];
        delta.subVectors(b, a);
        const distance = Math.max(1e-6, delta.length());
        delta.multiplyScalar(1 - LINK / distance);
        if (i !== 1) a.addScaledVector(delta, 0.5);
        b.addScaledVector(delta, i === 1 ? -1 : -0.5);
      }
      tip.x = clamp(tip.x, anchor.x - 0.28, anchor.x + 0.28);
      tip.z = clamp(tip.z, anchor.z - 0.32, anchor.z + 0.32);
      tip.y = clamp(tip.y, anchor.y - LENGTH - 0.04, anchor.y - LENGTH + 0.34);
    }
  }
  function pose(chain, index, flip, selected, elapsed) {
    const { pivot, anchor, points, ribbon, accent } = chain;
    const tip = points[NODES - 1];
    pivot.position.copy(tip);
    pivot.rotation.set(-(tip.z - anchor.z) * 0.24, chain.yaw, (tip.x - anchor.x) * 0.19);
    mounts[index].rotation.y = Math.PI * flip;
    accent.color.setHex(selected ? 0x4ef4ef : 0xe3d8a5);
    if (selected) accent.color.multiplyScalar(1.1 + 0.12 * Math.sin(elapsed * 6));

    const position = ribbon.geometry.attributes.position;
    for (let i = 0; i < NODES; i++) {
      const p = points[i], t = i / (NODES - 1);
      // The swivel takes the flip. The fabric carries a little transient twist.
      const twist = chain.yaw * t + Math.sin(t * Math.PI) * (0.22 + 0.46 * Math.sin(flip * Math.PI));
      const dx = Math.cos(twist) * 0.082, dz = Math.sin(twist) * 0.082;
      position.setXYZ(2 * i, p.x - dx, p.y, p.z - dz);
      position.setXYZ(2 * i + 1, p.x + dx, p.y, p.z + dz);
    }
    position.needsUpdate = true;
  }
  function update({ dt = 0, elapsed = 0, entry = 1, hoist = 0, flips = [], active = -1 } = {}) {
    if (disposed) return;
    const t = clamp(entry, 0, 1);
    const drop = 8.2 * (1 - THREE.MathUtils.smoothstep(t, 0, 0.76));
    const settle = 0.15 * Math.sin((t - 0.7) * 25) * (1 - t) / 0.3;
    rack.position.y = drop - (t > 0.7 ? settle : 0) + 8.2 * THREE.MathUtils.smoothstep(hoist, 0, 1);
    remainder += clamp(dt, 0, 0.1);
    while (remainder >= STEP) {
      for (let i = 0; i < chains.length; i++) step(chains[i], i === dragging);
      remainder -= STEP;
    }
    for (let i = 0; i < chains.length; i++) {
      pose(chains[i], i, clamp(flips[i] ?? 0, 0, 1), active === i, elapsed);
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    releaseDrag();
    group.removeFromParent();
    for (const mount of mounts) mount.clear();
    group.clear();
    for (const resource of resources) resource.dispose();
    resources.clear();
  }
  update({ entry: 0 });
  return { group, mounts, blanks, hitboxes, update, beginDrag, dragTo, releaseDrag, dispose };
}
