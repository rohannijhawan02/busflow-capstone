import * as THREE from 'three';
import { createCanvasTexture, createCardboardEdgeTexture } from '../engine/textures.js';

const W = 6.65, H = 4.10, GAUGE = 0.045;
const NOTE_W = 2.92, NOTE_H = 1.06;
const HINGE_Z = GAUGE / 2 + 0.023;
const HALF_PI = Math.PI / 2;
const mix = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smootherstep;

// Both passes use the same crease, in paper units. It starts at the free
// corner, then straightens as the roll approaches the glued upper margin.
const creaseGLSL = `
  uniform vec2 uDirection;
  uniform float uFront;
  uniform float uRadius;
  float distanceToCrease(vec2 p) {
    return uFront - dot(p, uDirection);
  }
`;

const curlVertex = `
  ${creaseGLSL}
  varying vec2 vUv;
  varying float vTurn;
  void main() {
    vUv = uv;
    vec3 p = position;
    float loose = max(0.0, distanceToCrease(p.xy));
    vTurn = loose / uRadius;
    // Wind inwards so successive wraps have distinct depth.
    float r = uRadius / (1.0 + 0.024 * vTurn);
    p.xy += uDirection * (loose - r * sin(vTurn));
    p.z += uRadius - r * cos(vTurn);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const curlFragment = `
  uniform sampler2D uPrint;
  uniform vec3 uReverse;
  uniform float uDim;
  varying vec2 vUv;
  varying float vTurn;
  void main() {
    vec4 print = texture2D(uPrint, vUv);
    vec3 pigment = gl_FrontFacing ? mix(uReverse, print.rgb, print.a) : uReverse;
    float shade = 0.78 + 0.22 * abs(cos(vTurn)) - 0.065 * sin(vTurn);
    gl_FragColor = vec4(pigment * shade * (1.0 - uDim), 1.0);
    #include <colorspace_fragment>
  }
`;

const shadowVertex = `
  varying vec2 vPaper;
  void main() {
    vPaper = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const shadowFragment = `
  ${creaseGLSL}
  uniform float uLift;
  uniform float uDim;
  varying vec2 vPaper;
  void main() {
    float d = (distanceToCrease(vPaper) - 0.025) / (uRadius + 0.035);
    float shadow = 0.24 * exp(-1.8 * d * d) * uLift;
    gl_FragColor = vec4(0.13, 0.085, 0.055, shadow + (1.0 - shadow) * uDim);
    #include <colorspace_fragment>
  }
`;

function kraftLiner(c, w, h) {
  c.fillStyle = '#bf9363';
  c.fillRect(0, 0, w, h);
  let seed = 1069;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 4200; i++) {
    c.fillStyle = i % 3 ? 'rgba(87,52,32,.12)' : 'rgba(255,239,205,.33)';
    c.fillRect(random() * w, random() * h, 1 + random() * 9, 1 + random());
  }
  c.strokeStyle = 'rgba(93,57,36,.32)';
  c.lineWidth = 2;
  c.strokeRect(5, 5, w - 10, h - 10);
  c.setLineDash([8, 7]);
  c.beginPath();
  c.moveTo(12, h - 16);
  c.lineTo(w - 12, h - 16);
  c.stroke();
}

function drawRuling(c, w, h) {
  c.strokeStyle = '#ead3aa';
  c.lineWidth = 2.5;
  for (const dx of [-4, 4]) {
    c.beginPath();
    c.moveTo(w / 2 + dx, 24);
    c.lineTo(w / 2 + dx + 1, h * 0.49);
    c.lineTo(w / 2 + dx, h - 30);
    c.stroke();
  }
  c.fillStyle = '#493b30';
  c.font = 'bold 30px monospace';
  c.textBaseline = 'middle';
  c.fillText('T / TECHNICAL', w * 0.044, h * 0.029);
  c.fillText('P / PROFESSIONAL', w * 0.519, h * 0.029);
}

export function createSlide16Easel({ maxAnisotropy = 4, assumptionTextures = [] } = {}) {
  const group = new THREE.Group();
  group.name = 'inside-the-lid-easel';
  group.position.x = 21.1;
  const owned = new Set();
  function own(resource) {
    owned.add(resource);
    return resource;
  }
  function stock(color, options = {}) {
    return own(new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...options }));
  }
  function texture(w, h, draw) {
    return own(createCanvasTexture(w, h, draw, { anisotropy: maxAnisotropy }).texture);
  }
  function node(parent, name) {
    const part = new THREE.Group();
    part.name = name;
    parent.add(part);
    return part;
  }
  function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }

  const cube = own(new THREE.BoxGeometry());
  const plane = own(new THREE.PlaneGeometry());
  function box(parent, material, x, y, z, w, h, d) {
    const part = mesh(parent, cube, material, x, y, z);
    part.scale.set(w, h, d);
    return part;
  }
  const hinge = node(group, 'north-lid-hinge');
  const edgeMap = own(createCardboardEdgeTexture());
  edgeMap.anisotropy = maxAnisotropy;
  edgeMap.repeat.x = 2;
  const edge = stock('#fff3df', { map: edgeMap });
  const kraft = stock('#ffffff', { map: texture(512, 256, kraftLiner) });
  const panel = mesh(hinge, cube, [edge, edge, edge, edge, kraft, kraft]);
  panel.name = 'north-lid-underside';
  const rulingMaterial = own(new THREE.MeshBasicMaterial({
    map: texture(1536, 948, drawRuling), transparent: true, depthWrite: false, toneMapped: false,
  }));
  const ruling = mesh(hinge, plane, rulingMaterial);

  const ledge = node(hinge, 'drafting-ledge');
  const wood = stock('#ba8650');
  const graphite = stock('#403b35');
  const feet = [-2.46, 2.46].map(x => box(hinge, wood, x, 0, -0.11, 0.15, 0.736, 0.22));
  box(ledge, wood, 0, -0.039, 0.14, 6.44, 0.096, 0.32);
  box(ledge, edge, 0, -0.044, 0.303, 6.44, 0.067, 0.013);
  const pencil = node(ledge, 'yellow-pencil');
  pencil.position.set(-1.72, 0.076, 0.163);
  pencil.rotation.z = -HALF_PI;
  const barrel = own(new THREE.CylinderGeometry(0.073, 0.073, 1.47, 6));
  mesh(pencil, barrel, stock('#efb625', { flatShading: true }));
  const nib = own(new THREE.CylinderGeometry(0.017, 0.073, 0.174, 6));
  mesh(pencil, nib, stock('#dfbe8d'), 0, 0.822);
  mesh(pencil, own(new THREE.ConeGeometry(0.017, 0.058, 6)), graphite, 0, 0.938);

  const eraser = node(ledge, 'pink-rubber-eraser');
  eraser.position.set(0.49, 0.09, 0.145);
  eraser.rotation.y = -0.1;
  box(eraser, stock('#e99199'), 0, 0, 0, 0.54, 0.16, 0.23);
  box(eraser, stock('#ebe0c9'), -0.069, 0, 0, 0.243, 0.166, 0.236);

  const passPaper = stock('#f2e7ca');
  const tape = stock('#ddc095');
  const passInks = ['#27797c', '#b25f48', '#515d79', '#97804f'].map(c => stock(c));
  const portrait = own(new THREE.CircleGeometry(1, 14));
  for (let i = 0; i < 4; i++) {
    const pass = node(ledge, `transit-pass-${i + 1}`);
    pass.position.set(2.09 + 0.29 * i, -0.082, 0.324 + i * 0.001);
    pass.rotation.z = [0.10, -0.05, 0.045, -0.09][i];
    box(pass, passPaper, 0, 0, 0, 0.242, 0.301, 0.014);
    box(pass, passInks[i], 0, 0.100, 0.009, 0.222, 0.042, 0.004);
    mesh(pass, portrait, passInks[i], -0.047, 0.010, 0.010).scale.setScalar(0.029);
    box(pass, passInks[i], -0.047, -0.039, 0.009, 0.082, 0.041, 0.004);
    box(pass, graphite, 0, -0.095, 0.009, 0.166, 0.012, 0.003);
    box(pass, tape, 0.007, 0.145, 0.011, 0.085, 0.066, 0.005).rotation.z = 0.15;
  }

  let pickable = false;
  const pickerMaterial = own(new THREE.MeshBasicMaterial({ visible: false }));
  function hitbox(parent, x, y, z, w, h, d) {
    const proxy = box(parent, pickerMaterial, x, y, z, w, h, d);
    proxy.raycast = function (ray, results) {
      if (pickable) THREE.Mesh.prototype.raycast.call(this, ray, results);
    };
    return proxy;
  }
  const eraserHitbox = hitbox(eraser, 0, 0, 0, 0.62, 0.22, 0.29);
  eraserHitbox.name = 'eraser-hit';

  const sheet = own(new THREE.PlaneGeometry(NOTE_W, NOTE_H, 32, 32));
  const shadowSheet = own(new THREE.PlaneGeometry(NOTE_W, NOTE_H));
  const noteMounts = [], hitboxes = [], notes = [];
  let blank;
  for (let i = 0; i < 6; i++) {
    const label = (i < 3 ? 'T' : 'P') + (i % 3 + 1);
    const seat = node(hinge, label + '-seat');
    seat.rotation.z = [0.009, -0.011, 0.006, -0.008, 0.012, -0.005][i];
    const mount = node(seat, label + '-lesson-mount');
    noteMounts.push(mount);
    // A standard bottom-hinged cutout is .032 thick. Leave room for the
    // printed face, its analytical shadow, then the loose sheet (+.025).
    const faceZ = 0.024;
    const map = assumptionTextures[i] ?? (blank ??= texture(8, 8, (c, w, h) => {
      c.fillStyle = '#f5dfaa';
      c.fillRect(0, 0, w, h);
    }));
    const uniforms = {
      uDirection: { value: new THREE.Vector2() }, uRadius: { value: 0.28 },
      uFront: { value: 0 }, uDim: { value: 0 }, uLift: { value: 0 },
      uPrint: { value: map }, uReverse: { value: new THREE.Color('#e8cf9c') },
    };
    const overlay = own(new THREE.ShaderMaterial({
      uniforms, vertexShader: curlVertex, fragmentShader: curlFragment,
      side: THREE.DoubleSide, toneMapped: false,
    }));
    const paper = mesh(seat, sheet, overlay, 0, NOTE_H / 2, faceZ + 0.025);
    paper.name = label + '-assumption';
    paper.frustumCulled = false;
    const shade = mesh(seat, shadowSheet, own(new THREE.ShaderMaterial({
      uniforms, vertexShader: shadowVertex, fragmentShader: shadowFragment,
      transparent: true, depthWrite: false, toneMapped: false,
    })), 0, NOTE_H / 2, faceZ);
    const hit = hitbox(seat, 0, NOTE_H / 2, faceZ + 0.025, NOTE_W, NOTE_H, 0.012);
    hit.name = label + '-hit';
    hit.userData.lesson = i;
    hitboxes.push(hit);
    notes.push({ seat, shade, uniforms });
  }

  function update({ raise = 0, curls = [], hovered = -1, spotlight = -1 } = {}) {
    const t = smooth(raise, 0, 1);
    hinge.position.set(0, mix(0.053, 0.75, t), mix(-2.08, -1.65, t));
    hinge.rotation.x = -HALF_PI * (1 - t);
    const w = mix(3.218, W, t), h = mix(1.038, H, t);
    panel.scale.set(w, h, GAUGE);
    panel.position.y = h / 2;
    ruling.position.set(0, h / 2, GAUGE / 2 + 0.001);
    ruling.scale.set(w, h, 1);
    rulingMaterial.opacity = smooth(t, 0.08, 0.77);
    ruling.visible = rulingMaterial.opacity > 0;
    const fittings = smooth(t, 0.12, 0.9);
    ledge.visible = fittings > 0;
    ledge.scale.setScalar(fittings);
    const support = smooth(t, 0.56, 1);
    for (const foot of feet) {
      foot.visible = support > 0;
      foot.position.y = -0.368 * support;
      foot.scale.y = 0.736 * support;
    }
    pickable = t >= 0.96;

    for (let i = 0; i < notes.length; i++) {
      const { seat, uniforms, shade } = notes[i];
      const column = Math.floor(i / 3);
      seat.position.set((column ? 1.58 : -1.58) * w / W, (2.70 - i % 3 * 1.25) * h / H, HINGE_Z);
      seat.visible = fittings > 0;
      seat.scale.setScalar(fittings * Math.min(w / W, h / H));
      const curl = THREE.MathUtils.clamp(curls[i] ?? 0, 0, 1);
      const direction = uniforms.uDirection.value.set(-1 + smooth(curl, 0.12, 0.7), 1).normalize();
      const extent = (-direction.x * NOTE_W + direction.y * NOTE_H) / 2;
      const hoverLift = i === hovered ? 0.27 * (1 - curl) : 0;
      uniforms.uRadius.value = mix(0.28, 0.044, smooth(curl, 0.56, 1));
      uniforms.uFront.value = mix(-extent, extent + 0.092, curl) + hoverLift;
      uniforms.uLift.value = Math.min(1, curl * 7 + hoverLift * 3);
      uniforms.uDim.value = spotlight >= 0 && spotlight !== column ? 0.32 : 0;
      shade.visible = uniforms.uLift.value + uniforms.uDim.value > 0;
    }
  }

  function dispose() {
    group.removeFromParent();
    for (const mount of noteMounts) mount.clear();
    for (const resource of owned) resource.dispose();
    owned.clear();
  }
  update();
  return { group, noteMounts, hitboxes, eraserHitbox, update, dispose };
}
