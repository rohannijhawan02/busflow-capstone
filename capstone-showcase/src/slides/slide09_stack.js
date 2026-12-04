import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCanvasTexture, createCardboardEdgeTexture } from '../engine/textures.js';

const ORIGIN_X = 5.5, STACK_X = -2.4, BASE_Y = 2.6, PITCH = 1.45;
const LENS_Z = 3.55, RADIUS = 1.0;
const tiers = [
  { title: 'EDGE VISION', detail: 'Pi  /  ONNX  /  ByteTrack', startX: 3.83, width: 2.84, accent: '#237564' },
  { title: 'ROUTE ETA', detail: 'Kalman  /  stop dwell', startX: 7.60, width: 3.48, accent: '#9c542f' },
  { title: 'CORE SYNC', detail: 'NestJS  /  PostgreSQL', startX: 7.60, width: 3.48, accent: '#465e84' },
  { title: '3-ROLE UI', detail: 'Passenger  /  Driver  /  Authority', startX: 12.10, width: 4.06, accent: '#8c494d' },
];
const warm = {
  ink: '#243840', dark: '#3f5555', paper: '#fff0cf', kraft: '#dbb681',
  metal: '#9ea99d', signal: '#d66a43', brass: '#e9b655', line: '#64766d',
};
const blue = {
  ink: '#113348', dark: '#164a62', paper: '#b9ffff', kraft: '#286481',
  metal: '#4792a7', signal: '#b6ffff', brass: '#68e4ec', line: '#4eafc2', accent: '#26718c',
};
const { lerp, clamp, smoothstep } = THREE.MathUtils;

// All instruments are printed locally. Dimensions here are in the face's own drawing units.
function stroke(c, color, width, points) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.stroke();
}
function dot(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}
function lettering(c, text, x, y, size, color, width, align = 'center') {
  c.font = 'bold ' + size + 'px system-ui, sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y, width);
}
function field(c, w, h, p, patent) {
  c.fillStyle = patent ? p.ink : p.paper;
  c.fillRect(0, 0, w, h);
  if (patent) {
    c.fillStyle = p.dark;
    for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 1.2, h);
    for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 1.2);
  }
}

// The CPU board, tracker, two clocks, and client displays each have their own cutaway print.
function pcb(c, p, patent) {
  c.fillStyle = patent ? p.ink : p.accent;
  c.fillRect(0, 0, 240, 140);
  for (const x of [10, 230]) for (const y of [10, 130]) {
    dot(c, x, y, 7, p.brass);
    dot(c, x, y, 3, p.ink);
  }
  for (let i = 0; i < 7; i++) {
    stroke(c, patent ? p.line : p.metal, 2, [[18, 28 + i * 9], [39 + i * 4, 28 + i * 9], [55 + i * 4, 44 + i * 9], [85, 44 + i * 9]]);
    stroke(c, p.brass, 3, [[161, 46 + i * 7], [179 + i * 2, 46 + i * 7], [192 + i * 2, 33 + i * 7], [219, 33 + i * 7]]);
  }
  c.fillStyle = p.dark;
  c.fillRect(79, 36, 84, 66);
  c.strokeStyle = p.brass;
  c.lineWidth = 2;
  c.strokeRect(79, 36, 84, 66);
  for (let i = 0; i < 10; i++) {
    c.fillStyle = p.metal;
    c.fillRect(84 + i * 8, 30, 3, 5);
    c.fillRect(84 + i * 8, 103, 3, 5);
  }
  lettering(c, patent ? 'ONNX' : 'Pi', 121, 69, 30, p.paper, 78);
}
function tracking(c, p, patent) {
  field(c, 240, 140, p, patent);
  const ink = patent ? p.paper : p.ink;
  for (const y of [54, 81]) stroke(c, p.line, 3, [[8, y], [232, y]]);
  const heads = [[44, 106], [110, 67], [179, 31]];
  stroke(c, p.signal, 4, heads);
  for (const [x, y] of heads) {
    dot(c, x, y, 9, ink);
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.strokeRect(x - 16, y - 15, 32, 30);
  }
  lettering(c, patent ? 'TRACK  /  GATE' : 'YOLOv8n', 161, 118, 19, ink, 144);
}
function dial(c, p, patent, spatial) {
  field(c, 160, 160, p, patent);
  const ink = patent ? p.paper : p.ink;
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (0.73 + i * 1.54 / 12);
    const r = i % 3 ? 62 : 55;
    stroke(c, ink, i % 3 ? 2 : 4, [[80 + r * Math.cos(a), 80 + r * Math.sin(a)], [80 + 68 * Math.cos(a), 80 + 68 * Math.sin(a)]]);
  }
  stroke(c, p.signal, 7, [[80, 80], spatial ? [119, 53] : [52, 46]]);
  dot(c, 80, 80, 8, ink);
  lettering(c, spatial ? 'PACE' : 'TIME', 80, 107, 19, ink, 83);
  lettering(c, spatial ? 's / m' : 's, v', 80, 129, 12, ink, 66);
}
function dwell(c, p, patent) {
  field(c, 240, 140, p, patent);
  const ink = patent ? p.paper : p.ink;
  lettering(c, 'STOP DWELL', patent ? 73 : 120, 29, 24, ink, patent ? 126 : 211);
  if (patent) {
    lettering(c, 'CAR API', 189, 29, 17, ink, 68);
    stroke(c, '#FFAC9F', 3, [[152, 40], [224, 19]]);
  }
  stroke(c, p.line, 4, [[22, 92], [218, 92]]);
  stroke(c, patent ? p.brass : p.accent, 6, [[23, 65], [57, 71], [84, 91], [149, 91], [173, 72], [215, 56]]);
  for (const x of [84, 149]) dot(c, x, 91, 7, p.signal);
  stroke(c, ink, 2, [[84, 103], [84, 115], [149, 115], [149, 103]]);
}
function snapshot(c, p, patent) {
  field(c, 240, 140, p, patent);
  const ink = patent ? p.paper : p.ink;
  lettering(c, 'SNAPSHOT', 120, 23, 23, ink, 191);
  stroke(c, p.line, 5, [[47, 80], [104, 80], [126, 57], [150, 57]]);
  stroke(c, p.line, 5, [[104, 80], [126, 104], [150, 104]]);
  dot(c, 43, 80, 12, p.signal);
  lettering(c, 'REST', 178, 56, 18, ink, 72);
  lettering(c, 'Socket.IO', 181, 104, 16, ink, 88);
}
function client(c, p, patent, role) {
  field(c, 240, 140, p, patent);
  const ink = patent ? p.paper : p.ink;
  if (role === 1) {
    // The driver's occupancy control has distinct add/remove pads.
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i < 3 ? p.accent : p.metal;
      c.fillRect(43 + 32 * i, 26, 24, 41);
    }
    lettering(c, '−      +', 120, 89, 30, ink, 150);
  } else {
    for (const x of [43, 93, 157, 196]) stroke(c, p.metal, 3, [[x, 10], [x - 20, 96]]);
    for (const y of [29, 72]) stroke(c, p.metal, 3, [[8, y], [232, y + 12]]);
    const route = [[23, 85], [72, 51], [128, 62], [167, 30], [215, 36]];
    stroke(c, p.accent, 7, route);
    for (const [x, y] of role === 2 ? [...route, [52, 26], [203, 79]] : [route[0], route[3]]) {
      dot(c, x, y, 8, ink);
      dot(c, x, y, 4, p.brass);
    }
  }
  lettering(c, ['PASSENGER', 'DRIVER', 'AUTHORITY'][role], 120, 119, 20, ink, 214);
}

export function createSlide09Stack({ camera, maxAnisotropy = 1 }) {
  const group = new THREE.Group();
  group.name = 'Slide 09 • exploded workbench';
  const owned = new Set();
  const own = resource => { owned.add(resource); return resource; };
  const box = own(new THREE.BoxGeometry(1, 1, 1));
  const drum = own(new THREE.CylinderGeometry(0.5, 0.5, 1, 32));
  const plane = own(new THREE.PlaneGeometry(1, 1));
  const circle = own(new THREE.CircleGeometry(0.5, 64));
  const temp = new THREE.Object3D();
  const light = new THREE.Vector3(-0.24, 0.74, 0.63);
  const normal = new THREE.Vector3();
  const ink = new THREE.Color();
  const flutes = own(createCardboardEdgeTexture());
  flutes.repeat.x = 6;
  flutes.anisotropy = maxAnisotropy;
  const hatch = own(createCanvasTexture(128, 128, c => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 128, 128);
    for (let i = -128; i < 256; i += 9) stroke(c, '#ece8de', 1.5, [[i, 128], [i + 128, 0]]);
  }, { anisotropy: maxAnisotropy }).texture);
  hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping;

  function mesh(parent, geo, material, order, x, y, z, w = 1, h = 1, d = 1) {
    const m = new THREE.Mesh(geo, material);
    m.renderOrder = order;
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }

  function buildLayer(info, index) {
    const root = new THREE.Group();
    root.name = 'slide09-tier-' + index;
    const props = new THREE.Group();
    const indexTab = new THREE.Group();
    root.add(props, indexTab);
    group.add(root);
    const materials = [];
    for (const patent of [false, true]) {
      const p = patent ? blue : { ...warm, accent: info.accent };
      const stencilFunc = patent ? THREE.EqualStencilFunc : THREE.NotEqualStencilFunc;
      function pigment(options = {}) {
        const mat = own(new THREE.MeshBasicMaterial({
          toneMapped: false, stencilWrite: true, stencilRef: 1, stencilFunc,
          stencilFuncMask: 1, stencilWriteMask: 0,
          stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp,
          ...options,
        }));
        materials.push(mat);
        return mat;
      }
      // Bake fixed hardware into one colored mesh per tier and skin, including relief shading.
      const pieces = [];
      function solid(geo, color, x, y, z, w, h, d, rx = 0, rz = 0) {
        temp.position.set(x, y, z);
        temp.rotation.set(rx, 0, rz);
        temp.scale.set(w, h, d);
        temp.updateMatrix();
        const g = geo.clone().applyMatrix4(temp.matrix);
        const normals = g.getAttribute('normal');
        const colors = new Float32Array(normals.count * 3);
        ink.set(p[color]);
        for (let i = 0; i < normals.count; i++) {
          normal.fromBufferAttribute(normals, i);
          const shade = 0.70 + 0.30 * Math.max(0, normal.dot(light));
          colors.set([ink.r * shade, ink.g * shade, ink.b * shade], i * 3);
        }
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        pieces.push(g);
      }
      const block = (...args) => solid(box, ...args);
      const cylinder = (...args) => solid(drum, ...args);
      function print(parent, geo, x, y, z, w, h, cw, ch, draw) {
        const tex = own(createCanvasTexture(cw, ch, c => draw(c, p, patent),
          { anisotropy: maxAnisotropy }).texture);
        return mesh(parent, geo, pigment({ map: tex }), 2, x, y, z, w, h);
      }
      function face(x, y, z, w, h, draw, round = false) {
        const cw = round ? 160 : 240, ch = round ? 160 : 140;
        print(props, round ? circle : plane, x, y, z, w, h, cw, ch, draw);
      }
      mesh(root, box, pigment(patent ? { color: p.dark } : { map: flutes }), 2, -0.12, -0.13, 0, 5.16, 0.22, 1.95);
      mesh(root, box, pigment({ color: p.kraft }), 2, -0.12, -0.017, 0, 5.20, 0.045, 1.98);
      mesh(indexTab, box, pigment({ color: p.ink }), 2, 1.36, -0.10, 1.00, 2.68, 0.41, 0.11);
      print(indexTab, plane, 1.36, -0.10, 1.058, 2.65, 0.39, 640, 96, c => {
        c.fillStyle = p.ink; c.fillRect(0, 0, 640, 96);
        c.fillStyle = patent ? p.brass : p.accent; c.fillRect(0, 0, 114, 96);
        lettering(c, '0' + (index + 1), 57, 47, 57, patent ? p.ink : p.paper, 98);
        lettering(c, info.title, 134, 48, 57, p.paper, 482, 'left');
      });
      print(root, plane, -1.31, -0.13, 0.979, 2.62, 0.205, 640, 52, c => {
        c.fillStyle = patent ? p.ink : p.paper; c.fillRect(0, 0, 640, 52);
        lettering(c, info.detail, 16, 25, 34, patent ? p.paper : p.ink, 606, 'left');
      });

      if (index === 0) {
        // Bus roof, camera barrel, PCB with GPIO header, USB sockets and detector gate.
        block('accent', -1.69, 0.13, 0.03, 1.53, 0.23, 1.14);
        block('paper', -1.69, 0.29, 0.03, 1.43, 0.095, 1.08);
        block('dark', -1.70, 0.57, 0.04, 0.82, 0.51, 0.44, 0, -0.07);
        cylinder('brass', -1.7, 0.58, 0.30, 0.40, 0.17, 0.40, Math.PI / 2);
        cylinder('ink', -1.7, 0.58, 0.41, 0.30, 0.07, 0.30, Math.PI / 2);
        cylinder('metal', -1.74, 0.62, 0.452, 0.085, 0.025, 0.085, Math.PI / 2);
        block('accent', -0.02, 0.48, -0.06, 1.44, 0.85, 0.17);
        face(-0.02, 0.48, 0.029, 1.41, 0.82, pcb);
        for (let i = 0; i < 11; i++) block('brass', -0.58 + i * 0.101, 0.94, -0.06, 0.040, 0.11, 0.06);
        for (const y of [0.30, 0.62]) block('metal', 0.75, y, -0.04, 0.19, 0.22, 0.22);
        block('ink', 1.62, 0.48, 0, 1.28, 0.83, 0.13);
        face(1.62, 0.48, 0.069, 1.16, 0.70, tracking);
      } else if (index === 1) {
        for (const [j, x] of [-1.76, -0.31].entries()) {
          block('dark', x, 0.085, 0.04, 0.72, 0.15, 0.65);
          cylinder('ink', x, 0.55, -0.02, 0.99, 0.22, 0.99, Math.PI / 2);
          cylinder('brass', x, 0.55, 0.105, 0.91, 0.06, 0.91, Math.PI / 2);
          block('metal', x, 1.075, -0.02, 0.15, 0.096, 0.13);
          face(x, 0.55, 0.14, 0.80, 0.80, (c, pal, bp) => dial(c, pal, bp, j === 1), true);
        }
        block('accent', 1.45, 0.47, -0.04, 1.58, 0.81, 0.18);
        face(1.45, 0.46, 0.054, 1.43, 0.68, dwell);
        for (const x of [0.96, 1.93]) cylinder('ink', x, 0.89, -0.04, 0.087, 0.15, 0.087);
      } else if (index === 2) {
        for (let i = 0; i < 3; i++) {
          const y = 0.19 + 0.27 * i;
          block('dark', -1.65, y, 0, 1.28, 0.24, 0.71);
          block('metal', -1.75, y, 0.365, 0.72, 0.055, 0.035);
          cylinder('brass', -1.15, y, 0.39, 0.09, 0.045, 0.09, Math.PI / 2);
        }
        for (let i = 0; i < 3; i++) {
          cylinder('accent', -0.14, 0.19 + i * 0.25, 0.01, 0.97, 0.23, 0.97);
          cylinder('metal', -0.14, 0.31 + i * 0.25, 0.01, 1.00, 0.055, 1.00);
        }
        block('dark', 1.55, 0.48, -0.13, 1.45, 0.88, 0.11);
        block('kraft', 1.49, 0.45, -0.04, 1.46, 0.83, 0.075);
        face(1.49, 0.45, 0.002, 1.42, 0.79, snapshot);
      } else {
        for (const [role, x] of [-1.96, -0.53, 1.35].entries()) {
          const w = [0.77, 1.17, 1.72][role], h = [1.02, 0.83, 0.89][role];
          const y = role === 2 ? 0.64 : h / 2 + 0.055;
          block('ink', x, y, 0.0, w, h, 0.13);
          face(x, y, 0.07, w - 0.092, h - 0.15, (c, pal, bp) => client(c, pal, bp, role));
          if (role === 2) {
            block('metal', x, 0.14, 0, 0.15, 0.27, 0.17);
            block('dark', x, 0.040, 0.01, 0.72, 0.08, 0.39);
          } else {
            block('accent', x, 0.04, 0.0, w * 0.74, 0.075, 0.40);
          }
        }
      }
      const hardware = own(mergeGeometries(pieces));
      pieces.forEach(g => g.dispose());
      mesh(props, hardware, pigment({ vertexColors: true, map: patent ? null : hatch }), 2, 0, 0, 0);
    }
    root.traverse(obj => { obj.userData.tierIndex = index; });
    return { root, props, indexTab, materials, focus: 0, brightness: 1 };
  }

  const layers = tiers.map(buildLayer);
  const guideGeometry = own(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0),
  ]));
  const guideInk = own(new THREE.LineDashedMaterial({
    color: '#4cabb4', dashSize: 0.028, gapSize: 0.024, toneMapped: false,
  }));
  const guides = [-2.35, 2.21].map(x => {
    const line = new THREE.Line(guideGeometry, guideInk);
    if (!guideGeometry.hasAttribute('lineDistance')) line.computeLineDistances();
    line.position.set(STACK_X + x, BASE_Y, -0.72);
    line.raycast = () => {};
    group.add(line);
    return line;
  });

  const lens = new THREE.Group();
  lens.name = 'slide09-loupe';
  group.add(lens);
  const aperture = own(new THREE.CircleGeometry(RADIUS, 64));
  function stencilDisc(op, order) {
    const m = own(new THREE.MeshBasicMaterial({
      depthTest: false, depthWrite: false, colorWrite: false, stencilWrite: true,
      stencilWriteMask: 1, stencilFuncMask: 1, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc,
      stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: op,
    }));
    const disc = mesh(lens, aperture, m, order, 0, 0, 0);
    disc.raycast = () => {};
    return disc;
  }
  const mask = stencilDisc(THREE.ReplaceStencilOp, 1);
  mask.name = 'slide09-stencil-mask';
  // Release our bit after the opaque twins, before later overlays or transparent draws.
  const clear = stencilDisc(THREE.ZeroStencilOp, 3);
  const rim = new THREE.Group();
  lens.add(rim);
  function enamel(color) { return own(new THREE.MeshBasicMaterial({ color, toneMapped: false })); }
  const rimInk = enamel('#233943'), copper = enamel('#d69b63'), cream = enamel('#ffe9bf');
  function hoop(radius, thickness, material, z, arc = Math.PI * 2) {
    return mesh(rim, own(new THREE.TorusGeometry(radius, thickness, 8, 72, arc)), material, 4, 0, 0, z);
  }
  hoop(1.015, 0.074, rimInk, 0.02);
  hoop(1.029, 0.035, copper, 0.075);
  hoop(0.977, 0.015, cream, 0.080, Math.PI * 0.76).rotation.z = 0.6;
  for (const [x, y, w, h, mat] of [
    [-0.84, -0.85, 0.18, 0.47, copper], [-1.09, -1.10, 0.27, 0.69, rimInk],
    [-1.09, -1.10, 0.17, 0.58, copper],
  ]) mesh(rim, box, mat, 4, x, y, mat === rimInk ? 0.01 : 0.055, w, h, 0.09).rotation.z = -Math.PI / 4;
  rim.traverse(obj => { obj.raycast = () => {}; });

  let age, selected, expanded, exploded, spread, radius, steered, vx, vy, disposed = false;
  let handoff = false;
  let middleFold = 0;
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const ray = new THREE.Ray();
  const lensPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -LENS_Z);
  const aim = new THREE.Vector3();
  const inverse = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  function reset() {
    if (disposed) return;
    age = 0; selected = -1; expanded = false; exploded = true; steered = false;
    spread = 1; radius = 1; vx = 0; vy = 0;
    handoff = false;
    middleFold = 0;
    for (const layer of layers) { layer.focus = 0; layer.brightness = 1; }
    lens.position.set(STACK_X, BASE_Y + 3 * PITCH + 0.55, LENS_Z);
    update(0, 0, 0);
  }
  function update(dt, elapsed, boilTime = elapsed) {
    if (disposed) return;
    age += dt;
    const blend = 1 - Math.exp(-8 * dt);
    spread = lerp(spread, Number(exploded), blend);
    radius = lerp(radius, expanded ? 18 : 1, blend);
    middleFold = lerp(middleFold, Number(handoff), blend);
    layers.forEach((layer, i) => {
      const rise = smoothstep(age, i * 0.12, 0.91 + i * 0.12);
      const { root, props } = layer;
      const fold = i === 1 || i === 2 ? middleFold : 0;
      layer.focus = lerp(layer.focus, Number(i === selected), blend);
      layer.brightness = lerp(layer.brightness, selected < 0 || i === selected ? 1 : 0.65, blend);
      layer.materials.forEach(mat => mat.color.copy(mat.userData.fullColor).multiplyScalar(layer.brightness));
      root.position.set(lerp(tiers[i].startX - ORIGIN_X, STACK_X, rise) + (i === 1 ? -0.10 : 0.10) * fold,
        BASE_Y + i * lerp(0.32, PITCH, spread) * rise * (1 - fold),
        (i === 1 ? -0.67 : i === 2 ? 0.67 : 0) * (1 - rise) + 1.6 * layer.focus);
      root.scale.set(lerp(tiers[i].width / 5.4, 1, rise), 1 - 0.85 * fold,
        lerp(i === 1 || i === 2 ? 0.65 : 1.26, 1, rise));
      layer.indexTab.visible = rise > 0.78 && spread > 0.36 && fold < 0.2;
      props.scale.y = lerp(0.008, lerp(0.05, 1, spread), rise);
    });
    // Only the hatching on the warm hardware boils. All lettering and blueprint prints stay fixed.
    const boilFrame = Math.floor((boilTime ?? age) * 8);
    hatch.offset.set((boilFrame % 3) / 128, (boilFrame % 5) / 128);
    for (const guide of guides) {
      guide.visible = age >= 1.26 && spread > 0.02;
      guide.scale.y = 3 * lerp(0.32, PITCH, spread);
    }
    lens.visible = age > 1.24 && !handoff;
    if (!lens.visible) return;
    group.updateWorldMatrix(true, false);
    camera.updateWorldMatrix(true, false);
    inverse.copy(group.matrixWorld).invert();
    const scan = smoothstep(age, 1.3, 3.4);
    if (steered) {
      raycaster.setFromCamera(pointer, camera);
      ray.copy(raycaster.ray).applyMatrix4(inverse);
    } else {
      // Sight through the actual tier so the automatic scan stays aligned across camera moves.
      const tierPosition = layers[selected < 0 ? 0 : selected].root.position;
      aim.set(STACK_X - 0.22, selected < 0 ? BASE_Y + 0.48 + 3 * PITCH * spread * (1 - scan) : tierPosition.y + 0.48, tierPosition.z);
      ray.origin.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
      ray.direction.subVectors(aim, ray.origin).normalize();
    }
    if (ray.intersectPlane(lensPlane, aim)) {
      const x = clamp(aim.x, -4.35, -0.68);
      const y = clamp(aim.y, BASE_Y - 0.10, BASE_Y + PITCH * 3 + 1.64);
      // Exact critically damped spring, stable even if a frame is late.
      const k = 13, decay = Math.exp(-k * dt);
      const dx = lens.position.x - x, dy = lens.position.y - y;
      const ax = vx + k * dx, ay = vy + k * dy;
      lens.position.set(x + (dx + ax * dt) * decay, y + (dy + ay * dt) * decay, LENS_Z);
      vx = (vx - k * ax * dt) * decay;
      vy = (vy - k * ay * dt) * decay;
    }
    group.getWorldQuaternion(rotation).invert();
    camera.getWorldQuaternion(lens.quaternion);
    lens.quaternion.premultiply(rotation);
    rim.rotation.z = clamp(-vx * 0.12, -0.30, 0.30);
    mask.scale.setScalar(radius);
    clear.scale.copy(mask.scale);
    rim.visible = radius < 1.04;
    if (rim.visible) rim.scale.setScalar(radius);
  }
  function setTier(index) {
    if (Number.isInteger(index) && index >= -1 && index < layers.length) selected = index;
  }
  function setPointer(ndcX, ndcY) {
    if (!Number.isFinite(ndcX) || !Number.isFinite(ndcY)) return;
    pointer.set(clamp(ndcX, -1, 1), clamp(ndcY, -1, 1));
    steered = true;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    mask.visible = clear.visible = lens.visible = false;
    group.removeFromParent();
    for (const resource of owned) {
      if (resource.isMaterial) {
        resource.stencilWrite = false;
        resource.stencilFunc = THREE.AlwaysStencilFunc;
      }
      resource.dispose();
    }
    owned.clear();
    group.clear();
  }
  for (const layer of layers) for (const mat of layer.materials) mat.userData.fullColor = mat.color.clone();
  reset();
  return {
    group, update, setPointer, setTier, reset, dispose,
    setXray(flag) { expanded = Boolean(flag); },
    setExploded(flag) { exploded = Boolean(flag); },
    setHandoff(flag) { handoff = Boolean(flag); },
    restoreFromDarkroom() { age = 3.5; update(0, 0, 0); },
  };
}
