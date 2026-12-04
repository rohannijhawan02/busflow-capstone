import { Group, MathUtils, Plane, Vector3 } from 'three';
import { projectData } from '../data/projectData.js';
import { createBoardAnnouncement } from '../engine/boardAnnouncement.js';
import { TERMINAL_BUS_SCALE, TERMINAL_X } from './slide15_deliverables.js';
import { createSlide17Lanyards } from './slide17_lanyards.js';
import { createSlide17Launchpad } from './slide17_launchpad.js';
import { createSlide17Passes } from './slide17_ui.js';

const CREW = ['yash', 'manthan', 'rohan', 'piyush'].map(id => projectData.team.find(member => member.id === id));
const VIEW = {
  pos: [20.1, 3.5, 12.8], target: [20.05, 2.7, -0.55], fov: 42, duration: 1.25, parallaxScale: 0.24,
};
const ARRIVAL = 1.36;
const HOIST_SECONDS = 0.68;
const FLIP_SECONDS = 0.49;
const INTRO_HIGHLIGHT = 1.6;
const CHIME_STEP = 0.3;

export function createSlide17(ctx) {
  const { root, camera, cameraRig, busRig, hud, audio, clock, goToSlide,
    isBoardFocused, clearBoardFocus, maxAnisotropy } = ctx;
  const group = new Group();
  group.name = 'slide17Crew';
  root.add(group);

  const rig = createSlide17Lanyards({ maxAnisotropy });
  const passes = createSlide17Passes({ team: CREW, maxAnisotropy });
  rig.group.position.x = 20.4;
  group.add(rig.group);
  passes.cards.forEach(({ group: card }, index) => rig.mounts[index].add(card));
  rig.hitboxes.forEach(proxy => { proxy.name = `crew-hit-${proxy.userData.member}`; });
  const announcement = createBoardAnnouncement('s17-pass-text',
    beat => passes.getAccessibleText(Math.floor(beat / 2), Boolean(beat % 2)));
  const launchpad = createSlide17Launchpad({ goToSlide, onClose: () => setDemo(false) });
  const flips = CREW.map(() => 0);
  const targets = CREW.map(() => 0);
  const flipPoses = CREW.map(() => 0);
  const pointerPlane = new Plane();
  const pointerNormal = new Vector3();
  const pointerWorld = new Vector3();
  let controls;
  let age = 0;
  let selected = -1;
  let introDone = false;
  let activeRead = -1;
  let wave = null;
  let gesture = null;
  let hoist = 0;
  let demo = false;
  let autoDemo = false;
  let departure = false;

  function updateControls() {
    for (const button of controls.querySelectorAll('[data-crew]')) {
      const index = Number(button.dataset.crew);
      button.classList.toggle('active', index === selected);
      button.setAttribute('aria-pressed', String(Boolean(targets[index])));
    }
    controls.querySelector('#s17-demo').setAttribute('aria-pressed', String(demo));
  }

  function select(index) {
    if (selected === index) return;
    selected = index;
    busRig.highlightSubsystem(CREW[index]?.subsystem ?? null);
    updateControls();
  }

  function flipPass(index) {
    introDone = true;
    wave = null;
    targets[index] = 1 - targets[index];
    select(index);
    updateControls();
    audio.playCrewFlip();
  }

  function flipAll() {
    introDone = true;
    wave = { age: 0, index: 0, to: targets.every(Boolean) ? 0 : 1 };
  }

  function releaseGesture() {
    if (gesture?.moved) rig.releaseDrag();
    gesture = null;
  }

  function setDemo(open) {
    if (open === demo) return;
    demo = open;
    if (open) {
      releaseGesture();
      clearBoardFocus();
      announcement.clear();
      wave = null;
      introDone = true;
      autoDemo = true;
      select(-1);
      launchpad.setOpacity(MathUtils.smootherstep(hoist, 0, 1));
      launchpad.show();
    } else launchpad.hide();
    updateControls();
    audio.playDemoSweep();
  }

  return {
    numberShortcuts: true,
    presentationBoardCount: CREW.length * 2,
    presentationBoard(index) {
      introDone = true;
      wave = null;
      releaseGesture();
      const member = Math.floor(index / 2);
      const reverse = index % 2;
      activeRead = index;
      if (targets[member] !== reverse) audio.playCrewFlip();
      targets[member] = reverse;
      select(member);
      updateControls();
      announcement.show(index);
      return reverse ? passes.cards[member].back : passes.cards[member].front;
    },
    onBoardReturned() {
      activeRead = -1;
      announcement.clear();
    },
    onPresentationComplete() {
      setDemo(true);
      return true;
    },
    onAdvance() { return demo; },
    prepareToLeave(id) {
      if (id !== 16) return 0;
      releaseGesture();
      wave = null;
      introDone = true;
      launchpad.hide();
      departure = true;
      return HOIST_SECONDS;
    },
    enter(fromSlide) {
      busRig.visible = true;
      busRig.position.set(TERMINAL_X, 0, 0);
      busRig.rotation.set(0, 0, 0);
      busRig.scale.setScalar(TERMINAL_BUS_SCALE);
      busRig.setDestinationText('TERMINAL · CREW');
      cameraRig.setStoryPoint({ ...VIEW, instant: fromSlide === 0 });
      announcement.mount();
      launchpad.mount();
      hud.setControlsHtml(`
        <div class="slide-ctrl-card s17-controls">
          ${CREW.map((member, index) => `<button class="slide-ctrl-btn" data-crew="${index}">${index + 1} · ${member.name.split(' ')[0]}</button>`).join('')}
          <button class="slide-ctrl-btn" id="s17-flip-all">O · Flip all</button>
          <button class="slide-ctrl-btn cyan" id="s17-demo">L · Q&amp;A</button>
        </div>`);
      controls = hud.getControlsContainer();
      for (const button of controls.querySelectorAll('[data-crew], #s17-flip-all, #s17-demo')) {
        button.addEventListener('click', () => {
          if (departure) return;
          audio.unlock();
          if (button.id === 's17-demo') setDemo(!demo);
          else if (button.id === 's17-flip-all') flipAll();
          else flipPass(Number(button.dataset.crew));
        });
      }
      updateControls();
      rig.update({ dt: 0, elapsed: 0, entry: 0, hoist: 0, flips: flipPoses, active: -1 });
    },
    update(dt) {
      const before = age;
      age += dt;
      if (before < 0.29 && age >= 0.29) audio.playCrewClasp();
      if (!introDone && age >= INTRO_HIGHLIGHT) {
        const index = Math.floor((age - INTRO_HIGHLIGHT) / CHIME_STEP);
        if (index >= CREW.length) {
          introDone = true;
          select(-1);
        } else if (index !== selected) {
          select(index);
          audio.playChime(523.25 * 2 ** (index * 3 / 12), 0.15);
        }
      }
      if (wave) {
        wave.age += dt;
        const next = Math.min(CREW.length - 1, Math.floor(wave.age / 0.13));
        if (wave.index <= next) {
          targets[wave.index] = wave.to;
          select(wave.index);
          wave.index += 1;
          updateControls();
          audio.playCrewFlip();
          if (wave.index === CREW.length) wave = null;
        }
      }
      for (let i = 0; i < CREW.length; i++) {
        const step = dt / FLIP_SECONDS;
        flips[i] += MathUtils.clamp(targets[i] - flips[i], -step, step);
        flipPoses[i] = MathUtils.smootherstep(flips[i], 0, 1);
        const lifted = isBoardFocused() && Math.floor(activeRead / 2) === i;
        rig.blanks[i].visible = !lifted;
        passes.cards[i].front.visible = !lifted || activeRead % 2 === 0;
        passes.cards[i].back.visible = !lifted || activeRead % 2 === 1;
      }
      const direction = demo || departure ? 1 : 0;
      const step = dt / HOIST_SECONDS;
      hoist += MathUtils.clamp(direction - hoist, -step, step);
      const lift = MathUtils.smootherstep(hoist, 0, 1);
      rig.update({ dt, elapsed: age, entry: MathUtils.smootherstep(age, 0, ARRIVAL),
        hoist: lift, flips: flipPoses, active: selected });
      if (demo) launchpad.setOpacity(lift);
      if (!autoDemo && !departure && age > 7.4 && clock.autoPlay && !isBoardFocused()) setDemo(true);
    },
    onPointerDown(_ndc, raycaster, event) {
      if (demo || departure || age < 0.66 || gesture || isBoardFocused() || event.button !== 0) return;
      const hit = raycaster.intersectObjects(rig.hitboxes, false)[0];
      if (!hit) return;
      gesture = { index: hit.object.userData.member, pointer: event.pointerId,
        x: event.clientX, y: event.clientY, anchor: hit.point, moved: false };
      pointerPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(pointerNormal), hit.point);
    },
    onPointerMove(_ndc, raycaster, event) {
      if (gesture?.pointer !== event.pointerId) return;
      if (!gesture.moved) {
        if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 8) return;
        introDone = true;
        gesture.moved = true;
        select(gesture.index);
        rig.beginDrag(gesture.index, gesture.anchor);
      }
      if (raycaster.ray.intersectPlane(pointerPlane, pointerWorld)) rig.dragTo(pointerWorld);
    },
    onPointerUp(_ndc, _raycaster, event) {
      if (gesture?.pointer !== event.pointerId) return;
      const { moved, index } = gesture;
      releaseGesture();
      if (!moved) flipPass(index);
    },
    onPointerCancel(event) {
      if (gesture?.pointer === event.pointerId) releaseGesture();
    },
    onKey(key, input) {
      if (departure || input.repeat) return;
      const upper = key.toUpperCase();
      if (upper === 'L' || (key === 'Escape' && demo)) setDemo(!demo);
      else if (!demo && !isBoardFocused()) {
        if (/^[1-4]$/.test(key)) flipPass(Number(key) - 1);
        else if (upper === 'O') flipAll();
      }
    },
    reset() {
      releaseGesture();
      introDone = true;
      wave = null;
      targets.fill(0);
      activeRead = -1;
      announcement.clear();
      if (demo) setDemo(false);
      select(-1);
      updateControls();
    },
    exit() { busRig.highlightSubsystem(null); },
    dispose() {
      releaseGesture();
      launchpad.dispose();
      announcement.dispose();
      passes.dispose();
      rig.dispose();
      group.removeFromParent();
    },
  };
}
