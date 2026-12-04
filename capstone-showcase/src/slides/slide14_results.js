import { Group, MathUtils } from 'three';
import { WHEEL_RADIUS } from '../engine/busRig.js';
import { createSlide14Dyno } from './slide14_dyno.js';
import { createSlide14Boards } from './slide14_ui.js';

const BAY_LABELS = ['Vision', 'Host & Pi', 'ETA evidence'];
const MODES = ['Normal', 'Rush', 'Hardware audit'];
const ANGULAR_SPEED = [2.6, 4.68, 0];
const STOP_C = 6.72;
const BUS_SCALE = 0.83;
const LIFT_HEIGHT = 0.48;
const LIFT_SECONDS = 0.88;
const LOWER_SECONDS = 0.82;
const SWEEP_SECONDS = 1.65;
const VIEW = {
  pos: [STOP_C, 2.84, 13.9], target: [STOP_C, 2.84, -0.42], fov: 42, duration: 1.1, parallaxScale: 0,
};

export function createSlide14(ctx) {
  const { root, busRig, cameraRig, hud, audio, inspectBoard, maxAnisotropy } = ctx;
  const group = new Group();
  group.name = 'slide14Results';
  group.position.x = STOP_C;
  root.add(group);

  const dyno = createSlide14Dyno({ maxAnisotropy });
  const charts = createSlide14Boards(maxAnisotropy);
  group.add(dyno.group);
  charts.cards.forEach((card, index) => dyno.bayMounts[index].add(card.group));
  const boardMeshes = charts.cards.map(card => card.mesh);

  let age = 0;
  let lift = 0;
  let mode = 0;
  let selectedBay = -1;
  let speed = 0;
  let wheelAngle = 0;
  let sweepAge = 0;
  let sweepComplete = false;
  let leaving = null;
  let controls;

  function updateControls() {
    controls.querySelectorAll('[data-throttle]').forEach((el) => {
      const active = Number(el.dataset.throttle) === mode;
      el.setAttribute('aria-pressed', String(active));
      el.classList.toggle('active', active);
    });
    controls.querySelectorAll('[data-results-bay]').forEach((el) => {
      const active = Number(el.dataset.resultsBay) === selectedBay;
      el.setAttribute('aria-pressed', String(active));
      el.classList.toggle('active', active);
    });
  }

  function selectBay(index) {
    if (index === selectedBay) return;
    selectedBay = index;
    const pan = index < 0 ? 0 : (index - 1) * 0.28;
    cameraRig.setStoryPoint({
      ...VIEW, pos: [STOP_C + pan, VIEW.pos[1], VIEW.pos[2]],
      target: [STOP_C + pan, VIEW.target[1], VIEW.target[2]], duration: 0.78,
    });
    updateControls();
  }

  function showBay(index) {
    if (leaving) return;
    selectBay(index);
    inspectBoard(boardMeshes[index]);
  }

  function sweep() {
    if (leaving) return;
    sweepAge = 0;
    sweepComplete = false;
    audio.playDynoSweep(mode === 1 ? 1 : mode === 0 ? 0.55 : 0);
  }

  function selectMode(index) {
    if (leaving) return;
    mode = index;
    updateControls();
    sweep();
  }

  return {
    numberShortcuts: true,
    presentationBoardCount: boardMeshes.length,
    presentationBoard(index) {
      selectBay(index);
      return boardMeshes[index];
    },
    preparePresentationBoard: selectBay,
    prepareToLeave(id) {
      audio.stopDynoSweep();
      if (id !== 13 && id !== 15) return 0;
      leaving = { age: 0, lift, wallAge: Math.min(age, 0.87) };
      return LOWER_SECONDS;
    },
    enter(fromSlide) {
      busRig.visible = true;
      busRig.position.set(STOP_C, 0, 0);
      busRig.rotation.set(0, 0, 0);
      busRig.scale.setScalar(BUS_SCALE);
      wheelAngle = busRig.spinWheels(0);
      busRig.setDestinationText('RESULTS · TEST BENCH');
      cameraRig.setStoryPoint({ ...VIEW, instant: fromSlide === 0 });
      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          ${MODES.map((name, index) => `<button class="slide-ctrl-btn" data-throttle="${index}">${index + 1} · ${name}</button>`).join('')}
          ${BAY_LABELS.map((name, index) => `<button class="slide-ctrl-btn" data-results-bay="${index}">${name}</button>`).join('')}
          <button class="slide-ctrl-btn cyan" id="s14-sweep">R · Sweep</button>
        </div>
      `);
      controls = hud.getControlsContainer();
      controls.querySelectorAll('[data-throttle]').forEach((el) => {
        el.addEventListener('click', () => {
          audio.unlock();
          selectMode(Number(el.dataset.throttle));
        });
      });
      controls.querySelectorAll('[data-results-bay]').forEach((el) => {
        el.addEventListener('click', () => showBay(Number(el.dataset.resultsBay)));
      });
      controls.querySelector('#s14-sweep').addEventListener('click', () => {
        audio.unlock();
        sweep();
      });
      updateControls();
      audio.playPopThump(115);
    },
    update(dt) {
      age += dt;
      if (leaving) leaving.age += dt;
      const previousLift = lift;
      lift = leaving ? leaving.lift * (1 - MathUtils.smootherstep(leaving.age, 0, LOWER_SECONDS))
        : MathUtils.smootherstep(age, 0.18, LIFT_SECONDS);
      if (!leaving && previousLift < 1 && lift === 1) sweep();
      busRig.position.y = LIFT_HEIGHT * lift;
      speed = MathUtils.damp(speed, leaving ? 0 : ANGULAR_SPEED[mode], 6, dt);
      wheelAngle = busRig.spinWheels(-speed * lift * dt);
      if (!leaving && lift === 1) {
        sweepAge = Math.min(SWEEP_SECONDS, sweepAge + dt);
        if (sweepAge === SWEEP_SECONDS && !sweepComplete) {
          sweepComplete = true;
          audio.playPopThump(115);
        }
      }
      const wallAge = leaving ? leaving.wallAge * (1 - MathUtils.clamp(leaving.age / LOWER_SECONDS, 0, 1)) : age;
      dyno.update({ dt, wallAge, lift, wheelAngle, wheelRadius: WHEEL_RADIUS * BUS_SCALE, mode,
        selectedBay, leaving: Boolean(leaving) });
      charts.updatePlotter(MathUtils.smootherstep(sweepAge, 0, SWEEP_SECONDS));
    },
    onPointerDown(_ndc, raycaster) {
      if (leaving) return;
      const hit = raycaster.intersectObjects([...boardMeshes, ...dyno.throttleHitboxes], false)[0];
      if (!hit) return;
      const index = boardMeshes.indexOf(hit.object);
      if (index < 0) selectMode(hit.object.userData.mode);
      else showBay(index);
    },
    onKey(key, input) {
      if (input.repeat || leaving) return;
      if (/^[1-3]$/.test(key)) selectMode(Number(key) - 1);
      else if (/^F[1-3]$/.test(key)) {
        input.preventDefault();
        showBay(Number(key[1]) - 1);
      } else if (key.toUpperCase() === 'R') sweep();
    },
    reset() {
      selectMode(0);
      selectBay(-1);
    },
    exit() {
      audio.stopDynoSweep();
      busRig.position.y = 0;
    },
    dispose() {
      charts.dispose();
      dyno.dispose();
      group.removeFromParent();
    },
  };
}
