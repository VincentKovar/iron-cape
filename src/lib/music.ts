export type MusicThemeId = 'hangar' | 'duel' | 'dreadnought';
export type MusicSelection = 'auto' | MusicThemeId;

export interface MusicThemeMeta {
  id: MusicThemeId;
  name: string;
  subtitle: string;
  bpm: number;
}

export const MUSIC_THEMES: MusicThemeMeta[] = [
  { id: 'hangar', name: 'Airship Hangar', subtitle: '1938 Hub Swing', bpm: 108 },
  { id: 'duel', name: 'Skyline Duel', subtitle: 'Matinee Action March', bpm: 124 },
  { id: 'dreadnought', name: 'Iron Dreadnought', subtitle: 'Raid Boss Theme', bpm: 132 },
];

// MIDI note number to frequency (Hz)
function mtof(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface ThemeScore {
  bpm: number;
  swing: number; // 0..0.33 subtle triplet feel on off-beats
  // 32 eighth-note steps (4 bars of 4/4)
  melody: Array<number | null>;
  harmony: Array<number[] | null>; // chord hits (4-bar loop)
  bass: Array<number | null>;
  snare: number[]; // 0 = rest, 1 = soft brush, 2 = accent
  hat: number[]; // 0 = rest, 1 = soft ride, 2 = open shimmer
  kick: number[];
}

// 1930s Golden-Age Pulp Adventure Scores (4 bars × 8 eighth notes = 32 steps)
const SCORES: Record<MusicThemeId, ThemeScore> = {
  // Warm, jaunty Art Deco swing in F major / D minor
  hangar: {
    bpm: 108,
    swing: 0.14,
    melody: [
      69, null, 72, 74, 76, null, 74, 72,
      70, null, 69, null, 65, null, null, null,
      67, null, 69, 72, 74, null, 72, 69,
      64, null, 67, null, 69, null, null, null,
    ],
    harmony: [
      [53, 57, 60], null, null, null, null, null, [53, 57, 60], null,
      [50, 53, 57], null, null, null, null, null, [50, 53, 57], null,
      [55, 58, 62], null, null, null, null, null, [55, 58, 62], null,
      [48, 52, 55, 58], null, null, null, null, null, [52, 55, 58], null,
    ],
    bass: [
      41, null, 45, null, 48, null, 46, null,
      50, null, 48, null, 45, null, 43, null,
      43, null, 46, null, 50, null, 48, null,
      48, null, 43, null, 40, null, 45, null,
    ],
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,1, 0,0,1,0, 0,0,1,0, 0,0,1,0, 1,0,1,0],
    hat:   [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,2,0, 1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,2,0],
  },

  // Brisk 1930s radio-serial chase march in C minor
  duel: {
    bpm: 124,
    swing: 0.08,
    melody: [
      60, null, 63, 67, 72, null, 70, 67,
      68, null, 67, 63, 65, null, 67, null,
      72, null, 75, 74, 72, null, 67, 63,
      65, 67, 68, null, 67, null, null, null,
    ],
    harmony: [
      [48, 51, 55], null, null, [48, 51, 55], null, null, null, null,
      [44, 48, 51], null, null, [44, 48, 51], null, null, null, null,
      [48, 51, 55], null, null, [46, 50, 53], null, null, null, null,
      [41, 44, 48], null, null, null, [43, 47, 50], null, [43, 47, 50], null,
    ],
    bass: [
      36, 36, 43, null, 36, 36, 41, null,
      32, 32, 39, null, 34, 34, 41, null,
      36, 36, 43, null, 39, 39, 46, null,
      41, null, 38, null, 43, 43, 47, null,
    ],
    kick:  [1,0,1,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0, 1,0,1,0],
    snare: [0,0,2,0, 0,1,2,0, 0,0,2,0, 0,1,2,1, 0,0,2,0, 0,1,2,0, 0,0,2,0, 2,1,2,1],
    hat:   [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,2,0, 1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,2,0],
  },

  // Dramatic dieselpunk foundry raid boss theme in A minor / Phrygian
  dreadnought: {
    bpm: 132,
    swing: 0,
    melody: [
      57, null, 58, null, 64, null, 63, 61,
      57, null, 60, null, 59, null, 56, null,
      64, null, 65, null, 69, null, 68, 64,
      65, 64, 62, 60, 59, null, 57, null,
    ],
    harmony: [
      [45, 48, 52], null, null, null, [46, 50, 53], null, null, null,
      [45, 48, 52], null, null, null, [40, 44, 47], null, null, null,
      [45, 48, 52], null, null, null, [41, 45, 48], null, null, null,
      [44, 47, 50], null, [40, 44, 47], null, [40, 44, 47], null, null, null,
    ],
    bass: [
      33, 33, 33, null, 34, 34, 34, null,
      33, 33, 36, null, 32, 32, 28, null,
      33, 33, 33, null, 37, 37, 36, null,
      38, 38, 35, 35, 40, 39, 36, 32,
    ],
    kick:  [1,0,0,1, 1,0,0,0, 1,0,0,1, 1,0,1,0, 1,0,0,1, 1,0,0,0, 1,0,1,0, 1,0,1,1],
    snare: [0,0,2,0, 0,0,2,0, 0,0,2,0, 0,1,2,1, 0,0,2,0, 0,0,2,0, 2,0,2,0, 2,1,2,2],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,2,0, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,2,1],
  },
};

class AdventureMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private busGain: GainNode | null = null;
  private activeNodes = new Set<AudioScheduledSourceNode>();
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;
  private enabled = false;
  private volume = 0.35;
  private theme: MusicThemeId = 'hangar';
  private stepIndex = 0;
  private nextStepTime = 0;
  private opSeq = 0;

  private ensureAudio(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? this.volume : 0;
        this.masterGain.connect(this.ctx.destination);

        // Pre-bake reusable filtered white noise for brushed snare & ride cymbal
        const len = Math.floor(this.ctx.sampleRate * 0.4);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          data[i] = Math.random() * 2 - 1;
        }
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  private ensureBus(): GainNode | null {
    if (!this.ctx || !this.masterGain) return null;
    if (!this.busGain) {
      this.busGain = this.ctx.createGain();
      this.busGain.gain.value = 1;
      this.busGain.connect(this.masterGain);
    }
    return this.busGain;
  }

  private trackNode(node: AudioScheduledSourceNode): void {
    this.activeNodes.add(node);
    node.onended = () => {
      this.activeNodes.delete(node);
    };
  }

  private killAllVoices(): void {
    const nodes = Array.from(this.activeNodes);
    this.activeNodes.clear();
    for (const node of nodes) {
      try {
        node.onended = null;
        node.stop(0);
      } catch {
        // node may already have stopped or not started yet
      }
      try {
        node.disconnect();
      } catch {
        // ignore disconnect errors
      }
    }
    if (this.busGain) {
      try {
        this.busGain.disconnect();
      } catch {
        // ignore disconnect errors
      }
      this.busGain = null;
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      if (this.enabled) {
        this.masterGain.gain.setTargetAtTime(this.volume, now, 0.03);
      } else {
        this.masterGain.gain.setValueAtTime(0, now);
      }
    }
  }

  public setTheme(theme: MusicThemeId): void {
    if (this.theme === theme) return;
    this.theme = theme;
    this.stepIndex = 0;
    if (this.enabled && this.ctx) {
      this.killAllVoices();
      this.ensureBus();
      this.nextStepTime = this.ctx.currentTime + 0.06;
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    const seq = ++this.opSeq;

    if (enabled) {
      const ctx = this.ensureAudio();
      if (!ctx || !this.masterGain) return;

      try {
        this.masterGain.disconnect();
      } catch {
        // ignore if already disconnected
      }
      this.masterGain.connect(ctx.destination);
      this.ensureBus();

      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(0, now);
      this.masterGain.gain.linearRampToValueAtTime(this.volume, now + 0.08);

      if (ctx.state !== 'running') {
        ctx
          .resume()
          .then(() => {
            // Guard against a rapid Mute click that arrived while resume() was pending
            if (seq !== this.opSeq || !this.enabled) {
              this.killAllVoices();
              void ctx.suspend().catch(() => {});
            }
          })
          .catch(() => {});
      }

      if (this.timerId === null) {
        this.stepIndex = 0;
        this.nextStepTime = now + 0.08;
        this.timerId = window.setInterval(() => this.scheduler(), 45);
      }
    } else {
      if (this.timerId !== null) {
        window.clearInterval(this.timerId);
        this.timerId = null;
      }
      this.killAllVoices();
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0, now);
        try {
          this.masterGain.disconnect();
        } catch {
          // ignore if already disconnected
        }
        // Always call suspend() regardless of synchronous ctx.state so a pending resume() cannot leave audio running
        void this.ctx.suspend().catch(() => {});
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private scheduler(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    if (this.ctx.state !== 'running') return;
    const score = SCORES[this.theme];
    const stepDuration = 60 / score.bpm / 2; // eighth-note duration
    const now = this.ctx.currentTime;

    // Prevent catch-up burst if tab was backgrounded
    if (this.nextStepTime < now - 0.1) {
      this.nextStepTime = now + 0.02;
    }

    while (this.nextStepTime < now + 0.14) {
      const idx = this.stepIndex % score.melody.length;
      const isOffBeat = idx % 2 === 1;
      const swingOffset = isOffBeat ? stepDuration * score.swing : 0;
      const when = this.nextStepTime + swingOffset;

      this.playStep(score, idx, when, stepDuration);

      this.nextStepTime += stepDuration;
      this.stepIndex = (this.stepIndex + 1) % score.melody.length;
    }
  }

  private playStep(score: ThemeScore, idx: number, when: number, stepDur: number): void {
    const mel = score.melody[idx];
    if (mel !== null) {
      // Muted 1930s brass horn lead (sawtooth + warm low-pass filter envelope)
      this.playBrassLead(mtof(mel), when, stepDur * 1.55);
    }

    const chord = score.harmony[idx];
    if (chord) {
      for (const note of chord) {
        this.playWarmPad(mtof(note), when, stepDur * 4.5);
      }
    }

    const bass = score.bass[idx];
    if (bass !== null) {
      this.playUprightBass(mtof(bass), when, stepDur * 1.3);
    }

    if (score.kick[idx]) {
      this.playKick(when);
    }
    if (score.snare[idx]) {
      this.playBrushSnare(when, score.snare[idx] === 2 ? 0.14 : 0.06);
    }
    if (score.hat[idx]) {
      this.playRide(when, score.hat[idx] === 2 ? 0.18 : 0.07);
    }
  }

  private playBrassLead(freq: number, when: number, dur: number): void {
    const bus = this.ensureBus();
    if (!this.ctx || !bus) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    osc2.frequency.setValueAtTime(freq * 1.003, when); // subtle vintage horn chorus

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, when);
    filter.frequency.exponentialRampToValueAtTime(2400, when + 0.045);
    filter.frequency.exponentialRampToValueAtTime(1150, when + dur);
    filter.Q.value = 1.4;

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(0.16, when + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(bus);

    this.trackNode(osc);
    this.trackNode(osc2);
    osc.start(when);
    osc2.start(when);
    osc.stop(when + dur + 0.03);
    osc2.stop(when + dur + 0.03);
  }

  private playWarmPad(freq: number, when: number, dur: number): void {
    const bus = this.ensureBus();
    if (!this.ctx || !bus) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    filter.type = 'lowpass';
    filter.frequency.value = 780;

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(0.055, when + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    this.trackNode(osc);
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  private playUprightBass(freq: number, when: number, dur: number): void {
    const bus = this.ensureBus();
    if (!this.ctx || !bus) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(0.28, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    this.trackNode(osc);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  private playKick(when: number): void {
    const bus = this.ensureBus();
    if (!this.ctx || !bus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.14);
    gain.gain.setValueAtTime(0.32, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    osc.connect(gain);
    gain.connect(bus);
    this.trackNode(osc);
    osc.start(when);
    osc.stop(when + 0.18);
  }

  private playBrushSnare(when: number, level: number): void {
    const bus = this.ensureBus();
    if (!this.ctx || !bus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 1.1;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    this.trackNode(src);
    src.start(when);
    src.stop(when + 0.1);
  }

  private playRide(when: number, dur: number): void {
    const bus = this.ensureBus();
    if (!this.ctx || !bus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.055, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    this.trackNode(src);
    src.start(when);
    src.stop(when + dur + 0.02);
  }
}

export const musicEngine = new AdventureMusicEngine();
