import * as THREE from 'three';

const GATE = { left: 0.075, right: 0.655, near: 0.36, far: 0.74, y: 0.735 };
const INK = '#162c31';
const CYAN = '#57f1fa';
const GREEN = '#70f8a2';
const AMBER = '#ffd064';
const RED = '#ff8175';
const TAU = Math.PI * 2;
const TRAIL_SEGMENTS = 128;

// Each tile is an overhead pencil drawing. Gait and hatching vary together,
// while the tracking graphics use separate, static materials.
function drawCommuter(ctx, variant, pose) {
  const child = variant === 1;
  const scarf = variant === 2;
  const coat = ['#377ba0', '#efa83e', '#506d71', '#9975ad'][variant];
  const skin = ['#b27a54', '#d59969', '#bb805f', '#a06b4d'][variant];
  const step = [0, 6, -5][pose];
  ctx.save();
  ctx.translate(64, 64);
  ctx.lineJoin = ctx.lineCap = 'round';
  function oval(x, y, rx, ry, rotation, fill, stroke = '#342b29') {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  oval(-15, 28 + step, 10, 15, 0.16, '#423a37');
  oval(16, 28 - step, 10, 15, -0.09, '#423a37');
  oval(-40, 6 - step, 9, 13, -0.18, skin);
  oval(40, 6 + step, 9, 13, 0.18, skin);
  oval(0, 1, child ? 40 : 44, 24, 0.025 * step, coat);
  if (child) oval(0, 19, 26, 15, -0.05, '#458877'); // school backpack
  oval(-23, -5, 6, 8, 0.2, skin);
  oval(23, -5, 6, 8, -0.2, skin);
  oval(0, -9, 24, 26, -0.08, skin);
  oval(-1, -5, 23, 22, -0.12, child ? '#403139' : '#43372e');
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-1, -5, 20, 19, 0, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = '#89705a';
  ctx.lineWidth = 1.9;
  for (let i = -3; i <= 3; i++) {
    const x = i * 6 + pose;
    ctx.beginPath();
    ctx.moveTo(x - 6, -24);
    ctx.quadraticCurveTo(x + 13, -11, x, 12);
    ctx.stroke();
  }
  ctx.restore();
  if (scarf) {
    const tip = 12 + step;
    ctx.beginPath();
    ctx.moveTo(-30, -3);
    ctx.quadraticCurveTo(-25, -44, 5, -36);
    ctx.quadraticCurveTo(29, -34, 30, -6);
    ctx.quadraticCurveTo(25, 9, tip + 17, 41);
    ctx.lineTo(tip - 1, 48);
    ctx.quadraticCurveTo(13, 18, 0, 13);
    ctx.quadraticCurveTo(-22, 10, -30, -3);
    ctx.fillStyle = '#bc3262';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#5a2947';
    ctx.stroke();
    ctx.strokeStyle = '#ffa96b';
    ctx.beginPath();
    ctx.moveTo(-24, -13);
    ctx.quadraticCurveTo(7, -32, 15, 9);
    ctx.lineTo(tip + 10, 38);
    ctx.stroke();
  }
  // Short, dry wax marks across the sleeves.
  ctx.strokeStyle = '#ffedc599';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(side * (29 + i * 2), -8 + pose);
      ctx.lineTo(side * (24 + i * 2), 3 + pose);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function createSlide11Doorway({ maxAnisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'slide11Doorway';
  const resources = new Set();
  function own(resource) {
    resources.add(resource);
    return resource;
  }
  function canvasMap(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const map = own(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = maxAnisotropy;
    return map;
  }
  function material(color, options = {}) {
    return own(new THREE.MeshBasicMaterial({
      color, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, ...options,
    }));
  }
  function mesh(parent, name, geometry, mat, order) {
    const node = new THREE.Mesh(geometry, mat);
    node.name = name;
    node.renderOrder = order;
    parent.add(node);
    return node;
  }
  const quad = own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  function patch(parent, name, mat, x, y, z, width, depth, order) {
    const node = mesh(parent, name, quad, mat, order);
    node.position.set(x, y, z);
    node.scale.set(width, 1, depth);
    return node;
  }
  function letter(map, value, color, fit = false) {
    const { width, height: h } = map.image;
    const ctx = map.image.getContext('2d');
    ctx.font = 'bold 49px Arial, sans-serif';
    const w = fit ? Math.min(width, Math.ceil(ctx.measureText(value).width) + 22) : width;
    map.repeat.x = w / width;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, width, h);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 4, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, w * 0.51, h * 0.54, w * 0.88);
    map.needsUpdate = true;
    return w / h;
  }
  function label(parent, name, value, color, x, y, z, width, height, order = 24) {
    const map = canvasMap(Math.ceil(64 * width / height), 64);
    letter(map, value, color);
    return patch(parent, name, material('white', { map }), x, y, z, width, height, order);
  }

  const { left, right, near, far, y } = GATE;
  const middleX = (left + right) / 2;
  const middleZ = (near + far) / 2;
  const width = right - left;
  const ink = material(INK);
  const cyan = material(CYAN);
  patch(group, 'ROI area', material(CYAN, { opacity: 0.13 }), middleX, y, middleZ, width, far - near, 9);
  for (const x of [left, right]) {
    patch(group, 'ROI side', cyan, x, y, middleZ, 0.013, far - near, 12);
    for (const z of [near, far]) {
      patch(group, 'ROI corner', cyan, x === left ? x + 0.043 : x - 0.043, y, z, 0.098, 0.019, 12);
    }
  }
  patch(group, 'Transverse gate keyline', ink, middleX, y, middleZ, width, 0.047, 13);
  patch(group, 'Transverse counting gate', cyan, middleX, y, middleZ, width, 0.022, 14);
  label(group, 'Gate label', 'ROI', CYAN, left - 0.146, y, middleZ, 0.26, 0.112);

  // Static directional key beside the doorway. Positive local Z is outside.
  label(group, 'Boarding direction', '↑ IN', CYAN, left - 0.48, y, far + 0.18, 0.37, 0.13);
  label(group, 'Alighting direction', '↓ OUT', CYAN, right + 0.50, y, far + 0.18, 0.46, 0.13);

  const fov = own(new THREE.BufferGeometry());
  fov.setAttribute('position', new THREE.Float32BufferAttribute([
    0.37, 1.367, 0.448, // lens under the shared camera pod
    left, y, near, right, y, near, right, y, far, left, y, far,
  ], 3));
  fov.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  const glass = material(CYAN, { opacity: 0.14, side: THREE.DoubleSide, depthTest: true });
  glass.forceSinglePass = true;
  mesh(group, 'Camera field of view', fov, glass, 8);
  const rays = new THREE.LineSegments(own(new THREE.EdgesGeometry(fov, 1)), own(new THREE.LineBasicMaterial({
    color: CYAN, transparent: true, opacity: 0.63, depthWrite: false, toneMapped: false,
  })));
  rays.name = 'Field of view edges';
  rays.renderOrder = 10;
  group.add(rays);

  // Sum soft kernels in doorway coordinates. This independent layer has no
  // threshold, identity, direction or event state.
  const centers = Array.from({ length: 4 }, () => new THREE.Vector2());
  const heatMaterial = own(new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { centers: { value: centers }, count: { value: 0 } },
    vertexShader: `
      varying vec2 busXZ;
      void main() {
        busXZ = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec2 centers[4];
      uniform int count;
      varying vec2 busXZ;
      void main() {
        float heat = 0.0;
        for (int i = 0; i < 4; i++) {
          if (i >= count) break;
          vec2 delta = busXZ - centers[i];
          heat += exp(-dot(delta, delta) * 19.0);
        }
        vec3 cool = vec3(0.12, 0.48, 0.95);
        vec3 warm = vec3(1.0, 0.65, 0.08);
        vec3 color = mix(cool, warm, smoothstep(0.22, 1.0, heat));
        color = mix(color, vec3(0.90, 0.12, 0.37), smoothstep(1.0, 2.2, heat));
        gl_FragColor = vec4(color, 0.68 * smoothstep(0.02, 0.88, heat));
        #include <colorspace_fragment>
      }`,
  }));
  const heatGeometry = own(new THREE.PlaneGeometry(1.95, 3.0, 1, 36).rotateX(-Math.PI / 2).translate(middleX, 0, 0.62));
  const heatVertices = heatGeometry.getAttribute('position');
  for (let i = 0; i < heatVertices.count; i++) heatVertices.setY(i, trailHeight(heatVertices.getZ(i)));
  const heat = mesh(group, 'Illustrative density field', heatGeometry, heatMaterial, 7);
  const heatKey = label(group, 'Density caption', 'ILLUSTRATIVE DENSITY', '#ffcd78', middleX, y, 1.91, 1.36, 0.119);
  heat.visible = heatKey.visible = false;

  const atlas = canvasMap(128 * 3, 128 * 4);
  const ctx = atlas.image.getContext('2d');
  for (let variant = 0; variant < 4; variant++) {
    for (let pose = 0; pose < 3; pose++) {
      ctx.save();
      ctx.translate(pose * 128, variant * 128);
      drawCommuter(ctx, variant, pose);
      ctx.restore();
    }
  }

  const slots = Array.from({ length: 4 }, (_, index) => {
    const root = new THREE.Group();
    root.name = `Commuter slot ${index + 1}`;
    root.visible = false;
    group.add(root);
    const bodyMap = own(atlas.clone());
    bodyMap.repeat.set(1 / 3, 1 / 4);
    const body = patch(root, 'Crayon commuter', material('white', { map: bodyMap }), 0, 0, 0, 0.36, 0.36, 17);
    const frame = new THREE.Group();
    frame.name = 'Tracking annotation';
    root.add(frame);
    const tint = material(GREEN);
    // Open corner brackets leave both the head and close neighbour visible.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        patch(frame, 'Bracket cap', tint, sx * 0.125, 0, sz * 0.14, 0.077, 0.014, 19);
        patch(frame, 'Bracket edge', tint, sx * 0.157, 0, sz * 0.108, 0.014, 0.077, 19);
      }
    }
    const badge = label(root, 'Track ID', ' ', GREEN, 0, 0, 0, 1.1, 0.102, 22);
    const positions = new THREE.BufferAttribute(new Float32Array(TRAIL_SEGMENTS * 18), 3);
    positions.setUsage(THREE.DynamicDrawUsage);
    const geometry = own(new THREE.BufferGeometry());
    geometry.setAttribute('position', positions);
    geometry.setDrawRange(0, 0);
    const trail = mesh(group, 'Supplied position trail', geometry, material(GREEN, { side: THREE.DoubleSide }), 15);
    trail.frustumCulled = false;
    trail.visible = false;
    return { root, body, frame, badge, tint, bodyMap, trail, positions, lastLabel: '', poseTick: -1, pose: 0 };
  });

  function trailHeight(z) {
    // Project onto the aisle, stairs and pavement of the door stamping.
    return 0.045 + 0.70 * (1 - THREE.MathUtils.smoothstep(z, near, far + 0.21));
  }
  function updateTrail(slot, points) {
    const n = points?.length ?? 0;
    const segments = Math.min(TRAIL_SEGMENTS, n - 1);
    let vertex = 0;
    for (let i = 0; i < segments; i++) {
      const a = points[Math.round(i * (n - 1) / segments)];
      const b = points[Math.round((i + 1) * (n - 1) / segments)];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      if (length < 0.00001) continue;
      const nx = -dz * 0.010 / length;
      const nz = dx * 0.010 / length;
      const ay = trailHeight(a.z);
      const by = trailHeight(b.z);
      const p = slot.positions;
      p.setXYZ(vertex++, a.x + nx, ay, a.z + nz);
      p.setXYZ(vertex++, a.x - nx, ay, a.z - nz);
      p.setXYZ(vertex++, b.x + nx, by, b.z + nz);
      p.setXYZ(vertex++, b.x + nx, by, b.z + nz);
      p.setXYZ(vertex++, a.x - nx, ay, a.z - nz);
      p.setXYZ(vertex++, b.x - nx, by, b.z - nz);
    }
    slot.trail.geometry.setDrawRange(0, vertex);
    slot.trail.visible = vertex > 0;
    if (vertex > 0) slot.positions.needsUpdate = true;
  }

  function renderFrame({ actors = [], density = false, baseline = false, poseTick = 0 } = {}) {
    heat.visible = heatKey.visible = Boolean(density);
    heatMaterial.uniforms.count.value = Math.min(actors.length, slots.length);
    slots.forEach((slot, index) => {
      const actor = actors[index];
      slot.root.visible = Boolean(actor);
      if (!actor) {
        slot.trail.visible = false;
        return;
      }
      const { id, x, z, scale = 1, floorY = trailHeight(z), status = 'observed', trail } = actor;
      centers[index].set(x, z);
      const variant = actor.scarf ? 2 : scale < 0.87 ? 1 : index % 2 ? 3 : 0;
      if (poseTick !== slot.poseTick || slot.actorId !== id) {
        slot.pose = THREE.MathUtils.euclideanModulo(Math.floor((z * 12 + x * 6)) + index, 3);
        slot.poseTick = poseTick;
        if (slot.actorId !== id) slot.body.rotation.y = 0;
        slot.actorId = id;
        if (trail?.length > 1) {
          const end = trail[trail.length - 1];
          const start = trail[Math.max(0, trail.length - 4)];
          const dx = end.x - start.x;
          const dz = end.z - start.z;
          if (Math.hypot(dx, dz) > 0.002) slot.body.rotation.y = Math.atan2(-dx, -dz);
        }
      }
      slot.bodyMap.offset.set(slot.pose / 3, (3 - variant) / 4);
      slot.body.position.set(x, floorY + 0.075 * scale, z);
      slot.body.scale.set(0.36 * scale, 1, 0.36 * scale);

      const lost = status === 'missing' || (baseline && status === 'coasting');
      const color = lost ? RED : status === 'coasting' ? AMBER : GREEN;
      const last = lost ? actor.lastSeen ?? trail?.at(-1) : null;
      const px = last?.x ?? x;
      const pz = last?.z ?? z;
      const py = last ? trailHeight(pz) : slot.body.position.y;
      slot.frame.visible = !lost;
      slot.frame.position.set(px, py, pz);
      slot.frame.scale.setScalar(scale);
      slot.tint.color.set(color);
      slot.trail.material.color.set(color);
      updateTrail(slot, trail);

      const suffix = lost ? ' LOST' : status === 'coasting' ? ' COAST' : status === 'counted' ? ' ✓' : '';
      const value = String(id) + suffix;
      if (slot.lastLabel !== value || slot.lastColor !== color) {
        slot.badge.scale.x = slot.badge.scale.z * letter(slot.badge.material.map, value, color, true);
        slot.lastLabel = value;
        slot.lastColor = color;
      }
      const side = index % 2 ? 1 : -1;
      slot.badge.position.set(px + side * (slot.badge.scale.x * 0.5 - 0.09 * scale), py, pz + side * (0.14 * scale + 0.06));
    });
  }
  function dispose() {
    group.removeFromParent();
    group.clear();
    for (const resource of resources) resource.dispose();
    resources.clear();
  }
  return { group, renderFrame, dispose };
}
