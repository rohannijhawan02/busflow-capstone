import * as THREE from 'three';
import { createCanvasTexture } from '../engine/textures.js';
import { captureImage } from '../engine/captureImages.js';

const WIDTH = 4.12;
const HEIGHT = 2.86;
const DEPTH = 0.03;
const WINDOW_WIDTH = 3.86;
const WINDOW_HEIGHT = 2.15;
const WINDOW_TOP = 0.13;
const WINDOW_Y = HEIGHT / 2 - WINDOW_TOP - WINDOW_HEIGHT / 2;
const WINDOW_SIZE = new THREE.Vector2(WINDOW_WIDTH, WINDOW_HEIGHT);
const WINDOW_CENTER = new THREE.Vector2(0.5, 0.5 - WINDOW_Y / HEIGHT);
const WINDOW_FRACTION = new THREE.Vector2(WINDOW_WIDTH / WIDTH, WINDOW_HEIGHT / HEIGHT);
const { clamp, lerp } = THREE.MathUtils;

function drawPaper(ctx, w, h, snapshot) {
  const light = ctx.createLinearGradient(0, 0, w, h);
  light.addColorStop(0, '#FFFBED');
  light.addColorStop(1, '#EFE6D2');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);

  let seed = 53;
  for (let i = 0; i < 4400; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    ctx.fillStyle = i % 2 ? '#8D653416' : '#FFFFFF65';
    ctx.fillRect((seed >>> 10) % w, (seed >>> 20) % h, 1 + seed % 3, 1);
  }

  const left = w * (1 - WINDOW_FRACTION.x) / 2;
  const top = h * WINDOW_TOP / HEIGHT;
  ctx.strokeStyle = '#C5B399';
  ctx.lineWidth = 3;
  ctx.strokeRect(left - 2, top - 2, w - 2 * left + 4, h * WINDOW_FRACTION.y + 4);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#20343C';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText(snapshot.title, left + 4, h - 115, w - 2 * left - 8);
  ctx.fillStyle = '#425155';
  ctx.font = '500 29px system-ui, sans-serif';
  ctx.fillText(snapshot.caption, left + 4, h - 56, w - 2 * left - 8);
}

function drawCrayon(ctx, w, h, rough, role) {
  // Shared drawing units preserve the hand-drawn weight across textures.
  ctx.scale(w / 960, h / 536);
  ctx.fillStyle = '#F4E6C9';
  ctx.fillRect(0, 0, 960, 536);
  let seed = 73;
  const ink = '#3A5559';
  const teal = '#2D877F';
  const clay = '#AA524A';
  const ochre = '#B28A43';
  const stroke = (color, strokeWidth = 3) => ({
    seed: seed++, stroke: color, strokeWidth, roughness: 1.35, bowing: 1.4,
  });
  const line = (points, color = ink, width) => rough.linearPath(points, stroke(color, width));
  const box = (x, y, width, height, color = ink, fill) => rough.rectangle(
    x, y, width, height, {
      ...stroke(color), fill, fillStyle: 'hachure', hachureGap: 7, fillWeight: 1.5,
    },
  );
  const mark = (x, y, diameter, color = teal) => rough.circle(x, y, diameter, {
    ...stroke(color), fill: color, fillStyle: 'cross-hatch',
  });

  if (role === 'vision') {
    box(21, 21, 918, 494);
    line([[125, 478], [356, 83], [603, 83], [842, 478]], ink, 11);
    for (let i = 0; i < 5; i++) {
      const y = 121 + i * 70;
      line([[331 - i * 37, y], [631 + i * 38, y]], '#A99475', 3);
    }
    box(216, 214, 532, 100, teal, '#83AAA0');
    const tracks = [[340, 154], [549, 243], [648, 379]];
    for (const [x, y] of tracks) {
      rough.ellipse(x, y + 32, 70, 101, { ...stroke(ink), fill: '#C3B096' });
      box(x - 24, y - 26, 48, 54, ochre);
      line([[x - 39, y + 83], [x - 23, y + 56], [x, y + 10]], clay, 4);
    }
    line([[475, 275], [476, 222], [459, 241]], teal, 5);
    line([[476, 222], [492, 240]], teal, 5);
    return;
  }

  box(21, 21, 918, 494);
  mark(53, 53, 20);
  line([[76, 52], [231, 52]], ink, 6);
  line([[21, 84], [939, 84]]);
  const map = {
    passenger: [36, 100, 887, 298],
    driver: [36, 100, 650, 398],
    authority: [197, 100, 726, 398],
  }[role] ?? [36, 100, 887, 398];
  const [mx, my, mw, mh] = map;
  box(mx, my, mw, mh, '#8D9070', '#E5D4A4');

  const point = ([x, y]) => [mx + mw * x, my + mh * y];
  for (let i = 1; i <= 7; i++) {
    const p = i / 8;
    line([[p, 0.03], [p * 0.7 + 0.08, 0.44], [p, 0.96]].map(point), '#B9AB82', 2);
  }
  for (let i = 1; i <= 4; i++) {
    const p = i / 5;
    line([[0.02, p], [0.38, p - 0.09], [0.96, p + 0.04]].map(point), '#B9AB82', 2);
  }
  const route = [[0.08, 0.73], [0.27, 0.58], [0.38, 0.66], [0.54, 0.42], [0.72, 0.50], [0.90, 0.22]];
  line(route.map(point), teal, 8);
  for (const p of route) mark(...point(p), 15);

  if (role === 'passenger') {
    for (const [i, color] of [ochre, teal, clay].entries()) {
      const x = 36 + i * 301;
      box(x, 417, 284, 81, color);
      line([[x + 21, 441], [x + 91, 441]], color, 4);
      line([[x + 21, 473], [x + 133, 473]], ink, 8);
    }
  } else if (role === 'driver') {
    box(704, 100, 219, 213);
    for (let i = 0; i < 5; i++) {
      mark(725, 127 + 38 * i, 12);
      line([[746, 127 + 38 * i], [882 - 9 * (i % 3), 127 + 38 * i]], ink, 4);
    }
    box(704, 330, 219, 103, teal);
    rough.ellipse(813, 364, 48, 42, stroke(teal, 5));
    line([[728, 409], [779, 409]], teal, 5);
    line([[849, 409], [902, 409]], teal, 5);
    line([[876, 394], [876, 424]], teal, 5);
    box(704, 452, 219, 46, clay, '#CE8870');
  } else if (role === 'authority') {
    for (let i = 0; i < 4; i++) {
      mark(51, 127 + i * 48, 14, i === 1 ? teal : ink);
      line([[72, 127 + i * 48], [161, 127 + i * 48]], i === 1 ? teal : ink, 4);
    }
    for (let i = 0; i < 28; i++) {
      const angle = i * 2.399;
      const radius = 0.034 * Math.sqrt(i);
      mark(...point([0.55 + Math.cos(angle) * radius, 0.56 + Math.sin(angle) * radius]), 10, ochre);
    }
  }
}

function drawBlueprint(ctx, w, h, failed) {
  ctx.fillStyle = '#14384A';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#255165';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < w; x += 32) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 0; y < h; y += 32) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#67BBC9';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);
  ctx.strokeRect(w / 2 - 47, h / 2 - 104, 94, 63);
  ctx.beginPath();
  ctx.moveTo(w / 2 - 35, h / 2 - 53);
  ctx.lineTo(w / 2 - 10, h / 2 - 80);
  ctx.lineTo(w / 2 + 5, h / 2 - 61);
  ctx.lineTo(w / 2 + 20, h / 2 - 73);
  ctx.lineTo(w / 2 + 35, h / 2 - 53);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#EDF9F8';
  ctx.font = '650 39px system-ui, sans-serif';
  ctx.fillText(failed ? 'Source capture unavailable' : 'Awaiting source capture', w / 2, h / 2 + 30, w - 100);
}

const printVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const printFragment = `
  uniform sampler2D uPaper, uCrayon, uCapture;
  uniform vec2 uWindowCenter, uWindowFraction, uFit, uAnchor;
  uniform vec3 uMatte, uCyan;
  uniform float uDevelop, uZoom;
  varying vec2 vUv;

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
      mix(hash(cell + vec2(0, 1)), hash(cell + 1.0), f.x), f.y);
  }

  float fbm(vec2 p) {
    float sum = 0.0;
    float weight = 0.5;
    for (int i = 0; i < 4; i++) {
      sum += weight * noise(p);
      p = mat2(1.6, -1.2, 1.2, 1.6) * p + 7.3;
      weight *= 0.5;
    }
    return sum;
  }

  vec3 developedPaper(vec2 point) {
    vec2 imagePoint = (point - 0.5) / uFit + 0.5;
    if (any(lessThan(imagePoint, vec2(0.0))) || any(greaterThan(imagePoint, vec2(1.0)))) {
      return uMatte;
    }
    imagePoint = uAnchor + (imagePoint - uAnchor) / uZoom;
    return texture2D(uCapture, vec2(imagePoint.x, 1.0 - imagePoint.y)).rgb;
  }

  void main() {
    vec2 point = (vec2(vUv.x, 1.0 - vUv.y) - uWindowCenter) / uWindowFraction + 0.5;
    vec3 pigment;
    if (any(lessThan(point, vec2(0.0))) || any(greaterThan(point, vec2(1.0)))) {
      pigment = texture2D(uPaper, vUv).rgb;
    } else if (uDevelop >= 1.0) {
      pigment = developedPaper(point);
    } else {
      pigment = texture2D(uCrayon, vec2(point.x, 1.0 - point.y)).rgb;
      if (uDevelop > 0.0) {
        float mask = fbm(point * 5.5) * 0.35 + point.x * 0.65 + point.y * 0.35;
        float front = mix(-0.03, 1.38, uDevelop) - mask;
        pigment = mix(pigment, developedPaper(point), smoothstep(-0.007, 0.007, front));
        float edge = 1.0 - smoothstep(0.001, 0.016, abs(front));
        pigment = mix(pigment, uCyan, 0.93 * edge);
      }
    }
    gl_FragColor = vec4(pigment, 1.0);
    #include <colorspace_fragment>
  }
`;

function ring(x, y, rx, ry, index) {
  return Array.from({ length: 65 }, (_, i) => {
    const angle = i / 64 * 6.48 - 0.57 + index * 0.8;
    const pressure = 1 + 0.034 * Math.sin(5 * angle) + 0.024 * Math.cos(9 * angle);
    return [x + rx * pressure * Math.cos(angle), y + ry * pressure * Math.sin(angle)];
  });
}

function arrow(x, y, rx, ry) {
  const side = x > 0.5 ? -1 : 1;
  const lift = y < 0.35 ? 1 : -1;
  const tip = [x + side * rx * 0.35, y];
  const shaft = Array.from({ length: 29 }, (_, i) => {
    const t = i / 28;
    return [
      tip[0] + side * rx * 2.6 * (1 - t),
      y + lift * ry * (0.8 * (1 - t) + 0.64 * Math.sin(Math.PI * t)),
    ];
  });
  return [
    shaft,
    [[tip[0] + side * rx * 0.77, y - lift * ry * 0.16], tip],
    [tip, [tip[0] + side * rx * 0.28, y + lift * ry * 0.77]],
  ];
}

function pencilGeometry(annotations) {
  const positions = [];
  const tangents = [];
  const edges = [];
  const times = [];
  const indices = [];
  const duration = 1 - 0.19 * (annotations.length - 1);

  function stroke(points, start, end) {
    const first = positions.length / 3;
    points.forEach(([x, y], i) => {
      const before = points[Math.max(0, i - 1)];
      const after = points[Math.min(i + 1, points.length - 1)];
      const pressure = 0.88 + 0.1 * Math.cos(i * 0.63) + 0.05 * Math.sin(i * 1.39);
      for (const side of [-1, 1]) {
        positions.push((x - 0.5) * WINDOW_WIDTH, (0.5 - y) * WINDOW_HEIGHT, 0);
        tangents.push(after[0] - before[0], after[1] - before[1]);
        edges.push(side * pressure);
        times.push(lerp(start, end, i / (points.length - 1)));
      }
      if (i > 0) {
        const j = first + 2 * i;
        indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
      }
    });
  }

  annotations.forEach((annotation, index) => {
    const x = clamp(annotation.x, 0, 1);
    const y = clamp(annotation.y, 0, 1);
    const rx = Number.isFinite(annotation.rx) && annotation.rx > 0
      ? annotation.rx : clamp(Math.min(x, 1 - x) * 0.82, 0.018, 0.073);
    const ry = Number.isFinite(annotation.ry) && annotation.ry > 0
      ? annotation.ry : clamp(Math.min(y, 1 - y) * 0.82, 0.018, 0.068);
    const start = index * 0.19;
    if (index === 1) {
      const [shaft, firstHead, secondHead] = arrow(x, y, rx, ry);
      stroke(shaft, start, start + duration * 0.75);
      stroke(firstHead, start + duration * 0.75, start + duration * 0.87);
      stroke(secondHead, start + duration * 0.87, start + duration);
    } else {
      stroke(ring(x, y, rx, ry, index), start, start + duration);
    }
  });

  const geometry = new THREE.BufferGeometry();
  // The shader clips to the aperture, including during zoom.
  geometry.boundingBox = new THREE.Box3(
    new THREE.Vector3(-WINDOW_WIDTH / 2, -WINDOW_HEIGHT / 2, 0),
    new THREE.Vector3(WINDOW_WIDTH / 2, WINDOW_HEIGHT / 2, 0),
  );
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aTangent', new THREE.Float32BufferAttribute(tangents, 2));
  geometry.setAttribute('aEdge', new THREE.Float32BufferAttribute(edges, 1));
  geometry.setAttribute('aTime', new THREE.Float32BufferAttribute(times, 1));
  geometry.setIndex(indices);
  return geometry;
}

const pencilVertex = `
  uniform vec2 uWindowSize, uFit, uAnchor;
  uniform float uZoom;
  attribute vec2 aTangent;
  attribute float aEdge, aTime;
  varying vec2 vImagePoint;
  varying float vEdge, vTime;
  void main() {
    vec2 imageSize = uWindowSize * uFit;
    vec2 tangent = aTangent * imageSize;
    vec2 normal = normalize(vec2(-tangent.y, tangent.x));
    vec2 offset = normal * aEdge * 0.016;
    vec2 sourcePoint = vec2(position.x, -position.y) / uWindowSize + 0.5;
    vImagePoint = uAnchor + (sourcePoint - uAnchor) * uZoom + offset / imageSize;
    vec2 face = (vImagePoint - 0.5) * imageSize;
    vEdge = sign(aEdge);
    vTime = aTime;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(face.x, -face.y, 0.0, 1.0);
  }
`;

const pencilFragment = `
  uniform vec3 uRed, uRim;
  uniform float uProgress;
  varying vec2 vImagePoint;
  varying float vEdge, vTime;
  void main() {
    if (vTime > uProgress || any(lessThan(vImagePoint, vec2(0.0))) ||
        any(greaterThan(vImagePoint, vec2(1.0)))) discard;
    float edge = abs(vEdge);
    vec3 pigment = mix(uRed, uRim, smoothstep(0.57, 0.80, edge));
    gl_FragColor = vec4(pigment, 0.96 * (1.0 - smoothstep(0.71, 1.0, edge)));
    #include <colorspace_fragment>
  }
`;

export function createSlide10Print({ snapshot, maxAnisotropy = 1 }) {
  const group = new THREE.Group();
  group.name = snapshot.title;
  const options = { anisotropy: maxAnisotropy };
  const paper = createCanvasTexture(1236, 858, (ctx, w, h) => drawPaper(ctx, w, h, snapshot), options);
  const crayon = createCanvasTexture(1158, 645, (ctx, w, h, rc) => drawCrayon(ctx, w, h, rc, snapshot.id), options);
  let failed = !snapshot.image;
  const blueprint = createCanvasTexture(960, 536, (ctx, w, h) => drawBlueprint(ctx, w, h, failed), options);
  const alignment = {
    uFit: { value: new THREE.Vector2(1, 1) },
    uAnchor: { value: new THREE.Vector2(0.5, 0.5) },
    uZoom: { value: 1 },
  };
  const captureCursor = new THREE.Vector2();
  const face = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: {
      ...alignment,
      uPaper: { value: paper.texture }, uCrayon: { value: crayon.texture },
      uCapture: { value: blueprint.texture }, uDevelop: { value: 0 },
      uWindowCenter: { value: WINDOW_CENTER }, uWindowFraction: { value: WINDOW_FRACTION },
      uMatte: { value: new THREE.Color('#162E38') }, uCyan: { value: new THREE.Color('#00B4D8') },
    },
    vertexShader: printVertex,
    fragmentShader: printFragment,
  });
  const edge = new THREE.MeshBasicMaterial({ color: '#CBBDA6', toneMapped: false });
  const back = new THREE.MeshBasicMaterial({ color: '#EDE3CC', toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, HEIGHT, DEPTH), [edge, edge, edge, edge, face, back]);
  mesh.name = 'Polaroid';
  mesh.castShadow = true;
  group.add(mesh);

  const annotations = (snapshot.annotations ?? [])
    .filter(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)).slice(0, 3);
  const pencil = annotations.length ? new THREE.Mesh(pencilGeometry(annotations), new THREE.ShaderMaterial({
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      ...alignment,
      uWindowSize: { value: WINDOW_SIZE }, uProgress: { value: 0 },
      uRed: { value: new THREE.Color('#E63946') }, uRim: { value: new THREE.Color('#FFF2E7') },
    },
    vertexShader: pencilVertex,
    fragmentShader: pencilFragment,
  })) : null;
  if (pencil) {
    pencil.name = 'Red pencil annotations';
    pencil.position.set(0, WINDOW_Y, DEPTH / 2 + 0.002);
    pencil.visible = false;
    pencil.frustumCulled = false;
    pencil.raycast = () => {};
    mesh.add(pencil);
  }

  let capture = null;
  let pending = null;
  let zoom = 1;
  let disposed = false;
  const updatePencil = () => {
    if (pencil) {
      pencil.visible = !!capture && face.uniforms.uDevelop.value === 1 && pencil.material.uniforms.uProgress.value > 0;
    }
  };

  function releaseRequest() {
    const image = pending;
    if (image) {
      image.onload = image.onerror = null;
      pending = null;
    }
    return image;
  }

  function failCapture() {
    releaseRequest();
    if (disposed) return;
    failed = true;
    blueprint.redraw();
  }

  function setCapture(image) {
    if (disposed) return;
    if (!image.naturalWidth || !image.naturalHeight) {
      failCapture();
      return;
    }
    releaseRequest();
    // Sample the decoded source at its native resolution, including when zoomed.
    capture = new THREE.Texture(image);
    capture.colorSpace = THREE.SRGBColorSpace;
    capture.anisotropy = maxAnisotropy;
    capture.needsUpdate = true;
    const aspect = image.naturalWidth / image.naturalHeight;
    const windowAspect = WINDOW_WIDTH / WINDOW_HEIGHT;
    alignment.uFit.value.set(Math.min(1, aspect / windowAspect), Math.min(1, windowAspect / aspect));
    alignment.uZoom.value = zoom;
    face.uniforms.uCapture.value = capture;
    updatePencil();
  }

  const decoded = captureImage(snapshot.image);
  if (decoded) setCapture(decoded);
  else if (snapshot.image) {
    const image = pending = new Image();
    image.onload = () => setCapture(image);
    image.onerror = failCapture;
    image.src = snapshot.image;
  }

  return {
    group,
    mesh,
    imagePoint(uv) {
      const fit = alignment.uFit.value;
      captureCursor.set(
        (uv.x - WINDOW_CENTER.x) / WINDOW_FRACTION.x / fit.x + 0.5,
        (1 - uv.y - WINDOW_CENTER.y) / WINDOW_FRACTION.y / fit.y + 0.5,
      );
      return captureCursor.x >= 0 && captureCursor.x <= 1 && captureCursor.y >= 0 && captureCursor.y <= 1
        ? captureCursor : null;
    },
    setDevelop(progress) {
      face.uniforms.uDevelop.value = clamp(progress, 0, 1);
      updatePencil();
    },
    setAnnotations(progress) {
      if (pencil) pencil.material.uniforms.uProgress.value = clamp(progress, 0, 1);
      updatePencil();
    },
    setZoom(factor, u = 0.5, v = 0.5) {
      zoom = Math.max(1, factor);
      alignment.uZoom.value = capture ? zoom : 1;
      alignment.uAnchor.value.set(clamp(u, 0, 1), clamp(v, 0, 1));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      releaseRequest()?.removeAttribute('src');
      capture?.dispose();
      paper.texture.dispose();
      crayon.texture.dispose();
      blueprint.texture.dispose();
      mesh.geometry.dispose();
      face.dispose();
      edge.dispose();
      back.dispose();
      pencil?.geometry.dispose();
      pencil?.material.dispose();
    },
  };
}
