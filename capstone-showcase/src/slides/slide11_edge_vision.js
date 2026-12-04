import { Group, MathUtils } from 'three';
import { createSlide11Doorway } from './slide11_doorway.js';
import { createSlide11Board } from './slide11_ui.js';
import { sampleDoorway, SCENARIO_FPS, LAST_FRAME } from './slide11_scenarios.js';

export const DOORWAY_VIEW = {
  pos: [-0.10, 9.95, 0.45], target: [-0.10, 0.68, 0.39], fov: 39,
  duration: 1.35, parallaxScale: 0,
};
const SCENARIOS = ['Normal', 'Scarf', 'Crowd'];
const SIMULATION_START = 1.42;
const ROOF_RETURN = 0.65;
export const DOORWAY_BUS_X = -1.52;
export const DOORWAY_HANDOFF_PEEL = 0.74;

export function parkDoorwayBus(busRig, peel = 0) {
  busRig.visible = true;
  busRig.position.set(DOORWAY_BUS_X, 0, 0);
  busRig.rotation.set(0, 0, 0);
  busRig.scale.setScalar(1.24);
  busRig.setRoofPeel(peel);
  busRig.setDestinationText('DOORWAY CAMERA');
}

function statusAt({ actors, complete }) {
  if (actors.some(actor => actor.status === 'counted')) return 'Two far-side observations confirmed a crossing.';
  if (actors.some(actor => actor.status === 'missing')) return 'The example baseline lost a head track.';
  if (actors.some(actor => actor.status === 'coasting')) return 'The track keeps its ID while observations resume.';
  if (complete) return 'Scenario complete. Switch views to compare the two count histories.';
  return 'Follow the head tracks across the finite doorway strip.';
}

export function createSlide11(ctx) {
  const { root, busRig, cameraRig, hud, audio, maxAnisotropy, isBoardFocused } = ctx;
  const group = new Group();
  group.name = 'slide11EdgeVision';
  root.add(group);

  const doorway = createSlide11Doorway({ maxAnisotropy });
  doorway.group.visible = false;
  busRig.add(doorway.group);
  const board = createSlide11Board(maxAnisotropy);
  board.group.position.set(2.59, 0.92, 1.61);
  board.group.rotation.x = -Math.PI / 2;
  group.add(board.group);

  let scenario = 0;
  let baseline = false;
  let density = false;
  let paused = false;
  let time = 0;
  let age = 0;
  let roofProgress = 0;
  let initialRoof = 0;
  let returnAge = null;
  let returnRoof = 0;
  let departureRoof = 0;
  let renderedFrame = -1;
  let lastCount = 0;
  let lastLoss = 0;
  let controls;

  function refresh(sound = false) {
    renderedFrame = Math.floor(time * SCENARIO_FPS);
    const sample = sampleDoorway(scenario, renderedFrame, baseline);
    const status = statusAt(sample);
    const counts = baseline ? sample.counts.baseline : sample.counts.pilot;
    const count = counts.entered + counts.exited;
    const loss = sample.actors.filter(actor => actor.status === 'missing').length;
    if (sound) {
      if (count > lastCount) audio.playChime(782, 0.14);
      if (loss > lastLoss) audio.playBuzz();
    }
    lastCount = count;
    lastLoss = loss;
    doorway.renderFrame({ actors: sample.actors, density, baseline, poseTick: Math.floor(time * 8) });
    board.setState({ scenario, baseline, paused, density, complete: sample.complete, counts: sample.counts, status });
  }

  function syncControls() {
    controls.querySelectorAll('[data-doorway-mode]').forEach(button => {
      const active = Number(button.dataset.doorwayMode) === scenario;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    for (const [id, value] of [['s11-baseline', baseline], ['s11-density', density]]) {
      const button = controls.querySelector(`#${id}`);
      button.classList.toggle('active', value);
      button.setAttribute('aria-pressed', String(value));
    }
    controls.querySelector('#s11-step').textContent = paused ? `C · Step ${renderedFrame}` : 'C · Pause';
    controls.querySelector('#s11-resume').hidden = !paused;
  }

  function select(index) {
    scenario = index;
    time = 0;
    paused = false;
    refresh();
    syncControls();
  }

  function togglePipeline() {
    baseline = !baseline;
    refresh();
    syncControls();
  }

  function toggleDensity() {
    density = !density;
    refresh();
    syncControls();
  }

  function step() {
    if (paused) time = (Math.min(renderedFrame + 1, LAST_FRAME) + 0.000001) / SCENARIO_FPS;
    paused = true;
    refresh(true);
    syncControls();
  }

  function resume() {
    if (!paused) return;
    paused = false;
    refresh();
    syncControls();
  }

  return {
    numberShortcuts: true,
    consumesF: true,
    presentationBoardCount: SCENARIOS.length,
    presentationBoard(beat) {
      if (scenario !== beat) select(beat);
      return board.cutout.mesh;
    },
    preparePresentationBoard: select,
    prepareToLeave(destination) {
      if (destination !== 10 && destination !== 12) return 0;
      returnAge = 0;
      returnRoof = roofProgress;
      departureRoof = destination === 10 ? DOORWAY_HANDOFF_PEEL : 0;
      audio.playRoofPeel();
      return ROOF_RETURN;
    },
    enter(fromSlide) {
      initialRoof = fromSlide === 10 ? DOORWAY_HANDOFF_PEEL : 0;
      roofProgress = initialRoof;
      parkDoorwayBus(busRig, initialRoof);
      cameraRig.setStoryPoint({ ...DOORWAY_VIEW, instant: fromSlide === 0 });
      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          ${SCENARIOS.map((label, i) => `<button class="slide-ctrl-btn" data-doorway-mode="${i}" aria-pressed="false">${i + 1} · ${label}</button>`).join('')}
          <button class="slide-ctrl-btn" id="s11-baseline" aria-pressed="false">P · Baseline</button>
          <button class="slide-ctrl-btn cyan" id="s11-density" aria-pressed="false">F · Density</button>
          <button class="slide-ctrl-btn" id="s11-step">C · Pause</button>
          <button class="slide-ctrl-btn" id="s11-resume" hidden>Resume</button>
        </div>
      `);
      controls = hud.getControlsContainer();
      controls.querySelectorAll('[data-doorway-mode]').forEach(button => {
        button.addEventListener('click', () => select(Number(button.dataset.doorwayMode)));
      });
      controls.querySelector('#s11-baseline').addEventListener('click', togglePipeline);
      controls.querySelector('#s11-density').addEventListener('click', toggleDensity);
      controls.querySelector('#s11-step').addEventListener('click', step);
      controls.querySelector('#s11-resume').addEventListener('click', resume);
      select(0);
      audio.playRoofPeel();
    },
    update(dt) {
      if (returnAge === null) {
        age += dt;
        roofProgress = MathUtils.lerp(initialRoof, 1, MathUtils.smoothstep(age, 0.34, 1.29));
        if (!paused && age >= SIMULATION_START && renderedFrame < LAST_FRAME) {
          time += dt;
          if (Math.floor(time * SCENARIO_FPS) !== renderedFrame) refresh(true);
        }
      } else {
        returnAge += dt;
        roofProgress = MathUtils.lerp(returnRoof, departureRoof, MathUtils.smoothstep(returnAge, 0, ROOF_RETURN));
      }
      doorway.group.visible = roofProgress > 0.78 && !isBoardFocused();
      busRig.setRoofPeel(roofProgress);
    },
    onKey(key, event) {
      if (returnAge !== null || event.repeat) return;
      if (/^[1-3]$/.test(key)) select(Number(key) - 1);
      const upper = key.toUpperCase();
      if (upper === 'P') togglePipeline();
      if (upper === 'F') toggleDensity();
      if (upper === 'C') step();
      if (key === ' ' && event.target === document.body) resume();
    },
    reset() {
      baseline = false;
      density = false;
      select(0);
    },
    exit() {
      busRig.scale.setScalar(1);
      busRig.setRoofPeel(0);
    },
    dispose() {
      doorway.group.removeFromParent();
      doorway.dispose();
      board.dispose();
      group.removeFromParent();
    },
  };
}
