import * as THREE from 'three';
import { createCanvasTexture, createCrayonHatchTexture } from '../engine/textures.js';

const CENTER = 5.8;
const FLAP = 3.9;
const WIDTH = CENTER + 2 * FLAP;
const DEPTH = 7.8;
const THICKNESS = 0.03;
const ROAD_Y = 0.035;
const clamp01 = u => THREE.MathUtils.clamp(u, 0, 1);

function drawAtlas(ctx, width, height) {
  // Draw in centimetre-like units, on one continuous sheet across the hinges.
  ctx.scale(width / 1360, height / 780);
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, 1360, 780);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.save();
  ctx.translate(680, 390);
  ctx.rotate(-0.19);
  ctx.strokeStyle = '#d6cec1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = -15; i <= 15; i++) {
    const x = i * 63 + 9 * Math.sin(i * 2);
    ctx.moveTo(x - 14, -570);
    ctx.bezierCurveTo(x + 16, -200, x - 16, 250, x + 5, 570);
    const z = i * 51 + 5 * Math.sin(i);
    ctx.moveTo(-800, z);
    ctx.bezierCurveTo(-350, z - 9, 230, z + 16, 800, z + 7);
  }
  ctx.stroke();
  ctx.restore();

  for (const [x, y, w, h] of [[95, 117, 145, 78], [516, 548, 101, 63], [795, 105, 158, 62], [1070, 494, 136, 87]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.19);
    ctx.fillStyle = '#dce5c9';
    ctx.strokeStyle = '#b6c59e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(w - 12, 0);
    ctx.quadraticCurveTo(w + 4, h / 2, w - 4, h - 4);
    ctx.lineTo(7, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Tiny plant marks give each green block a sense of scale.
    for (let j = 0; j < 5; j++) {
      const tx = 15 + j * (w - 32) / 5;
      const ty = h * (0.5 + 0.2 * Math.sin(j * 3));
      ctx.beginPath();
      ctx.moveTo(tx - 4, ty);
      ctx.lineTo(tx, ty - 8);
      ctx.lineTo(tx + 5, ty);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.beginPath();
  ctx.moveTo(905, -15);
  ctx.bezierCurveTo(848, 145, 1105, 185, 1048, 339);
  ctx.bezierCurveTo(1007, 448, 821, 481, 889, 633);
  ctx.quadraticCurveTo(924, 712, 857, 804);
  ctx.strokeStyle = '#b6cfd0';
  ctx.lineWidth = 19;
  ctx.stroke();
  ctx.strokeStyle = '#d4e5e1';
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.translate(1250, 101);
  ctx.strokeStyle = '#66635b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 22, -0.1, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(0, -31);
    ctx.lineTo(5, 0);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#595851' : '#efe8d8';
    ctx.fill();
    ctx.stroke();
    ctx.rotate(Math.PI / 2);
  }
  ctx.fillStyle = '#595851';
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('N', 0, -37);
}

function makePaper(group, atlas) {
  const face = new THREE.MeshBasicMaterial({ map: atlas, toneMapped: false });
  const edge = new THREE.MeshBasicMaterial({ color: '#d3c4ad' });
  const back = new THREE.MeshBasicMaterial({ color: '#eee5d3' });
  function panel(name, width, hingeX, offset) {
    const hinge = new THREE.Group();
    hinge.name = name;
    hinge.position.set(hingeX, 0.01, 0);
    const sheet = new THREE.Group();
    if (hingeX !== 0) {
      // Face local +Z towards the back so the signed folds lift both outside edges.
      hinge.rotation.order = 'YZX';
      hinge.rotation.y = Math.PI;
      sheet.rotation.y = Math.PI;
    }
    group.add(hinge);
    hinge.add(sheet);
    const geometry = new THREE.BoxGeometry(width, THICKNESS, DEPTH);
    const { position, normal, uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
      if (normal.getY(i) > 0) uv.setX(i, 0.5 + (hingeX + offset + position.getX(i)) / WIDTH);
    }
    const paper = new THREE.Mesh(geometry, [edge, edge, face, back, edge, edge]);
    paper.position.x = offset;
    sheet.add(paper);
    return { hinge, sheet, hingeX };
  }
  const center = panel('centerMap', CENTER, 0, 0);
  const left = panel('leftFlap', FLAP, -CENTER / 2, -FLAP / 2);
  const right = panel('rightFlap', FLAP, CENTER / 2, FLAP / 2);
  return { center, left, right };
}

function drawPaper(ctx, w, h) {
  ctx.save();
  drawAtlas(ctx, w, h);
  ctx.restore();
  for (const hinge of [-CENTER / 2, CENTER / 2]) {
    const x = w * (0.5 + hinge / WIDTH);
    const radius = w * 0.09 / WIDTH;
    const crease = ctx.createLinearGradient(x - radius, 0, x + radius, 0);
    crease.addColorStop(0, 'rgba(94,74,52,0)');
    crease.addColorStop(0.45, 'rgba(94,74,52,0.14)');
    crease.addColorStop(0.52, 'rgba(255,255,255,0.56)');
    crease.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = crease;
    ctx.fillRect(x - radius, 0, radius * 2, h);
  }
}

function makeRoad(curve, anisotropy) {
  const segments = 160;
  const positions = [], uvs = [], indices = [];
  const points = curve.getSpacedPoints(segments);
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const point = points[i];
    const tangent = curve.getTangentAt(u);
    for (const side of [-1, 1]) {
      positions.push(point.x - tangent.z * 0.425 * side, point.y, point.z + tangent.x * 0.425 * side);
      uvs.push(u, (side + 1) / 2);
    }
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const { texture } = createCanvasTexture(192, 128, (ctx, w, h, rc) => {
    ctx.fillStyle = '#484947';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#585855';
    ctx.lineWidth = 1;
    for (let i = 0; i < 130; i++) {
      const x = i * 31 % w, y = i * 53 % h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2 + i % 7, y - 1);
      ctx.stroke();
    }
    rc.rectangle(26, h / 2 - 4, 102, 8, {
      seed: 72, fill: '#f7cc56', fillStyle: 'solid', stroke: '#efd072', roughness: 1,
    });
  }, { anisotropy });
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.x = curve.getLength() / 0.95;
  const road = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  road.name = 'paintedRoad';
  return road;
}

function makeTelemetry(curve) {
  const geometry = new THREE.TubeGeometry(curve, 140, 0.045, 8, false);
  geometry.translate(0, 0.06 - ROAD_Y, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uReveal: { value: 0 } },
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uReveal;
      void main() {
        if (uReveal <= 0.0 || vUv.x > uReveal) discard;
        float phase = fract(vUv.x * 5.0 - uTime * 1.4);
        float pulse = smoothstep(0.55, 0.93, phase) * (1.0 - smoothstep(0.93, 1.0, phase));
        vec3 cyan = mix(vec3(0.0, 0.55, 0.83), vec3(0.65, 1.0, 1.0), pulse);
        gl_FragColor = vec4(cyan, 0.54 + 0.46 * pulse);
        #include <colorspace_fragment>
      }`,
  });
  const line = new THREE.Mesh(geometry, material);
  line.name = 'telemetrySpline';
  return line;
}

function buildLandmarks(pivots, stops, anisotropy) {
  const colors = new Map();
  const cube = new THREE.BoxGeometry();
  const coin = new THREE.CylinderGeometry(1, 1, 1, 24).rotateX(Math.PI / 2);
  const cone = new THREE.ConeGeometry(1, 1, 20);
  function piece(parent, geometry, color, x, y, z, w, h, d) {
    if (!colors.has(color)) colors.set(color, new THREE.MeshLambertMaterial({ color }));
    const mesh = new THREE.Mesh(geometry, colors.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  const box = (parent, color, ...dimensions) => piece(parent, cube, color, ...dimensions);
  const disc = (parent, color, ...dimensions) => piece(parent, coin, color, ...dimensions);
  const ink = '#374548', paper = '#faf6ee', brass = '#dda947', red = '#c45543';
  const [shelter, barricade, cloud, camera, traffic, flag] = pivots;

  // The queue spills past the bench and outside the shelter's roof.
  for (const x of [-0.48, 0.48]) box(shelter, ink, x, 0.38, -0.08, 0.055, 0.76, 0.07);
  box(shelter, '#517779', 0, 0.78, -0.02, 1.16, 0.07, 0.40).rotation.z = -0.035;
  box(shelter, brass, 0, 0.24, 0.02, 0.88, 0.055, 0.16);
  for (let i = 0; i < 6; i++) {
    const x = -0.36 + i * 0.21, y = 0.19 + 0.03 * Math.sin(i * 2);
    const coat = [red, '#517779', brass][i % 3];
    box(shelter, coat, x, y, 0.14, 0.135, y * 2, 0.065);
    disc(shelter, '#956c50', x, y * 2 + 0.075, 0.14, 0.073, 0.077, 0.06);
  }
  const clock = disc(shelter, ink, -0.32, 0.75, 0.215, 0.18, 0.18, 0.035);
  // Keep the face and its hands in the same unscaled local space.
  const dial = new THREE.Group();
  dial.position.copy(clock.position);
  shelter.add(dial);
  disc(dial, paper, 0, 0, 0.022, 0.15, 0.15, 0.02);
  box(dial, ink, 0, 0.051, 0.04, 0.018, 0.104, 0.014);
  box(dial, red, 0.038, 0, 0.042, 0.08, 0.018, 0.014);

  for (const x of [-0.37, 0.37]) {
    box(barricade, ink, x, 0.27, 0, 0.07, 0.54, 0.09);
    box(barricade, ink, x, 0.045, 0, 0.20, 0.07, 0.28);
  }
  const plank = box(barricade, paper, 0, 0.43, 0.035, 1.12, 0.31, 0.085);
  const hatch = createCrayonHatchTexture('#be4e40', '#e48463');
  hatch.anisotropy = anisotropy;
  const stripeMaterial = new THREE.MeshLambertMaterial({ map: hatch });
  for (const x of [-0.38, -0.12, 0.14, 0.40]) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.285), stripeMaterial);
    // Skew without rotating so the bands stop flush with the plank edges.
    const vertices = stripe.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) vertices.setX(i, vertices.getX(i) + vertices.getY(i) * 0.48);
    stripe.position.set(x, plank.position.y, 0.079);
    barricade.add(stripe);
  }

  for (const [z, shade] of [[-0.07, '#90acb7'], [0.015, '#ecede5']]) {
    for (const [x, y, radius] of [[-0.40, 0.57, 0.19], [-0.19, 0.67, 0.25], [0.06, 0.57, 0.20]]) {
      disc(cloud, shade, x, y, z, radius, radius * 0.88, 0.055);
    }
    box(cloud, shade, -0.17, 0.51, z, 0.59, 0.18, 0.056);
  }
  box(cloud, ink, 0.32, 0.38, 0.12, 0.39, 0.74, 0.08);
  box(cloud, '#9fd1c6', 0.32, 0.40, 0.167, 0.31, 0.54, 0.018);
  disc(cloud, paper, 0.32, 0.072, 0.17, 0.023, 0.023, 0.012);
  for (let i = 0; i < 3; i++) box(cloud, '#407379', 0.31, 0.52 - i * 0.09, 0.182, 0.20 - i * 0.025, 0.024, 0.01);

  box(camera, '#537d63', -0.17, 0.35, 0, 0.73, 0.52, 0.08);
  box(camera, ink, -0.22, 0.34, 0.06, 0.21, 0.21, 0.04);
  for (let i = 0; i < 7; i++) box(camera, brass, -0.43 + i * 0.075, 0.54, 0.057, 0.037, 0.045, 0.04);
  for (const x of [-0.46, -0.28]) box(camera, '#b4b9b5', x, 0.13, 0.045, 0.14, 0.14, 0.14);
  box(camera, ink, 0.24, 0.48, 0.08, 0.37, 0.31, 0.18);
  disc(camera, '#8bb0ac', 0.24, 0.48, 0.19, 0.125, 0.125, 0.06);
  disc(camera, '#234550', 0.24, 0.48, 0.24, 0.083, 0.083, 0.055);
  const fov = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({
    color: '#30d2df', transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide,
  }));
  fov.rotation.x = -Math.PI / 2;
  fov.scale.set(0.21, 0.48, 0.21);
  fov.position.set(0.24, 0.48, 0.50);
  camera.add(fov);

  box(traffic, '#895b41', -0.25, 0.045, 0.04, 0.48, 0.09, 0.40);
  piece(traffic, cone, '#e68536', -0.25, 0.38, 0.04, 0.205, 0.61, 0.205);
  const band = new THREE.CylinderGeometry(0.084, 0.122, 0.1, 20);
  piece(traffic, band, paper, -0.25, 0.39, 0.04, 1, 1, 1);
  for (const [i, color] of ['#498b99', brass, red].entries()) {
    disc(traffic, ink, 0.14 + i * 0.17, 0.20 + i * 0.13, 0.05, 0.127, 0.127, 0.06);
    disc(traffic, color, 0.14 + i * 0.17, 0.20 + i * 0.13, 0.091, 0.103, 0.103, 0.025);
  }

  box(flag, ink, -0.27, 0.56, 0, 0.058, 1.12, 0.065);
  box(flag, brass, -0.27, 0.052, 0, 0.28, 0.105, 0.23);
  const { texture: checks } = createCanvasTexture(160, 96, (ctx, w, h) => {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ink;
    for (let y = 0; y < 3; y++) {
      for (let x = y % 2; x < 5; x += 2) ctx.fillRect(x * 32, y * 32, 32, 32);
    }
  }, { anisotropy });
  const cloth = new THREE.PlaneGeometry(0.64, 0.38, 10, 1);
  const vertices = cloth.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const u = cloth.attributes.uv.getX(i);
    vertices.setY(i, vertices.getY(i) - 0.06 * u);
    vertices.setZ(i, 0.06 * Math.sin(u * Math.PI * 2));
  }
  cloth.computeVertexNormals();
  const banner = new THREE.Mesh(cloth, new THREE.MeshLambertMaterial({ map: checks, side: THREE.DoubleSide }));
  banner.position.set(0.05, 0.88, 0);
  flag.add(banner);

  // Colored strips along the bottom edge tie the models to the stop legend.
  pivots.forEach((pivot, i) => box(pivot, stops[i].color ?? brass, 0, 0.022, 0, 1.16, 0.044, 0.24));
  return { dial, fov };
}

export function createSlide02Map({ maxAnisotropy = 4, stops }) {
  if (stops?.length !== 6) throw new RangeError('The transit map requires six stops.');
  const group = new THREE.Group();
  group.name = 'slide02Map';
  const { texture: atlas } = createCanvasTexture(2720, 1560, drawPaper, { anisotropy: maxAnisotropy });
  const { center, left, right } = makePaper(group, atlas);
  const curve = new THREE.CatmullRomCurve3(stops.map(({ x, z }) => new THREE.Vector3(x, ROAD_Y, z)));
  const road = makeRoad(curve, maxAnisotropy);
  const telemetry = makeTelemetry(curve);
  const radar = new THREE.Mesh(new THREE.RingGeometry(0.89, 1, 56), new THREE.MeshBasicMaterial({
    color: '#14b6c6', transparent: true, opacity: 0, depthWrite: false,
  }));
  radar.name = 'originRadar';
  radar.rotation.x = -Math.PI / 2;
  radar.position.set(stops[0].x, 0.04, stops[0].z);
  radar.renderOrder = 1;
  telemetry.renderOrder = 2;
  group.add(road, telemetry, radar);

  const hitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const hitGeometry = new THREE.BoxGeometry(1.45, 1.4, 1.75);
  const hitboxes = [];
  const pivots = stops.map(({ x, z }, i) => {
    const panel = x < left.hingeX ? left : x > right.hingeX ? right : center;
    const localX = x - panel.hingeX;
    const hit = new THREE.Mesh(hitGeometry, hitMaterial);
    hit.name = 'stopHitbox' + (i + 1);
    hit.userData.stopIndex = i;
    hit.position.set(localX, THICKNESS / 2 + 0.7, z - 0.15);
    panel.sheet.add(hit);
    hitboxes.push(hit);
    const pivot = new THREE.Group();
    pivot.name = 'landmark' + (i + 1);
    pivot.position.set(localX, THICKNESS / 2, z - 0.55);
    panel.sheet.add(pivot);
    return pivot;
  });
  const { dial, fov } = buildLandmarks(pivots, stops, maxAnisotropy);

  function setUnfold(t) {
    const p = clamp01(t) - 1;
    // A small back overshoot lets the sheet settle close to the floor.
    const easeOutBack = 1 + p * p * (1.4 * p + 0.4);
    left.hinge.rotation.z = 1.45 * (1 - easeOutBack);
    right.hinge.rotation.z = -left.hinge.rotation.z;
  }
  function setRoadProgress(u) {
    const quadCount = Math.floor(road.geometry.index.count / 6);
    road.geometry.setDrawRange(0, Math.floor(clamp01(u) * quadCount) * 6);
  }
  function setTelemetryReveal(alpha) {
    const reveal = clamp01(alpha);
    telemetry.material.uniforms.uReveal.value = reveal;
    telemetry.visible = radar.visible = reveal > 0;
  }

  const ages = new Array(6);
  const advanced = new Set();
  function resetLandmarks() {
    ages.fill(-1);
    advanced.clear();
    for (const pivot of pivots) pivot.rotation.x = -Math.PI / 2;
  }
  function spring(i, dt) {
    const t = Math.min(1.2, Math.max(0, ages[i]) + Math.max(0, dt));
    ages[i] = t;
    // Closed-form damped spring, with zero velocity at release.
    pivots[i].rotation.x = t === 1.2 ? 0 : -Math.PI / 2 * Math.exp(-8 * t)
      * (Math.cos(14 * t) + 8 / 14 * Math.sin(14 * t));
  }
  function popLandmark(idx, dt = 0) {
    if (!pivots[idx]) return;
    spring(idx, dt);
    if (dt > 0) advanced.add(idx);
  }
  function update(dt, elapsed, boilTime) {
    for (let i = 0; i < ages.length; i++) {
      if (ages[i] >= 0 && ages[i] < 1.2 && !advanced.has(i)) spring(i, dt);
    }
    advanced.clear();
    dial.rotation.z = -elapsed * 2.1;
    fov.material.opacity = 0.22 + 0.08 * Math.sin(elapsed * 3.2);
    telemetry.material.uniforms.uTime.value = elapsed;
    const phase = (elapsed * 0.83) % 1;
    radar.scale.setScalar(0.16 + phase * 0.99);
    radar.material.opacity = (1 - phase) * 0.85 * telemetry.material.uniforms.uReveal.value;
  }

  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    const resources = new Set();
    group.traverse(object => {
      if (!object.isMesh) return;
      resources.add(object.geometry);
      for (const material of [].concat(object.material)) {
        resources.add(material);
        if (material.map) resources.add(material.map);
      }
    });
    for (const resource of resources) resource.dispose();
    group.clear();
  }

  setUnfold(0);
  setRoadProgress(0);
  setTelemetryReveal(0);
  resetLandmarks();
  return { group, curve, hitboxes, setUnfold, setRoadProgress, popLandmark, resetLandmarks, setTelemetryReveal, update, dispose };
}
