import * as THREE from 'three';
import { createSlide06Barricades, LANE_TARGETS } from './slide06_barricades.js';
import { createSlide06LiteratureCard } from './slide06_ui.js';

const OVERVIEW_SP = { pos: [0.15, 2.85, 10.6], target: [0.15, 1.35, -1.45], fov: 45, duration: 0.95 };

const LANE_STORY_POINTS = [
  { pos: [-0.45, 2.55, 9.8], target: [-0.35, 1.35, -1.45], fov: 44, duration: 0.85 },
  { pos: [0.15, 2.65, 9.8], target: [0.10, 1.35, -1.55], fov: 44, duration: 0.85 },
  { pos: [0.65, 2.75, 9.8], target: [0.45, 1.35, -1.65], fov: 44, duration: 0.85 },
];

const BUS_POS = new THREE.Vector3(-1.35, 0, 1.68);
const BUS_YAWS = [2.15, 1.57, 1.05];

export function createSlide06(ctx) {
  const { root, busRig, cameraRig, audio, hud, maxAnisotropy } = ctx;
  const group = new THREE.Group();
  group.name = 'slide06Root';
  root.add(group);

  const barricades = createSlide06Barricades({ maxAnisotropy });
  const card = createSlide06LiteratureCard(maxAnisotropy);
  group.add(barricades.group, card.group);

  let activeLane = -1;
  let busYaw = BUS_YAWS[1];
  let targetBusYaw = BUS_YAWS[1];
  let departureAge = null;
  const targetVec = new THREE.Vector3();

  const updateHudButtons = () => {
    hud.getControlsContainer()?.querySelectorAll('[data-lane]')?.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.lane) === activeLane);
    });
  };

  const selectLane = (idx, withAudio = true) => {
    const clamped = Number.isInteger(idx) && idx >= 0 && idx <= 2 ? idx : -1;
    activeLane = clamped;
    barricades.setActiveLane(clamped);
    card.setActiveLane(clamped);

    if (clamped >= 0) {
      targetVec.set(...LANE_TARGETS[clamped]);
      targetBusYaw = BUS_YAWS[clamped];
      cameraRig.setStoryPoint(LANE_STORY_POINTS[clamped]);
      if (withAudio) {
        audio.playClick(1000 + clamped * 160);
      }
    } else {
      targetVec.set(...LANE_TARGETS[1]);
      targetBusYaw = BUS_YAWS[1];
      cameraRig.setStoryPoint(OVERVIEW_SP);
      if (withAudio) {
        audio.playClick(880);
      }
    }
    updateHudButtons();
  };

  return {
    presentationBoardCount: 4,
    presentationBoard: () => card.cutout.mesh,
    preparePresentationBoard: (index) => selectLane(index - 1),
    easeBusInto: (id) => id === 7,
    prepareToLeave(id) {
      if (id !== 7) return 0;
      departureAge = 0;
      barricades.beginFold();
      selectLane(-1, false);
      return 0.52;
    },
    enter() {
      barricades.reset();
      card.setHingeAngle(-Math.PI / 2);

      busRig.visible = true;
      busRig.scale.setScalar(0.84);
      busRig.position.copy(BUS_POS);
      busYaw = BUS_YAWS[1];
      targetBusYaw = BUS_YAWS[1];
      busRig.rotation.set(0, busYaw, 0);
      busRig.setOverload(0);
      busRig.highlightSubsystem(null);
      busRig.setDestinationText('STOP 02 · SURVEY');
      busRig.lookAtTarget(targetVec.set(...LANE_TARGETS[1]));

      selectLane(-1, false);

      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          <button class="slide-ctrl-btn" data-lane="0">Sensors</button>
          <button class="slide-ctrl-btn" data-lane="1">Generic ETA</button>
          <button class="slide-ctrl-btn" data-lane="2">App Silos</button>
        </div>
      `);
      updateHudButtons();

      hud.getControlsContainer()?.querySelectorAll('[data-lane]')?.forEach((btn) => {
        btn.addEventListener('click', () => selectLane(Number(btn.dataset.lane), true));
      });
    },

    update(dt, elapsed, boilTime) {
      if (departureAge === null) {
        barricades.popIn(dt);
        card.springTo(0, dt, 195, 15);
      } else {
        departureAge += dt;
        barricades.fold(departureAge / 0.52);
        card.springTo(-Math.PI / 2, dt, 195, 19);
      }
      barricades.update(dt, elapsed, boilTime);

      busYaw = THREE.MathUtils.damp(busYaw, targetBusYaw, 6.5, dt);
      busRig.rotation.set(0, busYaw, 0);
      busRig.lookAtTarget(targetVec);
    },

    onPointerDown(_ndc, raycaster) {
      const cardHits = raycaster.intersectObject(card.cutout.mesh, false);
      if (cardHits.length > 0 && typeof card.cutout.getLaneAtHit === 'function') {
        const tabLane = card.cutout.getLaneAtHit(cardHits[0]);
        if (Number.isInteger(tabLane) && tabLane >= 0 && tabLane <= 2) {
          selectLane(tabLane, true);
          return;
        }
      }
      const hits = raycaster.intersectObjects(barricades.hitboxes, false);
      if (hits.length > 0) {
        const laneIndex = hits[0].object.userData?.laneIndex;
        if (Number.isInteger(laneIndex)) {
          selectLane(laneIndex, true);
        }
      }
    },

    onKey(key) {
      if (key >= '1' && key <= '3') {
        selectLane(Number(key) - 1, true);
      }
    },

    reset() {
      selectLane(-1, true);
    },

    exit() {
      busRig.scale.setScalar(1);
      busRig.position.set(0, 0, 0);
      busRig.rotation.set(0, 0, 0);
      busRig.lookAtTarget(new THREE.Vector3(10, 0, 0));
    },

    dispose() {
      barricades.dispose();
      card.dispose();
    },
  };
}
