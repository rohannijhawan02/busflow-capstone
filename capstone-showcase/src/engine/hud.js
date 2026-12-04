import { speakerNotes } from '../data/speakerNotes.js';

export class ShowcaseHUD {
  constructor({ onJumpSlide, onToggleAutoPlay, onToggleMute, onToggleFullscreen }) {
    this.onJumpSlide = onJumpSlide;
    this.onToggleAutoPlay = onToggleAutoPlay;
    this.onToggleMute = onToggleMute;
    this.onToggleFullscreen = onToggleFullscreen;

    this.counterEl = document.getElementById('slide-counter');
    this.sectionEl = document.getElementById('slide-section-name');
    this.fillEl = document.getElementById('route-track-fill');
    this.busIconEl = document.getElementById('route-bus-icon');
    this.trackEl = document.getElementById('route-track');

    this.btnMap = document.getElementById('btn-map');
    this.btnAuto = document.getElementById('btn-autoplay');
    this.btnNotes = document.getElementById('btn-notes');
    this.btnMute = document.getElementById('btn-mute');
    this.btnFs = document.getElementById('btn-fullscreen');
    this.btnPrev = document.getElementById('btn-prev');
    this.btnNext = document.getElementById('btn-next');

    this.dockEl = document.getElementById('slide-controls-dock');
    this.hintEl = document.getElementById('nav-hint-text');

    this.notesDrawer = document.getElementById('notes-drawer');
    this.notesTitle = document.getElementById('notes-slide-title');
    this.notesTiming = document.getElementById('notes-timing');
    this.notesBody = document.getElementById('notes-body');
    this.notesClose = document.getElementById('notes-close');

    this.videoBanner = document.getElementById('video-title-banner');
    this.videoTimer = document.getElementById('video-title-timer');

    this._bindEvents();
  }

  _bindEvents() {
    this._ac = new AbortController();
    const sig = { signal: this._ac.signal };
    this.btnMap?.addEventListener('click', () => this.onJumpSlide?.(2), sig);
    this.btnAuto?.addEventListener('click', () => this.onToggleAutoPlay?.(), sig);
    this.btnNotes?.addEventListener('click', () => this.toggleNotes(), sig);
    this.notesClose?.addEventListener('click', () => this.toggleNotes(false), sig);
    this.btnMute?.addEventListener('click', () => this.onToggleMute?.(), sig);
    this.btnFs?.addEventListener('click', () => this.onToggleFullscreen?.(), sig);
    this.btnPrev?.addEventListener('click', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })), sig);
    this.btnNext?.addEventListener('click', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })), sig);

    this.trackEl?.addEventListener('click', (e) => {
      const rect = this.trackEl.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const targetSlide = Math.max(1, Math.min(17, Math.round(ratio * 16) + 1));
      this.onJumpSlide?.(targetSlide);
    }, sig);
  }

  dispose() {
    this._ac?.abort();
    this.setControlsHtml('');
  }

  setSlide(slideNum, sectionName, hintText = '← Back · → Read and continue') {
    document.body.classList.toggle('pre-telemetry', slideNum === 3);
    const padded = String(slideNum).padStart(2, '0');
    if (this.counterEl) this.counterEl.textContent = `STOP ${padded} / 17`;
    if (this.sectionEl) this.sectionEl.textContent = sectionName || '';
    const pct = ((slideNum - 1) / 16) * 92 + 4;
    if (this.fillEl) this.fillEl.style.width = `${pct}%`;
    if (this.busIconEl) this.busIconEl.style.left = `${pct}%`;
    this.hintText = hintText;
    this.setBoardFocus(false);

    const note = speakerNotes.find((n) => n.slide === slideNum);
    if (note && this.notesTitle && this.notesTiming && this.notesBody) {
      this.notesTitle.textContent = `${padded}. ${note.title}`;
      this.notesTiming.textContent = note.timing;
      this.notesBody.innerHTML = note.paragraphs.map((p) => `<p>${p}</p>`).join('');
    }
  }

  setBoringTrap(isTrap) {
    document.body.classList.toggle('boring-trap', Boolean(isTrap));
  }

  setBoardFocus(active) {
    document.body.classList.toggle('board-focused', active);
    if (this.hintEl) this.hintEl.textContent = active ? '→ Return board & continue' : this.hintText ?? '';
  }

  setAutoPlay(active) {
    if (!this.btnAuto) return;
    this.btnAuto.classList.toggle('active', active);
    this.btnAuto.textContent = active ? '⏸ Auto (A)' : '▶ Auto (A)';
  }

  setMuted(muted) {
    if (!this.btnMute) return;
    this.btnMute.textContent = muted ? '🔇 Muted (M)' : '🔊 SFX (M)';
    this.btnMute.classList.toggle('active', !muted);
  }

  toggleNotes(force) {
    if (!this.notesDrawer) return;
    const willOpen = force !== undefined ? force : this.notesDrawer.classList.contains('hidden');
    this.notesDrawer.classList.toggle('hidden', !willOpen);
    this.btnNotes?.classList.toggle('active', willOpen);
  }

  setVideoTitleCountdown(remainingSec, active) {
    if (!this.videoBanner || !this.videoTimer) return;
    if (!active) {
      this.videoBanner.classList.add('hidden');
      return;
    }
    this.videoBanner.classList.remove('hidden');
    this.videoTimer.textContent =
      remainingSec > 0
        ? `TITLE CARD HOLD · ${remainingSec.toFixed(1)}s`
        : 'TITLE CARD COMPLETE · READY';
  }

  setControlsHtml(html) {
    if (!this.dockEl) return;
    this.dockEl.innerHTML = html || '';
  }

  getControlsContainer() {
    return this.dockEl;
  }
}
