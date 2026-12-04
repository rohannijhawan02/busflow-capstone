import * as THREE from 'three';
import { createPaperCutout } from '../engine/paperCutout.js';
import { createBoilingCrayonMaterial } from '../engine/shaders.js';
import { createCanvasTexture } from '../engine/textures.js';

export const LANE_TARGETS = [
  [-3.75, 0.85, -1.65],
  [-1.30, 0.85, -2.25],
  [1.00, 0.85, -2.85],
];

const LANES = [
  { accent: '#E63946', title: 'LANE 1 · BLIND SENSORS', lines: ['IR Beams · Cloud Video', '· Person YOLO'] },
  { accent: '#D97706', title: 'LANE 2 · GENERIC ETA', lines: ['Car APIs · Cold-Start LSTM', '· Nearest Pin'] },
  { accent: '#00B4D8', title: 'LANE 3 · APP SILOS', lines: ['25% vs 25/50', '· Stale Clock Blindness'] },
];

const INK = '#24333A';
const CREAM = '#FFF6DF';
const ROAD_WIDTH = 16;
const ROAD_DEPTH = 7.5;
const ROAD_Z = -0.6;

function drawRoad(ctx, w, h, rc) {
  ctx.fillStyle = '#465259';
  ctx.fillRect(0, 0, w, h);
  rc.rectangle(-4, -4, w + 8, h + 8, {
    seed: 67, fill: '#515D62', fillStyle: 'hachure', hachureGap: 9,
    fillWeight: 1.5, roughness: 1.8, stroke: 'none',
  });

  // Canvas top is the far edge (-Z) after the ground plane rotates onto XZ.
  LANE_TARGETS.forEach(([x, , z], i) => {
    const endX = (x / ROAD_WIDTH + 0.5) * w;
    const endY = ((z - ROAD_Z) / ROAD_DEPTH + 0.5) * h;
    const startX = (0.42 + (i - 1) * 0.023) * w;
    ctx.beginPath();
    ctx.moveTo(startX, h);
    ctx.bezierCurveTo(startX, h * 0.70, endX, h * 0.58, endX, endY);
    ctx.setLineDash([24, 17]);
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = LANES[i].accent;
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = CREAM;
    ctx.stroke();
  });
}

function drawStop(ctx, w, h) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 68px system-ui';
  ctx.fillText('STOP', w / 2, h * 0.31);
  ctx.fillStyle = '#F4C430';
  ctx.font = 'bold 184px system-ui';
  ctx.fillText('02', w / 2, h * 0.82);
}

function drawStripe(ctx, w, h, accent) {
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = accent;
  for (let x = -h; x < w; x += 108) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 53, h);
    ctx.lineTo(x + 53 + h, 0);
    ctx.lineTo(x + h, 0);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = INK;
  for (const x of [w * 0.12, w * 0.88]) {
    ctx.beginPath();
    ctx.arc(x, h / 2, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlacard(ctx, w, h, { accent, title, lines }) {
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, h * 0.40);
  ctx.fillStyle = accent;
  ctx.fillRect(0, h * 0.40, w, 8);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 61px system-ui';
  ctx.fillText(title, w / 2, h * 0.20, w - 36);
  ctx.fillStyle = INK;
  ctx.font = '600 52px system-ui';
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * (0.60 + i * 0.24), w - 40));
}

export function createSlide06Barricades({ maxAnisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'slide06Barricades';
  const options = { anisotropy: maxAnisotropy };
  const resources = [];
  const cutouts = [];
  const hitboxes = [];
  function own(resource) {
    resources.push(resource);
    return resource;
  }
  function paper(draw, width, height, canvasW, canvasH) {
    const cutout = createPaperCutout(draw, width, height, { ...options, canvasW, canvasH });
    cutouts.push(cutout);
    return cutout;
  }

  const roadTexture = own(createCanvasTexture(1536, 720, drawRoad, options).texture);
  const asphalt = own(createBoilingCrayonMaterial({ map: roadTexture, uvJitter: 0.0009 }));
  const road = new THREE.Mesh(own(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_DEPTH)), asphalt);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, ROAD_Z);
  group.add(road);

  const stop = paper(drawStop, 1.2, 1.35, 384, 432);
  stop.group.position.set(-5.3, 0.05, -0.6);
  group.add(stop.group);

  const legGeometry = own(new THREE.BoxGeometry(0.14, 1.25, 0.11));
  const kraft = own(new THREE.MeshBasicMaterial({ color: '#C8A377', toneMapped: false }));
  const hitGeometry = own(new THREE.BoxGeometry(2.15, 2.15, 0.9));
  const hitMaterial = own(new THREE.MeshBasicMaterial({ visible: false }));
  const haloGeometry = own(new THREE.PlaneGeometry(2.85, 1.55));
  const haloTexture = own(createCanvasTexture(256, 256, (ctx, w, h) => {
    const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    glow.addColorStop(0, 'rgba(255,255,255,0.12)');
    glow.addColorStop(0.68, 'rgba(255,255,255,0.25)');
    glow.addColorStop(0.78, 'rgba(255,255,255,0.95)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }, options).texture);

  const barricades = LANES.map((lane, i) => {
    const [x, , z] = LANE_TARGETS[i];
    const frame = new THREE.Group();
    frame.position.set(x, 0.025, z);
    frame.rotation.y = 0.08;
    group.add(frame);
    for (const legX of [-0.78, 0.78]) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(legGeometry, kraft);
        leg.position.set(legX, 0.60, side * 0.16);
        leg.rotation.x = -side * 0.27;
        frame.add(leg);
      }
    }
    const plank = paper((ctx, w, h) => drawStripe(ctx, w, h, lane.accent), 2.05, 0.48, 656, 154);
    // Paper groups pivot at the bottom. Center the stripe at the hinge bolts.
    plank.group.position.set(0, 0.78 - 0.48 / 2, 0.22);
    frame.add(plank.group);
    const placard = paper((ctx, w, h) => drawPlacard(ctx, w, h, lane), 2.10, 0.92, 840, 368);
    placard.group.position.set(0, 1.15, 0.03);
    frame.add(placard.group);

    const hitbox = new THREE.Mesh(hitGeometry, hitMaterial);
    hitbox.position.y = 1.075;
    hitbox.userData.laneIndex = i;
    frame.add(hitbox);
    hitboxes.push(hitbox);

    const haloMaterial = own(new THREE.MeshBasicMaterial({
      map: haloTexture, color: lane.accent, toneMapped: false, transparent: true, depthWrite: false,
    }));
    const halo = new THREE.Mesh(haloGeometry, haloMaterial);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(x, 0.035, z);
    group.add(halo);
    return { frame, placard, halo };
  });

  let activeLane = -1;
  let popAge = 0;
  let disposed = false;
  const foldStart = new Float32Array(barricades.length);

  function setActiveLane(idx) {
    if (Number.isInteger(idx) && idx >= -1 && idx < barricades.length) activeLane = idx;
  }
  function popIn(dt) {
    popAge += Math.max(0, dt);
    barricades.forEach(({ frame }, i) => {
      const raised = THREE.MathUtils.smoothstep(popAge - i * 0.12, 0, 0.56);
      frame.rotation.x = (raised - 1) * Math.PI / 2;
    });
  }
  function fold(progress) {
    barricades.forEach(({ frame }, index) => {
      const settled = THREE.MathUtils.smoothstep(progress - index * 0.09, 0, 0.8);
      frame.rotation.x = THREE.MathUtils.lerp(foldStart[index], -Math.PI / 2, settled);
    });
  }
  function beginFold() {
    barricades.forEach(({ frame }, index) => { foldStart[index] = frame.rotation.x; });
  }
  function update(dt, elapsed, boilTime = elapsed) {
    asphalt.uniforms.uTime.value = boilTime % 3600;
    barricades.forEach(({ frame, placard, halo }, i) => {
      const angle = placard.springTo(i === activeLane ? -0.15 : 0, dt);
      frame.scale.setScalar(1 - 0.8 * angle);
      const intensity = THREE.MathUtils.clamp(-angle / 0.15, 0, 1);
      halo.visible = intensity > 0.001;
      halo.material.opacity = intensity * (0.58 + 0.06 * Math.sin(elapsed * 3));
    });
  }
  function reset() {
    activeLane = -1;
    popAge = 0;
    popIn(0);
    asphalt.uniforms.uTime.value = 0;
    for (const { frame, placard, halo } of barricades) {
      frame.scale.setScalar(1);
      placard.setHingeAngle(0);
      halo.visible = false;
      halo.material.opacity = 0;
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    cutouts.forEach(cutout => cutout.dispose());
    resources.forEach(resource => resource.dispose());
    hitboxes.length = 0;
    group.clear();
  }
  reset();
  return { group, hitboxes, LANE_TARGETS, setActiveLane, popIn, beginFold, fold, update, reset, dispose };
}
