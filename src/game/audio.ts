import { AnimalSpecies } from '../types/game';

export type StepSurface = 'grass' | 'stone' | 'wood' | 'water' | 'sand';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  public volume = 0.55;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureCtx();
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(m ? 0 : 0.08 * this.volume, this.ctx.currentTime, 0.1);
    }
  }

  private playFilteredNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    gainVal: number,
    decayFactor = 0.35
  ) {
    const bufferSize = Math.max(256, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * decayFactor));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.001, gainVal * this.volume), startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(startTime);
  }

  public playStep(surface: StepSurface = 'grass') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.2;

    if (surface === 'water') {
      // Splashy water footstep
      this.playFilteredNoise(ctx, now, 0.14, 'bandpass', 900 * jitter, 480, 0.16, 0.4);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.1);
      gain.gain.setValueAtTime(0.09 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    if (surface === 'stone') {
      // Crisp hard boot tap on rock
      this.playFilteredNoise(ctx, now, 0.06, 'highpass', 1400 * jitter, 900, 0.11, 0.3);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.055);
      gain.gain.setValueAtTime(0.11 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
      return;
    }

    if (surface === 'wood') {
      // Hollow wooden plank knock
      this.playFilteredNoise(ctx, now, 0.055, 'bandpass', 720 * jitter, 420, 0.1, 0.3);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.065);
      gain.gain.setValueAtTime(0.12 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
      return;
    }

    if (surface === 'sand') {
      // Soft gritty sand crunch
      this.playFilteredNoise(ctx, now, 0.1, 'bandpass', 1900 * jitter, 1100, 0.13, 0.42);
      return;
    }

    // Grass / soil crunch + soft thud
    this.playFilteredNoise(ctx, now, 0.085, 'bandpass', 1250 * jitter, 650, 0.12, 0.38);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
    gain.gain.setValueAtTime(0.07 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playPunchSwing() {
    // Air whoosh when swinging fist/tool
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playFilteredNoise(ctx, now, 0.11, 'bandpass', 780, 280, 0.14, 0.45);
  }

  public playMeleeHit() {
    // Crisp meaty impact when hitting an animal/target
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playFilteredNoise(ctx, now, 0.09, 'lowpass', 1400, 320, 0.24, 0.3);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.1);
    gain.gain.setValueAtTime(0.24 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playBlockHit(isWood = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.2;
    this.playFilteredNoise(
      ctx,
      now,
      0.06,
      isWood ? 'bandpass' : 'highpass',
      isWood ? 620 * jitter : 1200 * jitter,
      isWood ? 360 : 700,
      0.11,
      0.32
    );
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isWood ? 'triangle' : 'square';
    const base = isWood ? 195 : 275;
    osc.frequency.setValueAtTime(base * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.065);
    gain.gain.setValueAtTime(0.09 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playBlockBreak(kind: 'grass' | 'stone' | 'wood' = 'grass') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = kind === 'stone' ? 1600 : kind === 'wood' ? 880 : 1150;
    this.playFilteredNoise(ctx, now, 0.16, 'lowpass', freq, 260, 0.28, 0.36);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'wood' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kind === 'stone' ? 240 : kind === 'wood' ? 180 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
    gain.gain.setValueAtTime(0.18 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playBlockPlace() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playFilteredNoise(ctx, now, 0.06, 'lowpass', 900, 380, 0.12, 0.3);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(250, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.06);
    gain.gain.setValueAtTime(0.15 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playTreeCrash() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playFilteredNoise(ctx, now, 0.65, 'lowpass', 420, 90, 0.55, 0.28);

    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(98, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.45);
    tGain.gain.setValueAtTime(0.45 * this.volume, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    thud.connect(tGain).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.5);
  }

  public playThunder() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playFilteredNoise(ctx, now, 1.4, 'lowpass', 240, 120, 0.45, 0.45);
  }

  public playEatOrDrink(isDrink: boolean) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (isDrink) {
      // Glug-glug-glug liquid swallow
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.1;
        this.playFilteredNoise(ctx, t, 0.08, 'bandpass', 680 + i * 90, 980, 0.12, 0.4);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(380 + i * 45, t);
        osc.frequency.exponentialRampToValueAtTime(640 + i * 50, t + 0.075);
        gain.gain.setValueAtTime(0.14 * this.volume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.09);
      }
    } else {
      // Crisp Minecraft-style chomp-chomp-chomp!
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.095;
        const pitch = 240 + Math.random() * 80;
        this.playFilteredNoise(ctx, t, 0.075, 'bandpass', 1500, 620, 0.22, 0.35);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(pitch, t);
        osc.frequency.exponentialRampToValueAtTime(95, t + 0.06);
        gain.gain.setValueAtTime(0.14 * this.volume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.068);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.072);
      }
    }
  }

  public playPickup() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    gain.gain.setValueAtTime(0.12 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playFireCrackle() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160 + Math.random() * 240, now);
    gain.gain.setValueAtTime(0.03 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playAnimalSound(species: AnimalSpecies, hurt = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (hurt) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const highSpecies =
        species === 'chicken' || species === 'bird' || species === 'cat' || species === 'bee';
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(highSpecies ? 680 : 340, now);
      osc.frequency.exponentialRampToValueAtTime(highSpecies ? 260 : 120, now + 0.18);
      gain.gain.setValueAtTime(0.18 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
      return;
    }

    switch (species) {
      case 'cow': {
        // Deep warm "Moooo" through lowpass formant filter
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(132, now);
        osc.frequency.linearRampToValueAtTime(112, now + 0.28);
        osc.frequency.linearRampToValueAtTime(92, now + 0.62);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        filter.frequency.linearRampToValueAtTime(340, now + 0.62);
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.14 * this.volume, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.68);
        break;
      }
      case 'sheep': {
        // Vibrato bleat "Baaaa!"
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(265, now);
        osc.frequency.linearRampToValueAtTime(230, now + 0.42);
        lfo.frequency.value = 18;
        lfoGain.gain.value = 18;
        lfo.connect(lfoGain).connect(osc.frequency);
        filter.type = 'bandpass';
        filter.frequency.value = 780;
        gain.gain.setValueAtTime(0.12 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        lfo.start(now);
        osc.start(now);
        lfo.stop(now + 0.45);
        osc.stop(now + 0.45);
        break;
      }
      case 'chicken': {
        // Double cluck "Bok-bok!"
        for (let i = 0; i < 2; i++) {
          const t = now + i * 0.13;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(640 + i * 70, t);
          osc.frequency.exponentialRampToValueAtTime(430, t + 0.08);
          gain.gain.setValueAtTime(0.11 * this.volume, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.1);
        }
        break;
      }
      case 'pig': {
        // Nasal double "Oink-oink!"
        for (let i = 0; i < 2; i++) {
          const t = now + i * 0.15;
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(195 - i * 15, t);
          osc.frequency.exponentialRampToValueAtTime(135, t + 0.11);
          filter.type = 'bandpass';
          filter.frequency.value = 620;
          gain.gain.setValueAtTime(0.12 * this.volume, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
          osc.connect(filter).connect(gain).connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.13);
        }
        break;
      }
      case 'horse': {
        // Expressive neigh / whinny
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(460, now);
        osc.frequency.linearRampToValueAtTime(840, now + 0.16);
        osc.frequency.exponentialRampToValueAtTime(290, now + 0.56);
        lfo.frequency.value = 22;
        lfoGain.gain.value = 28;
        lfo.connect(lfoGain).connect(osc.frequency);
        filter.type = 'lowpass';
        filter.frequency.value = 1450;
        gain.gain.setValueAtTime(0.13 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        lfo.start(now);
        osc.start(now);
        lfo.stop(now + 0.6);
        osc.stop(now + 0.6);
        break;
      }
      case 'dog': {
        // Punchy bark "Woof! Woof!"
        for (let i = 0; i < 2; i++) {
          const t = now + i * 0.17;
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(360 + i * 25, t);
          osc.frequency.exponentialRampToValueAtTime(145, t + 0.11);
          filter.type = 'lowpass';
          filter.frequency.value = 950;
          gain.gain.setValueAtTime(0.13 * this.volume, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
          osc.connect(filter).connect(gain).connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.13);
        }
        break;
      }
      case 'cat': {
        // Smooth melodic "Mee-oww"
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.linearRampToValueAtTime(840, now + 0.14);
        osc.frequency.linearRampToValueAtTime(560, now + 0.36);
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.1 * this.volume, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.4);
        break;
      }
      case 'bird': {
        // Melodic twin-note chirp "Tweet-tweet!"
        for (let i = 0; i < 2; i++) {
          const t = now + i * 0.12;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1400 + i * 220, t);
          osc.frequency.exponentialRampToValueAtTime(2150, t + 0.08);
          gain.gain.setValueAtTime(0.075 * this.volume, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.1);
        }
        break;
      }
      case 'bee': {
        // Honeybee wing buzz "Bzzzz"
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(175, now);
        osc.frequency.linearRampToValueAtTime(190, now + 0.18);
        osc.frequency.linearRampToValueAtTime(165, now + 0.34);
        filter.type = 'bandpass';
        filter.frequency.value = 520;
        gain.gain.setValueAtTime(0.06 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
        break;
      }
      case 'butterfly': {
        // Delicate wing flutter
        this.playFilteredNoise(ctx, now, 0.14, 'highpass', 1800, 1200, 0.045, 0.45);
        break;
      }
      case 'fish': {
        // Water bubble "blub!"
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.09);
        gain.gain.setValueAtTime(0.07 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
        break;
      }
    }
  }

  public playVillagerSound(mood: 'greet' | 'work' = 'greet') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const base = mood === 'greet' ? 165 : 138;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 1.18, now + 0.08);
    osc.frequency.linearRampToValueAtTime(base * 0.92, now + 0.24);
    filter.type = 'bandpass';
    filter.frequency.value = mood === 'greet' ? 540 : 420;
    filter.Q.value = 3.2;
    gain.gain.setValueAtTime(0.08 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public setRainLoop(active: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (active && !this.rainNode) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.4;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      const gain = ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.08 * this.volume;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
      this.rainNode = src;
      this.rainGain = gain;
    } else if (!active && this.rainNode) {
      try {
        this.rainNode.stop();
        this.rainNode.disconnect();
      } catch {}
      this.rainNode = null;
      this.rainGain = null;
    }
  }
}

export const soundEngine = new SoundEngine();
