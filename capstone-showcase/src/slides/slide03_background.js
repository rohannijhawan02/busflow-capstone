import * as THREE from 'three';
import { createSlide03Street } from './slide03_street.js';
import { createSlide03ProblemCard } from './slide03_ui.js';

const STORY_POINTS = {
  overview: { pos: [0.05, 2.45, 10.6], target: [0.35, 1.55, -1.2], fov: 44, duration: 0.9 },
  passenger: { pos: [-0.85, 2.25, 9.5], target: [0.15, 1.45, -1.3], fov: 44, duration: 0.85 },
  driver: { pos: [0.25, 2.05, 9.1], target: [0.55, 1.35, -0.9], fov: 43, duration: 0.85 },
  authority: { pos: [0.35, 3.35, 10.2], target: [0.25, 1.65, -3.2], fov: 45, duration: 0.95 },
};

export function createSlide03(ctx) {
  const { root, busRig, cameraRig, audio, hud, maxAnisotropy } = ctx;
  const group = new THREE.Group();
  group.name = 'slide03Root';
  root.add(group);

  const street = createSlide03Street({ maxAnisotropy });
  const card = createSlide03ProblemCard(maxAnisotropy);
  group.add(street.group, card.group);

  let rushIntensity = 0.85;
  let age = 0;
  let passByElapsed = 0;
  let passByActive = true;
  let tickAccum = 0;
  let buzzPlayed = false;

  const updateSliderUI = () => {
    const slider = document.getElementById('s3-rush');
    const label = document.getElementById('s3-rush-label');
    if (slider) slider.value = String(Math.round(rushIntensity * 100));
    if (label) {
      const mins = Math.round(rushIntensity * 90);
      const hr = 8 + Math.floor(mins / 60);
      const min = String(mins % 60).padStart(2, '0');
      label.textContent = `${hr}:${min} AM`;
    }
  };

  const applyRush = (t) => {
    rushIntensity = THREE.MathUtils.clamp(t, 0, 1);
    street.setRushIntensity(rushIntensity);
    busRig.setOverload(0.35 + 0.65 * rushIntensity);
    updateSliderUI();
  };

  const startPassBy = () => {
    passByActive = true;
    passByElapsed = 0;
    buzzPlayed = false;
    busRig.position.set(-9.6, 0, 0.42);
    busRig.rotation.set(0, 0, 0);
    audio.playBusHorn();
  };

  const focusActor = (idx) => {
    card.setActorFocus(idx);
    const keys = ['passenger', 'driver', 'authority'];
    const sp = idx >= 0 && idx <= 2 ? STORY_POINTS[keys[idx]] : STORY_POINTS.overview;
    cameraRig.setStoryPoint(sp);
    audio.playClick(idx >= 0 ? 1400 : 950);

    hud.getControlsContainer()?.querySelectorAll('[data-actor]')?.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.actor) === idx);
    });
  };

  return {
    presentationBoardCount: 4,
    presentationBoard: () => card.cutout.mesh,
    preparePresentationBoard: (index) => focusActor(index - 1),
    enter() {
      age = 0;
      tickAccum = 0;
      street.reset();
      card.setHingeAngle(-Math.PI / 2);
      card.setActorFocus(-1);

      busRig.visible = true;
      busRig.scale.setScalar(1);
      busRig.setDestinationText('SIMULATED · FULL');
      applyRush(0.85);
      startPassBy();

      cameraRig.setStoryPoint({ ...STORY_POINTS.overview, duration: 1.1 });

      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          <label for="s3-rush">Rush:</label>
          <input id="s3-rush" type="range" min="0" max="100" value="85" style="width:92px;accent-color:#E63946;" />
          <span id="s3-rush-label" style="min-width:56px;font-weight:700;">9:17 AM</span>
          <button class="slide-ctrl-btn" data-actor="0">Rider</button>
          <button class="slide-ctrl-btn" data-actor="1">Crew</button>
          <button class="slide-ctrl-btn" data-actor="2">Authority</button>
          <button class="slide-ctrl-btn" id="s3-passby">W · Pass-By</button>
        </div>
      `);
      updateSliderUI();

      document.getElementById('s3-rush')?.addEventListener('input', (e) => {
        applyRush(Number(e.target.value) / 100);
      });
      document.getElementById('s3-rush')?.addEventListener('change', (e) => {
        e.target.blur();
      });
      hud.getControlsContainer()?.querySelectorAll('[data-actor]')?.forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.actor);
          focusActor(idx);
        });
      });
      document.getElementById('s3-passby')?.addEventListener('click', () => startPassBy());
    },

    update(dt, elapsed, boilTime) {
      age += dt;
      street.popIn(dt);
      card.springTo(0, dt, 195, 15);

      tickAccum += dt;
      const tickPeriod = 0.65 - 0.42 * rushIntensity;
      if (tickAccum >= tickPeriod) {
        tickAccum = 0;
        audio.playTick(2100 + rushIntensity * 450);
      }

      if (passByActive) {
        passByElapsed += dt;
        const u = THREE.MathUtils.clamp(passByElapsed / 2.2, 0, 1);
        const eased = 1 - Math.pow(1 - u, 2.5);
        busRig.position.set(THREE.MathUtils.lerp(-9.6, -0.75, eased), 0, 0.42);
        street.setPassByProgress(u, u > 0.25);

        if (u > 0.45 && !buzzPlayed) {
          buzzPlayed = true;
          audio.playBuzz();
        }
        if (u >= 1) {
          passByActive = false;
          busRig.brakeBounce();
        }
      }

      street.update(dt, elapsed, boilTime);
    },

    onPointerDown(_ndc, raycaster) {
      const hits = raycaster.intersectObjects([street.commuterHitbox, busRig], true);
      if (hits.length > 0 && hits[0].object === street.commuterHitbox) {
        startPassBy();
      }
    },

    onKey(key) {
      const upper = key.toUpperCase();
      if (key === '1' || key === '2' || key === '3') {
        focusActor(Number(key) - 1);
      } else if (upper === 'W') {
        startPassBy();
      }
    },

    reset() {
      focusActor(-1);
      applyRush(0.85);
    },

    exit() {
      busRig.setOverload(0);
      busRig.rotation.set(0, 0, 0);
    },

    dispose() {
      street.dispose();
      card.dispose();
    },
  };
}
