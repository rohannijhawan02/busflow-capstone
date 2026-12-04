import * as THREE from 'three';
import { createCanvasTexture } from '../engine/textures.js';

const STOPS = [-1.52, 2.60, 6.72];
const INK = '#393c39';
const PAPER = '#fff0cc';
const TEAL = '#007e8d';
const HATCH = { seed: 12, stroke: INK, strokeWidth: 2.5, roughness: 0.75, fillStyle: 'solid' };
const TRAIL_COUNT = 5;
const TRAIL_INTERVAL = 0.085;

function drawRoad(ctx, w, h, rc) {
  ctx.fillStyle = '#605d58';
  ctx.fillRect(0, 0, w, h);
  let seed = 407;
  const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  // Short broken strokes keep the asphalt grain directional at a grazing angle.
  for (let i = 0; i < 3300; i++) {
    ctx.fillStyle = i % 4 ? '#706d64' : '#494d4a';
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 15, 1 + rand() * 2);
  }
  for (const y of [19, h - 19]) {
    rc.line(-5, y, w + 5, y + 1, { ...HATCH, stroke: '#d5c9a8', strokeWidth: 4 });
  }
  for (let x = 15; x < w; x += 95) {
    rc.line(x, h * 0.51, x + 46, h * 0.51 - 1, { ...HATCH, stroke: '#e6c482', strokeWidth: 5 });
  }
}

function printStop(ctx, w, h, rc, letter) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  rc.rectangle(5, 5, w - 10, h - 10, { ...HATCH, strokeWidth: 4 });
  rc.circle(w * 0.78, h * 0.50, h * 0.75, { ...HATCH, fill: TEAL, stroke: TEAL });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fffbee';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText(letter, w * 0.78, h * 0.53);
  ctx.fillStyle = INK;
  ctx.font = 'bold 49px Arial, sans-serif';
  ctx.fillText('STOP', w * 0.35, h * 0.53);
}

function drawPassenger(ctx, w, h, rc, coat, skin, scarf) {
  ctx.scale(w / 70, h / 140);
  const part = (points, fill) => rc.polygon(points, { ...HATCH, fill });
  part([[26,83],[46,83],[46,127],[39,128],[34,99],[31,129],[22,128]], '#484e54');
  part([[21,126],[32,126],[32,134],[16,134]], INK);
  part([[38,126],[47,125],[54,132],[39,133]], INK);
  part([[25,44],[40,41],[48,48],[55,94],[19,94]], coat);
  rc.ellipse(37, 28, 25, 32, { ...HATCH, fill: skin });
  part([[23,31],[21,19],[28,10],[42,11],[51,23],[39,20],[29,23],[27,32]], '#4e403d');
  if (scarf) part([[21,42],[42,39],[44,45],[34,49],[31,79],[20,83],[26,48]], '#db744f');
  rc.linearPath([[43,51],[46,65],[55,61]], { ...HATCH, strokeWidth: 4, stroke: INK });
}

function drawRickshaw(ctx, w, h, rc) {
  ctx.scale(w / 240, h / 132);
  const part = (points, fill) => rc.polygon(points, { ...HATCH, fill });
  for (const x of [49, 187]) {
    rc.circle(x, 104, 41, { ...HATCH, fill: INK });
    rc.circle(x, 104, 16, { ...HATCH, fill: '#d9c6a6' });
  }
  part([[17,91],[18,63],[118,58],[148,65],[190,63],[218,89],[213,102],[19,101]], '#5c9872');
  part([[25,65],[26,26],[121,20],[174,28],[193,66],[171,65],[154,35],[123,32],[121,70],[112,71],[110,34],[37,38],[36,65]], '#dfb94c');
  part([[18,29],[27,14],[109,10],[165,14],[180,27],[119,25],[27,36]], '#f4ce69');
  rc.line(49, 72, 102, 70, { ...HATCH, stroke: '#c7e1b5', strokeWidth: 4 });
}

function drawRain(ctx, w, h, rc) {
  ctx.scale(w / 256, h / 154);
  rc.path('M 36 61 Q 17 57 24 43 Q 27 31 43 31 Q 48 10 73 16 Q 93 -1 117 17 Q 147 6 162 26 Q 182 23 192 37 Q 222 32 232 49 Q 237 64 210 65 Z',
    { ...HATCH, fill: '#97adbb' });
  for (let i = 0; i < 19; i++) {
    const x = 32 + (i * 37) % 197;
    const y = 72 + (i * 19) % 58;
    rc.line(x, y, x - 6, y + 16, { ...HATCH, seed: i + 1, stroke: '#39788a', strokeWidth: 3.5 });
  }
}

// A single line buffer describes the windows, axles and both sides of a bus.
// Each trail stamp shares it, so replay and scenario changes allocate no geometry.
function busDrawing() {
  const outline = [[-1.73,.33],[-1.73,1.36],[-1.60,1.54],[1.47,1.54],[1.65,1.40],[1.77,.63],[1.74,.33]];
  const vertices = [];
  function stroke(points, z, close = false) {
    const count = points.length - (close ? 0 : 1);
    for (let i = 0; i < count; i++) {
      const [x, y] = points[i], [nextX, nextY] = points[(i + 1) % points.length];
      vertices.push(x, y, z, nextX, nextY, z);
    }
  }
  for (const z of [-0.65, 0.65]) {
    stroke(outline, z, true);
    for (const [a, b] of [[-1.53,-.93],[-.81,-.09],[.71,1.48]]) {
      stroke([[a,.88],[a,1.38],[b,1.38],[b,.88]], z, true);
    }
    stroke([[.06,.36],[.06,1.39],[.56,1.39],[.56,.36]], z);
    for (const axle of [-1.12, 1.12]) {
      const ring = Array.from({ length: 24 }, (_, j) => {
        const theta = j * Math.PI / 12;
        return [axle + .30 * Math.cos(theta), .32 + .30 * Math.sin(theta)];
      });
      stroke(ring, z, true);
    }
  }
  for (const [x, y] of outline) vertices.push(x, y, -.65, x, y, .65);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const shell = new THREE.ExtrudeGeometry(shape, {
    depth: 1.25, bevelEnabled: true, bevelSize: .034, bevelThickness: .034, bevelSegments: 2,
  }).translate(0, 0, -.625);
  return { lines, shell };
}

function fresnelMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color('#00b2c3') } },
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vEye;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalMatrix * normal;
        vEye = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      varying vec3 vNormal;
      varying vec3 vEye;
      void main() {
        float rim = 1.0 - clamp(dot(normalize(vNormal), normalize(vEye)), 0.0, 1.0);
        gl_FragColor = vec4(tint, 0.13 + 0.49 * pow(rim, 1.8));
        #include <colorspace_fragment>
      }
    `,
  });
}

function createGhost(parent, drawing, forecast) {
  const ghost = new THREE.Group();
  ghost.name = forecast ? 'forecastGhost' : 'motionOnlyGhost';
  const ink = forecast ? '#008c9d' : '#626a73';
  const line = opacity => new THREE.LineSegments(drawing.lines, new THREE.LineBasicMaterial({
    color: ink, transparent: true, opacity, depthWrite: false, toneMapped: false,
  }));
  if (forecast) ghost.add(new THREE.Mesh(drawing.shell, fresnelMaterial()));
  ghost.add(line(forecast ? .94 : .76));
  ghost.position.z = forecast ? .11 : -.55;
  ghost.position.y = forecast ? .035 : .23;
  parent.add(ghost);

  const stamps = Array.from({ length: TRAIL_COUNT }, (_, i) => {
    const stamp = line(.28 - i * .06);
    stamp.name = ghost.name + 'Trail';
    stamp.position.copy(ghost.position);
    parent.add(stamp);
    return stamp;
  });
  const samples = new Float64Array(TRAIL_COUNT);
  let lastTime = NaN, lastX = 0, lastTick = 0;

  return function place(x, elapsed, reset) {
    ghost.position.x = x;
    const tick = Math.floor(elapsed / TRAIL_INTERVAL);
    if (reset || !Number.isFinite(lastTime) || elapsed < lastTime || elapsed - lastTime > .6) {
      samples.fill(x);
    } else if (tick > lastTick) {
      const count = Math.min(tick - lastTick, TRAIL_COUNT);
      samples.copyWithin(count, 0);
      for (let i = 0; i < count; i++) {
        const t = ((tick - i) * TRAIL_INTERVAL - lastTime) / (elapsed - lastTime);
        samples[i] = THREE.MathUtils.lerp(lastX, x, THREE.MathUtils.clamp(t, 0, 1));
      }
    }
    for (let i = 0; i < stamps.length; i++) {
      stamps[i].position.x = samples[i];
      stamps[i].visible = !reset && Math.abs(x - samples[i]) > .09;
    }
    lastTime = elapsed;
    lastTick = tick;
    lastX = x;
  };
}

export function createSlide12Corridor({ maxAnisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'slide12Corridor';
  const curve = new THREE.LineCurve3(new THREE.Vector3(STOPS[0], 0, 0), new THREE.Vector3(STOPS[2], 0, 0));
  const cube = new THREE.BoxGeometry();
  const plane = new THREE.PlaneGeometry();
  const colors = new Map();
  function box(parent, color, x, y, z, w, h, d) {
    if (!colors.has(color)) colors.set(color, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    const mesh = new THREE.Mesh(cube, colors.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  function print(parent, name, w, h, pixelsW, pixelsH, draw, cutout = false) {
    const { texture } = createCanvasTexture(pixelsW, pixelsH, draw, { anisotropy: maxAnisotropy });
    const face = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({
      map: texture, alphaTest: cutout ? .4 : 0, side: THREE.DoubleSide, toneMapped: false,
    }));
    face.name = name;
    face.scale.set(w, h, 1);
    parent.add(face);
    return face;
  }

  const road = print(group, 'pencilledStreet', 12.5, 3.04, 1536, 384, drawRoad);
  road.rotation.x = -Math.PI / 2;
  road.position.set(STOPS[1], .007, 0);
  box(group, '#b5a183', STOPS[1], .033, -1.68, 12.5, .09, .35);
  box(group, '#c3ab85', STOPS[1], .025, 1.68, 12.5, .085, .33);

  const stops = STOPS.map((x, i) => {
    const stand = new THREE.Group();
    const letter = 'ABC'[i];
    stand.name = 'stop' + letter;
    stand.position.set(x, .07, 1.64);
    group.add(stand);
    box(stand, '#82766a', 0, .18, -.04, .06, .36, .085);
    box(stand, '#766756', 0, .031, 0, .38, .062, .24);
    box(stand, INK, 0, .47, -.024, 1.08, .46, .064);
    print(stand, 'sign' + letter, 1.045, .429, 256, 104,
      (ctx, w, h, rc) => printStop(ctx, w, h, rc, letter)).position.set(0, .47, .011);
    return stand;
  });

  const scenarios = ['boardingQueue', 'trafficBottleneck', 'monsoonRain'].map(name => {
    const prop = new THREE.Group();
    prop.name = name;
    group.add(prop);
    return prop;
  });
  const people = ['#c38644','#588687','#985d54','#e4b257','#637a98'].map((coat, i) => {
    const person = print(scenarios[0], 'waitingPassenger', .43, .87, 108, 216,
      (ctx, w, h, rc) => drawPassenger(ctx, w, h, rc, coat, i % 2 ? '#b98059' : '#cc9972', i % 2), true);
    person.position.set(2.15 - .35 * i, .48, 1.13 - i % 2 * .09);
    return person;
  });
  print(scenarios[1], 'stalledAutoRickshaw', 1.44, .80, 384, 212, drawRickshaw, true)
    .position.set(4.30, .43, 1.03);
  box(scenarios[1], INK, 5.23, .48, .88, .048, .96, .06);
  box(scenarios[1], '#484c49', 5.23, 1.05, .88, .23, .54, .10);
  const signalLens = new THREE.CircleGeometry(.064, 14);
  for (const [i, color] of ['#ed7863','#86775f','#596f64'].entries()) {
    const lamp = new THREE.Mesh(signalLens, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    lamp.position.set(5.23, 1.20 - i * .146, .94);
    scenarios[1].add(lamp);
  }
  const cloud = print(scenarios[2], 'rainCloud', 2.1, 1.28, 384, 232, drawRain, true);
  cloud.position.set(4.30, 1.42, .92);

  const detail = print(group, 'etaDesignDetail', 10.7, .57, 1792, 96, (ctx, w, h, rc) => {
    ctx.fillStyle = '#f4e3ba';
    ctx.fillRect(0, 0, w, h);
    rc.rectangle(3, 3, w - 6, h - 6, HATCH);
    const stages = [
      ['Route match', 'Project fix onto route'], ['Time-domain Kalman', 'Track distance and speed'],
      ['Ordered stop dwell', 'Separate stop and run time'], ['Spatial pace Kalman', 'Forecast link running time'],
    ];
    stages.forEach(([name, action], i) => {
      const x = 24 + i * w / 4;
      ctx.fillStyle = TEAL;
      ctx.font = 'bold 35px Arial, sans-serif';
      ctx.fillText(name, x, 42);
      ctx.fillStyle = INK;
      ctx.font = '27px Arial, sans-serif';
      ctx.fillText(action, x, 78);
      if (i < stages.length - 1) {
        const end = (i + 1) * w / 4 - 9;
        rc.linearPath([[end-12,34],[end,47],[end-12,60]], { ...HATCH, stroke: TEAL, strokeWidth: 4 });
      }
    });
  });
  detail.position.set(STOPS[1], .26, 2.47);
  detail.rotation.x = -.42;

  const ghosts = new THREE.Group();
  ghosts.name = 'illustrativeTrajectories';
  group.add(ghosts);
  const drawing = busDrawing();
  const placeMotion = createGhost(ghosts, drawing, false);
  const placeForecast = createGhost(ghosts, drawing, true);
  const point = new THREE.Vector3();
  let disposed = false, previousScenario = -1, previousPeak, previousAge = -1;

  function update({ age, elapsed, phase, motionProgress, forecastProgress, scenario, peak, detail: showDetail, leaving }) {
    if (disposed) return;
    for (let i = 0; i < stops.length; i++) {
      const lift = THREE.MathUtils.smoothstep(age, .10 + i * .12, .70 + i * .12);
      stops[i].rotation.x = -(1 - lift) * Math.PI / 2;
    }
    for (let i = 0; i < scenarios.length; i++) scenarios[i].visible = i === scenario && age >= .62;
    for (let i = 0; i < people.length; i++) people[i].visible = peak || i < 3;
    cloud.position.y = 1.42 + .035 * Math.sin(elapsed * 3.6);
    detail.visible = showDetail && !leaving;
    ghosts.visible = phase !== 'setup' && !leaving;
    const reset = !ghosts.visible || scenario !== previousScenario || peak !== previousPeak || age < previousAge;
    placeMotion(curve.getPointAt(motionProgress, point).x, elapsed, reset);
    placeForecast(curve.getPointAt(forecastProgress, point).x, elapsed, reset);
    previousScenario = scenario;
    previousPeak = peak;
    previousAge = age;
  }
  update({ age: 0, elapsed: 0, phase: 'setup', motionProgress: 0, forecastProgress: 0,
    scenario: 0, peak: false, detail: false, leaving: false });

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    const resources = new Set();
    group.traverse(({ geometry, material }) => {
      if (geometry) resources.add(geometry);
      if (material) resources.add(material);
      if (material?.map) resources.add(material.map);
    });
    for (const resource of resources) resource.dispose();
    group.clear();
  }
  return { group, curve, update, dispose };
}
