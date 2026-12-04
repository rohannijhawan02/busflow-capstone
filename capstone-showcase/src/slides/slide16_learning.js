import { Group, MathUtils } from 'three';
import { createBoardAnnouncement } from '../engine/boardAnnouncement.js';
import { createSlide15Crate } from './slide15_crate.js';
import { CRATE_X, TERMINAL_BUS_SCALE, TERMINAL_X } from './slide15_deliverables.js';
import { createSlide16Easel } from './slide16_easel.js';
import { createSlide16Notes, SLIDE16_LABELS } from './slide16_ui.js';

const IDS = ['T1', 'T2', 'T3', 'P1', 'P2', 'P3'];
const RAISE_SECONDS = 1.28;
const LOWER_SECONDS = 0.84;
const VIEW = {
  pos: [20.2, 4.35, 12.5], target: [20.1, 2.65, -0.9], fov: 42, duration: 1.25, parallaxScale: 0.19,
};

export function createSlide16(ctx) {
  const { root, busRig, cameraRig, hud, audio, isBoardFocused, maxAnisotropy } = ctx;
  const group = new Group();
  group.name = 'slide16Learning';
  root.add(group);

  const notes = createSlide16Notes(maxAnisotropy);
  const easel = createSlide16Easel({ maxAnisotropy, assumptionTextures: notes.assumptionTextures });
  const crate = createSlide15Crate({ maxAnisotropy });
  crate.update({ unpack: 1, punch: 4 });
  crate.group.position.x = CRATE_X;
  crate.group.getObjectByName('north-lid').visible = false;
  easel.group.position.x = CRATE_X;
  group.add(crate.group, easel.group);
  notes.cards.forEach(({ group: card }, index) => easel.noteMounts[index].add(card));

  const announcement = createBoardAnnouncement('s16-lesson-text', notes.getAccessibleText);
  const curls = IDS.map(() => 0);
  const targets = IDS.map(() => 0);
  const targetsOnStage = [...easel.hitboxes, easel.eraserHitbox];
  easel.hitboxes.forEach(hitbox => { hitbox.name = `learning-note-hit-${hitbox.userData.lesson}`; });
  easel.eraserHitbox.name = 'learning-eraser-hit';
  let age = 0;
  let raise = 0;
  let automatic = true;
  let hovered = -1;
  let spotlight = -1;
  let focusedLesson = -1;
  let drag = null;
  let departure = null;
  let controls;

  function updateControls() {
    for (const button of controls.querySelectorAll('[data-learning-note]')) {
      const expanded = targets[Number(button.dataset.learningNote)] >= 0.5;
      button.classList.toggle('active', expanded);
      button.setAttribute('aria-pressed', String(expanded));
    }
    for (const button of controls.querySelectorAll('[data-learning-column]')) {
      const active = Number(button.dataset.learningColumn) === spotlight;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    const all = targets.every(value => value >= 0.5);
    const eraser = controls.querySelector('#s16-eraser');
    eraser.textContent = all ? 'E · Reset' : 'E · Reveal';
    eraser.setAttribute('aria-label', all ? 'Reset all notes' : 'Reveal all notes');
    eraser.setAttribute('aria-pressed', String(all));
  }

  function toggleNote(index) {
    automatic = false;
    targets[index] = targets[index] < 0.5 ? 1 : 0;
    updateControls();
    audio.playStickyPeel();
  }

  function toggleAll() {
    automatic = false;
    const all = targets.every(value => value >= 0.5);
    targets.fill(all ? 0 : 1);
    updateControls();
    audio.playStickyPeel();
  }

  function toggleColumn(column) {
    spotlight = spotlight === column ? -1 : column;
    updateControls();
    audio.playPencilAnnotation();
  }

  function hitOnStage(raycaster) {
    if (raise < 0.95 || departure || isBoardFocused()) return null;
    return raycaster.intersectObjects(targetsOnStage, false)[0]?.object ?? null;
  }

  function place() {
    easel.update({ raise, curls, hovered, spotlight, elapsed: age });
    if (focusedLesson >= 0 && isBoardFocused()) {
      const seat = easel.noteMounts[focusedLesson].parent;
      seat.visible = true;
      // BoardFocus needs an invertible parent while the board unfolds.
      seat.scale.setScalar(Math.max(0.035, seat.scale.x));
    }
    crate.group.position.y = -0.82 * raise;
    crate.group.visible = raise < 1;
  }

  return {
    numberShortcuts: true,
    presentationBoardCount: IDS.length,
    presentationBoard(index) {
      drag = null;
      hovered = -1;
      automatic = false;
      focusedLesson = index;
      if (spotlight !== Math.floor(index / 3)) spotlight = -1;
      if (targets[index] !== 1) audio.playStickyPeel();
      targets[index] = 1;
      updateControls();
      announcement.show(index);
      return notes.cards[index].mesh;
    },
    onBoardReturned() {
      focusedLesson = -1;
      announcement.clear();
    },
    prepareToLeave(id) {
      if (id !== 15 && id !== 17) return 0;
      drag = null;
      hovered = -1;
      departure = { toCrew: id === 17, elapsed: 0, raise };
      return LOWER_SECONDS;
    },
    enter(fromSlide) {
      announcement.mount();
      busRig.visible = true;
      busRig.position.set(TERMINAL_X, 0, 0);
      busRig.rotation.set(0, 0, 0);
      busRig.scale.setScalar(TERMINAL_BUS_SCALE);
      busRig.setDestinationText('TERMINAL · LEARNING');
      cameraRig.setStoryPoint({ ...VIEW, instant: fromSlide === 0 });
      place();
      hud.setControlsHtml(`
        <div class="slide-ctrl-card slide16-controls">
          ${IDS.map((id, index) => `<button class="slide-ctrl-btn" data-learning-note="${index}" title="Reveal ${id}">${index + 1} · ${id}</button>`).join('')}
          <button class="slide-ctrl-btn cyan" id="s16-eraser">E · Reveal all</button>
          <button class="slide-ctrl-btn" data-learning-column="0">T · Technical</button>
          <button class="slide-ctrl-btn" data-learning-column="1">P · Professional</button>
        </div>
      `);
      controls = hud.getControlsContainer();
      for (const button of controls.querySelectorAll('[data-learning-note], [data-learning-column], #s16-eraser')) {
        if (button.dataset.learningNote !== undefined) button.title = SLIDE16_LABELS[Number(button.dataset.learningNote)];
        button.addEventListener('click', () => {
          if (departure) return;
          audio.unlock();
          if (button.dataset.learningNote !== undefined) toggleNote(Number(button.dataset.learningNote));
          else if (button.dataset.learningColumn !== undefined) toggleColumn(Number(button.dataset.learningColumn));
          else toggleAll();
        });
      }
      updateControls();
    },
    update(dt) {
      age += dt;
      if (departure) {
        departure.elapsed += dt;
        const t = MathUtils.smootherstep(departure.elapsed, 0, LOWER_SECONDS);
        raise = departure.toCrew ? departure.raise : departure.raise * (1 - t);
        easel.group.position.y = departure.toCrew ? -4.92 * t : 0;
      } else {
        raise = MathUtils.smootherstep(age, 0, RAISE_SECONDS);
        let changed = false;
        for (let index = 0; index < IDS.length; index++) {
          if (automatic && targets[index] === 0 && age >= 1.36 + index * 0.27) {
            targets[index] = 1;
            changed = true;
            audio.playStickyPeel();
          }
          const next = MathUtils.damp(curls[index], targets[index], 10, dt);
          curls[index] = Math.abs(next - targets[index]) < 0.002 ? targets[index] : next;
        }
        if (changed) updateControls();
      }
      place();
    },
    onPointerDown(_ndc, raycaster, event) {
      if (drag || event.button !== 0) return;
      const hit = hitOnStage(raycaster);
      if (hit === easel.eraserHitbox) toggleAll();
      else if (hit) {
        const index = hit.userData.lesson;
        automatic = false;
        drag = { index, id: event.pointerId, x: event.clientX, y: event.clientY,
          start: curls[index], target: targets[index], moved: false };
      }
    },
    onPointerMove(_ndc, raycaster, event) {
      if (!drag) {
        hovered = hitOnStage(raycaster)?.userData.lesson ?? -1;
        return;
      }
      if (drag.id !== event.pointerId) return;
      const dx = drag.x - event.clientX;
      const dy = drag.y - event.clientY;
      if (!drag.moved && Math.hypot(dx, dy) < 8) return;
      drag.moved = true;
      const next = MathUtils.clamp(drag.start + (dx + dy) / 174, 0, 1);
      targets[drag.index] = curls[drag.index] = next;
    },
    onPointerUp(_ndc, _raycaster, event) {
      if (!drag || drag.id !== event.pointerId) return;
      const { index, moved } = drag;
      drag = null;
      if (!moved) toggleNote(index);
      else {
        targets[index] = curls[index] >= 0.5 ? 1 : 0;
        updateControls();
        audio.playStickyPeel();
      }
    },
    onPointerCancel(event) {
      if (!drag || drag.id !== event.pointerId) return;
      targets[drag.index] = drag.target;
      drag = null;
      hovered = -1;
      updateControls();
    },
    onKey(key, input) {
      if (departure || input.repeat || isBoardFocused()) return;
      const upper = key.toUpperCase();
      if (/^[1-6]$/.test(key)) toggleNote(Number(key) - 1);
      else if (upper === 'E') toggleAll();
      else if (upper === 'T') toggleColumn(0);
      else if (upper === 'P') toggleColumn(1);
    },
    reset() {
      automatic = false;
      drag = null;
      hovered = spotlight = focusedLesson = -1;
      targets.fill(0);
      announcement.clear();
      updateControls();
    },
    dispose() {
      announcement.dispose();
      easel.dispose();
      notes.dispose();
      crate.dispose();
      group.removeFromParent();
    },
  };
}
