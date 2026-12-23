class SoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;
  private lastShootAt = 0;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.08
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  click(): void {
    this.tone(540, 320, 0.05, 'triangle', 0.06);
  }

  place(): void {
    this.tone(240, 420, 0.07, 'sine', 0.09);
  }

  rotate(): void {
    this.tone(420, 620, 0.05, 'triangle', 0.06);
  }

  error(): void {
    this.tone(180, 110, 0.12, 'sawtooth', 0.07);
  }

  sell(): void {
    this.tone(660, 880, 0.09, 'sine', 0.07);
  }

  merge(level: number): void {
    const base = 360 + level * 95;
    this.tone(base, base * 1.35, 0.12, 'triangle', 0.11);
    setTimeout(() => this.tone(base * 1.25, base * 1.8, 0.16, 'sine', 0.1), 55);
  }

  shoot(weaponId: string): void {
    const now = performance.now();
    if (now - this.lastShootAt < 45) return;
    this.lastShootAt = now;
    if (weaponId === 'shotgun') {
      this.tone(190, 65, 0.11, 'sawtooth', 0.07);
    } else if (weaponId === 'sniper') {
      this.tone(720, 120, 0.15, 'sawtooth', 0.08);
    } else if (weaponId === 'gatling') {
      this.tone(360, 180, 0.04, 'square', 0.035);
    } else if (weaponId === 'grenade') {
      this.tone(260, 90, 0.1, 'sine', 0.07);
    } else {
      this.tone(480, 190, 0.055, 'triangle', 0.05);
    }
  }

  explode(): void {
    this.tone(130, 38, 0.22, 'sawtooth', 0.11);
  }

  waveClear(): void {
    this.tone(440, 554, 0.12, 'triangle', 0.09);
    setTimeout(() => this.tone(554, 659, 0.14, 'triangle', 0.09), 90);
    setTimeout(() => this.tone(659, 880, 0.2, 'sine', 0.1), 180);
  }

  victory(): void {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.tone(f, f * 1.03, 0.22, 'triangle', 0.1), i * 100);
    });
  }

  gameover(): void {
    this.tone(320, 140, 0.28, 'sawtooth', 0.09);
    setTimeout(() => this.tone(200, 90, 0.35, 'sawtooth', 0.09), 180);
  }
}

export const soundFX = new SoundFX();
