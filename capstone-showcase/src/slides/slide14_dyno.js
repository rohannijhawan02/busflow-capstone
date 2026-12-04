import * as THREE from 'three';

const ROLLER_RADIUS = 0.24;
const LIFT_TRAVEL = 0.48;
const AXLE_OFFSET = 1.12 * 0.83;
const BAY_SPACING = 4.1;

function drumTexture(anisotropy) {
  // The diagonal bands wrap continuously around the cylinder seam.
  const width = 256;
  const height = 128;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const phase = (x / width * 4 + y / height * 1.5) % 1;
      const band = phase < 0.17;
      const collar = y < 5 || y >= height - 5;
      const i = (y * width + x) * 4;
      pixels[i] = collar ? 66 : band ? 222 : 108;
      pixels[i + 1] = collar ? 79 : band ? 197 : 130;
      pixels[i + 2] = collar ? 80 : band ? 139 : 129;
      pixels[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = Math.min(8, Math.max(1, anisotropy));
  map.needsUpdate = true;
  return map;
}

export function createSlide14Dyno({ maxAnisotropy = 1 } = {}) {
  const geometries = new Set();
  const materials = new Set();
  const batches = new Map();
  const bayMounts = [];
  const bayHinges = [];
  const throttleHitboxes = [];
  const drums = [];
  const traceMaterials = [];
  const drumMap = drumTexture(maxAnisotropy);

  function finish(color, options = {}) {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...options });
    materials.add(material);
    return material;
  }

  const ink = finish('#263c40');
  const steel = finish('#657c7a');
  const enamel = finish('#b8c6bf');
  const sand = finish('#e1d6b9');
  const brass = finish('#c69c53');
  const grip = finish('#c57751');
  const drumSkin = finish('#ffffff', { map: drumMap });
  const boxShape = new THREE.BoxGeometry();
  const pinShape = new THREE.CylinderGeometry(1, 1, 1, 24).rotateX(Math.PI / 2);
  const drumShape = new THREE.CylinderGeometry(ROLLER_RADIUS, ROLLER_RADIUS, 1.46, 48)
    .rotateX(Math.PI / 2);
  for (const shape of [boxShape, pinShape, drumShape]) geometries.add(shape);

  function assembly(name, parent, x = 0, y = 0, z = 0) {
    const node = new THREE.Group();
    node.name = name;
    node.position.set(x, y, z);
    parent?.add(node);
    return node;
  }

  // Fixed fittings sharing a material render together. Moving assemblies
  // keep their own batches so update only changes object transforms.
  const part = new THREE.Object3D();
  function box(parent, material, x, y, z, width, height, depth, roll = 0) {
    if (!batches.has(parent)) batches.set(parent, new Map());
    const byMaterial = batches.get(parent);
    if (!byMaterial.has(material)) byMaterial.set(material, []);
    part.position.set(x, y, z);
    part.rotation.z = roll;
    part.scale.set(width, height, depth);
    part.updateMatrix();
    byMaterial.get(material).push(part.matrix.clone());
  }

  function pin(parent, material, x, y, z, radius, length) {
    const mesh = new THREE.Mesh(pinShape, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(radius, radius, length);
    parent.add(mesh);
    return mesh;
  }

  const group = assembly('Slide 14 · chassis dynamometer');
  const lift = assembly('Roller carriage', group);

  // The carriage collapses into the floor. Neither the sill nor the
  // bearing cheeks extend above the contact line at the top of each drum.
  for (const side of [-1, 1]) {
    box(group, steel, 0, 0.011, side * 0.94, 3.9, 0.018, 0.19);
    box(group, sand, 0, 0.022, side * 0.99, 3.76, 0.008, 0.034);
    box(lift, ink, 0, -0.39, side * 0.82, 3.56, 0.13, 0.12);
    box(lift, enamel, 0, -0.346, side * 0.885, 3.46, 0.031, 0.018);
    for (const x of [-1.52, 1.52]) {
      box(lift, steel, x, -0.52, side * 0.82, 0.12, 0.41, 0.11);
      box(group, ink, x, 0.031, side * 0.82, 0.23, 0.058, 0.22);
    }
    for (const x of [-1.73, -1.56, 1.56, 1.73]) {
      box(group, brass, x, 0.022, side * 0.94, 0.074, 0.012, 0.094);
    }
  }
  for (const x of [-AXLE_OFFSET, AXLE_OFFSET]) {
    const drum = assembly('Striped roller', lift, x, -ROLLER_RADIUS, 0);
    drums.push(drum);
    drum.add(new THREE.Mesh(drumShape, [drumSkin, steel, steel]));
    for (const side of [-1, 1]) {
      // A face index remains legible from the side-on camera.
      box(drum, sand, 0, 0.159, side * 0.734, 0.062, 0.121, 0.008);
      pin(lift, ink, x, -ROLLER_RADIUS, side * 0.796, 0.104, 0.132);
      pin(lift, brass, x, -ROLLER_RADIUS, side * 0.867, 0.052, 0.024);
      box(lift, steel, x, -0.315, side * 0.816, 0.176, 0.15, 0.088);
    }
  }

  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * BAY_SPACING;
    const hinge = assembly(`Test bay ${i + 1}`, group, 0, 0, -1.84);
    bayHinges.push(hinge);
    const frame = assembly('Bay frame', hinge, 0, 0, 1.84);
    bayMounts.push(assembly(`Board hinge ${i + 1}`, frame, x, 2.48, -1.35));
    // Both feet and their bracing sit behind the hinge plane. The entire
    // 3.65-wide opening above the hinge belongs to the caller's board.
    for (const side of [-1, 1]) {
      const foot = x + side * 1.57;
      box(frame, ink, foot, 0.05, -1.62, 0.53, 0.10, 0.76);
      box(frame, steel, foot, 1.2, -1.71, 0.104, 2.34, 0.14);
      box(frame, enamel, foot - side * 0.18, 1.92, -1.69, 0.058, 0.91, 0.07, side * 0.415);
      box(frame, brass, foot, 2.397, -1.42, 0.29, 0.115, 0.20);
    }
    box(frame, steel, x, 2.295, -1.56, 3.78, 0.14, 0.25);
    box(frame, ink, x, 2.275, -1.418, 3.72, 0.092, 0.042);
    // A recessed pair of continuous test traces runs along the three
    // hinge rails, below all content. The selected bay gets a brighter feed.
    const trace = finish('#77afad', { emissive: '#163a40' });
    traceMaterials.push(trace);
    box(frame, trace, x - 0.13, 2.267, -1.392, 3.08, 0.016, 0.008);
    box(frame, trace, x + 1.434, 2.28, -1.392, 0.057, 0.016, 0.008, 0.5);
    box(frame, trace, x + 1.597, 2.293, -1.392, 0.28, 0.016, 0.008);
    box(frame, steel, x, 0.197, -1.75, 3.19, 0.08, 0.08);
  }

  const dock = assembly('Throttle quadrant', group, -3.12, 0, 0.72);
  box(dock, ink, 0, 0.065, 0, 1.49, 0.13, 0.62);
  box(dock, steel, 0, 0.27, -0.035, 1.28, 0.36, 0.44);
  box(dock, enamel, 0, 0.466, -0.035, 1.37, 0.08, 0.48);
  pin(dock, ink, 0, 0.436, 0.20, 0.145, 0.12);
  const lever = assembly('Throttle lever', dock, 0, 0.436, 0.28);
  box(lever, brass, 0, 0.31, 0, 0.089, 0.63, 0.078);
  pin(lever, grip, 0, 0.652, 0, 0.11, 0.23);
  pin(lever, sand, 0, 0.652, 0.12, 0.061, 0.016);
  pin(dock, enamel, 0, 0.436, 0.337, 0.068, 0.023);

  const detents = [0.72, 0, -0.72];
  for (let mode = 0; mode < detents.length; mode++) {
    const angle = detents[mode];
    const x = -Math.sin(angle) * 0.652;
    const y = 0.436 + Math.cos(angle) * 0.652;
    // Visible physical tabs stay behind the grip. Their taller invisible
    // picking volumes are disjoint and also cover the tab faces.
    box(dock, steel, x, (y + 0.44) / 2, 0.017, 0.12, y - 0.44, 0.095);
    box(dock, ink, x, y, 0.02, 0.28, 0.16, 0.13, angle);
    box(dock, sand, x, y, 0.092, 0.11, 0.04, 0.014, angle);
    const hit = new THREE.Mesh(boxShape, ink);
    hit.name = `Throttle detent ${mode}`;
    hit.userData.mode = mode;
    hit.visible = false;
    hit.position.set(x, y - 0.06, 0.17);
    hit.scale.set(0.41, 0.43, 0.49);
    dock.add(hit);
    throttleHitboxes.push(hit);
  }

  const instances = [];
  for (const [parent, byMaterial] of batches) {
    for (const [material, matrices] of byMaterial) {
      const mesh = new THREE.InstancedMesh(boxShape, material, matrices.length);
      matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
      parent.add(mesh);
      instances.push(mesh);
    }
  }
  batches.clear();
  let disposed = false;

  function update({ dt = 0, wallAge = 1, lift: progress, wheelAngle, wheelRadius, mode, selectedBay, leaving }) {
    if (disposed) return;
    lift.position.y = LIFT_TRAVEL * THREE.MathUtils.clamp(progress, 0, 1);
    // No-slip tangency uses the actual wheel phase, including reverse.
    for (const drum of drums) drum.rotation.z = -wheelAngle * wheelRadius / ROLLER_RADIUS;
    bayHinges.forEach((hinge, i) => {
      const unfold = THREE.MathUtils.smootherstep(wallAge, i * 0.08, 0.71 + i * 0.08);
      hinge.rotation.x = -1.49 * (1 - unfold);
    });
    lever.rotation.z = dt > 0 ? THREE.MathUtils.damp(lever.rotation.z, detents[mode], 13, dt) : detents[mode];
    traceMaterials.forEach((material, i) => {
      material.emissiveIntensity = !leaving && i === selectedBay ? 2.6 : 0.32;
    });
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    instances.forEach(mesh => mesh.dispose());
    geometries.forEach(shape => shape.dispose());
    materials.forEach(material => material.dispose());
    drumMap.dispose();
  }

  update({ wallAge: 0, lift: 0, wheelAngle: 0, wheelRadius: 0.275 * 0.83, mode: 0, selectedBay: -1 });
  return { group, bayMounts, throttleHitboxes, update, dispose };
}
