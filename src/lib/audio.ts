class DieselAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private opSeq = 0;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    const seq = ++this.opSeq;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    if (!enabled) {
      this.masterGain.gain.setValueAtTime(0, now);
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore if already disconnected
      }
      void this.ctx.suspend().catch(() => {});
    } else {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore if already disconnected
      }
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.gain.setValueAtTime(1, now);
      if (this.ctx.state !== 'running') {
        this.ctx
          .resume()
          .then(() => {
            if (seq !== this.opSeq || !this.enabled) {
              void this.ctx?.suspend().catch(() => {});
            }
          })
          .catch(() => {});
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getCtx(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 1;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (!this.masterGain) return null;
    if (this.ctx.state !== 'running') {
      const seq = this.opSeq;
      this.ctx
        .resume()
        .then(() => {
          if (seq !== this.opSeq || !this.enabled) {
            void this.ctx?.suspend().catch(() => {});
          }
        })
        .catch(() => {});
    }
    return { ctx: this.ctx, out: this.masterGain };
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const audioCtx = this.getCtx();
    if (!audioCtx) return;
    const { ctx, out } = audioCtx;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, filterFreq: number, volume: number, delay = 0): void {
    const audioCtx = this.getCtx();
    if (!audioCtx) return;
    const { ctx, out } = audioCtx;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public buttonClick(): void {
    this.tone(420, 220, 0.06, 'triangle', 0.07);
    this.noise(0.04, 1800, 0.03);
  }

  public cardHover(): void {
    this.tone(540, 640, 0.04, 'sine', 0.025);
  }

  public cardDraw(): void {
    this.noise(0.11, 2400, 0.07);
    this.tone(360, 520, 0.08, 'triangle', 0.05, 0.02);
  }

  public cardSlam(): void {
    this.tone(135, 42, 0.22, 'triangle', 0.22);
    this.tone(240, 88, 0.14, 'square', 0.06);
    this.noise(0.12, 520, 0.14);
  }

  public attackHit(damage = 3): void {
    const weight = Math.min(1.5, 0.7 + damage * 0.12);
    this.tone(160 / weight, 38, 0.24, 'sawtooth', 0.14 * Math.min(1.2, weight));
    this.noise(0.14, 900, 0.16);
    this.tone(82, 32, 0.2, 'triangle', 0.2);
  }

  public spellCast(): void {
    this.tone(340, 880, 0.26, 'sine', 0.1);
    this.tone(520, 1180, 0.22, 'triangle', 0.07, 0.05);
    this.noise(0.24, 3200, 0.04);
  }

  public shieldPop(): void {
    this.tone(1280, 520, 0.22, 'triangle', 0.12);
    this.tone(1920, 740, 0.18, 'sine', 0.09, 0.02);
  }

  public armorGain(): void {
    this.tone(620, 440, 0.1, 'square', 0.08);
    this.tone(920, 720, 0.14, 'triangle', 0.08, 0.06);
  }

  public healChime(): void {
    this.tone(523.25, 523.25, 0.22, 'sine', 0.08, 0);
    this.tone(659.25, 659.25, 0.24, 'sine', 0.08, 0.07);
    this.tone(783.99, 783.99, 0.3, 'sine', 0.09, 0.14);
  }

  public overclock(): void {
    this.tone(240, 960, 0.18, 'sawtooth', 0.08);
    this.tone(480, 1440, 0.18, 'square', 0.05, 0.08);
  }

  public turnStart(): void {
    this.tone(392, 392, 0.18, 'triangle', 0.11, 0);
    this.tone(523.25, 523.25, 0.28, 'triangle', 0.13, 0.11);
  }

  public fuseTick(): void {
    this.tone(880, 760, 0.04, 'square', 0.035);
  }

  public victory(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.tone(n, n, idx === notes.length - 1 ? 0.55 : 0.16, 'triangle', 0.12, idx * 0.11);
      this.tone(n / 2, n / 2, idx === notes.length - 1 ? 0.55 : 0.16, 'sawtooth', 0.05, idx * 0.11);
    });
  }

  public defeat(): void {
    const notes = [311.13, 277.18, 246.94, 196.0];
    notes.forEach((n, idx) => {
      this.tone(n, n * 0.96, 0.28, 'sawtooth', 0.08, idx * 0.16);
    });
  }
}

export const audio = new DieselAudioEngine();
