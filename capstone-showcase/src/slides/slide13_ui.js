import { Group, Mesh, PlaneGeometry } from 'three';
import { createStaticCanvasMaterial } from '../engine/shaders.js';
import { createCanvasTexture } from '../engine/textures.js';
import { captureImage } from '../engine/captureImages.js';

const BOARD_WIDTH = 3.45;
const BOARD_HEIGHT = 2.55;
const WIDTH = 1380;
const HEIGHT = 1020;
const PHOTO_TIMEOUT_MS = 10000;
const INITIAL_STATE = { count: 25, capacity: 50, alert: false, event: 'idle' };
const INK = '#172f38';
const MUTED = '#4d5d5e';

const ROLES = [
  {
    name: 'Passenger', title: 'Passenger tracking', color: '#006b75',
    photo: 'panel_passenger_tracking.png',
    actions: [
      ['Selected-bus refresh', 'REST poll every 5 s'],
      ['Selected-bus socket update', 'bus:update'],
    ],
    events: { idle: 'Awaiting a bus update', count: 'bus:update received', alert: 'Passenger tracking continues' },
  },
  {
    name: 'Driver', title: 'Driver dashboard', color: '#875017',
    photo: 'panel_driver_dashboard.png',
    actions: [
      ['Remove / Add one passenger (−1 / +1)', 'POST /telemetry/occupancy'],
      ['Emergency alert opens the dialer (112)', 'POST /emergency/alerts'],
    ],
    events: { idle: 'Awaiting a count or alert action', count: 'Updated bus row received', alert: 'Emergency alert submitted' },
  },
  {
    name: 'Authority', title: 'Authority fleet map', color: '#435887',
    photo: 'panel_authority_map.png',
    actions: [
      ['Fleet map refresh', 'REST + Socket.IO bus:update'],
      ['Emergency alert feed', 'Socket.IO alert:emergency'],
    ],
    events: { idle: 'Awaiting a fleet or alert event', count: 'bus:update received', alert: 'alert:emergency received' },
  },
];

function rect(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function text(ctx, value, x, y, size, {
  color = INK, weight = 600, align = 'left', family = 'system-ui, sans-serif', maxWidth = WIDTH - 112,
} = {}) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y, maxWidth);
}

function drawPaper(ctx, color) {
  rect(ctx, 0, 0, WIDTH, HEIGHT, '#d7bd91');
  rect(ctx, 13, 13, WIDTH - 26, HEIGHT - 26, '#faf2e1');
  rect(ctx, 56, 46, 94, 7, color);
}

function drawMetrics(ctx, role, state) {
  const passenger = role.name === 'Passenger';
  rect(ctx, 56, 209, 1268, 278, '#fbfcf7');
  rect(ctx, 56, 209, 10, 278, role.color);
  text(ctx, passenger ? 'Occupancy display' : 'Passenger count', 95, 267, 35, { color: MUTED });
  text(ctx, passenger ? `${state.count}%` : `${state.count} / ${state.capacity}`, 95, 373, 134, {
    color: role.color, weight: 800, maxWidth: 645,
  });
  rect(ctx, 818, 248, 2, 195, '#d5dfd9');

  if (passenger) {
    text(ctx, 'ETA', 866, 267, 35, { color: MUTED });
    text(ctx, 'N/A', 866, 373, 108, { color: role.color, weight: 800 });
    text(ctx, 'Current UI raw value · Shared count/capacity planned', 95, 455, 32, { color: MUTED });
  } else {
    const label = role.name === 'Driver' ? 'Emergency action' : 'Alert feed';
    text(ctx, label, 866, 267, 35, { color: MUTED });
    text(ctx, state.alert ? 'Alert active' : 'Ready', 866, 373, 58, {
      color: state.alert ? '#942f26' : role.color, weight: 750, maxWidth: 410,
    });
    text(ctx, 'Current UI capacity · 50', 95, 455, 32, { color: MUTED });
  }
}

function drawFront(ctx, role, state) {
  drawPaper(ctx, role.color);
  text(ctx, role.name, 56, 109, 82, { weight: 800 });
  text(ctx, role.title, 58, 172, 37, { color: MUTED });
  text(ctx, 'Simulated walkthrough', WIDTH - 56, 112, 34, { color: role.color, align: 'right' });
  drawMetrics(ctx, role, state);

  role.actions.forEach(([label, contract], index) => {
    const y = 530 + 119 * index;
    text(ctx, label, 58, y, 36, { weight: 750 });
    text(ctx, contract, 58, y + 47, 33, { color: role.color, family: 'Consolas, monospace' });
    rect(ctx, 56, y + 80, 1268, 2, '#d7cbb6');
  });

  const alertEvent = state.event === 'alert' && role.name !== 'Passenger';
  rect(ctx, 56, 782, 1268, 182, alertEvent ? '#77362d' : '#213941');
  text(ctx, 'Walkthrough event status · Performance unmeasured', 95, 829, 32, { color: '#d5e5e3' });
  text(ctx, role.events[state.event], 95, 908, 52, { color: '#fffaf1', weight: 750, maxWidth: 1190 });
}

function drawPhoto(ctx, role, photo, message) {
  drawPaper(ctx, role.color);
  text(ctx, role.title, 56, 108, 66, { weight: 800 });
  const frame = { x: 56, y: 166, width: 1268, height: 737 };
  rect(ctx, frame.x, frame.y, frame.width, frame.height, '#213941');

  if (photo) {
    const scale = Math.min(frame.width / photo.naturalWidth, frame.height / photo.naturalHeight);
    const w = photo.naturalWidth * scale;
    const h = photo.naturalHeight * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo, frame.x + (frame.width - w) / 2, frame.y + (frame.height - h) / 2, w, h);
  } else {
    text(ctx, message, WIDTH / 2, frame.y + frame.height / 2, 42, { color: '#fffaf1', align: 'center' });
  }

  text(ctx, `Archived BusFlow prototype · ${role.photo}`, 56, 953, 34, { color: MUTED });
}

function createPhotoTexture(role, options) {
  const url = `/showcase-assets/${role.photo}`;
  let photo = captureImage(url) ?? null;
  let message = 'Loading screenshot';
  const surface = createCanvasTexture(WIDTH, HEIGHT, (ctx) => drawPhoto(ctx, role, photo, message), options);
  surface.texture.userData.captureReady = Boolean(photo);
  let request = null;
  let timer;

  function releaseRequest(cancel) {
    clearTimeout(timer);
    request.onload = null;
    request.onerror = null;
    if (cancel) request.removeAttribute('src');
    request = null;
  }

  function finish(loaded) {
    if (!request) return;
    if (loaded && request.naturalWidth && request.naturalHeight) photo = request;
    surface.texture.userData.captureReady = Boolean(photo);
    message = 'Screenshot unavailable';
    releaseRequest(!photo);
    surface.redraw();
    photo = null;
  }

  if (!photo) {
    request = new Image();
    timer = setTimeout(() => finish(false), PHOTO_TIMEOUT_MS);
    request.onload = () => finish(true);
    request.onerror = () => finish(false);
    request.src = url;
  }

  return {
    texture: surface.texture,
    dispose() {
      if (request) releaseRequest(true);
      surface.texture.dispose();
    },
  };
}

export function createSlide13Boards(maxAnisotropy = 1) {
  let state = INITIAL_STATE;
  const geometry = new PlaneGeometry(BOARD_WIDTH, BOARD_HEIGHT);
  const options = { anisotropy: maxAnisotropy };
  const boards = ROLES.map((role) => {
    const front = createCanvasTexture(WIDTH, HEIGHT, (ctx) => drawFront(ctx, role, state), options);
    const photo = createPhotoTexture(role, options);
    const group = new Group();
    group.name = `slide13${role.name}Board`;
    const frontMesh = new Mesh(geometry, createStaticCanvasMaterial(front.texture, { transparent: false }));
    const photoMesh = new Mesh(geometry, createStaticCanvasMaterial(photo.texture, { transparent: false }));
    frontMesh.position.y = BOARD_HEIGHT / 2;
    // A real front face on the back of the wing keeps screenshot UVs upright during BoardFocus.
    photoMesh.position.set(0, BOARD_HEIGHT / 2, -0.04);
    photoMesh.rotation.y = Math.PI;
    group.add(frontMesh, photoMesh);
    return { card: { group, frontMesh, photoMesh }, front, photo, role };
  });

  return {
    cards: boards.map(({ card }) => card),
    setState(next) {
      if (!state) return;
      const countChanged = next.count !== state.count;
      const capacityChanged = next.capacity !== state.capacity;
      const alertChanged = next.alert !== state.alert;
      const eventChanged = next.event !== state.event;
      if (!countChanged && !capacityChanged && !alertChanged && !eventChanged) return;
      state = { ...next };
      for (const { role, front } of boards) {
        const staffMetricChanged = role.name !== 'Passenger' && (capacityChanged || alertChanged);
        if (countChanged || eventChanged || staffMetricChanged) front.redraw();
      }
    },
    dispose() {
      if (!state) return;
      state = null;
      for (const { card, front, photo } of boards) {
        card.group.removeFromParent();
        card.frontMesh.material.dispose();
        card.photoMesh.material.dispose();
        front.texture.dispose();
        photo.dispose();
      }
      geometry.dispose();
    },
  };
}
