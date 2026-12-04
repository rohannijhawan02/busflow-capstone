export const SCENARIO_FPS = 15;
export const STARTING_OCCUPANCY = 2;
export const LAST_FRAME = 78;
const GATE = { left: 0.075, right: 0.655, inside: 0.36, outside: 0.74, center: 0.55 };

const SCENARIOS = [
  [
    { id: '01', from: [0.22, 1.26], to: [0.22, -0.20], start: 3, end: 65 },
    { id: '02', from: [0.51, -0.19], to: [0.56, 1.24], start: 15, end: 72 },
  ],
  [
    { id: '01', from: [0.34, 1.28], to: [0.39, -0.22], start: 3, end: 70,
      scarf: true, baselineLoss: [23, 48], pilotCoast: [29, 38] },
  ],
  [
    { id: '01', from: [0.22, 1.31], to: [0.20, -0.22], start: 3, end: 65 },
    { id: '02', from: [0.48, 1.34], to: [0.52, -0.16], start: 8, end: 70,
      scale: 0.70, baselineLoss: [11, 60], pilotCoast: [28, 33] },
    { id: '03', from: [0.62, 1.53], to: [0.59, 1.06], start: 15, end: 65 },
  ],
];

const inSpan = (frame, span) => span && frame >= span[0] && frame <= span[1];
const inGateWidth = x => x >= GATE.left && x <= GATE.right;

function pointAt(actor, frame) {
  const t = Math.min(1, Math.max(0, (frame - actor.start) / (actor.end - actor.start)));
  return {
    x: actor.from[0] + (actor.to[0] - actor.from[0]) * t,
    z: actor.from[1] + (actor.to[1] - actor.from[1]) * t,
  };
}

function gateSide({ x, z }) {
  if (!inGateWidth(x)) return 0;
  if (z < GATE.inside) return 1;
  if (z > GATE.outside) return -1;
  return 0;
}

function crossesGate(from, to) {
  if (!from || from.z === to.z) return false;
  const t = (GATE.center - from.z) / (to.z - from.z);
  return t >= 0 && t <= 1 && inGateWidth(from.x + (to.x - from.x) * t);
}

function trackState() {
  return { origin: 0, originPoint: null, visitedGate: false, confirmations: 0, countedAt: -Infinity, trail: [], lastSeen: null };
}

// Reduced doorway rule based on counting.py. Observations are scripted so the comparison is illustrative.
function observe(track, point, frame) {
  const side = gateSide(point);
  if (inGateWidth(point.x) && point.z >= GATE.inside && point.z <= GATE.outside) track.visitedGate = true;
  if (side && (!track.origin || side === track.origin)) {
    track.origin = side;
    track.originPoint = point;
    track.visitedGate = false;
    track.confirmations = 0;
  } else if (side === -track.origin && side) {
    track.confirmations += 1;
    if (track.confirmations >= 2 && (track.visitedGate || crossesGate(track.originPoint, point))) {
      track.origin = side;
      track.originPoint = point;
      track.visitedGate = false;
      track.confirmations = 0;
      track.countedAt = frame;
      return side;
    }
  } else {
    track.confirmations = 0;
  }
  return 0;
}

function buildRun(scenario, baseline) {
  const tracks = scenario.map(trackState);
  let entered = 0;
  let exited = 0;
  return Array.from({ length: LAST_FRAME + 1 }, (_, frame) => {
    const actors = scenario.map((actor, index) => {
      const point = pointAt(actor, frame);
      if (baseline && frame === actor.baselineLoss?.[0]) {
        const lastSeen = tracks[index].lastSeen;
        tracks[index] = { ...trackState(), lastSeen };
      }
      const track = tracks[index];
      const missing = baseline && inSpan(frame, actor.baselineLoss);
      const coasting = !baseline && inSpan(frame, actor.pilotCoast);
      if (!missing && !coasting) {
        track.lastSeen = point;
        const direction = observe(track, point, frame);
        if (direction > 0) entered += 1;
        if (direction < 0) exited += 1;
        if (frame % 2 === 0) track.trail = [...track.trail.slice(-7), point];
      }
      const newBaselineId = baseline && actor.baselineLoss && frame > actor.baselineLoss[1];
      const floorY = 0.70 - 0.61 * Math.min(1, Math.max(0, (point.z - 0.31) / 0.52));
      return {
        ...point, floorY, scale: actor.scale ?? 1, scarf: !!actor.scarf, trail: track.trail, lastSeen: track.lastSeen,
        id: newBaselineId ? String(Number(actor.id) + 6).padStart(2, '0') : actor.id,
        status: missing ? 'missing' : coasting ? 'coasting' : frame - track.countedAt < 12 ? 'counted' : 'observed',
      };
    });
    return { actors, counts: { entered, exited, occupancy: Math.max(0, STARTING_OCCUPANCY + entered - exited) } };
  });
}

const runs = SCENARIOS.map(scenario => ({ baseline: buildRun(scenario, true), pilot: buildRun(scenario, false) }));

export function sampleDoorway(index, frame, showBaseline) {
  const frameIndex = Math.min(LAST_FRAME, Math.max(0, Math.floor(frame)));
  const { baseline, pilot } = runs[index];
  const run = showBaseline ? baseline[frameIndex] : pilot[frameIndex];
  return {
    actors: run.actors,
    counts: { baseline: baseline[frameIndex].counts, pilot: pilot[frameIndex].counts },
    complete: frameIndex === LAST_FRAME,
  };
}
