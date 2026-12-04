import * as THREE from 'three';
import { createBoring2009Texture, createSlide01TitleCard } from './slide01_ui.js';
import { createBoringTearRig, createSlide01Scenery } from './slide01_tearMesh.js';

function isHitVisible(obj) {
  let cur = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

export function createSlide01(ctx) {
  const { root, busRig, cameraRig, audio, hud, clock, maxAnisotropy } = ctx;
  const group = new THREE.Group();
  group.name = 'slide01Root';
  root.add(group);

  const boringTex = createBoring2009Texture(maxAnisotropy);
  const tearRig = createBoringTearRig({ boringTexture: boringTex });
  const scenery = createSlide01Scenery(maxAnisotropy);
  const titleCard = createSlide01TitleCard(maxAnisotropy);

  group.add(tearRig.group);
  group.add(scenery.group);
  group.add(titleCard.group);

  const entranceCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.3, 0, -4.8),
    new THREE.Vector3(-1.35, 0, -1.7),
    new THREE.Vector3(-2.35, 0, 0.35),
  ]);

  let phase = 'trap'; // 'trap' | 'tearing' | 'hero'
  let trapAge = 0;
  let heroAge = 0;
  let braked = false;
  let visionFlashTimer = 0;
  let thumpPlayed = false;

  const setHeroCamera = (instant = false) => {
    cameraRig.setStoryPoint({
      pos: [0.3, 2.05, 9.8],
      target: [0.25, 1.5, -0.35],
      fov: 42,
      duration: instant ? 0 : 1.0,
      instant,
      parallaxScale: 1.0,
    });
  };

  const enterStateBImmediate = () => {
    phase = 'hero';
    heroAge = 2.0;
    braked = true;
    visionFlashTimer = 0;
    hud.setBoringTrap(false);
    tearRig.update({ crackProgress: 1, tearProgress: 1 });
    busRig.visible = true;
    busRig.driveAlongCurve(entranceCurve, 1.0);
    busRig.rotation.set(0, -0.18, 0);
    busRig.highlightSubsystem(null);
    busRig.setDestinationText('BUSFLOW · CPG 2026-50');
    scenery.popIn(2.0);
    titleCard.cutout.setHingeAngle(0);
    titleCard.setHighlightProgress(1);
    setHeroCamera(true);
  };

  const resetToTrap = () => {
    if (clock.videoTitleMode && clock.videoTitleRemaining > 0) return;
    phase = 'trap';
    trapAge = 0;
    heroAge = 0;
    braked = false;
    thumpPlayed = false;
    visionFlashTimer = 0;
    busRig.visible = false;
    busRig.highlightSubsystem(null);
    busRig.setDestinationText('BUSFLOW · CPG 2026-50');
    scenery.resetHinges();
    titleCard.reset();
    titleCard.cutout.setHingeAngle(-Math.PI / 2);
    boringTex.setClipartShake(0);
    tearRig.update({ crackProgress: 0, tearProgress: 0, shakeX: 0, shakeY: 0 });
    hud.setBoringTrap(true);
    cameraRig.setStoryPoint({
      pos: [0, 1.55, 11.4],
      target: [0, 1.55, 0],
      fov: 42,
      instant: true,
      parallaxScale: 0,
    });
  };

  const triggerTear = () => {
    if (phase !== 'trap') return false;
    phase = 'tearing';
    heroAge = 0;
    braked = false;
    thumpPlayed = false;
    hud.setBoringTrap(false);
    audio.playBusHorn();
    audio.playPaperRip();
    busRig.visible = true;
    busRig.driveAlongCurve(entranceCurve, 0);
    setHeroCamera(false);
    return true;
  };

  const triggerBusHonk = () => {
    busRig.honk();
    busRig.brakeBounce();
    busRig.highlightSubsystem('vision');
    visionFlashTimer = 1.8;
  };

  return {
    presentationBoard: () => titleCard.cutout.mesh,
    enter(fromSlide) {
      hud.setControlsHtml(`
        <div class="slide-ctrl-card">
          <button class="slide-ctrl-btn" id="s1-replay">R · Replay Paper Tear</button>
          <button class="slide-ctrl-btn cyan" id="s1-honk">Click Bus · Honk & Roof Scan</button>
        </div>
      `);
      document.getElementById('s1-replay')?.addEventListener('click', () => resetToTrap());
      document.getElementById('s1-honk')?.addEventListener('click', () => {
        if (phase === 'trap') {
          triggerTear();
          return;
        }
        triggerBusHonk();
      });

      if (clock.videoTitleMode || fromSlide > 1) {
        enterStateBImmediate();
      } else {
        resetToTrap();
      }
    },

    onAdvance() {
      if (phase === 'trap') return triggerTear();
      if (phase === 'tearing') return true;
      return false;
    },
    onAutoPlay() {
      if (phase === 'trap') triggerTear();
    },

    onKey(key) {
      const upper = key.toUpperCase();
      if (upper === 'R') {
        resetToTrap();
      } else if (key === '1') {
        if (phase === 'trap') triggerTear();
        else triggerBusHonk();
      }
    },

    onPointerDown(_ndc, raycaster) {
      if (phase === 'trap') {
        triggerTear();
        return;
      }
      const hits = raycaster.intersectObject(busRig, true).filter((h) => isHitVisible(h.object));
      if (hits.length > 0) {
        triggerBusHonk();
      }
    },

    update(dt, elapsed, boilTime) {
      if (phase === 'trap') {
        trapAge += dt;
        const crackProgress = THREE.MathUtils.clamp((trapAge - 2.2) / 1.2, 0, 1);
        const shake = trapAge > 2.0 ? Math.sin(trapAge * 42) * 5.5 : 0;
        boringTex.setClipartShake(shake);
        tearRig.update({
          crackProgress,
          tearProgress: 0,
          shakeX: 0,
          shakeY: 0,
        });
        return;
      }

      heroAge += dt;
      const tearProgress = THREE.MathUtils.clamp(heroAge / 0.82, 0, 1);
      tearRig.update({ crackProgress: 1, tearProgress });

      if (heroAge >= 0.35 && !braked) {
        const u = THREE.MathUtils.clamp((heroAge - 0.35) / 1.15, 0, 1);
        const eased = 1 - Math.pow(1 - u, 3);
        busRig.driveAlongCurve(entranceCurve, eased);
        if (u >= 0.99) {
          braked = true;
          busRig.driveAlongCurve(entranceCurve, 1.0);
          busRig.brakeBounce();
          busRig.rotation.set(0, -0.18, 0);
        }
      }

      if (heroAge > 0.55) {
        if (!thumpPlayed) {
          thumpPlayed = true;
          audio.playPopThump(130);
        }
        scenery.popIn(dt);
        titleCard.cutout.springTo(0, dt, 195, 15);
      }

      if (heroAge > 1.25) {
        const hl = THREE.MathUtils.clamp((heroAge - 1.25) / 0.9, 0, 1);
        titleCard.update(dt, hl);
      }

      if (heroAge >= 1.8 && phase === 'tearing') {
        phase = 'hero';
      }

      if (visionFlashTimer > 0) {
        visionFlashTimer -= dt;
        if (visionFlashTimer <= 0) {
          busRig.highlightSubsystem(null);
        }
      }

      scenery.update(dt, elapsed, boilTime);
    },

    reset() {
      enterStateBImmediate();
    },

    exit() {
      hud.setBoringTrap(false);
      busRig.visible = true;
      busRig.highlightSubsystem(null);
      busRig.rotation.set(0, 0, 0);
    },

    dispose() {
      tearRig.dispose();
      scenery.dispose();
      titleCard.dispose();
      boringTex.dispose();
    },
  };
}
