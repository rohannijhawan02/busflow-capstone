import { Euler, Group, LineCurve3, MathUtils, Quaternion, Vector2, Vector3 } from 'three';
import { createBoardAnnouncement } from '../engine/boardAnnouncement.js';
import { createSlide15Crate, PUNCH_CUT_PHASE } from './slide15_crate.js';
import { createSlide15Boards } from './slide15_ui.js';

const DELIVERABLES = ['Edge counter', 'ETA design', 'Role portals', 'Handover'];
const DYNO_X = 6.72;
export const TERMINAL_X = 16.15;
export const CRATE_X = 21.1;
export const TERMINAL_BUS_SCALE = 0.83;
const DRIVE_SECONDS = 2.05;
const UNPACK_SECONDS = 1.55;
const PUNCH_SECONDS = 0.43;
const INSPECTION_DEPTH = 2.05;
const POINTER_TILT = MathUtils.degToRad(12);
const FLAP_BEATS = [0.54, 0.65, 0.76, 0.85];
const VIEW = {
  pos: [CRATE_X - 0.3, 7.8, 13.9], target: [CRATE_X - 0.05, 0.85, 0],
  fov: 42, duration: DRIVE_SECONDS, parallaxScale: 0.14,
};

export function createSlide15(ctx) {
  const { root, busRig, camera, cameraRig, hud, audio, inspectBoard, isBoardFocused, getBoardFocusProgress, maxAnisotropy } = ctx;
  const group = new Group();
  group.name = 'slide15Deliverables';
  root.add(group);

  const crate = createSlide15Crate({ maxAnisotropy });
  const slips = createSlide15Boards(maxAnisotropy);
  group.add(crate.group);
  crate.manifestMount.add(slips.manifest);
  slips.cards.forEach((card, index) => crate.boardMounts[index].add(card.group));
  const boardMeshes = slips.cards.map(card => card.mesh);
  const route = new LineCurve3(new Vector3(DYNO_X, 0, 0), new Vector3(TERMINAL_X, 0, 0));
  const liftedArtifacts = crate.artifacts.map((artifact) => {
    const copy = artifact.clone();
    copy.name = `${artifact.name}-inspection`;
    copy.visible = false;
    group.add(copy);
    return copy;
  });
  const pointer = new Vector2();
  const viewSize = new Vector2();
  const viewPosition = new Vector3();
  const viewOrientation = new Quaternion();
  const tilt = new Quaternion();
  const tiltAngles = new Euler(0, 0, 0, 'YXZ');
  const announcement = createBoardAnnouncement('s15-packing-slip-text', slips.getAccessibleText);

  let age = 0;
  let travel = 0;
  let unpack = 0;
  let unpackTarget = 1;
  let punch = 0;
  let punching = true;
  let selected = -1;
  let driving = false;
  let returningFromLearning = false;
  let departure = null;
  let controls;

  function updateControls() {
    for (const button of controls.querySelectorAll('[data-deliverable]')) {
      const active = Number(button.dataset.deliverable) === selected;
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('active', active);
    }
    const pack = controls.querySelector('#s15-pack');
    pack.setAttribute('aria-pressed', String(unpackTarget === 0));
    pack.textContent = unpackTarget === 1 ? 'P · Pack' : 'P · Unpack';
  }

  function select(index) {
    selected = index;
    updateControls();
  }

  function show(index) {
    if (departure || isBoardFocused()) return;
    unpackTarget = 1;
    select(index);
    announcement.show(index);
    inspectBoard(boardMeshes[index]);
  }

  function togglePacking() {
    if (departure) return;
    unpackTarget = 1 - unpackTarget;
    if (unpackTarget === 0 && !isBoardFocused()) selected = -1;
    updateControls();
  }

  function replayPunch() {
    if (departure) return;
    unpackTarget = 1;
    punch = 0;
    punching = true;
    slips.setPunchCount(0);
    updateControls();
  }

  function updateInspection(index) {
    const progress = MathUtils.smootherstep(getBoardFocusProgress(), 0, 1);
    crate.artifacts.forEach((artifact, i) => {
      const inFlight = i === index && progress > 0;
      artifact.visible = !inFlight;
      liftedArtifacts[i].visible = inFlight;
    });
    if (index < 0 || progress === 0) return;

    const source = crate.artifacts[index];
    const artifact = liftedArtifacts[index];
    camera.updateWorldMatrix(true, false);
    camera.getViewSize(INSPECTION_DEPTH, viewSize);
    viewPosition.set(viewSize.x * 0.449, -viewSize.y * 0.29, -INSPECTION_DEPTH).applyMatrix4(camera.matrixWorld);
    const scale = Math.min(viewSize.x * 0.072 / 1.55, viewSize.y * 0.115 / 1.25);
    tiltAngles.set(0.64 + pointer.y * POINTER_TILT, pointer.x * POINTER_TILT, 0, 'YXZ');
    camera.getWorldQuaternion(viewOrientation).multiply(tilt.setFromEuler(tiltAngles));
    source.getWorldPosition(artifact.position).lerp(viewPosition, progress);
    source.getWorldQuaternion(artifact.quaternion).slerp(viewOrientation, progress);
    artifact.scale.setScalar(MathUtils.lerp(1, scale, progress));
  }

  function place() {
    busRig.driveAlongCurve(route, travel);
    crate.group.position.set(CRATE_X + 2.25 * (1 - MathUtils.smootherstep(travel, 0.45, 1)), 0, 0);
    crate.update({ unpack: MathUtils.smoothstep(unpack, 0, 1), punch, elapsed: age, selected });
    const unfolded = unpack >= 0.72;
    const focused = isBoardFocused();
    const paperReveal = departure && !departure.backToDyno
      ? 1 - MathUtils.smootherstep(departure.age, 0, departure.duration)
      : returningFromLearning ? MathUtils.smootherstep(age, 0, 0.68) : 1;
    slips.manifest.scale.setScalar(paperReveal);
    updateInspection(focused ? selected : -1);
    slips.cards.forEach(({ group: board }, index) => {
      const active = focused && selected === index;
      board.visible = unfolded || active;
      board.scale.setScalar(active ? Math.max(0.035, paperReveal) : paperReveal);
      if (active) {
        // A focus can start while the slip's folded mount is hidden at scale zero.
        const mount = crate.boardMounts[index];
        mount.visible = true;
        mount.scale.setScalar(Math.max(0.035, mount.scale.x));
      }
    });
  }

  return {
    numberShortcuts: true,
    presentationBoardCount: boardMeshes.length,
    presentationBoard(index) {
      unpackTarget = 1;
      select(index);
      announcement.show(index);
      return boardMeshes[index];
    },
    preparePresentationBoard: select,
    onBoardReturned: announcement.clear,
    prepareToLeave(id) {
      if (id !== 14 && id !== 16) return 0;
      const backToDyno = id === 14;
      const duration = backToDyno ? Math.max(0.7, travel * DRIVE_SECONDS) : 0.68;
      departure = { age: 0, backToDyno, duration, travel, unpack };
      if (backToDyno) {
        cameraRig.setStoryPoint({
          ...VIEW, pos: [DYNO_X + 0.6, 5.1, 14.3], target: [DYNO_X + 0.5, 1.0, 0], duration,
        });
      }
      return duration;
    },
    enter(fromSlide) {
      announcement.mount();
      driving = fromSlide === 14;
      returningFromLearning = fromSlide === 16;
      travel = driving ? 0 : 1;
      if (fromSlide === 16) {
        unpack = 1;
        punch = 4;
        punching = false;
        slips.setPunchCount(4);
      }
      busRig.visible = true;
      busRig.scale.setScalar(TERMINAL_BUS_SCALE);
      busRig.setDestinationText('TERMINAL · HANDOVER');
      place();
      cameraRig.setStoryPoint({ ...VIEW, instant: fromSlide === 0 });
      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          ${DELIVERABLES.map((name, index) => `<button class="slide-ctrl-btn" data-deliverable="${index}">${index + 1} · ${name}</button>`).join('')}
          <button class="slide-ctrl-btn" id="s15-pack">P · Pack</button>
          <button class="slide-ctrl-btn cyan" id="s15-punch">T · Punch manifest</button>
        </div>
      `);
      controls = hud.getControlsContainer();
      for (const button of controls.querySelectorAll('[data-deliverable]')) {
        button.addEventListener('click', () => show(Number(button.dataset.deliverable)));
      }
      controls.querySelector('#s15-pack').addEventListener('click', () => {
        audio.unlock();
        togglePacking();
      });
      controls.querySelector('#s15-punch').addEventListener('click', () => {
        audio.unlock();
        replayPunch();
      });
      updateControls();
    },
    update(dt) {
      age += dt;
      if (departure) {
        departure.age += dt;
        const progress = MathUtils.smootherstep(departure.age, 0, departure.duration);
        travel = MathUtils.lerp(departure.travel, departure.backToDyno ? 0 : 1, progress);
        unpack = MathUtils.lerp(departure.unpack, departure.backToDyno ? 0 : 1, progress);
      } else {
        if (driving) {
          travel = MathUtils.smootherstep(age, 0, DRIVE_SECONDS);
          if (travel === 1) {
            driving = false;
            busRig.brakeBounce();
          }
        }
        const previousUnpack = unpack;
        if (travel > 0.94) {
          const step = dt / UNPACK_SECONDS;
          unpack += MathUtils.clamp(unpackTarget - unpack, -step, step);
        }
        if (previousUnpack === 0 && unpack > 0) audio.playTapePeel();
        for (const beat of FLAP_BEATS) {
          if (previousUnpack < beat && unpack >= beat) audio.playPopThump(95);
        }
        if (unpack < 0.35 && punch > 0) {
          punch = 0;
          punching = true;
          slips.setPunchCount(0);
        }
        if (unpack === 1 && punching) {
          const previousCount = Math.floor(punch + (1 - PUNCH_CUT_PHASE));
          punch = Math.min(4, punch + dt / PUNCH_SECONDS);
          const count = Math.floor(punch + (1 - PUNCH_CUT_PHASE));
          if (previousCount !== count) {
            slips.setPunchCount(count);
            audio.playClick(2400);
          }
          if (punch === 4) punching = false;
        }
      }
      place();
    },
    onPointerMove(ndc) { pointer.copy(ndc); },
    onPointerDown(_ndc, raycaster) {
      if (unpack < 0.72 || isBoardFocused() || departure) return;
      const hit = raycaster.intersectObjects([...boardMeshes, ...crate.hitboxes], false)[0];
      if (!hit) return;
      const index = hit.object.userData.deliverable ?? boardMeshes.indexOf(hit.object);
      if (index >= 0 && index < DELIVERABLES.length) show(index);
    },
    onKey(key, input) {
      if (input.repeat || departure) return;
      if (/^[1-4]$/.test(key)) show(Number(key) - 1);
      else if (key.toUpperCase() === 'P') togglePacking();
      else if (key.toUpperCase() === 'T') replayPunch();
    },
    reset() {
      unpackTarget = 1;
      select(-1);
      announcement.clear();
    },
    dispose() {
      announcement.dispose();
      slips.dispose();
      crate.dispose();
      group.removeFromParent();
    },
  };
}
