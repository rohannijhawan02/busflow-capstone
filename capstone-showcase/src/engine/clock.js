const CAPTURE_FPS = 60;
const TITLE_SECONDS = 10;

export class ShowcaseClock {
  constructor() {
    const params = new URLSearchParams(window.location.search);
    this.captureMode = params.get('capture') === '1';
    this.manualCapture = this.captureMode && params.get('manualCapture') === '1';
    this.videoTitleMode = params.get('videoTitle') === '1';
    this.fixedDt = 1 / CAPTURE_FPS;
    this.frame = 0;
    this.elapsed = 0;
    this.lastRawMs = null;
    this.paused = false;
    this.autoPlay = false;
    this.autoPlayElapsed = 0;
    this.videoTitleRemaining = this.videoTitleMode ? TITLE_SECONDS : 0;
    this.videoTitleStart = null;
  }

  step(nowMs, advanceAutoPlay = true) {
    let dt;
    if (this.captureMode) {
      dt = this.paused ? 0 : this.fixedDt;
      if (!this.paused) this.frame += 1;
    } else {
      if (this.lastRawMs === null) {
        dt = this.fixedDt;
      } else {
        dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastRawMs) / 1000));
      }
      this.lastRawMs = nowMs;
      if (this.paused) dt = 0;
    }
    this.elapsed += dt;
    if (this.videoTitleMode) {
      this.videoTitleStart ??= nowMs;
      const elapsed = this.captureMode ? Math.max(0, this.frame - 1) / CAPTURE_FPS : (nowMs - this.videoTitleStart) / 1000;
      this.videoTitleRemaining = Math.max(0, TITLE_SECONDS - elapsed);
    }
    if (this.autoPlay && advanceAutoPlay && !this.videoTitleMode) {
      this.autoPlayElapsed += dt;
    }
    return {
      dt,
      elapsed: this.elapsed,
      boilTime: this.elapsed % 3600,
    };
  }

  resetSlideTimer() {
    this.autoPlayElapsed = 0;
  }
}
