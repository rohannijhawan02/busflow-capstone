import * as THREE from 'three';

const { clamp, lerp, smootherstep } = THREE.MathUtils;
const HALF_HEIGHT = 2.86 / 2;
const DROP = HALF_HEIGHT + 0.07; // The peg bites just below the top edge.
const FINAL_X = [-6.60, -2.20, 2.20, 6.60];
const REST_ROLL = [0.012, -0.009, 0.006, -0.012];
const ENTRY_SECONDS = 1.10;
export const DARKROOM_RETURN_SECONDS = 0.72;
export const DOORWAY_HANDOFF_SECONDS = 1.05;
// Print centers on Slide 9, relative to the common stage origin at world x = 5.5.
const SOURCES = [
  [-4.36, 7.52, 0.07, 0.77, 1.02],
  [-2.93, 7.42, 0.07, 1.17, 0.83],
  [-1.05, 7.59, 0.07, 1.72, 0.89],
  [-4.09, 3.18, 0.45, 0.82, 0.51],
];

function linePoint(x) {
  return new THREE.Vector3(x, 6.67 + 82 * (Math.cosh(x / 82) - 1) + 0.006 * x, 0.005 * x);
}

function woodGrain(anisotropy) {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const a = 2 * Math.PI * x / size, b = 2 * Math.PI * y / size;
      const grain = 0.5 + 0.5 * Math.sin(8 * a + 1.6 * Math.sin(b) + 0.4 * Math.sin(3 * b));
      const shade = 0.96 - 0.18 * grain ** 5 + 0.025 * Math.cos(3 * a - b);
      pixels.set([232 * shade, 177 * shade, 115 * shade, 255], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function makeJaw() {
  // Side profile, measured from the spring axle. The notch sits over the twine.
  const shape = new THREE.Shape();
  shape.moveTo(0.028, -0.32);
  for (const [z, y] of [
    [0.096, -0.30], [0.128, -0.075], [0.103, 0.016], [0.155, 0.30],
    [0.082, 0.32], [0.038, 0.075], [0.048, 0.028], [0.050, -0.032],
    [0.023, -0.115], [0.044, -0.16], [0.023, -0.195],
  ]) shape.lineTo(z, y);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.184, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1,
  });
  geometry.translate(0, 0, -0.092).rotateY(-Math.PI / 2);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i) + position.getZ(i)) * 3.4, position.getY(i) * 1.3);
  }
  return geometry;
}

function makeSpring() {
  const points = [
    new THREE.Vector3(0.055, -0.075, -0.13),
    new THREE.Vector3(-0.111, -0.075, -0.13),
    new THREE.Vector3(-0.114, -0.050, -0.055),
  ];
  for (let i = 0; i <= 64; i++) {
    const t = i / 64, angle = 8 * Math.PI * t;
    points.push(new THREE.Vector3(lerp(-0.114, 0.114, t), -0.047 * Math.cos(angle), 0.047 * Math.sin(angle)));
  }
  points.push(new THREE.Vector3(0.117, -0.078, 0.116), new THREE.Vector3(0.099, -0.087, 0.131),
    new THREE.Vector3(-0.063, -0.087, 0.131));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 110, 0.012, 6, false);
}

export function createSlide10Line({ maxAnisotropy = 1 } = {}) {
  const group = new THREE.Group();
  group.name = 'Slide 10 darkroom line';
  const resources = new Set();
  function own(resource) {
    resources.add(resource);
    return resource;
  }
  const linePoints = Array.from({ length: 33 }, (_, i) => linePoint(i - 16));
  const cord = new THREE.Mesh(
    own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(linePoints), 128, 0.018, 7, false)),
    own(new THREE.MeshStandardMaterial({ color: '#393634', roughness: 1 })),
  );
  cord.name = 'Charcoal twine';
  group.add(cord);

  const jaw = own(makeJaw());
  const spring = own(makeSpring());
  const grain = own(woodGrain(maxAnisotropy));
  const maple = own(new THREE.MeshStandardMaterial({ map: grain, roughness: 0.93 }));
  const wire = own(new THREE.MeshStandardMaterial({ color: '#4c4741', metalness: 0.36, roughness: 0.55 }));
  const clips = FINAL_X.map((x, i) => {
    const peg = new THREE.Group();
    peg.name = 'Clothespin ' + (i + 1);
    peg.position.copy(linePoint(x));
    const front = new THREE.Mesh(jaw, maple);
    const back = new THREE.Mesh(jaw, maple);
    back.scale.z = -1;
    const coil = new THREE.Mesh(spring, wire);
    for (const part of [front, back, coil]) part.position.y = 0.16;
    peg.add(front, back, coil);
    const anchor = new THREE.Group();
    anchor.name = 'Polaroid ' + (i + 1);
    group.add(peg, anchor);
    return { peg, front, back, anchor, angle: 0, velocity: 0, release: 0 };
  });
  const frameAnchors = clips.map(clip => clip.anchor);
  const offset = new THREE.Vector3(), suspension = new THREE.Quaternion();
  const tilt = new THREE.Euler();
  let age = 0, travelAge = 0, pointer = 0, selected = -1, retracting = false, disposed = false;
  let doorwayTime = 0;
  let doorwayDirection = 0;

  function update(dt, elapsed, boilTime = elapsed) {
    if (disposed) return;
    age += dt;
    const travelDirection = retracting ? -ENTRY_SECONDS / DARKROOM_RETURN_SECONDS : 1;
    travelAge = clamp(travelAge + dt * travelDirection, 0, ENTRY_SECONDS);
    doorwayTime = clamp(doorwayTime + dt * doorwayDirection, 0, DOORWAY_HANDOFF_SECONDS);
    // Exact solution for angle'' + 3.2 angle' + 14 angle = wind over this step.
    const decay = Math.exp(-1.6 * dt), frequency = Math.sqrt(14 - 1.6 ** 2);
    const cosine = Math.cos(frequency * dt), sine = Math.sin(frequency * dt);
    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];
      const { peg, front, back, anchor } = clip;
      const [sx, sy, sz, width, height] = SOURCES[i];
      const t = smootherstep(travelAge, 0.022 * i, 1.02 + i * 0.025);
      const target = pointer * (0.015 + 0.002 * i) + 0.004 * Math.sin(age * 1.28 + i * 1.79);
      const delta = clip.angle - target;
      const phase = (clip.velocity + 1.6 * delta) / frequency;
      clip.angle = target + decay * (delta * cosine + phase * sine);
      clip.velocity = decay * (clip.velocity * cosine - (1.6 * phase + frequency * delta) * sine);
      clip.release = lerp(clip.release, Number(i === selected), 1 - Math.exp(-16 * dt));

      const roll = REST_ROLL[i] + clip.angle;
      const pitch = 0.45 * clip.angle;
      suspension.setFromEuler(tilt.set(pitch, 0, roll));
      peg.rotation.set(pitch, i % 2 ? -0.19 : 0.19, roll, 'ZXY');
      const open = Math.max(1 - smootherstep(t, 0.91, 1), clip.release);
      front.rotation.x = -0.24 * open;
      back.rotation.x = 0.24 * open;
      offset.set(0, -DROP - 0.30 * clip.release, 0.38 * clip.release)
        .applyQuaternion(suspension).add(peg.position);

      // The roof camera travels below the upper three until its lane is clear.
      const travel = i === 3 ? smootherstep(t, 0, 0.91) : t;
      const lift = i === 3 ? smootherstep(t, 0.70, 1) : t;
      const unfold = i === 3 ? smootherstep(t, 0.76, 1) : t;
      const arc = Math.sin(t * Math.PI);
      anchor.position.set(lerp(sx, offset.x, travel), lerp(sy, offset.y, lift),
        lerp(sz, offset.z, t) + arc * (i === 3 ? 0.8 : 0.36));
      const frameScale = lerp(Math.min(width / 4.12, height / 2.86), 1, unfold);
      anchor.scale.set(frameScale, frameScale, 1);
      anchor.rotation.set(pitch * t - arc * 0.16, arc * (i % 2 ? -0.21 : 0.21), roll * t);
      const handoff = smootherstep(doorwayTime, i < 3 ? i * 0.06 : 0, DOORWAY_HANDOFF_SECONDS);
      if (i < 3) {
        anchor.position.y += 4.2 * handoff;
        anchor.scale.multiplyScalar(1 - 0.94 * handoff);
      } else {
        // The final print arrives at the existing bus rig's doorway camera pod.
        anchor.position.x = lerp(anchor.position.x, -6.56, handoff);
        anchor.position.y = lerp(anchor.position.y, 1.84, handoff);
        anchor.position.z = lerp(anchor.position.z, 0.53, handoff);
        anchor.rotation.x -= Math.PI / 2 * handoff;
        anchor.scale.multiplyScalar(1 - 0.94 * handoff);
      }
    }
  }

  function reset() {
    age = travelAge = pointer = 0;
    selected = -1;
    retracting = false;
    doorwayTime = doorwayDirection = 0;
    for (const clip of clips) clip.angle = clip.velocity = clip.release = 0;
    update(0, 0, 0);
  }
  function setPointer(ndcX) {
    if (Number.isFinite(ndcX)) pointer = clamp(ndcX, -1, 1);
  }
  function setUnclipped(index) {
    if (Number.isInteger(index) && index >= -1 && index < clips.length) selected = index;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const resource of resources) resource.dispose();
    resources.clear();
  }
  reset();
  return {
    group, frameAnchors, update, setPointer, setUnclipped, reset, dispose,
    retract() { retracting = true; },
    approachDoorway() { doorwayDirection = 1; },
    returnFromDoorway() {
      doorwayDirection = -1;
      doorwayTime = DOORWAY_HANDOFF_SECONDS;
      travelAge = ENTRY_SECONDS;
      update(0, 0, 0);
    },
  };
}
