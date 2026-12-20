import type { SettingsState } from './types';

export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterVol = 0.75;
  private sfxVol = 0.85;
  private ambientVol = 0.35;
  private ambientGain: GainNode | null = null;
  private unlocked = false;

  public updateVolumes(settings: Pick<SettingsState, 'masterVolume' | 'sfxVolume' | 'ambientVolume'>): void {
    this.masterVol = settings.masterVolume;
    this.sfxVol = settings.sfxVolume;
    this.ambientVol = settings.ambientVolume;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(
        this.masterVol * this.ambientVol * 0.08,
        this.ctx.currentTime,
        0.1,
      );
    }
  }

  public unlock(): void {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.createNoiseBuffer();
        this.startCoastalAmbience();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.unlocked = true;
    } catch {
      // Ignore audio errors in headless environments
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private startCoastalAmbience(): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const gain = this.ctx.createGain();
    gain.gain.value = this.masterVol * this.ambientVol * 0.08;
    this.ambientGain = gain;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  private get sfxLevel(): number {
    return this.masterVol * this.sfxVol;
  }

  public playRifleShot(isRemote = false, distAtten = 1): void {
    if (!this.ctx || !this.noiseBuffer || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const vol = this.sfxLevel * (isRemote ? 0.18 : 0.38) * Math.max(0.08, Math.min(1, distAtten));
    const jitter = 0.94 + Math.random() * 0.12;

    // Punchy noise crack
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((isRemote ? 950 : 1450) * jitter, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.11);
    filter.Q.value = 1.1;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + 0.15);

    // Low chest thump
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(vol * 0.85, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(oGain);
    oGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playPistolShot(isRemote = false, distAtten = 1): void {
    if (!this.ctx || !this.noiseBuffer || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const vol = this.sfxLevel * (isRemote ? 0.14 : 0.28) * Math.max(0.1, distAtten);
    const jitter = 0.92 + Math.random() * 0.16;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(750 * jitter, t);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + 0.1);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(68, t + 0.06);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(vol * 0.6, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(oGain);
    oGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playMeleeSlash(): void {
    if (!this.ctx || !this.noiseBuffer || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const vol = this.sfxLevel * 0.25;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2600, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + 0.14);
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + 0.18);
  }

  public playHitmarker(headshot: boolean): void {
    if (!this.ctx || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const vol = this.sfxLevel * (headshot ? 0.34 : 0.16);
    if (headshot) {
      // Crisp metallic dual-harmonic headshot chime
      [1980, 2970].forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.09);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol * (idx === 0 ? 0.9 : 0.5), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    } else {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.045);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  public playKillConfirm(): void {
    if (!this.ctx || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 987.77];
    notes.forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.035);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(this.sfxLevel * 0.13, t + i * 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.035 + 0.22);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t + i * 0.035);
      osc.stop(t + i * 0.035 + 0.24);
    });
  }

  public playReloadClick(stage: 'out' | 'in' | 'rack'): void {
    if (!this.ctx || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const base = stage === 'out' ? 420 : stage === 'in' ? 680 : 980;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.45, t + 0.04);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = base * 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(this.sfxLevel * 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playFootstep(surface: 'stone' | 'sand' = 'sand'): void {
    if (!this.ctx || !this.noiseBuffer || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (surface === 'stone' ? 520 : 280) * (0.9 + Math.random() * 0.2);
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(this.sfxLevel * 0.065, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + 0.065);
  }

  public playSmokeDeploy(): void {
    if (!this.ctx || !this.noiseBuffer || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.exponentialRampToValueAtTime(280, t + 0.85);
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(this.sfxLevel * 0.28, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + 1.0);
  }

  public playReconPulse(): void {
    if (!this.ctx || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(1240, t + 0.35);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(this.sfxLevel * 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.58);
  }

  public playFlashDetonate(): void {
    if (!this.ctx || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2600, t);
    osc.frequency.exponentialRampToValueAtTime(1950, t + 0.9);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(this.sfxLevel * 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 1.0);
  }

  public playRoundStinger(victory: boolean): void {
    if (!this.ctx || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const chord = victory ? [261.63, 329.63, 392.0, 523.25] : [220, 207.65, 174.61];
    chord.forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(this.sfxLevel * 0.14, t + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.75);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 0.8);
    });
  }

  public playUiClick(): void {
    if (!this.ctx || this.sfxLevel <= 0.01) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.04);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(this.sfxLevel * 0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  }
}
