import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCanvasTexture, createCardboardEdgeTexture } from '../engine/textures.js';

const DECK_Y = 2.6;
const INK = '#172F39', TEAL = '#167A88', CYAN = '#35DDE3';
const PAPER = '#FFF1CD', GOLD = '#FFBD46', MINT = '#A6F1C8';
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

function blueprint(ctx, w, h) {
  ctx.fillStyle = '#E0ECE6';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 24) {
    ctx.fillStyle = i % 96 === 0 ? '#92B4B2' : '#B9D0C9';
    ctx.fillRect(i, 0, 1, h);
    ctx.fillRect(0, i, w, 1);
  }
  ctx.strokeStyle = '#718F91';
  ctx.lineWidth = 3;
  ctx.strokeRect(9, 9, w - 18, h - 18);
}

function titleStrip(ctx, w, h, title, color) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w * 0.027, h);
  ctx.fillStyle = PAPER;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.round(h * 0.69) + 'px system-ui';
  ctx.fillText(title, w * 0.51, h * 0.48, w * 0.91);
}

// The device faces encode each role with a different instrument: route, count, fleet.
function deviceFace(ctx, w, h, role, color) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h * 0.26);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.round(h * 0.16) + 'px system-ui';
  ctx.fillText(role, w * 0.5, h * 0.13, w * 0.92);
  const dot = (x, y, r) => {
    ctx.beginPath();
    ctx.arc(x * w, y * h, r * h, 0, 2 * Math.PI);
    ctx.fill();
  };
  if (role === 'DRIVER') {
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = h * 0.105;
    ctx.beginPath();
    ctx.arc(w * 0.50, h * 0.77, h * 0.29, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.77);
    ctx.lineTo(w * 0.61, h * 0.53);
    ctx.lineWidth = h * 0.035;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    ctx.lineWidth = h * 0.045;
    ctx.strokeStyle = TEAL;
    const stops = [[0.14, 0.79], [0.35, 0.58], [0.59, 0.66], [0.84, 0.40]];
    ctx.beginPath();
    stops.forEach(([x, y], i) => i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h));
    ctx.stroke();
    ctx.fillStyle = INK;
    stops.forEach(([x, y]) => dot(x, y, 0.046));
    if (role === 'AUTHORITY') {
      ctx.fillStyle = '#648D93';
      for (const [i, height] of [0.13, 0.22, 0.34].entries()) {
        ctx.fillRect((0.65 + i * 0.09) * w, (0.92 - height) * h, w * 0.055, h * height);
      }
    }
  }
  ctx.fillStyle = color;
  ctx.fillRect(0, h * 0.95, w, h * 0.05);
}

export function createSlide08Circuit({ maxAnisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'slide08Circuit';
  const stage = new THREE.Group();
  stage.position.y = DECK_Y;
  group.add(stage);
  const entryCurve = new THREE.LineCurve3(vec(0.55, DECK_Y, 0.55), vec(3.10, DECK_Y, 0.55));
  const owned = new Set();
  const own = resource => { owned.add(resource); return resource; };
  const box = own(new THREE.BoxGeometry());
  const plane = own(new THREE.PlaneGeometry());
  const drum = own(new THREE.CylinderGeometry(0.5, 0.5, 1, 32));
  const colors = new Map();
  function pigment(color) {
    if (!colors.has(color)) colors.set(color, own(new THREE.MeshBasicMaterial({ color, toneMapped: false })));
    return colors.get(color);
  }
  function part(parent, geometry, material, x, y, z, w = 1, h = 1, d = 1) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  function printed(w, h, draw) {
    const map = own(createCanvasTexture(w, h, draw, { anisotropy: maxAnisotropy }).texture);
    return own(new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  }
  function label(parent, title, x, y, z, width, height, accent = CYAN) {
    const ink = printed(Math.round(96 * width / height), 96,
      (ctx, w, h) => titleStrip(ctx, w, h, title, accent));
    return part(parent, plane, ink, x, y, z, width, height);
  }

  // Fold the small fixed hardware parts into one vertex-colored draw per pad.
  const hardware = own(new THREE.MeshLambertMaterial({ vertexColors: true, toneMapped: false }));
  function solids(parent) {
    const pieces = [];
    const transform = new THREE.Object3D();
    function add(shape, color, x, y, z, w, h, d, tilt = 0) {
      const geometry = shape.clone();
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.rotation.set(tilt, 0, 0);
      transform.updateMatrix();
      geometry.applyMatrix4(transform.matrix);
      const rgb = new THREE.Color(color);
      const values = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i);
      geometry.setAttribute('color', new THREE.BufferAttribute(values, 3));
      pieces.push(geometry);
    }
    return {
      block: (...args) => add(box, ...args),
      cylinder: (...args) => add(drum, ...args),
      finish() {
        parent.add(new THREE.Mesh(own(mergeGeometries(pieces)), hardware));
        pieces.forEach(piece => piece.dispose());
      },
    };
  }

  const deck = printed(512, 512, blueprint);
  const flutes = own(createCardboardEdgeTexture());
  flutes.repeat.x = 5;
  flutes.anisotropy = maxAnisotropy;
  const liner = own(new THREE.MeshBasicMaterial({ map: flutes, toneMapped: false }));
  const tiers = [];
  function pad(name, center, width, depth, color) {
    const root = new THREE.Group();
    root.name = name;
    stage.add(root);
    // Pad coordinates remain in one common circuit diagram reference frame.
    part(root, box, liner, center, -0.16, 0, width, 0.26, depth);
    part(root, box, [pigment(color), pigment(color), deck, liner, pigment(color), pigment(color)],
      center, -0.025, 0, width, 0.05, depth);
    label(root, name, center, -0.155, depth / 2 + 0.006, width - 0.13, 0.24, color);
    const selection = part(root, box, pigment(GOLD), center, -0.32, 0, width - 0.04, 0.055, depth);
    selection.visible = false;
    tiers.push({ root, selection });
    return root;
  }

  // Landing starts at x=2.41. The parked rear axle is supported by the preceding bridge.
  const edge = pad('ON-BUS EDGE', 3.83, 2.84, 2.52, TEAL);
  const core = pad('CORE + CUSTOM ETA', 7.60, 3.48, 2.73, '#577894');
  const clients = pad('BUSFLOW CLIENTS', 12.10, 4.06, 2.52, '#558573');
  const edgeKit = solids(edge);
  const edgeX = 3.52, edgeZ = 0.40;
  const pcbY = 1.54;
  // Exploded roof assembly, above the Slide 7 bus parked at its existing scale.
  edgeKit.block(INK, edgeX, 1.41, edgeZ, 1.99, 0.085, 0.94);
  edgeKit.block('#387F65', edgeX, pcbY, edgeZ, 1.77, 0.07, 0.78);
  edgeKit.block(INK, 3.55, 1.63, 0.48, 0.46, 0.12, 0.37);
  for (let i = 0; i < 5; i++) edgeKit.block('#A0C0BC', 3.39 + 0.078 * i, 1.704, 0.48, 0.032, 0.038, 0.30);
  for (let i = 0; i < 8; i++) edgeKit.block(GOLD, 3.18 + i * 0.10, 1.612, 0.095, 0.045, 0.12, 0.07);
  edgeKit.block('#C1CAC4', 4.19, 1.67, 0.66, 0.31, 0.20, 0.23);
  edgeKit.block('#71928E', 2.88, 1.77, 0.32, 0.32, 0.43, 0.14);
  edgeKit.block(INK, 2.88, 1.98, 0.36, 0.41, 0.29, 0.25);
  edgeKit.cylinder('#83E9EE', 2.88, 1.98, 0.51, 0.19, 0.10, 0.19, Math.PI / 2);
  edgeKit.cylinder('#CCC4A0', 4.10, 1.66, 0.30, 0.35, 0.14, 0.35);
  edgeKit.cylinder(PAPER, 4.10, 1.76, 0.30, 0.26, 0.08, 0.26);
  edgeKit.finish();
  const glass = own(new THREE.MeshBasicMaterial({
    color: CYAN, opacity: 0.085, transparent: true, depthWrite: false, toneMapped: false,
  }));
  const enclosure = part(edge, box, glass, edgeX, 1.80, edgeZ, 2.13, 0.93, 1.08);
  enclosure.name = 'Edge privacy enclosure';
  const cage = new THREE.LineSegments(own(new THREE.EdgesGeometry(box)),
    own(new THREE.LineBasicMaterial({ color: '#8AD9D8', toneMapped: false })));
  enclosure.add(cage);
  const shield = own(new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false,
    uniforms: { ink: { value: new THREE.Color(CYAN) } },
    vertexShader: 'varying vec2 p; void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p; uniform vec3 ink;
      void main() {
        if(fract(atan(p.y,p.x)*4.77465)>.67) discard;
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`,
  }));
  const boundary = part(edge, own(new THREE.RingGeometry(0.974, 1, 100)),
    shield, edgeX, 1.385, edgeZ, 1.33, 0.77, 1);
  boundary.rotation.x = -Math.PI / 2;
  label(edge, 'EDGE PRIVACY BOUNDARY', edgeX, 2.28, 0.96, 2.25, 0.23);
  label(edge, 'PI  /  GNSS', edgeX, 1.47, 0.95, 1.04, 0.16, MINT);
  const camera = vec(2.92, 1.98, 0.56), pi = vec(3.58, 1.76, 0.59);
  const framePath = new THREE.QuadraticBezierCurve3(camera, vec(3.24, 2.01, 0.62), pi);
  const frames = Array.from({ length: 3 }, () => {
    const frame = part(edge, box, pigment(GOLD), 0, 0, 0, 0.125, 0.087, 0.024);
    frame.name = 'Local camera frame';
    return frame;
  });
  const localLed = part(edge, box, pigment(MINT), 3.88, 1.64, 0.66, 0.09, 0.07, 0.11);

  const machine = solids(core);
  machine.block(INK, 6.46, 0.62, -0.36, 0.81, 1.23, 0.62);
  for (let i = 0; i < 4; i++) {
    const y = 0.23 + i * 0.25;
    machine.block('#638B92', 6.46, y, -0.027, 0.68, 0.19, 0.055);
    machine.block(MINT, 6.69, y, 0.013, 0.075, 0.055, 0.033);
    machine.block(INK, 6.38, y, 0.012, 0.37, 0.03, 0.025);
  }
  label(core, 'INGEST', 6.45, 1.32, -0.03, 0.81, 0.20);
  for (let i = 0; i < 3; i++) {
    machine.cylinder('#437489', 7.43, 0.16 + i * 0.24, -0.36, 0.70, 0.29, 0.70);
    machine.cylinder('#ACCAC7', 7.43, 0.29 + i * 0.24, -0.36, 0.73, 0.045, 0.73);
  }
  label(core, 'DB', 7.43, 0.44, 0.018, 0.47, 0.21);
  machine.block('#28546B', 8.55, 0.49, -0.37, 1.11, 0.98, 0.58);
  // Twin filter dials represent along-route motion and spatial pace.
  for (const [i, x] of [8.30, 8.80].entries()) {
    machine.cylinder(PAPER, x, 0.72, -0.055, 0.39, 0.09, 0.39, Math.PI / 2);
    const needle = part(core, box, pigment(TEAL), x, 0.74, 0.006, 0.034, 0.23, 0.034);
    needle.rotation.z = i ? -0.83 : 0.53;
  }
  label(core, 'ETA DESIGN', 8.55, 0.29, -0.069, 1.05, 0.24, MINT);
  machine.block(INK, 8.86, 0.10, 0.78, 0.65, 0.16, 0.50);
  label(core, 'SNAPSHOT', 8.86, 0.25, 0.99, 0.83, 0.16);
  machine.finish();

  // Lateral inputs on a folded-back tab, separate from the bus radio link.
  const external = new THREE.Group();
  external.name = 'External transit and identity services';
  core.add(external);
  part(external, box, liner, 7.43, 0.12, -1.56, 2.92, 0.12, 0.61);
  part(external, box, pigment(TEAL), 7.43, 0.70, -1.70, 0.08, 1.12, 0.08);
  label(external, 'DELHI OTD  /  GTFS + RT', 7.43, 1.66, -1.68, 2.73, 0.265, MINT);
  label(external, 'SETU  /  IDENTITY', 7.43, 1.39, -1.68, 2.73, 0.25, MINT);

  const devices = solids(clients);
  const deviceSpecs = [
    ['PASSENGER', 10.77, 0.67, 1.08, 0.39, '#B97B45', -0.15],
    ['DRIVER', 11.99, 1.17, 0.87, 0.03, '#428285', -0.22],
    ['AUTHORITY', 13.34, 1.40, 0.91, -0.36, '#477259', -0.09],
  ];
  const screens = [];
  for (const [role, x, width, height, z, color, tilt] of deviceSpecs) {
    const centerY = (role === 'AUTHORITY' ? 0.34 : 0.17) + height / 2;
    devices.block(INK, x, 0.055, z, width * 0.76, 0.095, 0.48);
    devices.block(color, x, centerY / 2, z - 0.09, width * 0.19, centerY, 0.16);
    devices.block(INK, x, centerY, z, width, height, 0.13, tilt);
    const display = printed(480, Math.round(480 * height / width),
      (ctx, w, h) => deviceFace(ctx, w, h, role, color));
    const screen = part(clients, plane, display, x, centerY - 0.073 * Math.sin(tilt),
      z + 0.073 * Math.cos(tilt), width - 0.085, height - 0.12);
    screen.rotation.x = tilt;
    screens.push(vec(x, 0.16, z + 0.19));
  }
  devices.finish();

  const wiring = new THREE.Group();
  wiring.name = 'Telemetry paths';
  stage.add(wiring);
  function path(name, points, color = CYAN, radius = 0.028) {
    const curve = new THREE.CatmullRomCurve3(points);
    const mesh = part(wiring, own(new THREE.TubeGeometry(curve, 40, radius, 6, false)),
      pigment(color), 0, 0, 0);
    mesh.name = name;
    return curve;
  }
  const gnss = vec(4.10, 1.82, 0.30);
  const countPort = vec(6.45, 0.50, 0.065), gpsPort = vec(6.46, 1.02, 0.065);
  const snapshot = vec(8.86, 0.205, 0.78);
  const count = path('Count • MQTT', [pi, vec(4.61, 1.69, 0.87), vec(5.33, 0.66, 0.92),
    vec(5.91, 0.42, 0.79), countPort]);
  const gps = path('GNSS • HTTPS', [gnss, vec(4.75, 1.75, -0.15),
    vec(5.42, 1.06, -0.61), vec(5.93, 0.98, -0.56), gpsPort], '#78C8DC');
  const countJoin = path('Occupancy joins snapshot', [countPort, vec(6.77, 0.20, 0.64),
    vec(7.74, 0.13, 0.77), snapshot], TEAL);
  const etaInput = path('Matched fix to ETA worker', [gpsPort, vec(6.97, 0.23, 0.27),
    vec(7.92, 0.14, 0.26), vec(8.37, 0.20, 0.01)], '#65B3BD');
  const forecast = path('ETA to snapshot', [vec(8.69, 0.18, 0.013),
    vec(8.77, 0.11, 0.38), snapshot], '#65B3BD');
  path('Durable telemetry', [vec(6.86, 0.28, -0.38), vec(7.0, 0.15, -0.38),
    vec(7.14, 0.19, -0.38)], '#52959F');
  const fan = screens.map((port, i) => path(deviceSpecs[i][0] + ' snapshot', [snapshot,
    vec(9.42, 0.30 + i * 0.13, 0.61 - i * 0.24),
    vec(9.86, 0.23 + i * 0.13, 0.65 - i * 0.32),
    vec(port.x - 0.29, 0.11, port.z + 0.33), port]));
  path('Delhi collector', [vec(6.76, 1.62, -1.66), vec(6.45, 0.67, -1.42),
    vec(6.26, 0.72, -0.67)], '#65978A', 0.018);
  path('Identity callback', [vec(7.72, 1.35, -1.66), vec(7.02, 0.32, -1.10),
    vec(6.64, 0.47, -0.68)], '#65978A', 0.018);
  label(wiring, 'COUNT  /  MQTT', 5.28, 0.47, 1.09, 1.36, 0.20);
  label(wiring, 'GPS  /  HTTPS', 5.39, 1.89, -0.30, 1.32, 0.20, '#BEEEF5');

  const alert = label(stage, 'LINK OFFLINE', 5.37, 1.41, 1.01, 1.32, 0.25, '#FF715E');
  const queue = new THREE.Group();
  queue.name = 'Simulated GNSS replay queue';
  queue.position.set(4.93, 1.96, 0.53);
  stage.add(queue);
  part(queue, box, pigment(INK), 0, 0.21, 0, 0.31, 0.46, 0.12);
  const queueFill = part(queue, box, pigment('#BEEEF5'), 0, 0, 0.07, 0.24, 0.01, 0.028);
  label(queue, 'GNSS QUEUE', 0, 0.58, 0.10, 1.17, 0.17, '#BEEEF5');
  const replay = Array.from({ length: 5 }, (_, index) =>
    part(stage, box, pigment(index ? '#78C8DC' : '#BEEEF5'), 0, 0, 0, 0.09, 0.09, 0.09));
  const boltShape = new THREE.Shape();
  boltShape.moveTo(0.04, 0.30);
  for (const [x, y] of [[-0.16, -0.02], [-0.028, -0.02], [-0.12, -0.30],
    [0.17, 0.09], [0.032, 0.09]]) boltShape.lineTo(x, y);
  boltShape.closePath();
  const bolt = part(stage, own(new THREE.ShapeGeometry(boltShape)), pigment('#FF715E'), 5.37, 0.99, 1.02);
  // Instance color and count are static. A single dynamic matrix buffer carries every stream.
  const flows = [[count, 7, 1.0, CYAN], [gps, 3, 0.26, '#BEEEF5'],
    [countJoin, 5, 1.0, CYAN], [etaInput, 3, 0.26, '#BEEEF5'],
    [forecast, 2, 0.26, '#BEEEF5'],
    ...fan.map(curve => [curve, 6, 0.65, MINT])];
  const instanceCount = flows.reduce((sum, flow) => sum + flow[1], 0);
  const beads = own(new THREE.InstancedMesh(own(new THREE.IcosahedronGeometry(1, 0)),
    pigment('#FFFFFF'), instanceCount));
  beads.name = 'Telemetry beads';
  beads.frustumCulled = false;
  beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  stage.add(beads);
  const stamp = new THREE.Object3D();
  let slot = 0;
  for (const [, n, , color] of flows) {
    const tint = new THREE.Color(color);
    for (let i = 0; i < n; i++) beads.setColorAt(slot++, tint);
  }

  const heroGeometry = own(new THREE.OctahedronGeometry(0.14));
  const haloGeometry = own(new THREE.TorusGeometry(0.19, 0.021, 6, 30));
  const heroes = fan.map(() => {
    const hero = part(stage, heroGeometry, pigment(GOLD), 0, 0, 0);
    hero.name = 'Traced crossing';
    part(hero, haloGeometry, pigment('#B5FFFF'), 0, 0, 0);
    return hero;
  });
  let age = 0, frameTime = 0, trafficTime = 0, traceAge = -1;
  let queueLevel = 0, replayAge = null;
  let offline = false, disposed = false;
  function setTier(index) {
    tiers.forEach(({ selection }, i) => { selection.visible = i === index; });
  }
  function setOffline(value) {
    const wasOffline = offline;
    offline = value;
    if (wasOffline && !offline && queueLevel > 0) replayAge = 0;
    alert.visible = bolt.visible = offline;
    beads.visible = !offline && age >= 1.3;
    if (offline) {
      replayAge = null;
      traceAge = -1;
      heroes.forEach(hero => { hero.visible = false; });
    }
  }
  function reset() {
    queueLevel = 0;
    replayAge = null;
    trace(false);
    setOffline(false);
  }
  function trace(active = true) {
    traceAge = active && !offline ? 0 : -1;
    return traceAge >= 0;
  }
  function update(dt, elapsed, boilTime = elapsed) {
    if (disposed) return;
    age += dt;
    tiers.forEach(({ root }, i) => {
      const settled = THREE.MathUtils.smoothstep(age, i * 0.25, i * 0.25 + 0.78);
      root.position.y = i === 0 ? 0 : (settled - 1) * 0.48;
    });
    // Each amber frame travels only between the camera and the chip, in enclosure coordinates.
    frameTime += dt;
    frames.forEach((frame, i) => {
      const t = (frameTime * 0.90 + i / frames.length) % 1;
      framePath.getPoint(t, frame.position);
      frame.rotation.z = 0.14 - t * 0.31;
    });
    localLed.scale.y = 0.07 + 0.10 * (frameTime % 1);
    if (offline) queueLevel = Math.min(1, queueLevel + dt * 0.5);
    if (replayAge !== null) {
      replayAge += dt;
      queueLevel = Math.max(0, queueLevel - dt * 1.7);
      if (replayAge >= 1.05) replayAge = null;
    }
    queue.visible = offline || queueLevel > 0;
    queueFill.scale.y = Math.max(0.01, queueLevel * 0.38);
    queueFill.position.y = 0.02 + queueFill.scale.y / 2;
    replay.forEach((packet, index) => {
      const progress = replayAge === null ? -1 : (replayAge - index * 0.12) / 0.57;
      packet.visible = progress >= 0 && progress <= 1;
      if (packet.visible) gps.getPointAt(progress, packet.position);
    });
    bolt.rotation.z = offline ? 0.07 * Math.sin(Math.floor(boilTime * 8) * 1.6) : 0;
    wiring.visible = age >= 1.3;
    beads.visible = wiring.visible && !offline;
    if (beads.visible) {
      trafficTime += dt * (traceAge >= 0 ? 0.20 : 1);
      let index = 0;
      for (const [curve, n, cadence] of flows) {
        for (let i = 0; i < n; i++) {
          curve.getPointAt(((i + trafficTime * cadence) % n) / n, stamp.position);
          stamp.scale.setScalar(traceAge >= 0 ? 0.037 : 0.056);
          stamp.updateMatrix();
          beads.setMatrixAt(index++, stamp.matrix);
        }
      }
      beads.instanceMatrix.needsUpdate = true;
    }
    if (traceAge >= 0 && wiring.visible) traceAge += dt;
    if (traceAge >= 4.8) traceAge = -1;
    heroes.forEach((hero, i) => {
      hero.visible = wiring.visible && traceAge >= 0 && (i === 0 || traceAge >= 3.0);
      if (!hero.visible) return;
      if (traceAge < 0.5) framePath.getPointAt(traceAge / 0.5, hero.position);
      else if (traceAge < 1.9) count.getPointAt((traceAge - 0.5) / 1.4, hero.position);
      else if (traceAge < 3.0) countJoin.getPointAt((traceAge - 1.9) / 1.1, hero.position);
      else fan[i].getPointAt((traceAge - 3.0) / 1.8, hero.position);
      hero.rotation.y = traceAge * 3.5;
    });
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    group.clear();
    owned.forEach(resource => resource.dispose());
    owned.clear();
  }
  function getCountPacketPosition(target) {
    if (traceAge < 0.5 || !heroes[0].visible) return false;
    heroes[0].getWorldPosition(target);
    return true;
  }
  setOffline(false);
  update(0, 0, 0);
  return { group, entryCurve, update, setTier, setOffline, trace, reset, getCountPacketPosition, dispose };
}
