import * as THREE from 'three';
import { projectData } from '../data/projectData.js';
import { createSlide04Telemetry } from './slide04_telemetry.js';
import { createSlide04ScopeCard } from './slide04_ui.js';

const TIER_STORY_POINTS = [
  { pos: [-0.25, 2.45, 10.0], target: [0.25, 1.50, -1.2], fov: 44, duration: 0.85 },
  { pos: [0.05, 2.65, 10.5], target: [0.30, 1.60, -1.5], fov: 44, duration: 0.85 },
  { pos: [0.20, 2.95, 10.7], target: [0.35, 1.65, -1.8], fov: 45, duration: 0.85 },
];

const OVERVIEW_SP = { pos: [0.05, 2.55, 10.7], target: [0.35, 1.55, -1.2], fov: 44, duration: 1.0 };

export function createSlide04(ctx) {
  const { root, busRig, cameraRig, audio, hud, maxAnisotropy } = ctx;
  const group = new THREE.Group();
  group.name = 'slide04Root';
  root.add(group);

  const telemetry = createSlide04Telemetry({ maxAnisotropy, busRig });
  const card = createSlide04ScopeCard(maxAnisotropy);
  group.add(telemetry.group, card.group);

  let activeTier = 0;
  let settleElapsed = 0;

  const updateHudButtons = () => {
    hud.getControlsContainer()?.querySelectorAll('[data-tier]')?.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.tier) === activeTier);
    });
  };

  const selectTier = (tier, withCamera = true) => {
    activeTier = Math.max(0, Math.min(2, tier | 0));
    telemetry.setScopeTier(activeTier);
    card.setScopeTier(activeTier);
    if (withCamera) {
      cameraRig.setStoryPoint(TIER_STORY_POINTS[activeTier]);
    }
    audio.playClick(1100 + activeTier * 160);
    updateHudButtons();
  };

  const replayScan = () => {
    telemetry.triggerScan();
    audio.playScannerSweep();
    audio.playTelemetryTrill();
  };

  return {
    presentationBoardCount: 3,
    presentationBoard: () => card.cutout.mesh,
    preparePresentationBoard: (index) => selectTier(index),
    enter() {
      settleElapsed = 0;
      telemetry.reset();
      card.setHingeAngle(-Math.PI / 2);

      busRig.visible = true;
      busRig.scale.setScalar(1);
      busRig.position.set(-1.35, 0, 0.38);
      busRig.rotation.set(0, 0, 0);
      busRig.setOverload(0);
      busRig.highlightSubsystem('vision');
      busRig.setDestinationText(projectData.problemContext.scope.card.busDisplay);

      selectTier(0, false);
      telemetry.triggerScan();
      audio.playScannerSweep();
      audio.playTelemetryTrill();

      cameraRig.setStoryPoint(OVERVIEW_SP);

      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          <button class="slide-ctrl-btn active" data-tier="0">Campus</button>
          <button class="slide-ctrl-btn" data-tier="1">City Fleet</button>
          <button class="slide-ctrl-btn" data-tier="2">GTFS-RT</button>
          <button class="slide-ctrl-btn" id="s4-rescan">S · Scan Wave</button>
        </div>
      `);
      updateHudButtons();

      hud.getControlsContainer()?.querySelectorAll('[data-tier]')?.forEach((btn) => {
        btn.addEventListener('click', () => selectTier(Number(btn.dataset.tier), true));
      });
      document.getElementById('s4-rescan')?.addEventListener('click', () => replayScan());
    },

    update(dt, elapsed, boilTime) {
      settleElapsed += dt;
      // Fast settle continuity from Slide 3
      telemetry.popIn(dt * 1.45);
      card.springTo(0, dt, 195, 15);
      telemetry.update(dt, elapsed, boilTime);
    },

    onKey(key) {
      const upper = key.toUpperCase();
      if (key === '1' || key === '2' || key === '3') {
        selectTier(Number(key) - 1, true);
      } else if (upper === 'S') {
        replayScan();
      }
    },

    reset() {
      selectTier(0, false);
      cameraRig.setStoryPoint(OVERVIEW_SP);
      replayScan();
    },

    exit() {
      busRig.highlightSubsystem(null);
      busRig.setOverload(0);
    },

    dispose() {
      telemetry.dispose();
      card.dispose();
    },
  };
}
