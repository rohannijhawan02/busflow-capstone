import { Group, MathUtils } from 'three';
import { createSlide13Theater } from './slide13_theater.js';
import { createSlide13Boards } from './slide13_ui.js';

const ROLES = ['Passenger', 'Driver', 'Authority'];
const STOP_C = 6.72;
const CAPACITY = 50;
const INITIAL_COUNT = 24;
const PULSE_SECONDS = 1.2;
const FLIP_SECONDS = 0.65;
const FOLD_SECONDS = 0.72;
const VIEW = {
  pos: [STOP_C, 4.9, 16], target: [STOP_C, 2.85, -0.40], fov: 42, duration: 1.15, parallaxScale: 0.40,
};

export function createSlide13(ctx) {
  const { root, busRig, cameraRig, hud, audio, maxAnisotropy, inspectBoard, replaceFocusedBoard } = ctx;
  const group = new Group();
  group.name = 'slide13Roles';
  root.add(group);
  const theater = createSlide13Theater({ maxAnisotropy });
  const boards = createSlide13Boards(maxAnisotropy);
  group.position.x = STOP_C;
  group.add(theater.group);
  boards.cards.forEach((card, index) => {
    card.photoMesh.userData.portalCapture = true;
    theater.wingMounts[index].add(card.group);
  });

  let age = 0;
  let foldAge = null;
  let foldStartAge = 0;
  let activeRole = -1;
  let focusedRole = null;
  let count = INITIAL_COUNT;
  let alert = false;
  let event = 'idle';
  let eventAge = PULSE_SECONDS;
  const pendingEvents = [];
  let flip = 0;
  let targetFlip = 0;
  let pendingPhotoInspection = null;
  let introDispatched = false;
  let controls;

  function currentMesh(index) {
    const { frontMesh, photoMesh } = boards.cards[index];
    return targetFlip === 1 ? photoMesh : frontMesh;
  }

  function updateControls() {
    controls.querySelectorAll('[data-workflow-role]').forEach((button) => {
      const selected = Number(button.dataset.workflowRole) === activeRole;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('active', selected);
    });
    const photo = controls.querySelector('#s13-flip');
    photo.setAttribute('aria-pressed', String(targetFlip === 1));
    photo.classList.toggle('active', targetFlip === 1);
  }

  function selectRole(index) {
    if (index === activeRole) return;
    activeRole = index;
    const pan = index < 0 ? 0 : (index - 1) * 0.74;
    cameraRig.setStoryPoint({
      ...VIEW, pos: [STOP_C + pan, VIEW.pos[1], VIEW.pos[2]],
      target: [STOP_C + pan, VIEW.target[1], VIEW.target[2]], duration: 0.85,
    });
    updateControls();
  }

  function updateBoard() {
    boards.setState({ count, capacity: CAPACITY, alert, event });
    const addRider = controls.querySelector('#s13-count');
    addRider.disabled = count === CAPACITY;
    addRider.setAttribute('aria-label', `Add rider. Simulated count ${count} of ${CAPACITY}.`);
    controls.querySelector('#s13-alert').setAttribute('aria-label',
      alert ? 'Replay simulated driver alert. Authority received the alert.' : 'Send a simulated driver alert.');
  }

  function dispatch(next) {
    if (foldAge !== null) return;
    if (next === 'count' && count + pendingEvents.filter(kind => kind === 'count').length >= CAPACITY) return;
    introDispatched = true;
    if (eventAge < PULSE_SECONDS) {
      pendingEvents.push(next);
      return;
    }
    startPulse(next);
  }

  function startPulse(next) {
    event = next;
    eventAge = 0;
    if (next === 'count') {
      count += 1;
      audio.playCascade([659.25, 783.99, 987.77], 0.048);
    } else {
      alert = true;
      audio.playCascade([261.63, 391.99], 0.085);
    }
    busRig.highlightSubsystem('app');
  }

  function togglePhotos() {
    if (foldAge !== null) return;
    targetFlip = 1 - targetFlip;
    pendingPhotoInspection = focusedRole;
    updateControls();
    audio.playClick(1300);
  }

  function reset() {
    count = INITIAL_COUNT;
    alert = false;
    event = 'idle';
    eventAge = PULSE_SECONDS;
    pendingEvents.length = 0;
    targetFlip = 0;
    pendingPhotoInspection = focusedRole = null;
    introDispatched = true;
    selectRole(-1);
    updateControls();
    updateBoard();
    busRig.highlightSubsystem(null);
  }

  return {
    numberShortcuts: true,
    presentationBoardCount: ROLES.length,
    presentationBoard(index) {
      selectRole(index);
      focusedRole = index;
      return currentMesh(index);
    },
    onBoardReturned() { pendingPhotoInspection = focusedRole = null; },
    preparePresentationBoard: selectRole,
    prepareToLeave(id) {
      if (id !== 12 && id !== 14) return 0;
      foldAge = 0;
      foldStartAge = Math.min(age, 1.2);
      pendingPhotoInspection = null;
      pendingEvents.length = 0;
      busRig.highlightSubsystem(null);
      return FOLD_SECONDS;
    },
    enter(fromSlide) {
      busRig.visible = true;
      busRig.position.set(STOP_C, 0, 0);
      busRig.rotation.set(0, 0, 0);
      busRig.scale.setScalar(0.83);
      busRig.setDestinationText('BUSFLOW · THREE ROLES');
      cameraRig.setStoryPoint({ ...VIEW, instant: fromSlide === 0 });
      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          ${ROLES.map((role, index) => `<button class="slide-ctrl-btn" data-workflow-role="${index}">${index + 1} · ${role}</button>`).join('')}
          <button class="slide-ctrl-btn cyan" id="s13-count">S · Add rider</button>
          <button class="slide-ctrl-btn" id="s13-alert">H · Driver alert</button>
          <button class="slide-ctrl-btn" id="s13-flip">V · Flip to captures</button>
        </div>
      `);
      controls = hud.getControlsContainer();
      controls.querySelectorAll('[data-workflow-role]').forEach((button) => {
        button.addEventListener('click', () => selectRole(Number(button.dataset.workflowRole)));
      });
      controls.querySelector('#s13-count').addEventListener('click', () => dispatch('count'));
      controls.querySelector('#s13-alert').addEventListener('click', () => dispatch('alert'));
      controls.querySelector('#s13-flip').addEventListener('click', togglePhotos);
      updateControls();
      updateBoard();
      audio.playPopThump(118);
    },
    update(dt, elapsed) {
      age += dt;
      if (foldAge !== null) foldAge += dt;
      if (!introDispatched && age >= 1.55 && foldAge === null) dispatch('count');
      const step = dt / FLIP_SECONDS;
      flip += MathUtils.clamp(targetFlip - flip, -step, step);
      if (eventAge < PULSE_SECONDS) {
        eventAge = Math.min(PULSE_SECONDS, eventAge + dt);
        if (eventAge === PULSE_SECONDS) {
          updateBoard();
          const next = pendingEvents.shift();
          if (next) startPulse(next);
          else busRig.highlightSubsystem(null);
        }
      }
      const animatedAge = foldAge === null ? age : foldStartAge * (1 - MathUtils.clamp(foldAge / FOLD_SECONDS, 0, 1));
      theater.update({ age: animatedAge, elapsed, activeRole, flip: MathUtils.smootherstep(flip, 0, 1),
        event, pulse: eventAge / PULSE_SECONDS, leaving: foldAge !== null });
      if (pendingPhotoInspection !== null && flip === targetFlip) {
        replaceFocusedBoard(currentMesh(pendingPhotoInspection));
        pendingPhotoInspection = null;
      }
    },
    onPointerDown(_ndc, raycaster) {
      if (foldAge !== null || flip !== targetFlip) return;
      const meshes = ROLES.map((_, index) => currentMesh(index));
      const hit = raycaster.intersectObjects(meshes, false)[0];
      if (!hit) return;
      const role = meshes.indexOf(hit.object);
      selectRole(role);
      if (inspectBoard(hit.object)) focusedRole = role;
    },
    onKey(key, input) {
      if (input.repeat || foldAge !== null) return;
      if (/^[1-3]$/.test(key)) selectRole(Number(key) - 1);
      const upper = key.toUpperCase();
      if (upper === 'S') dispatch('count');
      if (upper === 'H') dispatch('alert');
      if (upper === 'V') togglePhotos();
    },
    reset,
    exit() { busRig.highlightSubsystem(null); },
    dispose() {
      boards.dispose();
      theater.dispose();
      group.removeFromParent();
    },
  };
}
