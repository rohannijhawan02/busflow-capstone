import { Group, MathUtils, Raycaster, Vector2 } from 'three';
import { projectData } from '../data/projectData.js';
import { createSlide10Line, DARKROOM_RETURN_SECONDS, DOORWAY_HANDOFF_SECONDS } from './slide10_line.js';
import { createSlide10Print } from './slide10_print.js';
import { DOORWAY_BUS_X, DOORWAY_HANDOFF_PEEL, DOORWAY_VIEW, parkDoorwayBus } from './slide11_edge_vision.js';

const STAGE = {
  pos: [6.4, 8.1, 24.7], target: [5.5, 4.9, 0], fov: 37,
  duration: 1.05, parallaxScale: 0.3,
};
const LABELS = ['Passenger', 'Driver', 'Authority', 'Edge vision'];
const DEVELOP_START = 1.05;
const ANNOTATE_START = 0.42;
const BUS_OFFSTAGE_X = -18;

export function createSlide10(ctx) {
  const { root, busRig, camera, cameraRig, hud, audio, inspectBoard, maxAnisotropy } = ctx;
  const group = new Group();
  group.name = 'slide10Darkroom';
  root.add(group);

  const line = createSlide10Line({ maxAnisotropy });
  line.group.position.set(5.5, 0, 0);
  group.add(line.group);
  const prints = projectData.snapshots.map((snapshot, index) => {
    const print = createSlide10Print({ snapshot, maxAnisotropy });
    print.mesh.userData.photoIndex = index;
    line.frameAnchors[index].add(print.group);
    return print;
  });
  const photoMeshes = prints.map(({ mesh }) => mesh);
  const piReference = createSlide10Print({ snapshot: projectData.piDeploymentReference, maxAnisotropy });
  piReference.mesh.userData.photoIndex = 3;
  piReference.mesh.userData.piReference = true;
  piReference.group.visible = false;
  piReference.setDevelop(1);
  line.frameAnchors[3].add(piReference.group);
  const zoomRay = new Raycaster();
  const pointer = new Vector2();

  let selected = -1;
  let activePrint;
  let pointerSeen = false;
  let developAge = 0;
  let annotationAge = 0;
  let zoomed = false;
  let leaving = false;
  let doorwayApproachAge = null;
  let doorwayReturnAge = null;
  let anchorU = 0.5;
  let anchorV = 0.5;
  let buttons = [];

  function releaseZoom() {
    activePrint?.setZoom(1);
    zoomed = false;
  }

  function releaseZoomKey(event) {
    if (event.key.toUpperCase() === 'Z') releaseZoom();
  }

  function select(index, print = prints[index]) {
    if (index === selected && activePrint === print) return;
    releaseZoom();
    activePrint?.setAnnotations(0);
    selected = index;
    activePrint = print;
    piReference.group.visible = activePrint === piReference;
    prints[3].group.visible = !piReference.group.visible;
    annotationAge = 0;
    anchorU = anchorV = 0.5;
    line.setUnclipped(index);
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index));
      button.classList.toggle('active', i === index);
    });
    audio.playClick(1650);
  }

  function inspect(index, print = prints[index]) {
    if (inspectBoard(print.mesh)) select(index, print);
  }

  function showPiReference() {
    inspect(3, activePrint === piReference ? prints[3] : piReference);
  }

  function pointAtPrint(raycaster) {
    if (!activePrint) return;
    const hit = raycaster.intersectObject(activePrint.mesh, false)[0];
    if (!hit?.uv || hit.face.materialIndex !== 4) return;
    const point = activePrint.imagePoint(hit.uv);
    if (!point) return;
    anchorU = point.x;
    anchorV = point.y;
  }

  function replay() {
    releaseZoom();
    developAge = DEVELOP_START;
    annotationAge = 0;
    audio.playPhotoDevelop();
  }

  return {
    numberShortcuts: true,
    presentationBoardCount: prints.length,
    presentationBoard(beat) {
      select(beat);
      return prints[beat].mesh;
    },
    onBoardReturned() {
      select(-1);
    },
    prepareToLeave(slide) {
      if (slide !== 9 && slide !== 11) return 0;
      leaving = true;
      select(-1);
      if (slide === 9) {
        line.retract();
        return DARKROOM_RETURN_SECONDS;
      }
      parkDoorwayBus(busRig);
      busRig.position.x = BUS_OFFSTAGE_X;
      doorwayApproachAge = 0;
      cameraRig.setStoryPoint({ ...DOORWAY_VIEW, duration: DOORWAY_HANDOFF_SECONDS });
      line.approachDoorway();
      return DOORWAY_HANDOFF_SECONDS;
    },
    enter(fromSlide) {
      busRig.visible = false;
      if (fromSlide === 11) {
        parkDoorwayBus(busRig, DOORWAY_HANDOFF_PEEL);
        doorwayReturnAge = 0;
        line.returnFromDoorway();
        developAge = 3.1;
      }
      cameraRig.setStoryPoint({ ...STAGE, instant: fromSlide === 0 });
      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          ${LABELS.map((label, index) => `<button class="slide-ctrl-btn" data-photo="${index}" aria-pressed="false">${index + 1} · ${label}</button>`).join('')}
          <button class="slide-ctrl-btn" id="s10-pi">H · Pi setup</button>
          <button class="slide-ctrl-btn cyan" id="s10-develop">D · Develop prints</button>
        </div>
      `);
      const controls = hud.getControlsContainer();
      buttons = Array.from(controls.querySelectorAll('[data-photo]'));
      buttons.forEach((button, index) => button.addEventListener('click', () => inspect(index)));
      controls.querySelector('#s10-pi').addEventListener('click', showPiReference);
      controls.querySelector('#s10-develop').addEventListener('click', replay);
      window.addEventListener('keyup', releaseZoomKey);
      window.addEventListener('blur', releaseZoom);
      audio.playClick(1650);
    },
    update(dt, elapsed, boilTime) {
      line.update(dt, elapsed, boilTime);
      if (doorwayApproachAge !== null) {
        doorwayApproachAge += dt;
        const entrance = MathUtils.smootherstep(doorwayApproachAge, 0, DOORWAY_HANDOFF_SECONDS * 0.77);
        const peel = MathUtils.smootherstep(doorwayApproachAge, 0.26, DOORWAY_HANDOFF_SECONDS);
        busRig.position.x = MathUtils.lerp(BUS_OFFSTAGE_X, DOORWAY_BUS_X, entrance);
        busRig.setRoofPeel(DOORWAY_HANDOFF_PEEL * peel);
      }
      if (doorwayReturnAge !== null) {
        doorwayReturnAge += dt;
        const progress = MathUtils.smootherstep(doorwayReturnAge, 0.24, DOORWAY_HANDOFF_SECONDS);
        busRig.position.x = MathUtils.lerp(DOORWAY_BUS_X, BUS_OFFSTAGE_X, progress);
        busRig.setRoofPeel(DOORWAY_HANDOFF_PEEL * (1 - progress));
        if (progress === 1) {
          busRig.visible = false;
          doorwayReturnAge = null;
        }
      }
      if (developAge < DEVELOP_START && developAge + dt >= DEVELOP_START) audio.playPhotoDevelop();
      developAge = Math.min(3.1, developAge + dt);
      prints.forEach((print, index) => {
        const start = DEVELOP_START + index * 0.18;
        print.setDevelop(MathUtils.smoothstep(developAge, start, start + 1.37));
      });
      if (activePrint && activePrint !== piReference) {
        if (annotationAge < ANNOTATE_START && annotationAge + dt >= ANNOTATE_START) audio.playPencilAnnotation();
        annotationAge = Math.min(1.4, annotationAge + dt);
        activePrint.setAnnotations(MathUtils.smoothstep(annotationAge, ANNOTATE_START, 1.15));
      }
    },
    onPointerMove(ndc, raycaster) {
      pointer.copy(ndc);
      pointerSeen = true;
      line.setPointer(ndc.x);
      pointAtPrint(raycaster);
      if (zoomed) activePrint.setZoom(2.2, anchorU, anchorV);
    },
    onPointerDown(ndc, raycaster) {
      pointer.copy(ndc);
      pointerSeen = true;
      if (activePrint === piReference) return;
      const hit = raycaster.intersectObjects(photoMeshes, false)[0];
      if (hit) inspect(hit.object.userData.photoIndex);
    },
    onKey(key, event) {
      if (leaving || event.repeat) return;
      if (/^[1-4]$/.test(key)) inspect(Number(key) - 1);
      const upper = key.toUpperCase();
      if (upper === 'D') replay();
      if (upper === 'H') showPiReference();
      if (upper === 'Z' && activePrint) {
        developAge = 3.1;
        zoomed = true;
        if (pointerSeen) {
          zoomRay.setFromCamera(pointer, camera);
          pointAtPrint(zoomRay);
        }
        activePrint.setDevelop(1);
        activePrint.setZoom(2.2, anchorU, anchorV);
      }
    },
    reset() {
      select(-1);
    },
    dispose() {
      window.removeEventListener('keyup', releaseZoomKey);
      window.removeEventListener('blur', releaseZoom);
      prints.forEach((print) => print.dispose());
      piReference.dispose();
      line.dispose();
      group.removeFromParent();
    },
  };
}
