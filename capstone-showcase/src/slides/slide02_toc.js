import * as THREE from 'three';
import { createSlide02Map } from './slide02_map.js';
import { createSlide02PreviewBanner, createSlide02StopSignposts } from './slide02_ui.js';

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export const TRANSIT_STOPS = [
  {
    id: 'stop1',
    u: 0.0,
    label: 'Commute Chaos & Scope',
    slideRange: '03–05',
    targetSlide: 3,
    x: -4.95,
    z: 1.55,
    color: '#E63946',
    summary: 'Stop 01 [03–05] · Blind Transit Reality, Retrofit Scope Ring & Engineering Objectives',
  },
  {
    id: 'stop2',
    u: 0.2,
    label: 'Existing Roadblocks',
    slideRange: '06–07',
    targetSlide: 6,
    x: -2.95,
    z: -1.55,
    color: '#D97706',
    summary: 'Stop 02 [06–07] · Literature Survey: APC / ETA / Silo Roadblocks & Gap Bridge',
  },
  {
    id: 'stop3',
    u: 0.4,
    label: 'Under the Hood',
    slideRange: '08–10',
    targetSlide: 8,
    x: -0.95,
    z: 1.45,
    color: '#00B4D8',
    summary: 'Stop 03 [08–10] · 3-Tier Edge-Privacy Circuit, ADR X-Ray Loupe & Real Captures',
  },
  {
    id: 'stop4',
    u: 0.6,
    label: 'The Overhead Eye',
    slideRange: '11',
    targetSlide: 11,
    x: 1.05,
    z: -1.45,
    color: '#16A34A',
    summary: 'Stop 04 [11] · Roof-Peel YOLOv8n + ByteTrack + Red-Dupatta & Child Sandbox',
  },
  {
    id: 'stop5',
    u: 0.8,
    label: 'Kalman ETA & Sync',
    slideRange: '12–13',
    targetSlide: 12,
    x: 3.05,
    z: 1.5,
    color: '#0284C7',
    summary: 'Stop 05 [12–13] · Dual Time/Spatial Kalman ETA & Closed-Loop 3-Role BusFlow Sync',
  },
  {
    id: 'stop6',
    u: 1.0,
    label: 'Arrival & Proof',
    slideRange: '14–17',
    targetSlide: 14,
    x: 5.05,
    z: -1.05,
    color: '#F4C430',
    summary: 'Stop 06 [14–17] · Dyno Benchmarks (83/83 Tests), Retrofit Crate, Lessons & Crew',
  },
];

export function createSlide02(ctx) {
  const { root, busRig, cameraRig, audio, hud, maxAnisotropy, goToSlide, hasSlide } = ctx;
  const group = new THREE.Group();
  group.name = 'slide02Root';
  root.add(group);

  const map = createSlide02Map({ maxAnisotropy, stops: TRANSIT_STOPS });
  const signposts = createSlide02StopSignposts(TRANSIT_STOPS, maxAnisotropy);
  const banner = createSlide02PreviewBanner(maxAnisotropy);
  group.add(map.group, signposts.group, banner.group);

  let introTime = 0;
  let unfoldDone = false;
  let routeDone = false;
  let busU = 0;
  let targetBusU = 0;
  let hoveredIdx = -1;
  const popped = new Array(TRANSIT_STOPS.length).fill(false);

  const focusStop = (idx, warpIfAvailable = false) => {
    const stop = TRANSIT_STOPS[idx];
    if (!stop) return;
    hoveredIdx = idx;
    targetBusU = stop.u;
    signposts.highlightStop(idx);
    banner.setPreview(stop);
    audio.playChime(PENTATONIC[idx] || 660, 0.14);

    if (warpIfAvailable && hasSlide?.(stop.targetSlide)) {
      goToSlide(stop.targetSlide);
    }
  };

  const resetView = () => {
    hoveredIdx = -1;
    targetBusU = 0;
    signposts.highlightStop(-1);
    banner.setPreview(null);
  };

  return {
    presentationBoardCount: TRANSIT_STOPS.length,
    presentationBoard: () => banner.mesh,
    preparePresentationBoard: (index) => focusStop(index),
    enter() {
      introTime = 0;
      unfoldDone = false;
      routeDone = false;
      busU = 0;
      targetBusU = 0;
      hoveredIdx = -1;
      popped.fill(false);

      map.setUnfold(0);
      map.setRoadProgress(0);
      map.setTelemetryReveal(0);
      map.resetLandmarks();
      signposts.reset();
      banner.setPreview(null);
      focusStop(0);

      busRig.visible = true;
      busRig.scale.setScalar(0.46);
      busRig.setDestinationText('ROUTE MAP · 17 SLIDES');
      busRig.driveAlongCurve(map.curve, 0);

      cameraRig.setStoryPoint({
        pos: [0, 10.6, 10.4],
        target: [0, 0.25, -0.15],
        fov: 40,
        duration: 1.05,
        parallaxScale: 0.65,
      });

      audio.playCascade([360, 440, 520], 0.06);

      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          ${TRANSIT_STOPS.map(
            (s, i) => `<button class="slide-ctrl-btn" data-stop="${i}">${i + 1} · [${s.slideRange}]</button>`
          ).join('')}
        </div>
      `);
      hud.getControlsContainer()?.querySelectorAll('[data-stop]')?.forEach((btn) => {
        btn.addEventListener('click', () => focusStop(Number(btn.dataset.stop), true));
      });
    },

    update(dt, elapsed, boilTime) {
      introTime += dt;

      const unfoldT = THREE.MathUtils.clamp(introTime / 0.85, 0, 1);
      map.setUnfold(unfoldT);
      if (unfoldT >= 1 && !unfoldDone) {
        unfoldDone = true;
      }

      if (introTime > 0.85 && !routeDone) {
        const driveT = THREE.MathUtils.clamp((introTime - 0.85) / 1.9, 0, 1);
        busU = driveT;
        map.setRoadProgress(driveT);
        busRig.driveAlongCurve(map.curve, driveT);

        TRANSIT_STOPS.forEach((stop, i) => {
          if (driveT >= stop.u && !popped[i]) {
            popped[i] = true;
            audio.playChime(PENTATONIC[i], 0.14);
          }
          if (popped[i]) {
            map.popLandmark(i, dt);
            signposts.popStop(i, dt);
          }
        });

        if (driveT >= 1) {
          routeDone = true;
          if (hoveredIdx === -1) {
            targetBusU = 0;
          }
          audio.playTelemetryTrill();
        }
      } else if (routeDone) {
        for (let i = 0; i < TRANSIT_STOPS.length; i += 1) {
          map.popLandmark(i, dt);
          signposts.popStop(i, dt);
        }
        const diff = targetBusU - busU;
        if (Math.abs(diff) > 0.002) {
          busU += diff * Math.min(1, dt * 4.5);
          busRig.driveAlongCurve(map.curve, busU);
        }
        const revealAlpha = THREE.MathUtils.clamp((introTime - 2.75) / 0.7, 0, 1);
        map.setTelemetryReveal(revealAlpha);
      }

      map.update(dt, elapsed, boilTime);
      signposts.updateHighlight(dt);
      banner.update(dt);
    },

    onPointerMove(_ndc, raycaster) {
      if (!unfoldDone || document.body.classList.contains('board-focused')) return;
      const targets = [...(signposts.hitTargets || []), ...map.hitboxes];
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.stopIndex;
        if (idx !== hoveredIdx) {
          hoveredIdx = idx;
          targetBusU = TRANSIT_STOPS[idx].u;
          signposts.highlightStop(idx);
          banner.setPreview(TRANSIT_STOPS[idx]);
        }
      }
    },

    onPointerDown(_ndc, raycaster) {
      const targets = [...(signposts.hitTargets || []), ...map.hitboxes];
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.stopIndex;
        focusStop(idx, true);
      }
    },

    onKey(key) {
      const num = Number(key);
      if (num >= 1 && num <= 6) {
        focusStop(num - 1, true);
      }
    },

    reset() {
      resetView();
    },

    exit() {
      busRig.scale.setScalar(1);
      busRig.rotation.set(0, 0, 0);
    },

    dispose() {
      map.dispose();
      signposts.dispose();
      banner.dispose();
    },
  };
}
