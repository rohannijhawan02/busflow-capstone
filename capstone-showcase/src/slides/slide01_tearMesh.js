import * as THREE from 'three';
import { createPaperCutout } from '../engine/paperCutout.js';
import { createBoilingCrayonMaterial, createBoilingOutlineMaterial } from '../engine/shaders.js';
import { createCrayonHatchTexture } from '../engine/textures.js';

const seamFunction = `
  float tearSeam(float y) {
    return 0.5 + sin(y * 18.0) * 0.03 + sin(y * 47.0) * 0.012;
  }
`;

const tearVertex = `
  uniform float uSide, uWidth, uTearProgress;
  varying vec2 vUv;
  varying float vBend;
  ${seamFunction}
  void main() {
    vUv = uv;
    float distanceFromSeam = uSide * (uv.x - tearSeam(uv.y));
    float theta = clamp(uTearProgress * (1.0 - distanceFromSeam * 1.15), 0.0, 1.0) * 3.14159;
    float r = 0.085 * uWidth;
    vec3 pos = position;
    pos.z += r * (1.0 - cos(theta));
    pos.x += uSide * (r * sin(theta) + uTearProgress * 1.8);
    // Turn the free lip past vertical so the reverse of each sheet comes into view.
    float lip = max(0.0, r - distanceFromSeam * uWidth);
    pos.x += uSide * lip * (1.0 - cos(theta));
    vBend = sin(theta);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    // The title straddles the floor. Reserve near depth for the paper while
    // preserving depth order within the curl and perspective across the sheet.
    gl_Position.z = mix(-gl_Position.w, gl_Position.z, 0.002);
  }
`;

const tearFragment = `
  uniform sampler2D uMap;
  uniform vec3 uBack, uCharcoal;
  uniform float uSide, uCrackProgress, uTearProgress;
  varying float vBend;
  varying vec2 vUv;
  ${seamFunction}
  void main() {
    float distanceFromSeam = vUv.x - tearSeam(vUv.y);
    float pixel = max(fwidth(distanceFromSeam), 0.00001);
    if (uSide < 0.0 ? distanceFromSeam > 0.0 : distanceFromSeam <= 0.0) discard;
    vec4 face = texture2D(uMap, vUv);
    vec3 paper = gl_FrontFacing ? face.rgb : uBack;
    paper *= 1.0 - 0.19 * vBend;
    if (abs(distanceFromSeam) < 0.004 && 1.0 - vUv.y < uCrackProgress) {
      float pencil = 1.0 - smoothstep(0.5 * pixel, 1.5 * pixel, abs(distanceFromSeam));
      paper = mix(paper, uCharcoal, pencil);
    }
    float opacity = 1.0 - smoothstep(0.88, 1.0, uTearProgress);
    gl_FragColor = vec4(paper, opacity * (gl_FrontFacing ? face.a : 1.0));
    #include <colorspace_fragment>
  }
`;

export function createBoringTearRig({ boringTexture, width = 10.8, height = 6.08 }) {
  const group = new THREE.Group();
  group.name = 'boringTear';
  const distance = Math.max(height, width * 9 / 16) / (2 * Math.tan(THREE.MathUtils.degToRad(21)));
  group.position.set(0, 1.55, 11.4 - distance);
  group.renderOrder = 100;
  const geometry = new THREE.PlaneGeometry(width, height, 64, 36);
  const crack = { value: 0 };
  const tear = { value: 0 };
  const materials = [-1, 1].map(side => {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: boringTexture }, uSide: { value: side }, uWidth: { value: width },
        uBack: { value: new THREE.Color('#F3EAD8') }, uCharcoal: { value: new THREE.Color('#35302D') },
        uCrackProgress: crack, uTearProgress: tear,
      },
      vertexShader: tearVertex, fragmentShader: tearFragment,
      side: THREE.DoubleSide, transparent: true, toneMapped: false,
    });
    const half = new THREE.Mesh(geometry, material);
    half.name = side < 0 ? 'leftPage' : 'rightPage';
    half.frustumCulled = false;
    group.add(half);
    return material;
  });

  return {
    group,
    update({ crackProgress = 0, tearProgress = 0, shakeX = 0, shakeY = 0 }) {
      crack.value = THREE.MathUtils.clamp(crackProgress, 0, 1);
      tear.value = THREE.MathUtils.clamp(tearProgress, 0, 1);
      group.position.x = shakeX;
      group.position.y = 1.55 + shakeY;
      group.visible = tear.value < 1;
    },
    dispose() {
      group.removeFromParent();
      geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}

function skyGrid() {
  const positions = [];
  for (let x = -10; x <= 10; x += 0.5) positions.push(x, 0, 0, x, 7, 0);
  for (let y = 0; y <= 7; y += 0.5) positions.push(-10, y, 0, 10, y, 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: '#45B5CB', transparent: true, opacity: 0.17, depthWrite: false,
  }));
}

function pencilRoute() {
  const geometry = new THREE.CircleGeometry(1, 9);
  geometry.rotateX(-Math.PI / 2);
  const dots = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color: '#6E645B' }), 28);
  const stamp = new THREE.Object3D();
  for (let i = 0; i < dots.count; i++) {
    const t = i / (dots.count - 1);
    stamp.position.set(-1.8 + 6.8 * t, 0.02, 0.4 + 0.55 * Math.sin(Math.PI * t));
    stamp.scale.set(0.061 + 0.007 * Math.cos(i * 2), 1, 0.031);
    stamp.rotation.y = -0.25 * Math.cos(Math.PI * t) + 0.045 * Math.sin(i);
    stamp.updateMatrix();
    dots.setMatrixAt(i, stamp.matrix);
  }
  dots.name = 'dottedPencilRoute';
  return dots;
}

function nextStopFace(ctx, w, h, rc) {
  ctx.fillStyle = '#F6D171';
  ctx.fillRect(0, 0, w, h);
  rc.rectangle(8, 8, w - 16, h - 16, { seed: 12, stroke: '#55402E', strokeWidth: 3 });
  ctx.fillStyle = '#302D29';
  ctx.font = 'bold 68px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEXT STOP →', w / 2, h / 2, w - 44);
}

function busStopFace(ctx, w, h) {
  ctx.fillStyle = '#245C66';
  ctx.fillRect(0, 0, w, h);
  // A cream bus silhouette with the background showing through its windshield.
  ctx.fillStyle = '#FFF3CF';
  ctx.fillRect(29, 22, 70, 76);
  ctx.fillRect(33, 94, 12, 13);
  ctx.fillRect(83, 94, 12, 13);
  ctx.fillStyle = '#245C66';
  ctx.fillRect(37, 32, 54, 38);
  ctx.fillRect(38, 80, 10, 8);
  ctx.fillRect(80, 80, 10, 8);
}

export function createSlide01Scenery(maxAnisotropy = 4) {
  const group = new THREE.Group();
  group.name = 'slide01Scenery';
  const resources = new Set();
  const inks = [];
  const hinges = [];
  function hinge(name, x, z, frequency) {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(x, 0, z);
    group.add(pivot);
    hinges.push({ pivot, frequency });
    return pivot;
  }

  function crayon(color, hatch) {
    const map = createCrayonHatchTexture(color, hatch);
    map.anisotropy = maxAnisotropy;
    resources.add(map);
    const material = createBoilingCrayonMaterial({ map });
    inks.push(material);
    return material;
  }
  const frame = crayon('#83B8B1', '#26646D');
  const timber = crayon('#DCAB76', '#884D30');
  const yellow = crayon('#FFD45C', '#D68E2F');
  const outline = createBoilingOutlineMaterial({ color: '#493F39', thickness: 0.014, amplitude: 0.006 });
  inks.push(outline);

  function outlined(parent, geometry, material, x, y, z) {
    const solid = new THREE.Mesh(geometry, material);
    solid.position.set(x, y, z);
    solid.add(new THREE.Mesh(geometry, outline));
    parent.add(solid);
    return solid;
  }
  function plank(parent, material, x, y, z, w, h, d) {
    return outlined(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
  }

  const shelter = hinge('busShelter', -4.2, -2.2, 10);
  for (const x of [-1.03, 1.03]) {
    plank(shelter, frame, x, 1.04, -0.14, 0.095, 2.08, 0.1);
    plank(shelter, timber, x * 0.68, 0.21, 0.09, 0.09, 0.42, 0.25);
  }
  plank(shelter, frame, 0, 2.12, 0, 2.45, 0.16, 0.71).rotation.z = -0.025;
  plank(shelter, timber, 0, 0.45, 0.13, 1.85, 0.11, 0.42);
  plank(shelter, timber, 0, 0.70, -0.11, 1.85, 0.15, 0.08).rotation.z = 0.012;
  plank(shelter, frame, 1.43, 0.88, 0.19, 0.075, 1.76, 0.08);

  const sunPivot = hinge('sketchbookSun', -3.8, -4.8, 8.5);
  const rays = new THREE.Group();
  rays.position.y = 3.9;
  sunPivot.add(rays);
  const disc = new THREE.CylinderGeometry(0.46, 0.46, 0.075, 32);
  disc.rotateX(Math.PI / 2);
  outlined(sunPivot, disc, yellow, 0, 3.9, 0);
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const ray = plank(rays, yellow, -0.71 * Math.sin(angle), 0.71 * Math.cos(angle), 0,
      0.062, 0.25 + 0.04 * Math.cos(i * 2), 0.055);
    ray.rotation.z = angle + 0.06 * Math.sin(i);
  }

  hinge('blueprintSkyGrid', 0, -5.5, 7.5).add(skyGrid());
  const sign = hinge('nextStopSignpost', 5.45, 0.52, 11);
  plank(sign, timber, 0, 0.62, 0, 0.11, 1.24, 0.09);
  const route = pencilRoute();
  group.add(route);
  // Capture locally owned resources before attaching the independently owned cutouts.
  group.traverse(({ geometry, material }) => {
    if (geometry) resources.add(geometry);
    if (material) resources.add(material);
  });
  const stopFlag = createPaperCutout(busStopFace, 0.40, 0.40, {
    canvasW: 128, canvasH: 128, thickness: 0.06, anisotropy: maxAnisotropy,
  });
  stopFlag.group.position.set(1.43, 1.52, 0.26);
  shelter.add(stopFlag.group);
  const nextStop = createPaperCutout(nextStopFace, 1.48, 0.40, {
    canvasW: 512, canvasH: 136, thickness: 0.095, anisotropy: maxAnisotropy,
  });
  nextStop.group.position.set(0, 1.12, 0.07);
  sign.add(nextStop.group);

  let springTime = 0;
  function resetHinges() {
    springTime = 0;
    for (const { pivot } of hinges) pivot.rotation.x = -Math.PI / 2;
    rays.rotation.z = 0;
  }
  resetHinges();
  return {
    group,
    popIn(dt) {
      springTime = Math.min(1.6, springTime + Math.max(0, dt));
      // Closed-form damped spring starting flat with zero angular velocity.
      for (const { pivot, frequency } of hinges) {
        const phase = frequency * springTime;
        pivot.rotation.x = springTime === 1.6 ? 0 : -Math.PI / 2 * Math.exp(-6 * springTime) *
          (Math.cos(phase) + 6 / frequency * Math.sin(phase));
      }
    },
    update(dt, elapsed, boilTime = elapsed) {
      rays.rotation.z = (rays.rotation.z + 0.22 * dt) % (2 * Math.PI);
      for (const material of inks) material.uniforms.uTime.value = boilTime % 3600;
    },
    resetHinges,
    dispose() {
      group.removeFromParent();
      nextStop.dispose();
      stopFlag.dispose();
      route.geometry.dispose();
      route.material.dispose();
      for (const resource of resources) resource.dispose();
      resources.clear();
    },
  };
}
