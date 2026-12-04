import { Group } from 'three';
import { createSlide09Stack } from './slide09_stack.js';
import { createSlide09DecisionBoard } from './slide09_ui.js';

const STAGE = {
  pos: [7.45, 8.5, 22.8], target: [5.50, 4.65, -0.1], fov: 37, duration: 0.9, parallaxScale: 0.35,
};
const TIERS = ['Edge vision', 'Route ETA', 'Core sync', 'Portals'];

export function createSlide09(ctx) {
  const { root, camera, cameraRig, busRig, audio, hud, maxAnisotropy } = ctx;
  const group = new Group();
  group.name = 'slide09Techniques';
  root.add(group);

  const stack = createSlide09Stack({ camera, maxAnisotropy });
  const board = createSlide09DecisionBoard(maxAnisotropy);
  stack.group.position.set(5.5, 0, 0);
  board.group.position.set(9.35, 3.78, -0.85);
  board.group.rotation.y = 0.06;
  group.add(stack.group, board.group);

  let tier = -1;
  let quickDecision = false;
  let xray = false;
  let exploded = true;
  let leaving = false;
  let tierButtons = [];
  let blueprintButton;
  let foldButton;

  function updateControls() {
    tierButtons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(tier === i));
      button.classList.toggle('active', tier === i);
    });
    blueprintButton.setAttribute('aria-pressed', String(xray));
    blueprintButton.classList.toggle('active', xray);
    foldButton.setAttribute('aria-pressed', String(!exploded));
    foldButton.classList.toggle('active', !exploded);
    foldButton.textContent = exploded ? 'E · Fold stack' : 'E · Open stack';
  }

  function selectTier(index, sound = false) {
    const flip = sound && (!quickDecision || index !== tier);
    tier = index;
    quickDecision = sound;
    stack.setTier(index);
    board.setTier(index, quickDecision);
    board.group.scale.setScalar(quickDecision ? 1.16 : 1);
    board.group.position.x = quickDecision ? 9.87 : 9.35;
    if (flip) board.setHingeAngle(-Math.PI / 2);
    updateControls();
    if (sound) {
      audio.playClick(1100);
      audio.playLoupeTone(index);
    }
  }

  function toggleBlueprint() {
    xray = !xray;
    stack.setXray(xray);
    updateControls();
    if (xray) audio.playLoupeTone(Math.max(0, tier));
    else audio.playClick(660);
  }

  function toggleFold() {
    exploded = !exploded;
    stack.setExploded(exploded);
    updateControls();
    if (exploded) audio.playWorkbenchLift();
    else audio.playCascade([520, 440, 360, 280], 0.08);
  }

  return {
    numberShortcuts: true,
    presentationBoardCount: TIERS.length + 1,
    presentationBoard(beat) {
      if (tier !== beat - 1 || quickDecision) selectTier(beat - 1);
      return board.cutout.mesh;
    },
    preparePresentationBoard(beat) {
      selectTier(beat - 1);
    },
    prepareToLeave(slide) {
      if (slide !== 8 && slide !== 10) return 0;
      leaving = true;
      stack.setTier(-1);
      stack.setXray(false);
      stack.setExploded(slide === 10);
      stack.setHandoff(slide === 10);
      return 0.52;
    },
    enter(fromSlide) {
      busRig.visible = false;
      if (fromSlide === 10) stack.restoreFromDarkroom();
      board.setHingeAngle(-Math.PI / 2);
      cameraRig.setStoryPoint({ ...STAGE, instant: fromSlide === 0 });
      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          ${TIERS.map((label, i) => `<button class="slide-ctrl-btn" data-adr-tier="${i}" aria-pressed="false">${i + 1} · ${label}</button>`).join('')}
          <button class="slide-ctrl-btn cyan" id="s9-blueprint" aria-pressed="false">X · Blueprint</button>
          <button class="slide-ctrl-btn" id="s9-fold" aria-pressed="false">E · Fold stack</button>
        </div>
      `);
      const controls = hud.getControlsContainer();
      tierButtons = Array.from(controls.querySelectorAll('[data-adr-tier]'));
      tierButtons.forEach((button, i) => button.addEventListener('click', () => selectTier(i, true)));
      blueprintButton = controls.querySelector('#s9-blueprint');
      blueprintButton.addEventListener('click', toggleBlueprint);
      foldButton = controls.querySelector('#s9-fold');
      foldButton.addEventListener('click', toggleFold);
      audio.playWorkbenchLift();
    },
    update(dt, elapsed, boilTime) {
      board.springTo(leaving ? -Math.PI / 2 : 0, dt, 180, 17);
      stack.update(dt, elapsed, boilTime);
    },
    onPointerMove(ndc) {
      stack.setPointer(ndc.x, ndc.y);
    },
    onPointerDown(_ndc, raycaster) {
      if (leaving || !exploded || raycaster.intersectObject(board.cutout.mesh).length) return;
      const hit = raycaster.intersectObject(stack.group).find(({ object }) =>
        object.parent.visible && Number.isInteger(object.userData.tierIndex));
      if (hit) selectTier(hit.object.userData.tierIndex, true);
    },
    onKey(key, event) {
      if (leaving || event.repeat) return;
      if (/^[1-4]$/.test(key)) selectTier(Number(key) - 1, true);
      if (key.toUpperCase() === 'X') toggleBlueprint();
      if (key.toUpperCase() === 'E') toggleFold();
    },
    reset() {
      xray = false;
      exploded = true;
      stack.reset();
      selectTier(-1);
    },
    exit() {
      stack.setXray(false);
    },
    dispose() {
      board.dispose();
      stack.dispose();
      group.removeFromParent();
    },
  };
}
