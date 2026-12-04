import * as THREE from 'three';
import { ShowcaseClock } from './clock.js';
import { CameraRig } from './cameraRig.js';
import { BoardFocus } from './boardFocus.js';
import { AudioEngine } from './audio.js';
import { ShowcaseHUD } from './hud.js';
import { createPaperGroundMesh, updateShaderTime } from './shaders.js';
import { createBusRig } from './busRig.js';
import { projectData } from '../data/projectData.js';
import { preloadCaptureImages } from './captureImages.js';

const CANVAS_FONTS = ['700 16px Caveat', '600 16px Inter', '500 16px "JetBrains Mono"', '16px "Patrick Hand"'];

export class SceneManager {
  constructor({ canvas, slides }) {
    this.canvas = canvas;
    this.slides = slides;
    this.clock = new ShowcaseClock();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      preserveDrawingBuffer: this.clock.manualCapture,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.maxAnisotropy = Math.max(1, this.renderer.capabilities.getMaxAnisotropy() || 4);
    this.webglErrors = [];

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#FAF6EE');

    this.camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.25,
      85
    );

    this._setupLights();

    this.ground = createPaperGroundMesh(160, 160);
    this.scene.add(this.ground);

    this.audio = new AudioEngine();
    this.audio.setMuted(this.clock.manualCapture);
    this.cameraRig = new CameraRig(this.camera);
    this.boardFocus = new BoardFocus(this.camera);
    this.boardBeat = 0;
    this.advanceAfterFocus = true;
    this.advanceQueued = false;
    this.departure = null;
    this.busHandoff = null;

    this.busRig = createBusRig({
      maxAnisotropy: this.maxAnisotropy,
      onHonk: () => this.audio.playBusHorn(),
    });
    this.scene.add(this.busRig);

    this.hud = new ShowcaseHUD({
      onJumpSlide: (n) => this.goToSlide(n),
      onToggleAutoPlay: () => this.toggleAutoPlay(),
      onToggleMute: () => this.toggleMute(),
      onToggleFullscreen: () => this.toggleFullscreen(),
    });
    this.hud.setMuted(this.audio.muted);
    this.hud.setAutoPlay(this.clock.autoPlay);

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2(0, 0);

    this.currentSlideIndex = 0;
    this.activeSlide = null;
    this.slideRoot = new THREE.Group();
    this.slideRoot.name = 'activeSlideRoot';
    this.scene.add(this.slideRoot);

    this._fpsSamples = [];
    this.currentFps = 60;
    this.lastFrameMs = null;
    this._rafId = null;

    this._bindEvents();
    this._exposeDebugApi();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight('#FFFBF2', '#D8CEBC', 1.3);
    hemi.position.set(0, 20, 0);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFFDF7', 0.95);
    key.position.set(8, 14, 10);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight('#E0F4FF', 0.35);
    fill.position.set(-10, 8, -8);
    this.scene.add(fill);
  }

  _bindEvents() {
    this._onResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', this._onResize);

    this._onPointerMove = (e) => {
      const x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      this.pointerNDC.set(x, y);
      this.cameraRig.setPointer(x, y);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      this.activeSlide?.onPointerMove?.(this.pointerNDC, this.raycaster, e);
    };

    this._onPointerDown = (e) => {
      if (e.target !== this.canvas) return;
      this.audio.unlock();
      const x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      this.pointerNDC.set(x, y);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      this.activeSlide?.onPointerDown?.(this.pointerNDC, this.raycaster, e);
    };

    this._onPointerUp = (e) => {
      const x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      this.pointerNDC.set(x, y);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      this.activeSlide?.onPointerUp?.(this.pointerNDC, this.raycaster, e);
    };
    this._onPointerCancel = (e) => this.activeSlide?.onPointerCancel?.(e);

    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);

    this._onKeyDown = (e) => {
      this.audio.unlock();
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      const key = e.key;
      const upper = key.toUpperCase();

      if (key === 'ArrowRight' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        if (!e.repeat) this.advancePresentation();
        return;
      }
      if (key === 'ArrowLeft') {
        e.preventDefault();
        if (e.repeat || this.departure) return;
        if (this.boardFocus.mesh) {
          this.advanceAfterFocus = false;
          this.advanceQueued = false;
          this.boardFocus.returnQueued = true;
          return;
        }
        this.prevSlide();
        return;
      }
      if (upper === 'G') {
        this.goToSlide(2);
        return;
      }
      if (upper === 'A') {
        this.toggleAutoPlay();
        return;
      }
      if (upper === 'F' && !this.activeSlide?.consumesF) {
        this.toggleFullscreen();
        return;
      }
      if (upper === 'M') {
        this.toggleMute();
        return;
      }
      if (upper === 'N') {
        this.hud.toggleNotes();
        return;
      }
      if (key === '0') {
        this.resetBoardFocus();
        this.activeSlide?.reset?.();
        return;
      }

      if (/^[1-6]$/.test(key) && !this.activeSlide?.numberShortcuts) return;
      this.activeSlide?.onKey?.(key, e);
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  advancePresentation() {
    if (this.clock.videoTitleMode && this.currentSlideIndex === 1) return;
    if (this.departure) return;
    if (this.clock.autoPlay) this.toggleAutoPlay();
    if (this.boardFocus.mesh) {
      if (this.boardFocus.returnQueued) this.advanceQueued = this.advanceAfterFocus;
      else this.boardFocus.returnQueued = true;
      return;
    }
    if (this.activeSlide?.onAdvance?.()) return;
    const board = this.activeSlide?.presentationBoard;
    if (!board) {
      this.nextSlide();
      return;
    }
    this.openBoard(board(this.boardBeat), true);
  }

  openBoard(mesh, advanceAfterFocus) {
    if (this.departure) return false;
    if (this.boardFocus.mesh === mesh && !this.boardFocus.returnQueued) return true;
    this.boardFocus.clear();
    this.boardFocus.open(mesh);
    this.advanceAfterFocus = advanceAfterFocus;
    this.advanceQueued = false;
    this.hud.setBoardFocus(true);
    return true;
  }

  resetBoardFocus() {
    this.boardFocus.clear();
    this.boardBeat = 0;
    this.advanceQueued = false;
    this.hud.setBoardFocus(false);
  }

  toggleAutoPlay() {
    this.clock.autoPlay = !this.clock.autoPlay;
    this.clock.resetSlideTimer();
    this.hud.setAutoPlay(this.clock.autoPlay);
    if (this.clock.autoPlay) this.activeSlide?.onAutoPlay?.();
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.hud.setMuted(muted);
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  _resolveSlideEntry(slideNumber) {
    const exact = this.slides.find((s) => s.id === slideNumber);
    if (exact) return exact;
    return this.slides[0];
  }

  goToSlide(slideNumber, { updateHash = true, depart = true } = {}) {
    const clamped = Math.max(1, Math.min(17, Number(slideNumber) || 1));
    const exact = this.slides.find((s) => s.id === clamped);
    if (!exact && this.activeSlide) return;
    const entry = exact || this.slides[0];
    if (!entry) return;
    if (this.clock.videoTitleMode && this.activeSlide) return;
    if (depart && this.departure) {
      this.departure.slideNumber = entry.id;
      this.departure.updateHash = updateHash;
      return;
    }

    const prevId = this.currentSlideIndex;
    this.resetBoardFocus();
    if (depart && this.activeSlide?.prepareToLeave) {
      const duration = this.activeSlide.prepareToLeave(entry.id);
      if (duration > 0) {
        this.departure = { duration, slideNumber: entry.id, updateHash };
        return;
      }
    }
    this.departure = null;
    this.busHandoff = this.activeSlide?.easeBusInto?.(entry.id) ? {
      position: this.busRig.position.clone(),
      rotation: this.busRig.quaternion.clone(),
      scale: this.busRig.scale.clone(),
      age: 0,
    } : null;
    if (this.activeSlide) {
      this.activeSlide.exit?.(entry.id);
      this.activeSlide.dispose?.();
      this.activeSlide = null;
    }

    while (this.slideRoot.children.length > 0) {
      this.slideRoot.remove(this.slideRoot.children[0]);
    }

    // Strict WebGL stencil & renderer state-cache hygiene on slide transitions
    this.renderer.setRenderTarget(null);
    this.renderer.setScissorTest(false);
    this.renderer.state.buffers.stencil.setMask(0xff);
    this.renderer.state.buffers.stencil.setTest(false);
    this.renderer.clearStencil();

    this.hud.setControlsHtml('');
    this.hud.setBoringTrap(false);
    this.busRig.setOverload(0);
    this.busRig.setRoofPeel(0);
    this.busRig.highlightSubsystem(null);

    this.currentSlideIndex = entry.id;
    this.clock.resetSlideTimer();

    if (updateHash) {
      try {
        history.replaceState(null, '', `#slide=${entry.id}`);
      } catch {
        window.location.hash = `slide=${entry.id}`;
      }
    }

    const ctx = {
      scene: this.scene,
      root: this.slideRoot,
      camera: this.camera,
      cameraRig: this.cameraRig,
      busRig: this.busRig,
      audio: this.audio,
      hud: this.hud,
      clock: this.clock,
      renderer: this.renderer,
      maxAnisotropy: this.maxAnisotropy,
      goToSlide: (n) => this.goToSlide(n),
      hasSlide: (n) => Boolean(this.slides.find((s) => s.id === Number(n))),
      inspectBoard: (mesh) => this.openBoard(mesh, false),
      replaceFocusedBoard: (mesh) => this.boardFocus.mesh && !this.boardFocus.returnQueued
        && this.openBoard(mesh, this.advanceAfterFocus),
      isBoardFocused: () => this.boardFocus.mesh !== null,
      getBoardFocusProgress: () => this.boardFocus.progress,
      clearBoardFocus: () => this.resetBoardFocus(),
    };

    this.activeSlide = entry.create(ctx);
    this.hud.setSlide(entry.id, entry.title, entry.hint);
    this.activeSlide?.enter?.(prevId);
    if (this.clock.autoPlay) this.activeSlide?.onAutoPlay?.();
    if (this.busHandoff) {
      this.busHandoff.targetPosition = this.busRig.position.clone();
      this.busHandoff.targetRotation = this.busRig.quaternion.clone();
      this.busHandoff.targetScale = this.busRig.scale.clone();
    }
  }

  nextSlide() {
    const next = this.currentSlideIndex >= 17 ? 17 : this.currentSlideIndex + 1;
    if (next === this.currentSlideIndex || !this.slides.some((slide) => slide.id === next)) return false;
    this.goToSlide(next);
    return true;
  }

  prevSlide() {
    const prev = this.currentSlideIndex <= 1 ? 1 : this.currentSlideIndex - 1;
    if (prev !== this.currentSlideIndex) {
      this.goToSlide(prev);
    }
  }

  async start() {
    const fonts = Promise.all(CANVAS_FONTS.map((font) => document.fonts.load(font)));
    if (this.clock.manualCapture) {
      document.body.classList.add('manual-capture');
      await Promise.all([preloadCaptureImages(Object.values(projectData.assets)), fonts]);
    } else if (this.clock.videoTitleMode) {
      const crest = preloadCaptureImages([projectData.assets.tietLogo]).catch(() => {});
      await Promise.all([crest, fonts.catch(() => {})]);
    } else {
      await fonts.catch(() => {});
    }
    const hashMatch = window.location.hash.match(/slide=(\d+)/);
    const initialSlide = !this.clock.videoTitleMode && hashMatch ? Number(hashMatch[1]) : 1;
    this.goToSlide(initialSlide, { updateHash: this.clock.videoTitleMode });
    if (this.clock.manualCapture) return;

    const loop = (nowMs) => {
      this._rafId = requestAnimationFrame(loop);
      if (this.lastFrameMs !== null && nowMs > this.lastFrameMs) {
        this._fpsSamples.push(nowMs - this.lastFrameMs);
        if (this._fpsSamples.length > 30) this._fpsSamples.shift();
        this.currentFps = 1000 * this._fpsSamples.length / this._fpsSamples.reduce((sum, ms) => sum + ms, 0);
      }
      this.lastFrameMs = nowMs;
      this._tick(nowMs);
    };
    this._rafId = requestAnimationFrame(loop);
  }

  _tick(nowMs) {
    const { dt, elapsed, boilTime } = this.clock.step(nowMs, !this.boardFocus.mesh && !this.departure);

    if (this.clock.videoTitleMode && this.currentSlideIndex === 1) {
      this.hud.setVideoTitleCountdown(this.clock.videoTitleRemaining, true);
      if (this.clock.videoTitleRemaining <= 0) {
        this.clock.videoTitleMode = false;
        this.hud.setVideoTitleCountdown(0, false);
        if (this.clock.autoPlay) {
          this.nextSlide();
        }
      }
    } else {
      this.hud.setVideoTitleCountdown(0, false);
    }

    if (this.clock.autoPlay && !this.clock.videoTitleMode && !this.boardFocus.mesh && !this.departure) {
      const entry = this._resolveSlideEntry(this.currentSlideIndex);
      const duration = entry?.autoPlayDuration ?? 7.5;
      if (this.clock.autoPlayElapsed >= duration - 1e-9 && this.currentSlideIndex < 17) {
        this.nextSlide();
      }
    }

    this.boardFocus.restore();
    if (this.busHandoff) {
      this.busRig.position.copy(this.busHandoff.targetPosition);
      this.busRig.quaternion.copy(this.busHandoff.targetRotation);
      this.busRig.scale.copy(this.busHandoff.targetScale);
    }
    this.busRig.update(dt, elapsed, boilTime);
    this.activeSlide?.update?.(dt, elapsed, boilTime);
    if (this.busHandoff) {
      const handoff = this.busHandoff;
      handoff.targetPosition.copy(this.busRig.position);
      handoff.targetRotation.copy(this.busRig.quaternion);
      handoff.targetScale.copy(this.busRig.scale);
      handoff.age += dt;
      const t = THREE.MathUtils.smootherstep(handoff.age, 0, 0.72);
      this.busRig.position.lerp(handoff.position, 1 - t);
      this.busRig.quaternion.slerp(handoff.rotation, 1 - t);
      this.busRig.scale.lerp(handoff.scale, 1 - t);
      if (t === 1) this.busHandoff = null;
    }
    if (this.departure) {
      this.departure.duration -= dt;
      if (this.departure.duration <= 0) {
        const { slideNumber, updateHash } = this.departure;
        const t = this.activeSlide;
        this.goToSlide(slideNumber, { updateHash, depart: false });
        if (t !== this.activeSlide && this.busHandoff) {
          this.busRig.position.copy(this.busHandoff.position);
          this.busRig.quaternion.copy(this.busHandoff.rotation);
          this.busRig.scale.copy(this.busHandoff.scale);
        }
      }
    }
    this.cameraRig.update(dt);
    if (this.boardFocus.update(dt)) {
      this.hud.setBoardFocus(false);
      this.activeSlide.onBoardReturned?.();
      const advanceQueued = this.advanceQueued;
      this.advanceQueued = false;
      if (this.advanceAfterFocus) {
        this.boardBeat += 1;
        if (this.boardBeat >= (this.activeSlide.presentationBoardCount ?? 1)) {
          this.boardBeat = 0;
          if (!this.activeSlide.onPresentationComplete?.() && !this.nextSlide()) this.activeSlide.reset?.();
        } else {
          this.activeSlide.preparePresentationBoard?.(this.boardBeat);
          if (advanceQueued) this.advancePresentation();
        }
      }
    }
    updateShaderTime(this.scene, boilTime);

    this.renderer.render(this.scene, this.camera);

  }

  _exposeDebugApi() {
    const mgr = this;
    window.__SHOWCASE__ = {
      get currentSlide() {
        return mgr.currentSlideIndex;
      },
      get captureState() {
        return { manual: mgr.clock.manualCapture, frame: mgr.clock.frame,
          slide: mgr.currentSlideIndex, titleHolding: mgr.clock.videoTitleMode };
      },
      _mgr: mgr,
      goToSlide: (n) => mgr.goToSlide(n),
      get fps() {
        return Math.round(mgr.currentFps);
      },
      get webglErrors() {
        // WebGL errors are sticky. Sample here to avoid a per-frame GPU sync.
        const gl = mgr.renderer.getContext();
        for (let i = 0; i < 16; i += 1) {
          const error = gl.getError();
          if (error === gl.NO_ERROR) break;
          mgr.webglErrors.push(error);
          if (error === gl.CONTEXT_LOST_WEBGL) break;
        }
        return [...mgr.webglErrors];
      },
      get rendererInfo() {
        return {
          geometries: mgr.renderer.info.memory.geometries,
          textures: mgr.renderer.info.memory.textures,
          calls: mgr.renderer.info.render.calls,
          triangles: mgr.renderer.info.render.triangles,
        };
      },
      stepFrames: (count = 1) => {
        if (!mgr.activeSlide) throw new Error('The showcase is still starting.');
        if (!Number.isInteger(count) || count < 1) throw new RangeError('Specify a positive frame count.');
        for (let i = 0; i < count; i++) {
          mgr._tick(mgr.clock.manualCapture ? mgr.clock.frame * 1000 / 60 : performance.now() + i * 16.6667);
        }
      },
    };
  }

  dispose() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this.resetBoardFocus();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    window.removeEventListener('keydown', this._onKeyDown);
    this.activeSlide?.dispose?.();
    this.busRig.dispose?.();
    this.ground?.geometry?.dispose?.();
    this.ground?.material?.map?.dispose?.();
    this.ground?.material?.dispose?.();
    this.hud.dispose?.();
    this.audio.dispose?.();
    if (window.__SHOWCASE__?._mgr === this) delete window.__SHOWCASE__;
    this.renderer.dispose();
  }
}
