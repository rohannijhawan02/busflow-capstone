import * as THREE from 'three';
import { createSlide07Bridge } from './slide07_bridge.js';
import { createSlide08Circuit } from './slide08_circuit.js';
import { createSlide08ArchitectureBoard } from './slide08_ui.js';

const STAGE = {
  pos: [7.45, 8.5, 22.8], target: [5.50, 4.25, -0.1], fov: 37, duration: 1.05,
};
const TIER_LABELS = ['On-bus edge', 'Core and ETA', 'Three portals'];
const ARRIVAL_SECONDS = 1.35;
const WORKBENCH_HANDOFF_SECONDS = 0.64;

export function createSlide08(ctx) {
  const { root, busRig, camera, cameraRig, audio, hud, maxAnisotropy } = ctx;
  const group = new THREE.Group();
  group.name = 'slide08Architecture';
  root.add(group);

  const bridge = createSlide07Bridge({ maxAnisotropy });
  const circuit = createSlide08Circuit({ maxAnisotropy });
  const board = createSlide08ArchitectureBoard(maxAnisotropy);
  board.group.position.set(8.6, 4.8, -3.55);
  board.group.rotation.y = -0.04;
  group.add(bridge.group, circuit.group, board.group);

  let tier = -1;
  let age = 0;
  let offline = false;
  let traceUntil = 0;
  let returnAge = null;
  let workbenchAge = null;
  let arrivalProgress = 0;
  let returnStart = 0;
  let parked = false;
  let packetTooltip;
  const packetPosition = new THREE.Vector3();

  function updateBoard() {
    board.setState({ tier, offline, tracing: traceUntil > age });
    const controls = hud.getControlsContainer();
    controls?.querySelectorAll('[data-arch-tier]').forEach((element) => {
      const selected = Number(element.dataset.archTier) === tier;
      element.setAttribute('aria-pressed', String(selected));
      element.classList.toggle('active', selected);
    });
    const networkButton = controls?.querySelector('#s8-network');
    networkButton?.setAttribute('aria-pressed', String(offline));
    networkButton?.classList.toggle('active', offline);
    const traceButton = controls?.querySelector('#s8-trace');
    traceButton?.setAttribute('aria-pressed', String(traceUntil > age));
    traceButton?.classList.toggle('active', traceUntil > age);
  }

  function selectTier(value) {
    tier = value;
    circuit.setTier(tier);
    updateBoard();
    cameraRig.setStoryPoint(tier < 0 ? STAGE : {
      ...STAGE,
      target: [5.05 + 0.54 * tier, 4.15 + 0.08 * tier, -0.15],
      duration: 0.85,
    });
  }

  function toggleNetwork() {
    offline = !offline;
    if (offline) traceUntil = 0;
    circuit.setOffline(offline);
    updateBoard();
    if (offline) audio.playBuzz();
    else audio.playTelemetryTrill();
  }

  function trace() {
    traceUntil = circuit.trace() ? Math.max(age, 1.3) + 4.8 : 0;
    updateBoard();
    if (traceUntil) audio.playCascade();
    else audio.playBuzz();
  }

  function reset() {
    offline = false;
    traceUntil = 0;
    circuit.reset();
    selectTier(-1);
  }

  return {
    numberShortcuts: true,
    presentationBoardCount: 4,
    presentationBoard(beat) {
      if (tier !== beat - 1) selectTier(beat - 1);
      return board.cutout.mesh;
    },
    preparePresentationBoard: (beat) => selectTier(beat - 1),
    prepareToLeave(id) {
      if (id === 9) {
        workbenchAge = 0;
        return WORKBENCH_HANDOFF_SECONDS;
      }
      if (id !== 7) return 0;
      returnAge = 0;
      returnStart = arrivalProgress;
      return ARRIVAL_SECONDS;
    },

    enter(fromSlide) {
      bridge.popIn(0.8);
      board.setHingeAngle(-Math.PI / 2);
      busRig.visible = true;
      busRig.scale.setScalar(0.82);
      busRig.rotation.set(0, 0, 0);
      busRig.setDestinationText('STOP 03 · SYSTEM ARCHITECTURE');
      busRig.driveAlongCurve(circuit.entryCurve, 0);
      busRig.lookAtTarget(new THREE.Vector3(30, 2.60, 0.55));
      cameraRig.setStoryPoint({ ...STAGE, instant: fromSlide === 0 });
      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          ${TIER_LABELS.map((label, i) => `<button class="slide-ctrl-btn" data-arch-tier="${i}" aria-pressed="false">${label}</button>`).join('')}
          <button class="slide-ctrl-btn cyan" id="s8-trace" aria-pressed="false">T · Trace count</button>
          <button class="slide-ctrl-btn" id="s8-network" aria-pressed="false">O · Network drop</button>
        </div>
        <div class="s8-packet-tooltip" role="status" hidden>
          Simulated count packet
          <code>{"entered":1,"exited":0,"net_delta":1,"occupancy":12}</code>
        </div>
      `);
      const controls = hud.getControlsContainer();
      packetTooltip = controls?.querySelector('.s8-packet-tooltip');
      controls?.querySelectorAll('[data-arch-tier]').forEach((element) => {
        element.addEventListener('click', () => selectTier(Number(element.dataset.archTier)));
      });
      controls?.querySelector('#s8-trace')?.addEventListener('click', trace);
      controls?.querySelector('#s8-network')?.addEventListener('click', toggleNetwork);
      updateBoard();
      audio.playCascade([392, 523.25, 659.25], 0.08);
    },

    update(dt, elapsed, boilTime) {
      age += dt;
      if (traceUntil && age >= traceUntil) {
        traceUntil = 0;
        updateBoard();
      }

      if (returnAge !== null) {
        returnAge += dt;
        arrivalProgress = returnStart * (1 - THREE.MathUtils.smootherstep(returnAge, 0, ARRIVAL_SECONDS));
      } else {
        arrivalProgress = THREE.MathUtils.smootherstep(age, 0, ARRIVAL_SECONDS);
      }
      if (workbenchAge !== null) {
        workbenchAge += dt;
        const fold = THREE.MathUtils.smootherstep(workbenchAge, 0, WORKBENCH_HANDOFF_SECONDS);
        busRig.scale.setScalar(0.82 * (1 - 0.94 * fold));
      }
      const departing = returnAge !== null || workbenchAge !== null;
      board.springTo(departing ? -Math.PI / 2 : 0, dt, 185, departing ? 19 : 17);
      busRig.driveAlongCurve(circuit.entryCurve, arrivalProgress);
      if (arrivalProgress === 1 && !parked) {
        parked = true;
        busRig.brakeBounce();
      }
      bridge.update(dt, elapsed, boilTime);
      circuit.update(dt, elapsed, boilTime);
      if (!packetTooltip) return;
      packetTooltip.hidden = !circuit.getCountPacketPosition(packetPosition);
      if (!packetTooltip.hidden) {
        packetPosition.project(camera);
        const edge = Math.min(214, innerWidth / 2);
        const x = THREE.MathUtils.clamp((packetPosition.x + 1) * innerWidth / 2, edge, innerWidth - edge);
        packetTooltip.style.transform = `translateX(${Math.round(x)}px) translateX(-50%)`;
      }
    },

    onKey(key) {
      if (/^[1-3]$/.test(key)) selectTier(Number(key) - 1);
      if (key.toUpperCase() === 'T') trace();
      if (key.toUpperCase() === 'O') toggleNetwork();
    },
    reset,
    exit(toSlide) {
      if (toSlide === 7) return;
      busRig.rotation.set(0, 0, 0);
      busRig.scale.setScalar(1);
    },
    dispose() {
      bridge.dispose();
      board.dispose();
      circuit.dispose();
      group.removeFromParent();
    },
  };
}
