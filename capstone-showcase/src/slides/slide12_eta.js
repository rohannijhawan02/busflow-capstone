import { Group, MathUtils, Vector3 } from 'three';
import { createSlide12Board } from './slide12_ui.js';
import { createSlide12Corridor } from './slide12_corridor.js';
import { etaExample, ETA_RUN_SECONDS, ETA_SCENARIOS, sampleEtaExample } from './slide12_examples.js';

const STAGE = {
  pos: [2.5, 4.15, 13.25], target: [2.5, 2.62, -1.0], fov: 42, duration: 1.24,
  parallaxScale: 0.38,
};
const SETUP_SECONDS = 1.15;
const SCENE_RETURN_SECONDS = 0.8;
const VIEW_COUNT = 4;

export function createSlide12(ctx) {
  const { root, busRig, cameraRig, audio, hud, maxAnisotropy } = ctx;
  const group = new Group();
  group.name = 'slide12KalmanCorridor';
  root.add(group);
  const corridor = createSlide12Corridor({ maxAnisotropy });
  const board = createSlide12Board(maxAnisotropy);
  board.group.position.set(2.55, 2.34, -3.24);
  group.add(corridor.group, board.group);

  let age = 0;
  let raceAge = 0;
  let peak = true;
  let scenario = 0;
  let stage = 0;
  let times = etaExample(scenario, peak);
  let lastPhase = '';
  let lastProgress = 0;
  let replayOrigin = 0;
  let startScale = 0.83;
  let departure = null;
  let controls;
  const roadTarget = new Vector3(10, 0, 0);

  function syncControls() {
    controls.querySelectorAll('[data-eta-case]').forEach((button) => {
      const selected = Number(button.dataset.etaCase) === scenario;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('active', selected);
    });
    const day = controls.querySelector('#s12-day');
    day.textContent = peak ? 'D · Mon peak' : 'D · Sun off-peak';
    day.setAttribute('aria-pressed', String(peak));
    const detail = controls.querySelector('#s12-equation');
    detail.setAttribute('aria-pressed', String(stage === 1));
    detail.classList.toggle('active', stage === 1);
  }

  function drawBoard(phase = lastPhase || 'setup') {
    board.setState({ scenario, peak, phase, stage, ...times });
  }

  function replay() {
    replayOrigin = lastProgress;
    raceAge = 0;
    lastPhase = '';
    times = etaExample(scenario, peak);
    drawBoard('setup');
    syncControls();
    audio.playCascade([523.25, 659.25, 783.99], 0.052);
  }

  function selectScenario(index) {
    scenario = index;
    replay();
  }

  function selectView(index) {
    stage = index;
    drawBoard();
    syncControls();
  }

  function toggleDay() {
    peak = !peak;
    replay();
  }

  function toggleEquation() {
    selectView(stage === 1 ? 0 : 1);
    audio.playClick(1800);
  }

  return {
    numberShortcuts: true,
    presentationBoardCount: VIEW_COUNT,
    presentationBoard(index) {
      if (index !== stage) selectView(index);
      return board.cutout.mesh;
    },
    preparePresentationBoard: selectView,
    prepareToLeave(id) {
      if (id !== 11 && id !== 13) return 0;
      departure = { age: 0, from: lastProgress, to: id === 11 ? 0 : 1,
        fromScale: busRig.scale.x, toScale: id === 11 ? 1.24 : 0.83 };
      return SCENE_RETURN_SECONDS;
    },
    enter(fromSlide) {
      busRig.visible = true;
      startScale = fromSlide === 11 ? 1.24 : 0.83;
      busRig.scale.setScalar(startScale);
      busRig.rotation.set(0, 0, 0);
      lastProgress = fromSlide === 13 ? 1 : 0;
      busRig.driveAlongCurve(corridor.curve, lastProgress);
      busRig.lookAtTarget(roadTarget);
      busRig.setDestinationText('ETA · STOP A → C');
      board.cutout.setHingeAngle(-Math.PI / 2);
      cameraRig.setStoryPoint({ ...STAGE, instant: fromSlide === 0 });
      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          ${ETA_SCENARIOS.map((label, index) => `<button class="slide-ctrl-btn" data-eta-case="${index}">${index + 1} · ${label}</button>`).join('')}
          <button class="slide-ctrl-btn" id="s12-day">D · Mon peak</button>
          <button class="slide-ctrl-btn cyan" id="s12-equation">E · Run + dwell</button>
          <button class="slide-ctrl-btn" id="s12-replay">R · Race again</button>
        </div>
      `);
      controls = hud.getControlsContainer();
      controls.querySelectorAll('[data-eta-case]').forEach((button) => {
        button.addEventListener('click', () => selectScenario(Number(button.dataset.etaCase)));
      });
      controls.querySelector('#s12-day').addEventListener('click', toggleDay);
      controls.querySelector('#s12-equation').addEventListener('click', toggleEquation);
      controls.querySelector('#s12-replay').addEventListener('click', replay);
      if (fromSlide === 13) {
        raceAge = SETUP_SECONDS + ETA_RUN_SECONDS;
        lastPhase = 'arrived';
        drawBoard();
        syncControls();
      } else {
        replay();
      }
    },
    update(dt, elapsed) {
      age += dt;
      if (!departure) raceAge = Math.min(SETUP_SECONDS + ETA_RUN_SECONDS, raceAge + dt);
      const frame = sampleEtaExample(raceAge - SETUP_SECONDS, times);
      let busProgress = raceAge < SETUP_SECONDS
        ? replayOrigin * (1 - MathUtils.smootherstep(raceAge, 0, SETUP_SECONDS))
        : frame.actualProgress;
      if (departure) {
        departure.age += dt;
        const progress = MathUtils.smootherstep(departure.age, 0, SCENE_RETURN_SECONDS);
        busProgress = MathUtils.lerp(departure.from, departure.to, progress);
        busRig.scale.setScalar(MathUtils.lerp(departure.fromScale, departure.toScale, progress));
      } else {
        busRig.scale.setScalar(MathUtils.lerp(startScale, 0.83, MathUtils.smootherstep(age, 0, 0.93)));
      }
      if (frame.phase !== lastPhase) {
        if (frame.phase === 'dwell') {
          busRig.brakeBounce();
          audio.playCascade([1760, 1396.91, 1046.5], 0.04);
        }
        if (frame.phase === 'arrived') {
          busRig.brakeBounce();
          audio.playChime();
        }
        lastPhase = frame.phase;
        drawBoard(frame.phase);
      }
      lastProgress = busProgress;
      busRig.driveAlongCurve(corridor.curve, busProgress);
      board.cutout.springTo(departure ? -Math.PI / 2 : 0, dt, 185, 19);
      corridor.update({ age, elapsed, ...frame, actualProgress: busProgress, scenario, peak,
        detail: stage === 1, leaving: Boolean(departure) });
    },
    onKey(key, event) {
      if (event.repeat || departure) return;
      if (/^[1-3]$/.test(key)) selectScenario(Number(key) - 1);
      const upper = key.toUpperCase();
      if (upper === 'D') toggleDay();
      if (upper === 'E') toggleEquation();
      if (upper === 'R') replay();
    },
    reset() {
      stage = 0;
      peak = true;
      selectScenario(0);
    },
    exit() {
      busRig.scale.setScalar(1);
    },
    dispose() {
      corridor.dispose();
      board.dispose();
      group.removeFromParent();
    },
  };
}
