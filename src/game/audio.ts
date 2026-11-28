class ArcadeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private barIndex = 0;
  private currentBpm = 118;
  private currentTheme: string = 'club30';
  private isBossTrack = false;
  private isFinaleTrack = false;
  private musicPlaying = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.38;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.38,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public startMusic(
    bpm: number,
    boss = false,
    finale = false,
    theme = 'club30'
  ) {
    this.currentBpm = bpm;
    this.isBossTrack = boss;
    this.isFinaleTrack = finale;
    this.currentTheme = theme;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicPlaying = true;
    this.stepIndex = 0;
    this.barIndex = 0;
    // 16th-note resolution for tight Smooth Criminal / Billie Jean syncopation!
    const intervalMs = Math.round((60 / bpm / 4) * 1000);
    this.musicTimer = window.setInterval(() => {
      if (this.musicPlaying && !this.muted) {
        this.playMusicStep();
      }
      this.stepIndex = (this.stepIndex + 1) % 16;
      if (this.stepIndex === 0) {
        this.barIndex = (this.barIndex + 1) % 4;
      }
    }, intervalMs);
  }

  public stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playSynthNote(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    filterFreq?: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playMusicStep() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const s = this.stepIndex;
    const bar = this.barIndex;

    // 1. Iconic Smooth Criminal / Billie Jean / Thriller inspired basslines (16 steps)
    let bassNotes: number[];
    if (this.currentTheme === 'cemetery' || this.currentTheme === 'manor') {
      // Thriller-style spooky pulsing synth-funk bass (C# minor)
      bassNotes = [
        69.3, 0, 69.3, 0, 82.41, 0, 92.5, 0,
        103.83, 0, 92.5, 0, 82.41, 69.3, 61.74, 0,
      ];
    } else if (this.currentTheme === 'alley' || this.currentTheme === 'casino') {
      // Billie Jean iconic walking synth-bass groove (F# minor)
      bassNotes = [
        92.5, 0, 69.3, 0, 82.41, 0, 92.5, 0,
        82.41, 0, 69.3, 0, 61.74, 0, 69.3, 0,
      ];
    } else {
      // Smooth Criminal driving iconic bassline (A minor staccato pulse!)
      // Pattern: A2-A2-B2-C3  C3-B2-A2-G2  F2-F2-G2-A2  G2-E2-A2
      if (bar % 2 === 0) {
        bassNotes = [
          110, 0, 110, 123.47, 130.81, 0, 123.47, 110,
          98, 0, 98, 110, 123.47, 0, 110, 98,
        ];
      } else {
        bassNotes = [
          87.31, 0, 87.31, 98, 110, 0, 98, 87.31,
          82.41, 0, 98, 0, 110, 123.47, 110, 0,
        ];
      }
    }

    const bassFreq = bassNotes[s];
    if (bassFreq > 0) {
      this.playSynthNote(
        bassFreq,
        0.13,
        this.isBossTrack || this.isFinaleTrack ? 'sawtooth' : 'triangle',
        0.24,
        920
      );
      // Sub octave punch
      this.playSynthNote(bassFreq * 0.5, 0.11, 'sine', 0.16);
    }

    // 2. Smooth Criminal iconic brass/synth-chord stabs & melody hook
    const leadPattern = this.isFinaleTrack
      ? [
          440, 0, 440, 493.88, 523.25, 0, 493.88, 440,
          392, 0, 440, 523.25, 659.25, 0, 587.33, 523.25,
        ]
      : this.isBossTrack
        ? [
            440, 0, 523.25, 0, 493.88, 440, 392, 0,
            349.23, 0, 392, 0, 440, 0, 523.25, 493.88,
          ]
        : [
            0, 0, 440, 493.88, 523.25, 0, 493.88, 440,
            0, 0, 392, 440, 493.88, 0, 440, 0,
          ];

    const leadFreq = leadPattern[s];
    if (leadFreq > 0 && (bar % 2 === 1 || this.isBossTrack || this.isFinaleTrack)) {
      this.playSynthNote(leadFreq, 0.12, 'sawtooth', 0.085, 2400);
    }

    // Sharp Smooth Criminal synth-brass hit on bar start & beat 3
    if (s === 0 || (this.isBossTrack && s === 10)) {
      [220, 261.63, 329.63].forEach((f) =>
        this.playSynthNote(f, 0.15, 'square', 0.04, 1800)
      );
    }

    // 3. Tight 80s Drum Machine (Kick + Clap/Snare + 16th Hi-Hat)
    if (s % 4 === 0) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(155, now);
      kick.frequency.exponentialRampToValueAtTime(38, now + 0.1);
      kGain.gain.setValueAtTime(0.42, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      kick.connect(kGain);
      kGain.connect(this.masterGain);
      kick.start(now);
      kick.stop(now + 0.12);
    }

    // Snare + crisp clap on beats 2 & 4 (steps 4 and 12)
    if (s === 4 || s === 12) {
      this.playNoiseBurst(0.09, 1300, 0.24);
      this.playSynthNote(185, 0.05, 'triangle', 0.14);
    }

    // Hi-hats
    if (s % 2 === 0) {
      this.playNoiseBurst(0.025, 6200, 0.06);
    } else if (this.isBossTrack || this.isFinaleTrack) {
      this.playNoiseBurst(0.02, 7000, 0.04);
    }
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume: number, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  /**
   * Classic Michael Jackson "Hee-Hee!" ("eee-eee!") falsetto vocal formant synth
   * played whenever MJ throws his White Fedora Hat!
   */
  public playMJHeeHee() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const triggerSyllable = (
      startOffset: number,
      fStart: number,
      fPeak: number,
      dur: number
    ) => {
      const t0 = now + startOffset;

      // Breath "H-" aspiration burst
      this.playNoiseBurst(0.035, 3200, 0.16, startOffset);

      // Falsetto vocal chord source
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';

      osc1.frequency.setValueAtTime(fStart, t0);
      osc1.frequency.exponentialRampToValueAtTime(fPeak, t0 + dur * 0.65);
      osc1.frequency.exponentialRampToValueAtTime(fPeak * 0.96, t0 + dur);

      osc2.frequency.setValueAtTime(fStart * 2, t0);
      osc2.frequency.exponentialRampToValueAtTime(fPeak * 2, t0 + dur * 0.65);

      // Formant filter shaping the bright "EE" vowel (~2200Hz resonance)
      const formant1 = ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.frequency.setValueAtTime(950, t0);
      formant1.Q.value = 3.2;

      const formant2 = ctx.createBiquadFilter();
      formant2.type = 'bandpass';
      formant2.frequency.setValueAtTime(2350, t0);
      formant2.Q.value = 4.5;

      const vGain = ctx.createGain();
      vGain.gain.setValueAtTime(0.001, t0);
      vGain.gain.linearRampToValueAtTime(0.36, t0 + 0.018);
      vGain.gain.setValueAtTime(0.32, t0 + dur * 0.72);
      vGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      osc1.connect(formant1);
      osc2.connect(formant2);
      formant1.connect(vGain);
      formant2.connect(vGain);
      vGain.connect(this.masterGain!);

      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + dur + 0.02);
      osc2.stop(t0 + dur + 0.02);
    };

    // First "Hee!" + quick breath + higher second "Hee!"
    triggerSyllable(0, 620, 790, 0.11);
    triggerSyllable(0.135, 760, 1020, 0.18);
  }

  public playHit() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
    this.playNoiseBurst(0.05, 900, 0.2);
  }

  public playHatThrow() {
    if (this.muted) return;
    // Play MJ's classic "Hee-Hee!" + spinning fedora whoosh!
    this.playMJHeeHee();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playSpinWhoosh() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.15);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playHatHit() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playLean() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playDanceSpecial() {
    if (this.muted) return;
    this.playMJHeeHee();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.03);
      g.gain.setValueAtTime(0.18, now + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.46);
    });
  }

  public playPerfectBeat() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.035);
      g.gain.setValueAtTime(0.22, now + idx * 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.035 + 0.22);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.035);
      osc.stop(now + idx * 0.035 + 0.23);
    });
  }

  public playPlayerHurt() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.22);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playGunshot() {
    if (this.muted) return;
    this.playNoiseBurst(0.07, 1800, 0.16);
  }

  public playStageClear() {
    if (this.muted) return;
    this.playMJHeeHee();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      g.gain.setValueAtTime(0.15, now + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.3);
    });
  }

  public playFinaleBoom() {
    if (this.muted) return;
    this.playMJHeeHee();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.9);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.96);
    this.playNoiseBurst(0.5, 400, 0.35);
    this.playPerfectBeat();
  }
}

export const arcadeAudio = new ArcadeAudioEngine();
