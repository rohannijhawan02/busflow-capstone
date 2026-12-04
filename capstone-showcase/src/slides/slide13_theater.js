import * as THREE from 'three';
import { createCanvasTexture } from '../engine/textures.js';

const INK = '#333b39';
const PAPER = '#fff0cb';
const COUNT = '#008698';
const ALERT = '#cb4835';
const ROLES = ['Passenger', 'Driver', 'Authority'];
const WING_X = [-4.05, 0, 4.05];
const HINGE_Z = -1.15;
const SMOOTH = THREE.MathUtils.smootherstep;

// Each puppet is a single die-cut print, jointed at the feet. All ink is static.
function drawPuppet(ctx, w, h, rc, role) {
  ctx.scale(w / 106, h / 160);
  const ink = { seed: 32 + role, stroke: INK, strokeWidth: 2.1, roughness: .65, fillStyle: 'solid' };
  const piece = (points, fill) => rc.polygon(points, { ...ink, fill });
  const skin = ['#bc8058', '#996447', '#d69b74'][role];
  const coat = ['#d98a52', '#588988', '#697a9c'][role];
  piece([[32,92],[62,94],[66,144],[55,145],[46,116],[38,145],[26,145]], '#49565b');
  piece([[27,140],[39,142],[39,151],[17,151],[18,147]], INK);
  piece([[53,142],[65,140],[76,148],[74,151],[53,151]], INK);
  piece([[34,55],[50,51],[62,57],[68,102],[29,104],[26,75]], coat);
  rc.ellipse(46, 36, 33, 40, { ...ink, fill: skin });
  piece([[29,39],[25,28],[30,16],[43,12],[58,17],[61,26],[46,24],[37,27],[35,37]], '#4e443d');
  rc.line(52, 34, 54, 34, { ...ink, strokeWidth: 3 });
  rc.line(52, 45, 57, 43, { ...ink, strokeWidth: 1.3 });
  if (role === 0) {
    piece([[28,53],[50,49],[55,54],[41,61],[40,83],[30,86],[35,62]], '#f5c85d');
    piece([[51,73],[71,69],[73,85],[54,89]], '#fff1cc');
    piece([[33,68],[40,65],[46,77],[56,73],[61,80],[43,88]], coat);
    rc.line(56, 78, 66, 75, { ...ink, stroke: COUNT, strokeWidth: 2 });
    piece([[26,77],[35,81],[33,109],[15,107],[17,85]], '#a96146');
  } else if (role === 1) {
    piece([[26,25],[28,15],[40,11],[56,14],[60,21],[72,24],[60,28],[45,24]], '#405e66');
    piece([[37,54],[46,57],[52,52],[49,65],[44,68]], PAPER);
    rc.rectangle(52, 65, 7, 5, { ...ink, fill: '#efc661', strokeWidth: 1 });
    rc.ellipse(73, 83, 26, 32, { ...ink, strokeWidth: 4 });
    piece([[35,71],[43,67],[51,80],[65,75],[68,81],[49,90]], coat);
  } else {
    rc.arc(44, 35, 42, 42, Math.PI, 2 * Math.PI, false, { ...ink, strokeWidth: 3 });
    rc.rectangle(27, 31, 7, 13, { ...ink, fill: INK });
    rc.linearPath([[31,44],[37,48],[47,47]], ink);
    piece([[59,66],[77,66],[73,91],[55,92]], '#f6d99c');
    rc.line(64, 72, 72, 72, ink);
    rc.line(63, 78, 70, 78, ink);
    piece([[34,70],[41,66],[48,80],[58,76],[61,82],[44,90]], coat);
  }
}

// Scenery on the three lower leaves stays below the rotating evidence boards.
function drawScenery(ctx, w, h, rc, role) {
  ctx.scale(w / 420, h / 192);
  const stroke = { seed: 16 + role, stroke: INK, strokeWidth: 2, roughness: .7, fillStyle: 'solid' };
  const part = (pts, fill) => rc.polygon(pts, { ...stroke, fill });
  const line = (a, b, c, d, color = INK) => rc.line(a, b, c, d, { ...stroke, stroke: color });
  if (role === 0) {
    // Folded shelter, bench and Stop C flag.
    for (const x of [42, 228]) part([[x,48],[x+6,48],[x+5,183],[x,183]], '#9c8b73');
    part([[28,51],[48,32],[224,30],[245,46],[239,52]], '#769491');
    part([[56,128],[156,127],[154,137],[55,139]], '#bf8959');
    line(65, 138, 63, 178); line(147, 138, 149, 177);
    line(300, 57, 300, 181);
    rc.rectangle(270, 44, 68, 32, { ...stroke, fill: PAPER });
    ctx.fillStyle = INK;
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STOP C', 304, 66);
  } else if (role === 1) {
    // A conductor's ticket rack with three punched ticket stubs.
    part([[47,143],[134,140],[138,174],[48,177]], '#a47950');
    for (let i = 0; i < 3; i++) {
      const x = 51 + i * 25;
      part([[x,119-i*2],[x+21,116-i*2],[x+22,151],[x+1,154]], ['#e9ae69', PAPER, '#8fb9ac'][i]);
      line(x+5, 127, x+15, 126); line(x+5, 133, x+13, 132);
    }
  } else {
    // A fleet map pinned above the operator's desk.
    part([[177,37],[358,32],[361,123],[178,128]], '#d9ccb0');
    part([[183,41],[351,39],[354,118],[185,121]], '#e9ead7');
    rc.linearPath([[192,107],[235,79],[262,83],[289,58],[338,52]], { ...stroke, stroke: COUNT, strokeWidth: 4 });
    for (const [x,y] of [[201,101],[235,79],[289,58],[329,54]]) {
      rc.circle(x, y, 7, { ...stroke, fill: PAPER, strokeWidth: 1.2 });
    }
    part([[195,139],[380,137],[377,146],[195,149]], '#b6825a');
    line(208, 150, 205, 184); line(366, 149, 368, 184);
  }
}

export function createSlide13Theater({ maxAnisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'slide13PaperTheater';
  const owned = new Set();
  const own = resource => { owned.add(resource); return resource; };
  const swatches = new Map();
  const cube = own(new THREE.BoxGeometry());
  const plane = own(new THREE.PlaneGeometry());
  function material(color) {
    if (!swatches.has(color)) {
      swatches.set(color, own(new THREE.MeshBasicMaterial({ color, toneMapped: false })));
    }
    return swatches.get(color);
  }
  function mesh(parent, name, geometry, surface, x, y, z) {
    const object = new THREE.Mesh(geometry, surface);
    object.name = name;
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function box(parent, color, x, y, z, w, h, d) {
    const object = mesh(parent, 'paperFold', cube, material(color), x, y, z);
    object.scale.set(w, h, d);
    return object;
  }
  function print(parent, name, x, y, z, w, h, px, py, draw) {
    const map = own(createCanvasTexture(px, py, draw, { anisotropy: maxAnisotropy }).texture);
    const surface = own(new THREE.MeshBasicMaterial({
      map, alphaTest: .45, side: THREE.DoubleSide, toneMapped: false,
    }));
    const object = mesh(parent, name, plane, surface, x, y, z);
    object.scale.set(w, h, 1);
    return object;
  }

  const road = print(group, 'StopCStreet', 0, .003, .18, 12.52, 2.45, 1536, 300, (ctx, w, h, rc) => {
    const pencil = { seed: 24, stroke: '#676660', strokeWidth: 2, roughness: 1, fillStyle: 'solid' };
    rc.polygon([[14,18],[359,10],[822,15],[w-18,8],[w-6,80],[w-17,198],[w-9,h-16],
      [1132,h-10],[694,h-15],[356,h-6],[9,h-15],[21,214],[7,99]], { ...pencil, fill: '#777770' });
    for (let n = 0; n < 260; n++) {
      const x = 25 + (n * 277) % (w - 55), y = 24 + (n * 59) % (h - 48);
      ctx.fillStyle = n % 3 ? '#848179' : '#686965';
      ctx.fillRect(x, y, 5 + n % 11, 1.6);
    }
    for (let x = 45; x < w - 65; x += 115) {
      rc.line(x, h * .68, x + 56, h * .68 - 1, { ...pencil, stroke: '#f3d492', strokeWidth: 6 });
    }
  });
  road.rotation.x = -Math.PI / 2;

  const wingMounts = [];
  const wings = WING_X.map((x, i) => {
    const wing = new THREE.Group();
    wing.name = ROLES[i] + 'Leaf';
    wing.position.set(x, .04, HINGE_Z);
    wing.rotation.order = 'YXZ';
    group.add(wing);
    const mount = new THREE.Group();
    mount.name = ROLES[i] + 'BoardHinge';
    mount.position.y = 2.36;
    wing.add(mount);
    wingMounts.push(mount);

    // The bottom hinge rises from three shallow pleats in the street paper.
    for (let j = 0; j < 3; j++) {
      const pleat = box(group, ['#d7bc91','#e7cda1','#d9be94'][j], x,
        .054, HINGE_Z - j * .40, 3.91, .043, .407);
      pleat.rotation.x = (j % 2 ? -1 : 1) * .13;
    }
    for (const side of [-1, 1]) {
      const support = box(wing, '#bb9d74', 1.68 * side, 1.15, -.05, .071, 2.30, .09);
      support.rotation.z = side * -.035;
    }
    box(wing, '#a8825c', 0, 2.275, -.035, 3.56, .105, .12);
    const trim = box(wing, '#507976', 0, 2.32, .032, 3.55, .024, .025);
    const scenery = (ctx, w, h, rc) => drawScenery(ctx, w, h, rc, i);
    print(wing, ROLES[i] + 'Scenery', 0, .81, -.11, 3.70, 1.64, 672, 308, scenery);
    const puppet = new THREE.Group();
    puppet.position.set([.22, -1.84, .04][i], .05, .07);
    wing.add(puppet);
    print(puppet, ROLES[i] + 'Puppet', 0, .66, 0, .89, 1.34, 170, 256,
      (ctx, w, h, rc) => drawPuppet(ctx, w, h, rc, i));
    return { wing, trim, puppet };
  });

  // V-fold gussets connect the bases and collapse to a narrow strip on exit.
  const gussets = [-1, 1].map(side => {
    const gusset = new THREE.Group();
    gusset.position.set(side * 2.06, .06, -1.49);
    group.add(gusset);
    for (let j = 0; j < 4; j++) {
      const pleat = box(gusset, j % 2 ? '#b59b78' : '#d9bd94', side * (j - 1.5) * .19,
        .22, .12 - j * .09, .26, .44, .035);
      pleat.rotation.y = side * (j % 2 ? -.30 : .87);
    }
    return gusset;
  });

  // Report §4.3 and DriverDashboard, PassengerTracking and AuthorityDashboard.
  // Count POST → core → bus:update listeners. The separate Driver emergency
  // POST reaches Authority's alert:emergency listener. Timing is illustrative.
  const signals = new THREE.Group();
  signals.name = 'IllustratedEventRoutes';
  group.add(signals);
  const core = [-1.26, 1.84, .34];
  const ports = WING_X.map(x => [x, 2.315, HINGE_Z + .09]);
  function cord(name, color, points) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const wire = mesh(signals, name, own(new THREE.TubeGeometry(curve, 44, .022, 6, false)),
      material(color), 0, 0, 0);
    return { curve, wire };
  }
  const input = cord('DriverCountToCore', '#367f84', [ports[1], [-.29,2.05,-.76], [-.82,1.95,-.20], core]);
  const outputs = [
    cord('CoreToPassenger', '#639e9b', [core, [-2.12,1.63,.19], [-3.50,1.78,-.57], ports[0]]),
    cord('CoreToDriver', '#639e9b', [core, [-.63,1.67,.18], [.23,1.89,-.45], ports[1]]),
    cord('CoreToAuthority', '#639e9b', [core, [.03,1.53,.39], [2.87,1.66,-.23], ports[2]]),
  ];
  const emergency = cord('DriverAlertToAuthority', ALERT,
    [ports[1], [1.02,2.02,-.47], [2.83,1.95,-.50], ports[2]]);
  const socket = own(new THREE.CylinderGeometry(.085, .085, .038, 18).rotateX(Math.PI / 2));
  for (const [x,y,z] of ports) {
    mesh(signals, 'Socket', socket, material(INK), x, y, z + .009);
  }
  print(signals, 'CoreLabel', core[0], core[1] + .035, core[2] + .05, .98, .32, 256, 84,
    (ctx, w, h, rc) => {
      rc.polygon([[8,13],[w-15,6],[w-5,h-13],[15,h-6]],
        { seed: 18, stroke: INK, strokeWidth: 4, roughness: 1, fill: PAPER, fillStyle: 'solid' });
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 34px Arial, sans-serif';
      ctx.fillText('BusFlow core', w / 2, h / 2);
    });

  // A short train of solid beads carries direction even on the cream background.
  const train = 5;
  const beadShape = own(new THREE.SphereGeometry(1, 12, 8));
  const beads = own(new THREE.InstancedMesh(beadShape, material('#ffffff'), train * outputs.length));
  beads.name = 'EventPulseBeads';
  beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  beads.frustumCulled = false;
  signals.add(beads);
  const haloMap = own(createCanvasTexture(64, 64, ctx => {
    const glow = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(.43, 'rgba(255,255,255,.66)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  }).texture);
  const haloMaterial = own(new THREE.MeshBasicMaterial({
    map: haloMap, transparent: true, depthWrite: false, toneMapped: false,
  }));
  const halos = own(new THREE.InstancedMesh(plane, haloMaterial, outputs.length));
  halos.name = 'PulseHalos';
  halos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  halos.frustumCulled = false;
  signals.add(halos);
  const stamp = new THREE.Object3D();
  const hue = new THREE.Color();
  function beadTrain(curve, t, alert) {
    const spacing = .075 / curve.getLength();
    curve.getPointAt(t, stamp.position);
    stamp.scale.setScalar(.51);
    stamp.updateMatrix();
    halos.setMatrixAt(halos.count++, stamp.matrix);
    for (let j = 0; j < train; j++) {
      const distance = t - j * spacing;
      if (distance < 0) break;
      curve.getPointAt(distance, stamp.position);
      stamp.scale.setScalar(.092 - .013 * j);
      stamp.updateMatrix();
      const index = beads.count++;
      beads.setMatrixAt(index, stamp.matrix);
      hue.set(j === 0 ? (alert ? '#ffad45' : '#53ffec') : (alert ? '#e95332' : '#0794a1'));
      beads.setColorAt(index, hue);
    }
  }

  let exitStart = null;
  let exitAge = 0;
  let disposed = false;
  function update({ age = 0, elapsed = age, activeRole = -1, flip = 0, event = 'idle',
    pulse = 0, leaving = false } = {}) {
    if (disposed) return;
    if (!leaving) exitStart = null;
    if (leaving && exitStart === null) {
      exitStart = elapsed;
      exitAge = age;
    }
    const exit = leaving ? SMOOTH(elapsed - exitStart, 0, .70) : 0;
    const poseTime = Math.floor(elapsed * 8) / 8;
    for (const gusset of gussets) gusset.scale.y = .025 + .975 * SMOOTH(leaving ? exitAge : age, 0, 1.25) * (1 - exit);
    wings.forEach(({ wing, trim, puppet }, i) => {
      const delay = i * .075;
      const open = SMOOTH(leaving ? exitAge : age, delay, 1.10 + delay) * (1 - exit);
      wing.rotation.set((open - 1) * Math.PI / 2, (1 - i) * Math.PI * 22 / 180 * open, 0, 'YXZ');
      wingMounts[i].rotation.y = THREE.MathUtils.clamp(flip, 0, 1) * Math.PI;
      trim.material = material(i === activeRole ? '#e29b42' : '#507976');
      puppet.rotation.z = Math.sin(poseTime * 2.4 + i) * (i === activeRole ? .034 : .017);
    });
    signals.visible = age >= 1.10 && !leaving;
    const alert = event === 'alert';
    emergency.wire.visible = alert;
    input.wire.visible = !alert;
    for (const output of outputs) output.wire.visible = !alert;
    beads.count = 0;
    halos.count = 0;
    if (!signals.visible || event === 'idle' || pulse >= 1) return;
    const t = THREE.MathUtils.clamp(pulse, 0, 1);
    if (alert) beadTrain(emergency.curve, t, true);
    else if (t < .34) beadTrain(input.curve, t / .34, false);
    else for (const output of outputs) beadTrain(output.curve, (t - .34) / .66, false);
    beads.instanceMatrix.needsUpdate = true;
    if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
    haloMaterial.color.set(alert ? '#ff6337' : '#00dccc');
    halos.instanceMatrix.needsUpdate = true;
  }
  update();
  return {
    group, wingMounts, update,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      for (const resource of owned) resource.dispose();
      owned.clear();
    },
  };
}
