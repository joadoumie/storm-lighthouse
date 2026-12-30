// Procedural Creepy Dark Ambient Score, Storm Ambience & Foley Engine
const CREEPY_MELODY = [
  293.66, 349.23, 440.0, 466.16, 440.0, 311.13, 293.66, 277.18,
  293.66, 554.37, 523.25, 466.16, 440.0, 349.23, 311.13, 220.0
];

export class StormAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.uwFilter = null;
    this.windGain = null;
    this.windFilter = null;
    this.rainGain = null;
    this.echoBus = null;
    this.noiseBuf = null;
    this.muted = false;
    this.started = false;
    this.nextNoteTime = 0;
    this.noteIdx = 0;
  }

  init() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.started = true;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.78;
    const uwFilter = ctx.createBiquadFilter();
    uwFilter.type = 'lowpass';
    uwFilter.frequency.value = 18000;
    uwFilter.connect(master);
    master.connect(ctx.destination);
    this.master = master;
    this.uwFilter = uwFilter;

    // 4-second seamless pink noise buffer
    const bufLen = ctx.sampleRate * 4;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufLen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.045;
      b6 = w * 0.115926;
    }
    this.noiseBuf = noiseBuf;

    // 1. Howling storm gale
    const windSrc = ctx.createBufferSource(); windSrc.buffer = noiseBuf; windSrc.loop = true;
    const windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 340; windF.Q.value = 3.2;
    const windG = ctx.createGain(); windG.gain.value = 0.22;
    const windLfo = ctx.createOscillator(); windLfo.frequency.value = 0.13;
    const windLfoG = ctx.createGain(); windLfoG.gain.value = 160;
    windLfo.connect(windLfoG); windLfoG.connect(windF.frequency); windLfo.start();
    windSrc.connect(windF); windF.connect(windG); windG.connect(uwFilter); windSrc.start();
    this.windGain = windG; this.windFilter = windF;

    // 2. Pelting rain + deep rolling surf
    const rainSrc = ctx.createBufferSource(); rainSrc.buffer = noiseBuf; rainSrc.loop = true;
    const rainF = ctx.createBiquadFilter(); rainF.type = 'highpass'; rainF.frequency.value = 1450;
    const rainG = ctx.createGain(); rainG.gain.value = 0.08;
    rainSrc.connect(rainF); rainF.connect(rainG); rainG.connect(uwFilter); rainSrc.start();
    this.rainGain = rainG;

    const surfSrc = ctx.createBufferSource(); surfSrc.buffer = noiseBuf; surfSrc.loop = true;
    const surfF = ctx.createBiquadFilter(); surfF.type = 'lowpass'; surfF.frequency.value = 190;
    const surfG = ctx.createGain(); surfG.gain.value = 0.24;
    const surfLfo = ctx.createOscillator(); surfLfo.frequency.value = 0.11;
    const surfLfoG = ctx.createGain(); surfLfoG.gain.value = 0.11;
    surfLfo.connect(surfLfoG); surfLfoG.connect(surfG.gain); surfLfo.start();
    surfSrc.connect(surfF); surfF.connect(surfG); surfG.connect(uwFilter); surfSrc.start();

    // 3. Creepy bowed dark ambient minor drone (D1, A1, Eb2, A2)
    const droneBus = ctx.createGain(); droneBus.gain.value = 0.11;
    const droneFilter = ctx.createBiquadFilter(); droneFilter.type = 'lowpass'; droneFilter.frequency.value = 260;
    const droneLfo = ctx.createOscillator(); droneLfo.frequency.value = 0.07;
    const droneLfoG = ctx.createGain(); droneLfoG.gain.value = 140;
    droneLfo.connect(droneLfoG); droneLfoG.connect(droneFilter.frequency); droneLfo.start();
    droneFilter.connect(droneBus); droneBus.connect(uwFilter);

    [36.71, 55.0, 77.78, 110.4].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 1.5) * 9;
      const og = ctx.createGain(); og.gain.value = idx === 2 ? 0.16 : 0.26;
      osc.connect(og); og.connect(droneFilter); osc.start();
    });

    // 4. Ghostly stereo delay echo bus for music-box celesta
    const delay = ctx.createDelay(1.2); delay.delayTime.value = 0.44;
    const fb = ctx.createGain(); fb.gain.value = 0.48;
    const dFilt = ctx.createBiquadFilter(); dFilt.type = 'lowpass'; dFilt.frequency.value = 1800;
    delay.connect(dFilt); dFilt.connect(fb); fb.connect(delay);
    dFilt.connect(uwFilter);
    this.echoBus = delay;
    this.nextNoteTime = ctx.currentTime + 1.1;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.78;
    return this.muted;
  }

  tick(elevFrac, isOutside, isFalling, isUnderwater) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const targetWind = isFalling ? 0.88 : (isOutside ? 0.56 : 0.16 + elevFrac * 0.22);
    const targetRain = isOutside ? 0.28 : 0.06 + elevFrac * 0.08;
    const targetWindHz = isFalling ? 800 : (isOutside ? 520 : 260 + elevFrac * 180);
    this.windGain.gain.setTargetAtTime(targetWind, now, 0.25);
    this.windFilter.frequency.setTargetAtTime(targetWindHz, now, 0.3);
    this.rainGain.gain.setTargetAtTime(isUnderwater ? 0.01 : targetRain, now, 0.25);
    this.uwFilter.frequency.setTargetAtTime(isUnderwater ? 360 : 18000, now, 0.18);

    if (now >= this.nextNoteTime && !isFalling) {
      const freq = CREEPY_MELODY[this.noteIdx % CREEPY_MELODY.length];
      this.noteIdx++;
      const osc = ctx.createOscillator(), osc2 = ctx.createOscillator();
      osc.type = 'sine'; osc2.type = 'triangle';
      const det = (Math.random() - 0.5) * 14;
      osc.frequency.value = freq; osc.detune.value = det;
      osc2.frequency.value = freq * 2.003; osc2.detune.value = -det;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
      osc.connect(g); osc2.connect(g);
      g.connect(this.uwFilter); g.connect(this.echoBus);
      osc.start(now); osc2.start(now);
      osc.stop(now + 2.9); osc2.stop(now + 2.9);
      this.nextNoteTime = now + (this.noteIdx % 4 === 0 ? 2.3 + Math.random() * 1.7 : 0.85 + Math.random() * 0.65);
    }
  }

  thunder(strength = 1.0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(420 * strength, now);
    f.frequency.exponentialRampToValueAtTime(48, now + 3.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.68 * strength, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.8);
    src.connect(f); f.connect(g); g.connect(this.uwFilter);
    src.start(now); src.stop(now + 4.0);
  }

  footstep(onMetal = false) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = onMetal ? 920 + Math.random() * 220 : 240 + Math.random() * 90;
    f.Q.value = onMetal ? 5.0 : 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(onMetal ? 0.16 : 0.22, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(f); f.connect(g); g.connect(this.uwFilter);
    src.start(now); src.stop(now + 0.13);
  }

  boxOpen() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(195, now + 0.25);
    osc.frequency.linearRampToValueAtTime(145, now + 0.45);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.09, now + 0.08); g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(f); f.connect(g); g.connect(this.uwFilter);
    osc.start(now); osc.stop(now + 0.5);
    [440, 523.25, 659.25, 830.6].forEach((fr, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, now + 0.12 + i * 0.06);
      og.gain.linearRampToValueAtTime(0.045, now + 0.16 + i * 0.06);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
      o.connect(og); og.connect(this.echoBus); og.connect(this.uwFilter);
      o.start(now + 0.1 + i * 0.06); o.stop(now + 1.7);
    });
  }

  cat(purr = false) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, now = ctx.currentTime;
    if (purr) {
      const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 26;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.14, now + 0.2); g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      osc.connect(f); f.connect(g); g.connect(this.uwFilter);
      osc.start(now); osc.stop(now + 1.45);
      return;
    }
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(760, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.58);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 4.5;
    f.frequency.setValueAtTime(1100, now);
    f.frequency.linearRampToValueAtTime(1750, now + 0.2);
    f.frequency.linearRampToValueAtTime(850, now + 0.58);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.11, now + 0.08); g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    osc.connect(f); f.connect(g); g.connect(this.echoBus); g.connect(this.uwFilter);
    osc.start(now); osc.stop(now + 0.66);
  }

  splash() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(3200, now);
    f.frequency.exponentialRampToValueAtTime(180, now + 1.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.95, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.002, now + 2.4);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(now); src.stop(now + 2.5);
  }
}
