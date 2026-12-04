import * as THREE from 'three';
import { createSlide05Gates, GATE_XS, SUBSYSTEMS } from './slide05_gates.js';
import { createSlide05ObjectivesCard } from './slide05_ui.js';

const OVERVIEW_SP = { pos: [12.2, 5.4, 23.2], target: [12.2, 2.25, -0.8], fov: 48, duration: 1.05 };

function makeGateStoryPoint(gateIdx) {
  const gx = GATE_XS[gateIdx];
  return {
    pos: [gx + 0.75, 2.40, 10.6],
    target: [gx + 0.75, 1.55, -0.75],
    fov: 45,
    duration: 0.9,
  };
}

export function createSlide05(ctx) {
  const { root, busRig, cameraRig, audio, hud, maxAnisotropy } = ctx;
  const group = new THREE.Group();
  group.name = 'slide05Root';
  root.add(group);

  const gates = createSlide05Gates({ maxAnisotropy });
  const card = createSlide05ObjectivesCard(maxAnisotropy);
  group.add(gates.group, card.group);

  let activeGate = -1;
  let busX = -1.2;
  let targetBusX = 0.45;
  let busVelX = 0;

  const updateHudButtons = () => {
    hud.getControlsContainer()?.querySelectorAll('[data-gate]')?.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.gate) === activeGate);
    });
  };

  const selectGate = (idx, withAudio = true) => {
    const clamped = Math.max(-1, Math.min(GATE_XS.length - 1, idx));
    activeGate = clamped;
    gates.setActiveGate(clamped);
    card.setActiveGate(clamped);

    if (clamped >= 0) {
      const gx = GATE_XS[clamped];
      targetBusX = gx - 0.65;
      card.group.scale.setScalar(0.86);
      card.group.position.y = 0.14;
      card.group.position.z = -1.35;
      card.setTargetX(gx + 3.35);
      busRig.highlightSubsystem(SUBSYSTEMS[clamped]);
      busRig.setDestinationText(`GATE 0${clamped + 1} · PASS`);
      cameraRig.setStoryPoint(makeGateStoryPoint(clamped));
      if (withAudio) {
        audio.playChime();
        audio.playClick(1050 + clamped * 150);
      }
    } else {
      targetBusX = -0.35;
      card.group.scale.setScalar(1.18);
      card.group.position.y = 3.25;
      card.group.position.z = -2.2;
      card.setTargetX(12.2);
      busRig.highlightSubsystem(null);
      busRig.setDestinationText('CHECKPOINT GATES');
      cameraRig.setStoryPoint(OVERVIEW_SP);
      if (withAudio) {
        audio.playClick(900);
      }
    }
    updateHudButtons();
  };

  return {
    presentationBoardCount: 5,
    presentationBoard: () => card.cutout.mesh,
    preparePresentationBoard: (index) => selectGate(index - 1),
    enter() {
      gates.reset();
      card.setHingeAngle(-Math.PI / 2);
      card.snapToX(GATE_XS[0] + 3.45);
      card.group.scale.setScalar(0.86);
      card.group.position.z = -1.65;

      busRig.visible = true;
      busRig.scale.setScalar(1);
      busX = -1.2;
      targetBusX = 0.45;
      busVelX = 0;
      busRig.position.set(busX, 0, 0);
      busRig.rotation.set(0, 0, 0);
      busRig.setOverload(0);

      selectGate(0, false);
      audio.playTelemetryTrill();

      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          <button class="slide-ctrl-btn" data-gate="0">Gate O3 CV</button>
          <button class="slide-ctrl-btn" data-gate="1">Gate O1–O2 ETA</button>
          <button class="slide-ctrl-btn" data-gate="2">Gate O5–O6 UI</button>
          <button class="slide-ctrl-btn" data-gate="3">Gate O4 & O7 QA</button>
        </div>
      `);
      updateHudButtons();

      hud.getControlsContainer()?.querySelectorAll('[data-gate]')?.forEach((btn) => {
        btn.addEventListener('click', () => selectGate(Number(btn.dataset.gate), true));
      });
    },

    update(dt, elapsed, boilTime) {
      gates.popIn(dt);
      card.springTo(0, dt, 195, 15);
      card.update(dt);
      gates.update(dt, elapsed, boilTime);

      const prevX = busX;
      busX = THREE.MathUtils.damp(busX, targetBusX, 4.8, dt);
      busVelX = (busX - prevX) / Math.max(dt, 1e-4);
      busRig.position.set(busX, 0, 0);
      // Slight subtle pitch tilt during forward drive acceleration
      busRig.rotation.z = THREE.MathUtils.clamp(-busVelX * 0.012, -0.04, 0.04);
    },

    onPointerDown(_ndc, raycaster) {
      const hits = raycaster.intersectObjects(gates.hitboxes, false);
      if (hits.length > 0) {
        const gateIndex = hits[0].object.userData?.gateIndex;
        if (Number.isInteger(gateIndex)) {
          selectGate(gateIndex, true);
        }
      }
    },

    onKey(key) {
      if (key >= '1' && key <= '4') {
        selectGate(Number(key) - 1, true);
      }
    },

    reset() {
      selectGate(-1, true);
    },

    exit() {
      busRig.highlightSubsystem(null);
      busRig.rotation.set(0, 0, 0);
    },

    dispose() {
      gates.dispose();
      card.dispose();
    },
  };
}
