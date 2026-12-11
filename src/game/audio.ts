import { GameSettings, RealmId } from './types';

export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private currentRealm: RealmId = 'forest';
  private ambientTimer = 0;
  private settings: GameSettings;

  constructor(settings: GameSettings) {
    this.settings = settings;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.ambientGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applySettings(this.settings);
      this.startAmbientLoop(this.currentRealm);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public applySettings(settings: GameSettings): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(settings.muted ? 0 : settings.masterVolume, now, 0.05);
    this.ambientGain.gain.setTargetAtTime(settings.ambientVolume * 0.25, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume * 0.6, now, 0.05);
  }

  public setRealm(realm: RealmId): void {
    this.currentRealm = realm;
    if (!this.ctx || !this.ambientFilter) return;
    const now = this.ctx.currentTime;
    if (realm === 'forest') {
      this.ambientFilter.frequency.setTargetAtTime(550, now, 0.4);
    } else if (realm === 'mountains') {
      this.ambientFilter.frequency.setTargetAtTime(880, now, 0.4);
    } else if (realm === 'temple') {
      this.ambientFilter.frequency.setTargetAtTime(220, now, 0.4);
    } else {
      this.ambientFilter.frequency.setTargetAtTime(360, now, 0.4);
    }
  }

  private startAmbientLoop(realm: RealmId): void {
    if (!this.ctx || !this.ambientGain) return;
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
      } catch {
        // ignore
      }
    }
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.5;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = realm === 'mountains' ? 850 : realm === 'temple' ? 220 : 520;

    src.connect(filter);
    filter.connect(this.ambientGain);
    src.start();
    this.ambientSource = src;
    this.ambientFilter = filter;
  }

  public updateAmbient(dt: number, waterfallDist: number, isPlaying: boolean): void {
    if (!this.ctx || !isPlaying || this.settings.muted) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 2.8 + Math.random() * 3.5;
      if (this.currentRealm === 'forest') {
        this.playBirdChirp();
      } else if (this.currentRealm === 'cave') {
        this.playCaveCrystalChime();
      } else if (this.currentRealm === 'temple') {
        this.playTempleResonance();
      }
    }
    if (this.ambientFilter && this.currentRealm === 'forest') {
      const wfBoost = Math.max(0, 1 - waterfallDist / 26) * 900;
      this.ambientFilter.frequency.setTargetAtTime(480 + wfBoost, this.ctx.currentTime, 0.2);
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    slideTo?: number
  ): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const jitter = 1 + (Math.random() - 0.5) * 0.14; // ±7% pitch variation

    osc.type = type;
    osc.frequency.setValueAtTime(freq * jitter, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo * jitter), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, volume: number): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const samples = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, samples, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < samples; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.ambientGain) return;
    const base = 1800 + Math.random() * 900;
    this.playTone(base, 0.09, 'sine', 0.05, base * 1.35);
    setTimeout(() => {
      if (this.ctx) this.playTone(base * 1.15, 0.11, 'sine', 0.04, base * 0.9);
    }, 110);
  }

  private playCaveCrystalChime(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const n = notes[Math.floor(Math.random() * notes.length)];
    this.playTone(n, 0.65, 'sine', 0.06, n * 1.01);
  }

  private playTempleResonance(): void {
    this.playTone(110, 1.1, 'triangle', 0.08, 98);
  }

  public playFootstep(surface: 'grass' | 'stone' | 'snow' | 'water'): void {
    if (surface === 'water') {
      this.playNoise(0.14, 900, 0.16);
    } else if (surface === 'snow') {
      this.playNoise(0.09, 1800, 0.09);
    } else if (surface === 'stone') {
      this.playTone(130, 0.06, 'triangle', 0.12, 75);
    } else {
      this.playNoise(0.07, 650, 0.08);
    }
  }

  public playJump(): void {
    this.playTone(190, 0.14, 'sine', 0.16, 360);
  }

  public playLand(): void {
    this.playTone(110, 0.12, 'triangle', 0.22, 48);
  }

  public playSlash(): void {
    this.playNoise(0.16, 1450, 0.22);
    this.playTone(320, 0.12, 'sawtooth', 0.1, 140);
  }

  public playEnergyCast(): void {
    this.playTone(620, 0.22, 'sine', 0.18, 980);
    this.playTone(440, 0.26, 'triangle', 0.12, 240);
  }

  public playHitEnemy(heavy = false): void {
    this.playTone(heavy ? 95 : 140, heavy ? 0.22 : 0.14, 'sawtooth', heavy ? 0.28 : 0.2, 45);
    this.playNoise(0.1, 700, 0.2);
  }

  public playPlayerHurt(): void {
    this.playTone(170, 0.24, 'sawtooth', 0.25, 72);
  }

  public playBlock(): void {
    this.playTone(720, 0.18, 'square', 0.16, 480);
  }

  public playDodge(): void {
    this.playNoise(0.15, 950, 0.18);
  }

  public playPickup(): void {
    this.playTone(587.33, 0.14, 'sine', 0.18, 880);
  }

  public playCraft(): void {
    this.playTone(440, 0.12, 'triangle', 0.18, 660);
    setTimeout(() => this.playTone(660, 0.16, 'sine', 0.16, 880), 90);
  }

  public playPuzzleRune(): void {
    this.playTone(392, 0.45, 'sine', 0.22, 587.33);
  }

  public playThunder(): void {
    this.playNoise(1.4, 140, 0.32);
    this.playTone(68, 1.2, 'sawtooth', 0.16, 36);
  }

  public playMissionComplete(): void {
    const seq = [523.25, 659.25, 783.99, 1046.5];
    seq.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.35, 'triangle', 0.2), idx * 110);
    });
  }

  public playDefeat(): void {
    const seq = [330, 293.66, 246.94, 196];
    seq.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.42, 'sawtooth', 0.18), idx * 160);
    });
  }

  public dispose(): void {
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
      } catch {
        // ignore
      }
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
