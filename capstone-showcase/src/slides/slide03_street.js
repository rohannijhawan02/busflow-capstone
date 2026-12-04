import * as THREE from 'three';
import { createPaperCutout } from '../engine/paperCutout.js';
import { createCanvasTexture, createCrayonHatchTexture } from '../engine/textures.js';

const INK = '#3c302a';
const CREAM = '#fff0ca';
const KRAFT = '#cfaa79';
const AMBER = '#e7a438';
const RED = '#E63946';
const clamp01 = value => THREE.MathUtils.clamp(value, 0, 1);
const wrap = value => value - Math.floor(value);

function pencil(fill, seed = 1, strokeWidth = 1.7) {
  return { fill, seed, stroke: INK, fillStyle: 'solid', strokeWidth, roughness: 1.15 };
}

function lettering(ctx, words, x, y, size, color, maxWidth) {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(words, x, y, maxWidth);
}

// Each miniature has three pre-drawn impressions. The transparent space is
// part of the stamp, so the platform shows between legs and under the scarves.
const QUEUE = [
  { role: 'student', x: -4.20, z: -1.30, height: 1.28, coat: '#cf943b', skin: '#ad754d' },
  { role: 'officeWorker', x: -3.55, z: -1.43, height: 1.42, coat: '#efe0ba', skin: '#9d6142' },
  { role: 'redDupatta', x: -2.95, z: -1.22, height: 1.36, coat: '#d89755', skin: '#bc8258' },
  { role: 'parentAndChild', x: -2.13, z: -1.37, height: 1.38, coat: '#987149', skin: '#b37b50' },
  { role: 'shopper', x: -1.34, z: -1.16, height: 1.27, coat: '#a95742', skin: '#8e583d' },
  { role: 'elder', x: -0.74, z: -1.45, height: 1.22, coat: '#ccaf79', skin: '#c08c63' },
  { role: 'mechanic', x: -0.17, z: -1.27, height: 1.39, coat: '#8a7956', skin: '#986449' },
];

function drawCommuter(ctx, rc, { role, coat, skin }, seed) {
  const family = role === 'parentAndChild';
  const mark = color => pencil(color, ++seed);
  const line = (points, color, width) => rc.linearPath(points, {
    stroke: color, strokeWidth: width, roughness: 0.75, seed: ++seed,
  });
  const dress = role === 'redDupatta' || role === 'shopper';
  const hair = role === 'elder' ? '#aa9984' : INK;

  rc.polygon([[28,96],[67,94],[63,163],[51,164],[47,118],[39,164],[26,164]], mark('#635348'));
  rc.ellipse(31,166,21,7,mark(INK));
  rc.ellipse(59,166,22,7,mark(INK));
  rc.rectangle(40,38,13,19,mark(skin));
  if (role === 'student') rc.ellipse(24,77,27,49,mark('#aa513b'));
  if (dress) rc.polygon([[31,54],[57,52],[70,139],[21,138]],mark(coat));
  else rc.polygon([[30,54],[42,50],[55,51],[66,58],[65,103],[26,105]],mark(coat));
  // Short broken pencil marks follow the folds.
  line([[31,96],[37,82],[36,76]], '#805b41', 1.2);
  line([[56,75],[55,90],[59,98]], '#805b41', 1);
  line([[32,60],[25,83],[32,97]], coat, 8);
  rc.ellipse(32,98,8,10,mark(skin));
  const hand = family ? [80,107] : [68,91];
  line([[60,59],[64,80],hand], INK, 8);
  line([[60,59],[64,80],hand], coat, 5.5);
  rc.ellipse(...hand,8,9,mark(skin));
  rc.ellipse(47,30,30,36,mark(skin));
  rc.polygon([[31,29],[32,17],[40,10],[56,12],[64,23],[49,20],[38,26],[35,34]],mark(hair));
  line([[53,30],[56,30]], INK, 1.8);
  line([[55,36],[51,37]], INK, 1.1);

  if (role === 'student') {
    line([[33,55],[43,71],[35,88]], '#814932', 4);
    rc.rectangle(29,90,20,15,mark('#f2c75c'));
  } else if (role === 'officeWorker') {
    rc.polygon([[42,52],[52,54],[48,77],[44,73]],mark('#9e503b'));
    rc.rectangle(63,96,9,8,mark(KRAFT));
    rc.rectangle(58,102,22,19,mark('#79563c'));
  } else if (role === 'redDupatta') {
    // Bring the two scarf ends over the shoulders, leaving the face framed.
    rc.polygon([[29,34],[31,16],[40,8],[53,8],[66,22],[65,53],[76,79],[62,71],[54,49],[58,40],[60,25],[50,18],[42,19],[36,28],[36,41],[47,45],[34,52],[24,82],[15,77],[24,50]],mark(RED));
    line([[24,70],[32,49],[46,42],[56,46],[61,54]], '#f9ad75', 1.7);
    line([[20,76],[28,51],[35,45]], '#aa3b42', 1.3);
  } else if (family) {
    rc.polygon([[97,135],[119,134],[117,163],[110,164],[107,146],[103,164],[95,163]],mark('#775c49'));
    rc.ellipse(99,166,12,6,mark(INK));
    rc.ellipse(115,166,13,6,mark(INK));
    rc.polygon([[97,105],[113,104],[122,135],[92,137]],mark(AMBER));
    line([[99,109],[91,115],[81,107]], skin, 5);
    line([[115,109],[122,118],[121,125]], skin, 5);
    rc.ellipse(106,95,21,23,mark(skin));
    rc.polygon([[94,95],[96,86],[104,81],[115,85],[118,92],[108,90],[101,93]],mark(INK));
    line([[111,95],[113,95]], INK, 1.3);
  } else if (role === 'shopper') {
    line([[27,96],[23,109],[34,109],[31,97]], INK, 1.7);
    rc.polygon([[20,108],[36,108],[40,129],[18,130]],mark('#ddac5d'));
  } else if (role === 'elder') {
    line([[67,92],[72,91],[74,97],[71,166]], '#885d37', 3.8);
    line([[44,29],[60,28]], INK, 1.5);
  } else {
    rc.polygon([[31,23],[34,13],[53,12],[60,18],[71,21],[64,25]],mark('#8f5f3e'));
    rc.rectangle(49,65,11,9,mark(coat));
  }
}

function drawTree(ctx, w, h, rc) {
  ctx.scale(w / 220, h / 260);
  rc.polygon([[90,255],[101,135],[66,93],[77,90],[107,119],[128,72],[138,80],[117,145],[113,254]],pencil('#9b7146', 12));
  for (const [i,[x,y,rx,ry]] of [[53,107,81,76],[73,70,93,86],[126,53,99,84],[162,88,91,83],[136,119,103,65],[86,122,78,57]].entries()) {
    rc.ellipse(x,y,rx,ry,pencil(i % 2 ? '#96854c' : '#ac9954', 30 + i));
    rc.ellipse(x,y,rx - 7,ry - 6,{ seed: 50 + i, fill: '#72683e', stroke: 'none', hachureGap: 6, fillWeight: 1.15 });
  }
  for (const [x,y] of [[51,134],[90,112],[139,125],[168,103],[111,79],[67,85]]) {
    rc.line(x,y-7,x+2,y,pencil(INK, x, 1));
    rc.ellipse(x,y+4,7,11,pencil(AMBER, x));
  }
}

function drawDepot(ctx, w, h, rc) {
  ctx.scale(w / 360, h / 140);
  rc.polygon([[5,136],[5,62],[64,32],[111,57],[166,22],[218,53],[276,20],[352,55],[354,136]],pencil('#c5a170', 55, 3));
  for (let i = 0; i < 4; i++) {
    rc.rectangle(21+i*83,84,63,50,pencil('#9d805d', i + 4));
    for (let j = 0; j < 4; j++) rc.line(24+i*83,90+j*10,80+i*83,90+j*10,pencil(INK, i+j, 0.9));
  }
  rc.rectangle(222,46,111,28,pencil('#e0c79d', 24));
  lettering(ctx,'DEPOT',277,61,22,INK,95);
}

function createCorridor(parent, box, disc, sign) {
  const corridor = new THREE.Group();
  corridor.name = 'bunchingCorridor';
  corridor.position.set(-2.95, 0.35, -7.2);
  parent.add(corridor);
  box(corridor, '#766454', 0, 0.02, 0, 8.8, 0.04, 0.94);
  const warm = ['#d85c46', '#de9146', '#edba65'];
  const buses = warm.map((hue, i) => {
    const bus = new THREE.Group();
    bus.name = 'corridorBus' + (i + 1);
    corridor.add(bus);
    const body = box(bus, hue, 0, 0.27, 0, 0.84, 0.34, 0.36);
    // Each body's tint can change independently of the shared crayon paper.
    body.material = body.material.clone();
    box(bus, CREAM, 0, 0.45, 0, 0.80, 0.055, 0.35);
    for (const x of [-0.13, 0.05, 0.24]) box(bus, INK, x, 0.32, 0.188, 0.14, 0.12, 0.015);
    sign(bus, String(i + 1), -0.30, 0.30, 0.20, 0.16, 0.18);
    for (const x of [-0.25, 0.25]) {
      disc(bus, INK, x, 0.14, 0.14, 0.105, 0.12);
      disc(bus, KRAFT, x, 0.14, 0.208, 0.045, 0.022);
    }
    return { bus, body };
  });

  // Keep ordered, unwrapped distances for interactions across the loop seam.
  // #2 has a short dwell and catches #1. The trailing service runs at
  // the lead service's pace, just over half a circuit behind it.
  const u = [0, 0, 0];
  const cruise = 0.095, buffer = 0.055;
  let rtci = false;
  function place() {
    buses.forEach(({ bus }, i) => { bus.position.x = -4.0 + 8.0 * wrap(u[i]); });
  }
  function setRTCI(enabled) {
    rtci = Boolean(enabled);
    const colors = rtci ? ['#47bdca', '#72b887', '#47bdca'] : warm;
    buses.forEach(({ body }, i) => body.material.color.set(colors[i]));
  }
  function reset() {
    u[0] = 0.49;
    u[1] = 0.34;
    u[2] = u[0] - 0.53;
    setRTCI(false);
    place();
  }
  function update(dt, rush) {
    const steps = Math.ceil(dt * 30);
    for (let i = 0; i < steps; i++) {
      const step = dt / steps;
      if (rtci) {
        // Hold the follower and let the leader pull away. Bound the speeds
        // so a mode change can never make a moving bus reverse.
        const speed1 = THREE.MathUtils.clamp(cruise + (1/3 - (u[0] - u[1])) * 0.9, 0.012, 0.26);
        const speed3 = THREE.MathUtils.clamp(cruise + (u[1] - u[2] - 1/3) * 0.9, 0.012, 0.26);
        u[0] += speed1 * step;
        u[1] += cruise * step;
        u[2] += speed3 * step;
      } else {
        const previousLead = u[0];
        const phase = wrap(previousLead);
        const dwell = phase >= 0.46 && phase < 0.68;
        const leadTravel = cruise * (dwell ? 1 - 0.8 * rush : 1) * step;
        u[0] += leadTravel;
        u[1] = Math.min(u[1] + cruise * step, u[0] - buffer);
        // Preserve the third service's departure slot after mode changes.
        const catchup = THREE.MathUtils.clamp((previousLead - u[2] - 0.53) * 0.4, -0.015, 0.025);
        u[2] = Math.min(u[2] + Math.max(0, leadTravel + catchup * step), u[1] - buffer);
      }
    }
    place();
  }
  reset();
  return {
    setRTCI, update, reset,
    get u1() { return wrap(u[0]); },
    get u2() { return wrap(u[1]); },
    get u3() { return wrap(u[2]); },
  };
}

export function createSlide03Street({ maxAnisotropy = 4, busRig = null } = {}) {
  const group = new THREE.Group();
  group.name = 'slide03Street';
  const cutouts = [], hinges = [], resources = new Set();
  const materials = new Map();
  const cube = new THREE.BoxGeometry();
  const coin = new THREE.CylinderGeometry(1, 1, 1, 28).rotateX(Math.PI / 2);
  const hatch = createCrayonHatchTexture('#fff6df', '#71543e');
  hatch.anisotropy = maxAnisotropy;
  resources.add(hatch);
  function piece(parent, geometry, color, x, y, z, w, h, d) {
    if (!materials.has(color)) {
      const material = new THREE.MeshBasicMaterial({ color, map: hatch, toneMapped: false });
      resources.add(material);
      materials.set(color, material);
    }
    const mesh = new THREE.Mesh(geometry, materials.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  const box = (parent, color, ...dimensions) => piece(parent, cube, color, ...dimensions);
  const disc = (parent, color, x, y, z, radius, depth) =>
    piece(parent, coin, color, x, y, z, radius, radius, depth);
  function sign(parent, words, x, y, z, w, h) {
    const { texture } = createCanvasTexture(256, 128, (ctx, cw, ch, rc) => {
      ctx.fillStyle = CREAM;
      ctx.fillRect(0, 0, cw, ch);
      rc.rectangle(5,5,cw-10,ch-10,pencil(CREAM, 17, 4));
      lettering(ctx, words, cw/2, ch/2 + 2, 90, INK, cw - 32);
    }, { anisotropy: maxAnisotropy });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    plate.position.set(x, y, z);
    parent.add(plate);
    resources.add(texture);
    resources.add(plate.geometry);
    resources.add(plate.material);
  }
  function cutout(name, parent, x, y, z, w, h, canvasW, canvasH, art, silhouette = false) {
    const card = createPaperCutout(art, w, h, {
      canvasW, canvasH, anisotropy: maxAnisotropy, thickness: 0.03,
    });
    card.group.name = name;
    card.group.position.set(x, y, z);
    parent.add(card.group);
    if (silhouette) {
      const [edge,,,,front,back] = card.mesh.material;
      edge.visible = false;
      front.alphaTest = back.alphaTest = 0.45;
      back.map = card.frontTexture;
      // Match the reverse silhouette when the folded card shows its underside.
      const { uv, normal } = card.mesh.geometry.attributes;
      for (let i = 0; i < uv.count; i++) {
        if (normal.getZ(i) < 0) uv.setX(i, 1 - uv.getX(i));
      }
    }
    cutouts.push(card);
    return card;
  }
  const hinged = (card, delay) => { hinges.push({ card, delay }); return card.group; };

  const { texture: asphalt } = createCanvasTexture(256, 256, (ctx, w, h, rc) => {
    ctx.fillStyle = '#4b433e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 570; i++) {
      const x = (i * 47 + (i % 7) * 21) % w, y = (i * 97 + i % 31) % h;
      ctx.fillStyle = i % 3 ? '#554c44' : '#63564a';
      ctx.fillRect(x, y, 3 + i % 13, 1);
    }
    rc.polygon([[30,123],[169,121],[168,128],[29,130]],pencil('#debd74', 19, 1));
    for (const y of [8,246]) rc.line(-2,y,w+2,y-1,{ stroke: KRAFT, strokeWidth: 2, seed: y });
  }, { anisotropy: maxAnisotropy });
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.repeat.x = 12;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.3), new THREE.MeshBasicMaterial({ map: asphalt, toneMapped: false }));
  road.name = 'foregroundRoad';
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, 0.2);
  group.add(road);

  const shelterCard = cutout('stop01Shelter', group, -2.9, 0, -1.7, 3.28, 1.25, 640, 244, (ctx, w, h, rc) => {
    ctx.fillStyle = '#ac9880';
    ctx.fillRect(0, 0, w, h);
    for (let x = 4; x < w; x += 12) {
      rc.line(x,0,x+1,h,{ stroke: '#8c7964', strokeWidth: 2, seed: x });
      rc.line(x+4,0,x+5,h,{ stroke: '#c9b59a', strokeWidth: 2, seed: x+1 });
    }
    rc.rectangle(10,8,w-20,h-16,{ stroke: '#736252', strokeWidth: 2, seed: 51 });
  });
  shelterCard.mesh.position.set(0, 1.20, -0.19);
  const shelter = hinged(shelterCard, 0);
  for (const x of [-1.64, 1.64]) {
    box(shelter, INK, x, 1.04, -0.02, 0.085, 2.08, 0.11);
    box(shelter, '#ae926e', x, 0.055, -0.02, 0.27, 0.11, 0.27);
  }
  box(shelter, '#9a8266', 0, 2.09, -0.01, 3.72, 0.12, 0.74).rotation.x = -0.08;
  box(shelter, '#ad6247', 0, 2.04, 0.36, 3.74, 0.15, 0.05);
  for (const x of [-1.02, 1.02]) box(shelter, INK, x, 0.24, 0, 0.08, 0.48, 0.22);
  box(shelter, '#bd915e', 0, 0.48, 0.01, 2.49, 0.09, 0.38);
  sign(shelter, 'STOP 01', -0.77, 1.83, 0.052, 1.40, 0.33);

  const dial = new THREE.Group();
  dial.name = 'cardboardClock';
  dial.position.set(0.34, 1.68, 0.11);
  shelter.add(dial);
  disc(dial, INK, 0, 0, 0, 0.29, 0.07);
  disc(dial, CREAM, 0, 0, 0.041, 0.265, 0.02);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    box(dial, INK, 0.219*Math.sin(angle), 0.219*Math.cos(angle), 0.058, 0.013, i % 3 ? 0.025 : 0.045, 0.01).rotation.z = -angle;
  }
  box(dial, INK, -0.068, 0, 0.067, 0.146, 0.023, 0.013);
  const clockHand = new THREE.Group();
  clockHand.name = 'clockHand';
  dial.add(clockHand);
  box(clockHand, RED, 0, 0.087, 0.082, 0.023, 0.187, 0.012);
  disc(dial, INK, 0, 0, 0.092, 0.024, 0.014);

  hinged(cutout('utilityPole', group, -5.1, 0, -1.9, 1.31, 2.94, 156, 360, (ctx, w, h, rc) => {
    rc.polygon([[72,h-2],[61,25],[71,21],[87,h-2]],pencil('#906444', 2));
    rc.polygon([[16,48],[132,39],[133,51],[17,59]],pencil('#9f7750', 3));
    for (const x of [25,69,119]) {
      rc.rectangle(x,23,6,24,pencil(INK, x));
      rc.ellipse(x+3,27,14,12,pencil(CREAM, x));
    }
    rc.linearPath([[0,33],[12,35],[27,28],[71,27],[121,25],[155,28]],{ stroke: INK, strokeWidth: 2, seed: 31 });
  }, true), 0.08).rotation.z = 0.085;
  hinged(cutout('mangoTree', group, -6, 0, -2.4, 2.57, 3.0, 352, 416, drawTree, true), 0.12);
  hinged(cutout('depot', group, -1.6, 0.35, -7.8, 4.20, 1.64, 720, 280, drawDepot, true), 0.18);

  const commuters = QUEUE.map((person, i) => {
    const artWidth = person.role === 'parentAndChild' ? 133 : 88;
    const width = person.height * artWidth / 172;
    const card = cutout(person.role, group, person.x, 0, person.z, width, person.height,
      artWidth * 2 * 3, 344, (ctx, w, h, rc) => {
        ctx.scale(2, 2);
        for (let frame = 0; frame < 3; frame++) {
          drawCommuter(ctx, rc, person, 31 + i * 87 + frame * 37);
          ctx.translate(artWidth, 0);
        }
      }, true);
    card.frontTexture.repeat.x = 1 / 3;
    hinged(card, 0.11 + i * 0.046);
    return card;
  });
  const commuterHitbox = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ visible: false }));
  commuterHitbox.name = 'commuterHitbox';
  group.add(commuterHitbox);

  const phone = cutout('waitingPhone', group, -1.15, 2.15, -0.95, 1.72, 0.65, 570, 214, (ctx, w, h, rc) => {
    rc.path('M 35 5 L 530 7 Q 562 7 564 33 L 564 181 Q 563 206 532 208 L 33 209 Q 6 209 6 182 L 5 34 Q 5 8 35 5 Z', pencil(INK, 51, 5));
    rc.rectangle(35,18,w-86,h-36,pencil('#f4dbab', 53, 4));
    rc.line(38,24,w-57,24,{ seed: 12, stroke: AMBER, strokeWidth: 6 });
    lettering(ctx,'ETA: ??? | SEATS: --',w/2-8,h/2+4,44,'#a23e33',w-101);
    rc.line(20,78,20,134,{ seed: 8, stroke: KRAFT, strokeWidth: 4 });
    rc.circle(w-28,h/2,24,pencil(KRAFT, 64, 2));
  }, true);
  phone.group.rotation.z = -0.035;
  const warning = cutout('passByBubble', group, 0, 0, 0, 2.13, 0.69, 540, 175, (ctx, w, h, rc) => {
    rc.polygon([[12,35],[46,15],[466,9],[520,26],[529,97],[495,122],[167,127],[111,166],[121,127],[21,115]],
      { ...pencil(CREAM, 43, 7), stroke: RED });
    lettering(ctx,'NO SPACE! FULL!',w/2,69,51,'#9d3635',w-71);
  }, true).group;
  const badge = cutout('windshieldX', group, 0, 0, 0, 0.46, 0.46, 110, 110, (ctx, w, h, rc) => {
    rc.circle(55,55,97,{ ...pencil(CREAM, 15, 5), stroke: RED });
    const stroke = { stroke: RED, strokeWidth: 12, roughness: 1.4, seed: 23 };
    rc.line(33,31,78,80,stroke);
    rc.line(76,31,34,79,stroke);
  }, true).group;

  const corridorSim = createCorridor(group, box, disc, sign);
  let busBody = null;
  let rush = 0, popAge = 0, passProgress = 0, disposed = false;

  function setRushIntensity(t) {
    rush = clamp01(t);
    const count = 2 + Math.round(5 * rush);
    commuters.forEach(({ group: figure }, i) => { figure.visible = i < count; });
    const left = QUEUE[0].x - commuters[0].mesh.geometry.parameters.width/2;
    const right = QUEUE[count-1].x + commuters[count-1].mesh.geometry.parameters.width/2;
    commuterHitbox.position.set((left + right) / 2, 0.56, -1.30);
    commuterHitbox.scale.set(right - left, 1.12, 0.34);
  }
  function popIn(dt) {
    const previous = popAge;
    popAge += Math.max(0, dt);
    for (const { card, delay } of hinges) {
      if (popAge > delay) card.springTo(0, popAge - Math.max(previous, delay));
    }
  }
  function placeWarning() {
    if (!warning.visible) return;
    if (!busRig) {
      let root = group;
      while (root.parent) root = root.parent;
      busRig = root.getObjectByName('busRig') ?? null;
    }
    if (busRig) {
      // Convert both anchors from bus-local coordinates on every visible frame.
      // A turn, overload, or rescaled story point keeps the X on the windshield.
      busBody ??= busRig.getObjectByName('bodyPivot') ?? busRig;
      group.worldToLocal(busBody.localToWorld(warning.position.set(-0.30, 1.85, 0.42)));
      group.worldToLocal(busBody.localToWorld(badge.position.set(1.66, 0.98, 0.70)));
    } else {
      const x = THREE.MathUtils.lerp(-12, 12, passProgress);
      warning.position.set(x-0.30, 1.85, 0.62);
      badge.position.set(x+1.40, 0.93, 0.95);
    }
  }
  function setPassByProgress(u, showWarning = false) {
    passProgress = clamp01(u);
    warning.visible = badge.visible = Boolean(showWarning);
    placeWarning();
  }
  function update(dt, elapsed, boilTime = elapsed) {
    clockHand.rotation.z = (clockHand.rotation.z - dt * (0.60 + 8 * rush)) % (2 * Math.PI);
    const frame = Math.floor(boilTime * 8);
    commuters.forEach((card, i) => { card.frontTexture.offset.x = ((frame+i) % 3) / 3; });
    phone.group.position.y = 2.15 + 0.035 * Math.sin(elapsed * 2.7);
    corridorSim.update(dt, rush);
    placeWarning();
  }
  function reset() {
    popAge = 0;
    clockHand.rotation.z = 0;
    phone.group.position.y = 2.15;
    for (const { card } of hinges) card.setHingeAngle(-Math.PI / 2);
    commuters.forEach((card, i) => { card.frontTexture.offset.x = (i % 3) / 3; });
    setRushIntensity(0);
    setPassByProgress(0, false);
    corridorSim.reset();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    group.traverse(node => {
      if (!node.isMesh) return;
      if (node.geometry) resources.add(node.geometry);
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        if (!mat) continue;
        resources.add(mat);
        if (mat.map) resources.add(mat.map);
      }
    });
    for (const card of cutouts) card.dispose();
    for (const resource of resources) {
      if (typeof resource?.dispose === 'function') resource.dispose();
    }
    group.clear();
  }
  reset();
  return { group, commuterHitbox, corridorSim, popIn, setRushIntensity, setPassByProgress, update, reset, dispose };
}
