import * as THREE from 'three';
import { createSlide07Bridge } from './slide07_bridge.js';
import { createSlide07GapMatrix } from './slide07_ui.js';

const OVERVIEW_SP = { pos: [0.85, 3.4, 12.6], target: [0.85, 1.85, -0.95], fov: 46, duration: 0.95 };

const CRITERION_STORY_POINTS = [
  { pos: [0.5, 3.20, 12.9], target: [0.60, 1.65, -1.0], fov: 45, duration: 0.85 },
  { pos: [0.65, 3.30, 12.8], target: [0.75, 1.72, -1.0], fov: 45, duration: 0.85 },
  { pos: [0.80, 3.40, 12.8], target: [0.90, 1.80, -1.0], fov: 45, duration: 0.85 },
  { pos: [0.95, 3.30, 12.8], target: [1.05, 1.85, -1.0], fov: 45, duration: 0.85 },
  { pos: [1.10, 3.20, 12.9], target: [1.20, 1.85, -1.0], fov: 45, duration: 0.85 },
];

export function createSlide07(ctx) {
  const { root, busRig, cameraRig, audio, hud, maxAnisotropy } = ctx;
  const group = new THREE.Group();
  group.name = 'slide07Root';
  root.add(group);

  const bridge = createSlide07Bridge({ maxAnisotropy });
  const card = createSlide07GapMatrix(maxAnisotropy);
  group.add(bridge.group, card.group);

  let activeCriterion = -1;
  let driveProgress = 0;
  let targetDriveProgress = 0.50;
  let drivePhase = null;
  let leaving = false;
  let age = 0;
  const tangentVec = new THREE.Vector3();

  const updateHudButtons = () => {
    hud.getControlsContainer()?.querySelectorAll('[data-crit]')?.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.crit) === activeCriterion);
    });
  };

  const selectCriterion = (idx, withAudio = true) => {
    if (drivePhase === 'handoff') return;
    drivePhase = null;
    const clamped = Number.isInteger(idx) && idx >= 0 && idx <= 4 ? idx : -1;
    activeCriterion = clamped;
    bridge.highlightCriterion(clamped);
    card.setCriterion(clamped);

    if (clamped >= 0) {
      targetDriveProgress = 0.24 + clamped * 0.13;
      cameraRig.setStoryPoint(CRITERION_STORY_POINTS[clamped]);
      if (withAudio) {
        audio.playClick(1050 + clamped * 120);
      }
    } else {
      targetDriveProgress = 0.50;
      cameraRig.setStoryPoint(OVERVIEW_SP);
      if (withAudio) {
        audio.playClick(900);
      }
    }
    updateHudButtons();
  };

  const replayDrive = () => {
    if (drivePhase === 'handoff') return;
    drivePhase = 'returning';
    targetDriveProgress = 0.20;
    cameraRig.setStoryPoint(OVERVIEW_SP);
    audio.playBusHorn();
  };

  const toggleComparison = () => {
    const showBridge = card.toggleBridge();
    document.getElementById('s7-compare')?.setAttribute('aria-pressed', String(showBridge));
  };

  return {
    presentationBoardCount: 6,
    presentationBoard: () => card.cutout.mesh,
    preparePresentationBoard: (index) => selectCriterion(index - 1),
    easeBusInto: (id) => id === 6,
    prepareToLeave(id) {
      if (id === 8) {
        drivePhase = 'handoff';
        targetDriveProgress = 1;
        cameraRig.setStoryPoint(OVERVIEW_SP);
        return 1.5;
      }
      if (id !== 6) return 0;
      leaving = true;
      drivePhase = null;
      return 0.48;
    },
    enter(fromSlide) {
      age = 0;
      bridge.reset();
      if (fromSlide === 8) bridge.popIn(0.8);
      card.setHingeAngle(-Math.PI / 2);

      busRig.visible = true;
      busRig.scale.setScalar(0.82);
      busRig.setOverload(0);
      busRig.highlightSubsystem(null);
      busRig.setDestinationText('BUSFLOW BRIDGE');

      driveProgress = fromSlide === 8 ? 1 : 0.20;
      targetDriveProgress = 0.50;
      busRig.driveAlongCurve(bridge.curve, driveProgress);

      selectCriterion(-1, false);
      audio.playTelemetryTrill();

      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          <button class="slide-ctrl-btn" data-crit="0">Retrofit</button>
          <button class="slide-ctrl-btn" data-crit="1">Occlusion</button>
          <button class="slide-ctrl-btn" data-crit="2">Dwell ETA</button>
          <button class="slide-ctrl-btn" data-crit="3">External services</button>
          <button class="slide-ctrl-btn" data-crit="4">Three roles</button>
          <button class="slide-ctrl-btn" id="s7-compare" aria-pressed="true">BusFlow column</button>
          <button class="slide-ctrl-btn" id="s7-replay">R · Cross Bridge</button>
        </div>
      `);
      updateHudButtons();

      hud.getControlsContainer()?.querySelectorAll('[data-crit]')?.forEach((btn) => {
        btn.addEventListener('click', () => selectCriterion(Number(btn.dataset.crit), true));
      });
      document.getElementById('s7-replay')?.addEventListener('click', () => replayDrive());
      document.getElementById('s7-compare')?.addEventListener('click', toggleComparison);
    },

    update(dt, elapsed, boilTime) {
      age += dt;
      card.setVisibleRows(Math.min(5, Math.floor(Math.max(0, age - 0.55) / 0.36)));
      bridge.popIn(leaving ? -dt * 1.7 : dt);
      card.springTo(leaving || drivePhase === 'handoff' ? -Math.PI / 2 : 0, dt, 195, 17);
      bridge.update(dt, elapsed, boilTime);

      driveProgress = THREE.MathUtils.damp(driveProgress, targetDriveProgress, 3.6, dt);
      const reached = Math.abs(driveProgress - targetDriveProgress) < 0.006;
      if (reached) driveProgress = targetDriveProgress;
      busRig.driveAlongCurve(bridge.curve, driveProgress);
      busRig.position.y = 0.04 + (busRig.position.y - 0.04) * bridge.unfoldScale;
      bridge.curve.getTangentAt(driveProgress, tangentVec);
      busRig.rotation.z = Math.atan2(tangentVec.y * bridge.unfoldScale, tangentVec.x);
      if (reached && drivePhase === 'returning') {
        drivePhase = 'crossing';
        targetDriveProgress = 1;
      }
    },

    onPointerDown(_ndc, raycaster) {
      const cardHits = raycaster.intersectObject(card.cutout.mesh, false);
      if (cardHits.length > 0 && typeof card.cutout.getCriterionAtHit === 'function') {
        const idx = card.cutout.getCriterionAtHit(cardHits[0]);
        if (Number.isInteger(idx) && idx >= 0 && idx <= 4) {
          selectCriterion(idx, true);
          return;
        }
      }
      const hits = raycaster.intersectObjects(bridge.hitboxes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData?.criterionIndex;
        if (Number.isInteger(idx)) {
          selectCriterion(idx, true);
        }
      }
    },

    onKey(key) {
      const upper = key.toUpperCase();
      if (upper === 'R') replayDrive();
      if (key === ' ' && document.activeElement === document.body) toggleComparison();
    },

    reset() {
      selectCriterion(-1, true);
    },

    exit(nextId) {
      if (nextId === 8) return;
      busRig.scale.setScalar(1);
      busRig.position.set(0, 0, 0);
      busRig.rotation.set(0, 0, 0);
      busRig.lookAtTarget(new THREE.Vector3(10, 0, 0));
    },

    dispose() {
      bridge.dispose();
      card.dispose();
    },
  };
}
