import * as THREE from 'three';
import { createCanvasTexture, createCardboardEdgeTexture } from '../engine/textures.js';

const HALF_PI = Math.PI / 2;
const WIDTH = 3.25, DEPTH = 2.1, WALL = 1.03, GAUGE = 0.045;
const FLOOR = 0.053, TICKET_Y = 0.08;
const HOLES = [-0.54, -0.18, 0.18, 0.54];
export const PUNCH_CUT_PHASE = 0.92;
const smooth = THREE.MathUtils.smootherstep;
const mix = THREE.MathUtils.lerp;

// The printed liner and the cut edge use separate UVs. Keep the stock free of
// copy so the slide controller can supply the actual evidence and labels.
function drawLiner(ctx, w, h) {
  ctx.fillStyle = '#bf9363';
  ctx.fillRect(0, 0, w, h);
  let seed = 1069;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = i % 3 ? 'rgba(87,52,32,.12)' : 'rgba(255,239,205,.33)';
    ctx.fillRect(random() * w, random() * h, 1 + random() * 9, 1 + random());
  }
  ctx.strokeStyle = 'rgba(93,57,36,.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(12, h - 16);
  ctx.lineTo(w - 12, h - 16);
  ctx.stroke();
}

function drawPortal(ctx, w, h, role) {
  ctx.fillStyle = '#fcf2da';
  ctx.fillRect(0, 0, w, h);
  const ink = ['#167e80', '#be583b', '#424e77'][role];
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, h * 0.14);
  ctx.fillRect(14, h * 0.79, w - 28, 4);
  ctx.fillRect(14, h * 0.87, w * 0.48, 3);
  ctx.translate(w / 2, h * 0.46);
  ctx.lineWidth = 6;
  ctx.strokeStyle = ink;
  ctx.lineCap = ctx.lineJoin = 'round';
  function dot(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (role === 0) {
    ctx.strokeRect(-30, -27, 60, 48);
    ctx.fillRect(-24, -20, 48, 20);
    dot(-18, 24, 7);
    dot(18, 24, 7);
  } else if (role === 1) {
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI * 2 / 3);
      ctx.fillRect(-3, 0, 6, 29);
    }
    dot(0, 0, 7);
  } else {
    ctx.beginPath();
    ctx.moveTo(-35, 20);
    ctx.lineTo(0, -16);
    ctx.lineTo(33, 6);
    ctx.stroke();
    for (const [x, y] of [[-35, 20], [0, -16], [33, 6]]) dot(x, y, 8);
  }
}

export function createSlide15Crate({ maxAnisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'retrofit-crate';
  const owned = new Set();
  function own(resource) {
    owned.add(resource);
    return resource;
  }
  function texture(w, h, draw) {
    return own(createCanvasTexture(w, h, draw, { anisotropy: maxAnisotropy }).texture);
  }
  function surface(color, options = {}) {
    return own(new THREE.MeshStandardMaterial({ color, roughness: 0.84, ...options }));
  }
  function node(parent, name, x = 0, y = 0, z = 0) {
    const child = new THREE.Group();
    child.name = name;
    child.position.set(x, y, z);
    parent.add(child);
    return child;
  }
  function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
    const child = new THREE.Mesh(geo, mat);
    child.position.set(x, y, z);
    parent.add(child);
    return child;
  }
  const cube = own(new THREE.BoxGeometry());
  const cylinder = own(new THREE.CylinderGeometry(1, 1, 1, 20));
  const sheet = own(new THREE.PlaneGeometry());
  function box(parent, mat, x, y, z, w, h, d) {
    const part = mesh(parent, cube, mat, x, y, z);
    part.scale.set(w, h, d);
    return part;
  }
  function drum(parent, mat, x, y, z, radius, height) {
    const part = mesh(parent, cylinder, mat, x, y, z);
    part.scale.set(radius, height, radius);
    return part;
  }

  const edgeMap = own(createCardboardEdgeTexture());
  edgeMap.anisotropy = maxAnisotropy;
  edgeMap.repeat.x = 2;
  const edge = surface('#fff3df', { map: edgeMap });
  const kraft = surface('#ffffff', { map: texture(512, 256, drawLiner) });
  const crease = surface('#875b3c');
  const ink = surface('#243239');
  const foam = surface('#34484c');
  const cream = surface('#fff2d4');
  const silver = surface('#cfceba', { metalness: 0.35 });
  const cyan = surface('#39cfdb', { emissive: '#0d3e47' });
  const brass = surface('#ca9244', { metalness: 0.45, roughness: 0.38 });
  const lightBrass = surface('#f1c471', { metalness: 0.4, roughness: 0.32 });
  const boardStock = own(new THREE.BoxGeometry());
  const uv = boardStock.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    if (boardStock.attributes.normal.getX(i)) uv.setXY(i, uv.getY(i), uv.getX(i));
  }
  const panelMats = [edge, edge, edge, edge, kraft, kraft];
  function panel(parent, w, h) {
    const board = mesh(parent, boardStock, panelMats, 0, h / 2);
    board.scale.set(w, h, GAUGE);
  }

  // The tray supports the ticket along its edges. The open window reveals the
  // host scene's floor through every cutout, including from the oblique camera.
  const windowW = 1.37, windowD = 0.89;
  for (const sign of [-1, 1]) {
    box(group, kraft, sign * (WIDTH + windowW) / 4, FLOOR / 2, 0,
      (WIDTH - windowW) / 2, FLOOR, DEPTH);
    box(group, kraft, 0, FLOOR / 2, sign * (DEPTH + windowD) / 4,
      windowW, FLOOR, (DEPTH - windowD) / 2);
  }
  const manifestMount = node(group, 'manifest-mount', 0, TICKET_Y, 0);
  manifestMount.rotation.x = -HALF_PI;

  const sides = [
    ['north', 0, -DEPTH / 2, 0, WIDTH, DEPTH / 2, -0.32],
    ['east', WIDTH / 2, 0, -HALF_PI, DEPTH - GAUGE, 0.57, 0.59],
    ['south', 0, DEPTH / 2, Math.PI, WIDTH, DEPTH / 2, -0.55],
    ['west', -WIDTH / 2, 0, HALF_PI, DEPTH - GAUGE, 0.57, 0],
  ];
  const trays = [];
  const walls = [];
  for (const [side, x, z, yaw, width, flapDepth, across] of sides) {
    const root = node(group, side, x, FLOOR, z);
    root.rotation.y = yaw;
    const wall = node(root, side + '-wall');
    panel(wall, width, WALL);
    // The short dust flaps sit under the two long closing flaps.
    const dustFlap = side === 'east' || side === 'west';
    const flap = node(wall, side + '-lid', 0, WALL - (dustFlap ? GAUGE * 1.15 : 0));
    panel(flap, width - (dustFlap ? 0.29 : 0.032), flapDepth - 0.012);
    box(wall, crease, 0, 0.055, GAUGE / 2 + 0.002, width - 0.1, 0.018, 0.006);
    // A pair of dark handling arrows goes on the outside of each wall.
    for (const offset of [0, 0.105]) {
      const px = width / 2 - 0.36 + offset;
      box(wall, ink, px, 0.30, -0.024, 0.022, 0.16, 0.007);
      for (const sign of [-1, 1]) {
        box(wall, ink, px + sign * 0.019, 0.358, -0.025, 0.019, 0.071, 0.008)
          .rotation.z = sign * 0.59;
      }
    }
    const seat = node(wall, side + '-foam-seat', across, 0.51, GAUGE / 2);
    seat.rotation.x = HALF_PI;
    const tray = node(seat, side + '-artifact');
    tray.rotation.y = -yaw;
    trays.push(tray);
    walls.push({ wall, flap, dustFlap });
  }

  function pad(tray, w, d) {
    box(tray, ink, 0, 0.028, 0, w, 0.056, d);
    box(tray, foam, 0, 0.065, 0, w - 0.035, 0.04, d - 0.035);
  }
  // Edge unit: solder mask, plated holes, GPIO header, ports and a downward lens.
  const pi = trays[0];
  pad(pi, 1.48, 0.83);
  const pcb = surface('#317e63');
  box(pi, pcb, -0.10, 0.133, 0.055, 1.03, 0.065, 0.52);
  box(pi, silver, -0.17, 0.193, 0.055, 0.26, 0.068, 0.245);
  box(pi, ink, 0.08, 0.19, 0.084, 0.15, 0.05, 0.16);
  for (const z of [-0.065, 0.145]) {
    box(pi, silver, 0.365, 0.218, z, 0.17, 0.13, 0.15);
    box(pi, ink, 0.453, 0.22, z, 0.009, 0.074, 0.106);
  }
  box(pi, ink, -0.28, 0.19, -0.114, 0.38, 0.064, 0.056);
  for (let i = 0; i < 8; i++) {
    box(pi, lightBrass, -0.45 + i * 0.047, 0.228, -0.114, 0.021, 0.056, 0.029);
  }
  for (const x of [-0.56, 0.23]) {
    for (const z of [-0.157, 0.259]) drum(pi, lightBrass, x, 0.172, z, 0.026, 0.015);
  }
  box(pi, silver, 0.55, 0.34, -0.17, 0.07, 0.51, 0.08);
  box(pi, silver, 0.36, 0.59, -0.17, 0.45, 0.065, 0.08);
  box(pi, pcb, 0.16, 0.55, -0.15, 0.27, 0.065, 0.23);
  drum(pi, ink, 0.16, 0.46, -0.14, 0.082, 0.14);
  drum(pi, cyan, 0.16, 0.39, -0.14, 0.049, 0.013);

  // ETA cartridge: a stepped route and its stop samples sit above the contacts.
  const cart = trays[1];
  pad(cart, 0.84, 0.90);
  box(cart, brass, 0, 0.104, 0.31, 0.61, 0.052, 0.21);
  for (let i = 0; i < 7; i++) {
    box(cart, ink, -0.27 + i * 0.09, 0.131, 0.376, 0.016, 0.009, 0.075);
  }
  box(cart, ink, 0, 0.184, -0.045, 0.74, 0.16, 0.67);
  box(cart, surface('#185261'), 0, 0.272, -0.04, 0.64, 0.022, 0.53);
  const route = [[-0.23, 0.115], [-0.12, -0.025], [0.07, -0.025], [0.217, -0.185]];
  route.forEach(([x, z], i) => {
    drum(cart, cream, x, 0.303, z, 0.038, 0.018);
    if (!i) return;
    const [px, pz] = route[i - 1];
    const line = box(cart, cyan, (px + x) / 2, 0.29, (pz + z) / 2,
      Math.hypot(x - px, z - pz), 0.015, 0.028);
    line.rotation.y = -Math.atan2(z - pz, x - px);
  });

  const portals = trays[2];
  pad(portals, 1.49, 0.83);
  for (let i = 0; i < 3; i++) {
    const card = node(portals, ['passenger', 'driver', 'authority'][i],
      (i - 1) * 0.395, 0.18 + i * 0.025, i === 1 ? -0.055 : 0.025);
    card.rotation.order = 'YXZ';
    card.rotation.y = (1 - i) * 0.22;
    card.rotation.x = -0.98;
    card.position.y += 0.10; // Seat the sloping bottom edge on the foam.
    box(card, cream, 0, 0, 0, 0.51, 0.65, 0.035);
    const print = surface('#ffffff', { map: texture(144, 172, (c, w, h) => drawPortal(c, w, h, i)) });
    mesh(card, sheet, print, 0, 0, 0.019).scale.set(0.49, 0.625, 1);
  }

  const docs = trays[3];
  pad(docs, 0.87, 1.27);
  const red = surface('#ac513a');
  function booklet(x, y, z, width, depth, yaw, cover, spine) {
    const book = node(docs, 'bound-volume', x, y, z);
    book.rotation.y = yaw;
    box(book, cover, 0, 0.015, 0, width, 0.03, depth);
    box(book, cream, 0.005, 0.074, 0, width - 0.025, 0.092, depth - 0.023);
    box(book, cover, 0, 0.127, 0, width, 0.026, depth);
    box(book, spine, -width * 0.42, 0.081, 0, 0.055, 0.14, depth + 0.012);
    box(book, cream, width * 0.07, 0.145, -depth * 0.18, width * 0.53, 0.014, 0.12);
    box(book, spine, width * 0.05, 0.145, depth * 0.25, width * 0.47, 0.012, 0.028);
  }
  booklet(-0.025, 0.086, -0.115, 0.67, 0.87, -0.08, kraft, red);
  booklet(0.091, 0.229, 0.157, 0.49, 0.64, 0.14, foam, brass);

  const boardMounts = [
    node(group, 'north-board', -0.35, 0.95, -2.25),
    node(group, 'east-board', 5.28, 0.95, 1.00),
    node(group, 'south-board', 2.21, 1.14, 1.54),
    node(group, 'west-board', -3.36, 1.72, 0),
  ];
  const boardHeights = boardMounts.map(mount => mount.position.y);
  const picker = own(new THREE.MeshBasicMaterial({ visible: false }));
  const hitboxes = [];
  let pickable = false;
  function hit(parent, i, w, h, d, y) {
    const proxy = box(parent, picker, 0, y, 0, w, h, d);
    proxy.name = parent.name + '-hit';
    proxy.userData.deliverable = i;
    proxy.raycast = function (ray, results) {
      if (pickable) THREE.Mesh.prototype.raycast.call(this, ray, results);
    };
    hitboxes.push(proxy);
  }
  boardMounts.forEach((mount, i) => hit(mount, i, 2.65, 1.68, 0.06, 0.84));
  [[1.48, 0.64, 0.83], [0.84, 0.33, 0.90], [1.49, 0.53, 0.83], [0.87, 0.39, 1.27]]
    .forEach(([w, h, d], i) => {
      hit(trays[i], i, w, h, d, h / 2);
      trays[i].traverse(child => { child.userData.deliverable = i; });
    });

  // A rolling peel front follows the long seam. The released end bends through
  // a half-circle, then doubles back over the lid without stretching the strip.
  const tapeLength = WIDTH - 0.02, tapeHeight = FLOOR + WALL + GAUGE / 2 + 0.006;
  const tapeGeo = own(new THREE.PlaneGeometry(tapeLength, 0.19, 80, 1));
  const tapeMap = texture(512, 32, (c, w, h) => {
    c.fillStyle = '#22cddd';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#8de9e8';
    c.fillRect(0, 3, w, 2);
    c.fillRect(0, h - 5, w, 1);
    for (let x = 9; x < w; x += 32) c.fillRect(x, 10, 12, 4);
  });
  const tape = mesh(group, tapeGeo, surface('#ffffff', { map: tapeMap, side: THREE.DoubleSide }));
  tape.name = 'cyan-seam-tape';
  tape.frustumCulled = false;
  const tapePos = tapeGeo.attributes.position;
  const tapeUV = tapeGeo.attributes.uv;
  const radius = 0.115;
  function peel(t) {
    const front = t * tapeLength;
    for (let i = 0; i < tapePos.count; i++) {
      const u = tapeUV.getX(i) * tapeLength;
      const loose = Math.max(0, front - u);
      const angle = Math.min(Math.PI, loose / radius);
      const x = u >= front ? u : front - radius * Math.sin(angle) + Math.max(0, loose - Math.PI * radius);
      tapePos.setXYZ(i, x - tapeLength / 2,
        tapeHeight + radius * (1 - Math.cos(angle)) + loose * 0.08,
        (0.5 - tapeUV.getY(i)) * 0.19);
    }
    tapePos.needsUpdate = true;
    tapeGeo.computeVertexNormals();
    tape.scale.setScalar(1 - smooth(t, 0.79, 1));
    // Shrink the fully released tail towards its departing end.
    tape.position.set(mix(0, 2.5, 1 - tape.scale.x), tapeHeight * (1 - tape.scale.y), 0);
    tape.visible = t < 1;
  }

  // The throat reaches from behind the ticket. The fixed heel and travel rail
  // stay outside the paper, leaving the four positions open below the die.
  const press = node(group, 'conductor-punch', HOLES[0], TICKET_Y, -0.69);
  box(group, crease, 0, FLOOR + 0.012, -0.79, 1.47, 0.024, 0.14);
  box(press, ink, 0, 0.012, -0.06, 0.235, 0.057, 0.23);
  box(press, brass, 0, 0.179, -0.065, 0.115, 0.32, 0.11);
  const noseZ = 0.43;
  box(press, brass, 0, 0.269, 0.14, 0.112, 0.08, 0.49);
  drum(press, lightBrass, 0, 0.263, noseZ, 0.085, 0.086);
  box(press, brass, 0, 0.26, 0.37, 0.116, 0.08, 0.14);
  const lever = node(press, 'press-lever', 0, 0.31, -0.065);
  drum(lever, silver, 0, 0, 0, 0.059, 0.164).rotation.z = HALF_PI;
  box(lever, lightBrass, 0, 0, 0.24, 0.081, 0.048, 0.52);
  box(lever, ink, 0, 0.003, 0.49, 0.138, 0.07, 0.195);
  const die = drum(press, silver, 0, 0.20, noseZ, 0.042, 0.15);
  die.name = 'punch-die';
  const chadGeo = own(new THREE.CircleGeometry(0.05, 16));
  const chadMat = surface('#ffebc2', { side: THREE.DoubleSide });
  const chads = HOLES.map((x, i) => {
    const dot = mesh(group, chadGeo, chadMat, x, TICKET_Y, -0.26);
    dot.name = `punch-chad-${i}`;
    return dot;
  });

  let previousTape = -1;
  function update({ unpack = 0, punch = 0, elapsed = 0, selected = -1 } = {}) {
    const tapeT = smooth(unpack, 0, 0.22);
    if (tapeT !== previousTape) { peel(tapeT); previousTape = tapeT; }
    const wallT = smooth(unpack, 0.50, 0.85);
    walls.forEach(({ wall, flap, dustFlap }) => {
      const lidT = dustFlap ? smooth(unpack, 0.37, 0.50) : smooth(unpack, 0.22, 0.37);
      wall.rotation.x = -HALF_PI * wallT;
      flap.position.y = WALL - (dustFlap ? GAUGE * 1.15 * (1 - wallT) : 0);
      // As the wall settles, extend its flap along the floor instead of
      // driving the already-open flap under the desk.
      flap.rotation.x = (HALF_PI - THREE.MathUtils.degToRad(125) * lidT) * (1 - wallT);
    });
    const lift = smooth(unpack, 0.64, 0.98);
    pickable = unpack >= 0.85;
    boardMounts.forEach((mount, i) => {
      mount.visible = lift > 0;
      mount.scale.setScalar(lift);
      mount.position.y = mix(0.10, boardHeights[i], lift);
      trays[i].position.y = i === selected ? 0.095 * wallT : 0;
    });
    const p = THREE.MathUtils.clamp(punch, 0, 4);
    const index = Math.min(3, Math.floor(p));
    const phase = p - index;
    const previous = HOLES[Math.max(0, index - 1)];
    press.position.x = mix(previous, HOLES[index], smooth(phase, 0, 0.40));
    const reach = smooth(phase, 0.26, 0.56) * (1 - smooth(phase, 0.94, 1));
    press.position.z = -0.69 - 0.13 * (1 - reach);
    const stroke = smooth(phase, 0.54, PUNCH_CUT_PHASE) * (1 - smooth(phase, PUNCH_CUT_PHASE, 0.99));
    lever.rotation.x = mix(-0.31, 0.12, stroke);
    die.position.y = mix(0.216, 0.077, stroke);
    chads.forEach((dot, i) => {
      // The spring ejects the waste sideways as the die clears the stock.
      const flight = smooth(p, i + 0.93, i + 1);
      dot.visible = flight > 0 && unpack > 0.50;
      const arc = Math.sin(Math.PI * flight);
      dot.position.set(HOLES[i] + (i % 2 ? 0.12 : -0.12) * flight,
        mix(TICKET_Y + 0.013, FLOOR + 0.007 + i * 0.0008, flight) + 0.16 * arc,
        -0.26 - (0.37 + 0.025 * (i % 2)) * flight);
      dot.rotation.set(-HALF_PI + arc * Math.cos(elapsed * 7 + i), flight * (i + 1), 0, 'YXZ');
    });
  }

  update();
  function dispose() {
    group.removeFromParent();
    for (const resource of owned) resource.dispose();
    owned.clear();
  }
  return { group, boardMounts, manifestMount, artifacts: trays, hitboxes, update, dispose };
}
