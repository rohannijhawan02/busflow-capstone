const CASCADE_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
const TELEMETRY_NOTES = [659.25, 783.99, 987.77, 1318.51, 1567.98];

export class AudioEngine {
  #context = null;
  #output = null;
  #unlocking = null;
  #noiseBuffer = null;
  #muted = false;
  #dynoVoices = [];

  get muted() {
    return this.#muted;
  }

  setMuted(muted) {
    this.#muted = Boolean(muted);
    if (this.#output) this.#output.gain.value = this.#muted ? 0 : 1;
  }

  toggleMute() {
    this.setMuted(!this.#muted);
    return this.#muted;
  }

  async unlock() {
    if (this.#unlocking) return this.#unlocking;

    try {
      if (!this.#context || this.#context.state === 'closed') {
        const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioContext) return false;

        const context = new AudioContext();
        const output = context.createGain();
        output.gain.value = this.#muted ? 0 : 1;
        output.connect(context.destination);
        this.#context = context;
        this.#output = output;
        this.#noiseBuffer = null;
      }

      const context = this.#context;
      if (context.state === 'running') return true;
      // Chromium can leave resume() pending until the document has been activated.
      if (globalThis.navigator?.userActivation?.hasBeenActive === false) return false;

      this.#unlocking = context.resume().then(() => context.state === 'running', () => false);
      return await this.#unlocking;
    } catch {
      return false;
    } finally {
      this.#unlocking = null;
    }
  }

  #play(schedule) {
    if (this.#muted || !this.#context) return;
    const activating = this.#unlocking && globalThis.navigator?.userActivation?.isActive;
    if (this.#context.state === 'running' || activating) {
      schedule(this.#context.currentTime);
    }
  }

  #startVoice(source, start, duration, volume, { filter = null, attack = 0.004, stutters = [] } = {}) {
    const context = this.#context;
    const envelope = context.createGain();
    const gain = envelope.gain;
    gain.setValueAtTime(0, start);
    gain.linearRampToValueAtTime(volume, start + Math.min(attack, duration / 2));
    for (const offset of stutters) {
      const level = volume * (1 - offset / duration);
      gain.exponentialRampToValueAtTime(level, start + offset - 0.003);
      gain.linearRampToValueAtTime(level * 0.17, start + offset);
      gain.linearRampToValueAtTime(level, start + offset + 0.009);
    }
    gain.exponentialRampToValueAtTime(0.0001, start + duration);

    if (filter) {
      source.connect(filter);
      filter.connect(envelope);
    } else {
      source.connect(envelope);
    }
    envelope.connect(this.#output);
    source.onended = () => {
      source.disconnect();
      filter?.disconnect();
      envelope.disconnect();
    };
    source.start(start);
    source.stop(start + duration);
  }

  #tone(start, {
    type, freq, endFreq = freq, duration, volume, detune = 0, lowpass = null, attack,
  }) {
    if (!(freq > 0 && duration > 0) || !Number.isFinite(freq + duration)) return;
    const context = this.#context;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) oscillator.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    oscillator.detune.value = detune;

    let filter = null;
    if (lowpass) {
      filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
    }
    this.#startVoice(oscillator, start, duration, volume, { filter, attack });
    return oscillator;
  }

  #noise(start, { freq, endFreq = freq, duration, volume, resonance, attack, stutters }) {
    if (!(freq > 0) || !Number.isFinite(freq)) return;
    const context = this.#context;
    if (!this.#noiseBuffer) {
      this.#noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = this.#noiseBuffer.getChannelData(0);
      let seed = 1069;
      for (let i = 0; i < samples.length; i += 1) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        samples[i] = seed / 2147483648 - 1;
      }
    }

    const source = context.createBufferSource();
    source.buffer = this.#noiseBuffer;
    const bandpass = context.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.Q.value = resonance;
    bandpass.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) bandpass.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    this.#startVoice(source, start, duration, volume, { filter: bandpass, attack, stutters });
  }

  playPaperRip() {
    this.#play((start) => {
      this.#noise(start, {
        freq: 1800, endFreq: 450, duration: 0.45, volume: 0.38, resonance: 0.8,
        stutters: [0.038, 0.075, 0.124, 0.174, 0.241, 0.3],
      });
    });
  }

  playDynoSweep(throttle) {
    this.stopDynoSweep();
    this.#play((start) => {
      if (throttle > 0) {
        this.#dynoVoices.push(this.#tone(start, {
          type: 'triangle', freq: 72, endFreq: 72 + throttle * 36, duration: 1.18, volume: 0.065, attack: 0.095,
        }));
      }
      for (let step = 0; step < 4; step += 1) {
        this.#dynoVoices.push(this.#tone(start + 0.22 + step * 0.17, {
          type: 'triangle', freq: 1900, duration: 0.021, volume: 0.025,
        }));
      }
    });
  }

  stopDynoSweep() {
    for (const voice of this.#dynoVoices) voice.stop();
    this.#dynoVoices.length = 0;
  }

  playTapePeel() {
    this.#play((start) => {
      this.#noise(start, {
        freq: 1400, endFreq: 2600, duration: 0.4, volume: 0.16, resonance: 0.9,
        stutters: [0.042, 0.094, 0.158, 0.229, 0.305],
      });
    });
  }

  playStickyPeel() {
    this.#play((start) => {
      this.#noise(start, {
        freq: 1100, endFreq: 2200, duration: 0.28, volume: 0.13, resonance: 0.95,
        stutters: [0.040, 0.082, 0.133, 0.198],
      });
    });
  }

  playCrewClasp() {
    this.#play((start) => {
      this.#noise(start, { freq: 600, endFreq: 250, duration: 0.3, volume: 0.15, resonance: 0.8 });
      this.#tone(start + 0.26, { type: 'triangle', freq: 3200, duration: 0.035, volume: 0.045 });
      this.#tone(start + 0.27, { type: 'sine', freq: 4800, duration: 0.026, volume: 0.03 });
    });
  }

  playCrewFlip() {
    this.playClick(1350);
    this.playCascade([523.25, 783.99], 0.018);
  }

  playDemoSweep() {
    this.#play((start) => {
      this.#tone(start, { type: 'triangle', freq: 400, endFreq: 140, duration: 0.35, volume: 0.09, lowpass: 540 });
    });
  }

  playBusHorn() {
    this.#play((start) => {
      const honks = [[start, 0.14], [start + 0.21, 0.22]];
      for (const [time, duration] of honks) {
        this.#tone(time, {
          type: 'sawtooth', freq: 340, detune: -7, duration, volume: 0.13, lowpass: 1100, attack: 0.012,
        });
        this.#tone(time, {
          type: 'triangle', freq: 425, detune: 6, duration, volume: 0.11, lowpass: 1100, attack: 0.012,
        });
      }
    });
  }

  playPopThump(baseFreq = 140) {
    this.#play((start) => {
      this.#tone(start, { type: 'sine', freq: baseFreq, endFreq: 50, duration: 0.11, volume: 0.24 });
    });
  }

  playCascade(freqs = CASCADE_NOTES, stepSec = 0.075) {
    if (!(stepSec >= 0) || !Number.isFinite(stepSec)) return;
    this.#play((start) => {
      freqs.forEach((freq, i) => {
        const time = start + i * stepSec;
        this.#tone(time, { type: 'sine', freq, duration: 0.15, volume: 0.15, attack: 0.002 });
        this.#tone(time, { type: 'triangle', freq: freq * 2.76, duration: 0.045, volume: 0.035 });
      });
    });
  }

  playChime(freq = 659.25, dur = 0.18) {
    this.#play((start) => {
      this.#tone(start, { type: 'triangle', freq, duration: dur, volume: 0.1 });
      this.#tone(start, { type: 'sine', freq: freq * 2, duration: dur * 0.75, volume: 0.035 });
    });
  }

  playScannerSweep() {
    this.#play((start) => {
      this.#noise(start, {
        freq: 220, endFreq: 880, duration: 0.9, volume: 0.28, resonance: 7, attack: 0.08,
      });
    });
  }

  playWorkbenchLift() {
    this.#play((start) => {
      [280, 360, 440, 520].forEach((frequency, index) => {
        this.#noise(start + index * 0.09, {
          freq: frequency, endFreq: frequency * 1.4, duration: 0.16,
          volume: 0.17, resonance: 1.8, attack: 0.012,
        });
      });
    });
  }

  playLoupeTone(tier) {
    this.#play((start) => {
      const shift = tier * 40;
      this.#tone(start, { type: 'sine', freq: 660 + shift, duration: 0.27, volume: 0.065, attack: 0.03 });
      this.#tone(start, { type: 'sine', freq: 990 + shift, duration: 0.22, volume: 0.035, attack: 0.045 });
    });
  }

  playPhotoDevelop() {
    this.#play((start) => {
      this.#noise(start, { freq: 500, endFreq: 1500, duration: 0.55, volume: 0.15, resonance: 1.9, attack: 0.06 });
      this.#tone(start + 0.20, { type: 'sine', freq: 880, duration: 0.28, volume: 0.028, attack: 0.07 });
    });
  }

  playRoofPeel() {
    this.#play((start) => {
      this.#noise(start, { freq: 680, endFreq: 980, duration: 0.46, volume: 0.18, resonance: 2.2, attack: 0.05 });
    });
  }

  playPencilAnnotation() {
    this.#play((start) => {
      this.#noise(start, {
        freq: 2200, endFreq: 1800, duration: 0.30, volume: 0.10, resonance: 1.6, attack: 0.015,
        stutters: [0.036, 0.071, 0.107, 0.143, 0.179, 0.214, 0.250, 0.286],
      });
    });
  }

  playBuzz() {
    this.#play((start) => {
      this.#tone(start, { type: 'triangle', freq: 190, duration: 0.16, volume: 0.16 });
    });
  }

  playClick(freq = 1650) {
    this.#play((start) => {
      this.#noise(start, { freq, duration: 0.025, volume: 0.3, resonance: 1.6, attack: 0.001 });
      this.#tone(start, { type: 'sine', freq, duration: 0.012, volume: 0.08, attack: 0.001 });
    });
  }

  playTelemetryTrill() {
    this.playCascade(TELEMETRY_NOTES, 0.04);
  }

  playTick(freq = 2200) {
    this.#play((start) => {
      this.#noise(start, { freq, duration: 0.015, volume: 0.15, resonance: 2.5, attack: 0.001 });
    });
  }

  dispose() {
    this.stopDynoSweep();
    if (this.#context && this.#context.state !== 'closed') {
      this.#context.close().catch(() => {});
    }
    this.#context = null;
    this.#output = null;
    this.#noiseBuffer = null;
  }
}
