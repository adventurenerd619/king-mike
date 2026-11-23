/**
 * All music and sound effects are synthesized in code with Web Audio.
 * Instruments: plucked lute (Karplus-Strong), flute (sine + vibrato + breath),
 * tabor drum, tambourine, brass-ish fanfare, bells.
 */
type TrackName = 'base' | 'hold' | 'feast' | null;

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface Song {
  bpm: number;
  melody: [number, number][]; // [midi or -1 rest, length in 8ths]
  chords: number[][]; // one per bar (8 eighths)
  harmony?: number; // add a second flute a 3rd below (diatonic, scale root)
  scale: number[]; // pitch classes
  drums: string; // 16 steps (2 bars of 8ths): K=kick, S=tabor, T=tambourine, '.'=rest
  arp: number[]; // lute arpeggio indices into chord per 8th
  flute: number; // flute volume
}

const SONGS: Record<Exclude<TrackName, null>, Song> = {
  base: {
    bpm: 112,
    scale: [2, 4, 6, 7, 9, 11, 1],
    melody: [
      [74, 2], [76, 1], [78, 1], [81, 2], [78, 2],
      [79, 2], [78, 1], [76, 1], [74, 2], [71, 2],
      [73, 1], [74, 1], [76, 2], [81, 2], [79, 1], [78, 1],
      [78, 3], [76, 1], [74, 4],
      [71, 2], [74, 1], [78, 1], [83, 2], [81, 2],
      [79, 2], [78, 2], [76, 2], [74, 2],
      [76, 1], [78, 1], [79, 1], [81, 1], [83, 2], [85, 2],
      [86, 4], [-1, 2], [81, 2],
    ],
    chords: [[50, 57, 62, 66], [43, 50, 55, 59], [45, 52, 57, 61], [50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61], [50, 57, 62, 66]],
    drums: 'K.TSK.TSK.TSKSTS',
    arp: [0, 1, 2, 3, 2, 1, 2, 3],
    flute: 0.16,
  },
  hold: {
    bpm: 138,
    scale: [4, 6, 7, 9, 11, 0, 2],
    melody: [
      [76, 1], [79, 1], [83, 1], [79, 1], [76, 1], [79, 1], [83, 1], [88, 1],
      [86, 1], [83, 1], [78, 1], [83, 1], [86, 2], [81, 2],
      [84, 1], [83, 1], [81, 1], [79, 1], [76, 2], [79, 2],
      [78, 1], [81, 1], [83, 1], [87, 1], [86, 2], [83, 2],
    ],
    chords: [[40, 47, 52, 55], [38, 45, 50, 54], [36, 43, 48, 52], [35, 42, 47, 51]],
    drums: 'KTSTKTSTKTSTKSSS',
    arp: [0, 2, 1, 3, 0, 2, 1, 3],
    flute: 0.13,
  },
  feast: {
    bpm: 146,
    scale: [7, 9, 11, 0, 2, 4, 6],
    harmony: 2,
    melody: [
      [79, 1], [83, 1], [86, 2], [83, 1], [86, 1], [91, 2],
      [88, 2], [84, 1], [88, 1], [91, 2], [88, 2],
      [86, 1], [88, 1], [86, 1], [84, 1], [83, 2], [81, 2],
      [79, 2], [83, 2], [79, 4],
      [76, 1], [79, 1], [83, 1], [88, 1], [86, 2], [83, 2],
      [84, 1], [86, 1], [88, 1], [84, 1], [79, 4],
      [81, 1], [83, 1], [84, 1], [86, 1], [88, 1], [90, 1], [91, 2],
      [91, 4], [86, 2], [79, 2],
    ],
    chords: [[43, 50, 55, 59], [36, 43, 48, 52], [38, 45, 50, 54], [43, 50, 55, 59], [40, 47, 52, 55], [36, 43, 48, 52], [38, 45, 50, 54], [43, 50, 55, 59]],
    drums: 'KTSTKTSSKTSTKSTS',
    arp: [0, 1, 2, 3, 0, 1, 2, 3],
    flute: 0.14,
  },
};

function diatonicShift(midi: number, scale: number[], steps: number) {
  const pc = ((midi % 12) + 12) % 12;
  let idx = scale.indexOf(pc);
  if (idx < 0) return midi - 3;
  let m = midi;
  for (let i = 0; i < Math.abs(steps); i++) {
    const nextIdx = steps < 0 ? (idx - 1 + scale.length) % scale.length : (idx + 1) % scale.length;
    let diff = scale[nextIdx] - scale[idx];
    if (steps < 0) { diff = scale[idx] - scale[nextIdx]; if (diff <= 0) diff += 12; m -= diff; }
    else { if (diff <= 0) diff += 12; m += diff; }
    idx = nextIdx;
  }
  return m;
}

export class Audio {
  ctx: AudioContext;
  master: GainNode;
  music: GainNode;
  sfx: GainNode;
  private reverb: ConvolverNode;
  private noiseBuf: AudioBuffer;
  private pluckCache = new Map<number, AudioBuffer>();
  private track: TrackName = null;
  private nextTime = 0;
  private step = 0;
  private melodyIdx = 0;
  private melodyLeft = 0;
  private timer: number | null = null;
  private musicBus: GainNode | null = null;
  settings = { master: 0.8, music: 0.6, sfx: 0.8, muted: false };

  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.music = this.ctx.createGain();
    this.sfx = this.ctx.createGain();
    this.music.connect(this.master);
    this.sfx.connect(this.master);
    // simple reverb
    this.reverb = this.ctx.createConvolver();
    const len = this.ctx.sampleRate * 1.6;
    const ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    this.reverb.buffer = ir;
    const rvGain = this.ctx.createGain();
    rvGain.gain.value = 0.22;
    this.reverb.connect(rvGain).connect(this.master);
    const nlen = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, nlen, this.ctx.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
    this.apply();
  }

  resume() { if (this.ctx.state !== 'running') this.ctx.resume(); }

  apply() {
    const s = this.settings;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.05);
    this.music.gain.setTargetAtTime(s.music * 0.55, t, 0.05);
    this.sfx.gain.setTargetAtTime(s.sfx, t, 0.05);
  }

  // ---------- instruments ----------
  private pluckBuffer(midi: number): AudioBuffer {
    let b = this.pluckCache.get(midi);
    if (b) return b;
    const sr = this.ctx.sampleRate;
    const f = mtof(midi);
    const N = Math.max(2, Math.round(sr / f));
    const len = Math.floor(sr * 1.6);
    b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    let p = 0;
    const decay = 0.996 - Math.max(0, (midi - 60)) * 0.0004;
    for (let i = 0; i < len; i++) {
      const next = (p + 1) % N;
      const v = ring[p];
      ring[p] = decay * 0.5 * (ring[p] + ring[next]);
      d[i] = v;
      p = next;
    }
    this.pluckCache.set(midi, b);
    return b;
  }

  private lute(midi: number, t: number, vol: number, dest: AudioNode) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.pluckBuffer(midi);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3200;
    src.connect(lp).connect(g).connect(dest);
    src.start(t); src.stop(t + 1.5);
  }

  private flute(midi: number, t: number, dur: number, vol: number, dest: AudioNode) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = mtof(midi);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = mtof(midi) * 2;
    const g2 = ctx.createGain(); g2.gain.value = 0.12;
    const vib = ctx.createOscillator(); vib.frequency.value = 5.2;
    const vg = ctx.createGain(); vg.gain.value = mtof(midi) * 0.006;
    vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.04);
    g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.05, dur - 0.06));
    g.gain.linearRampToValueAtTime(0, t + dur);
    // breath
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = mtof(midi) * 2; bp.Q.value = 2;
    const ng = ctx.createGain(); ng.gain.value = 0.04;
    n.connect(bp).connect(ng).connect(g);
    o.connect(g); o2.connect(g2).connect(g);
    g.connect(dest);
    g.connect(this.reverb);
    for (const s of [o, o2, vib, n]) { s.start(t); s.stop(t + dur + 0.05); }
  }

  private drum(kind: string, t: number, dest: AudioNode, vol = 1) {
    const ctx = this.ctx;
    if (kind === 'K') {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(50, t + 0.18);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.55 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g).connect(dest); o.start(t); o.stop(t + 0.32);
    } else if (kind === 'S') {
      const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.28 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      n.connect(bp).connect(g).connect(dest); n.start(t, Math.random() * 0.5); n.stop(t + 0.15);
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
      const og = ctx.createGain(); og.gain.setValueAtTime(0.2 * vol, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      o.connect(og).connect(dest); o.start(t); o.stop(t + 0.12);
    } else if (kind === 'T') {
      const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      n.connect(hp).connect(g).connect(dest); n.start(t, Math.random() * 0.5); n.stop(t + 0.1);
    }
  }

  // ---------- music ----------
  playMusic(name: TrackName) {
    if (this.track === name) return;
    const old = this.musicBus;
    if (old) {
      const t = this.ctx.currentTime;
      old.gain.setTargetAtTime(0, t, 0.25);
      setTimeout(() => old.disconnect(), 1500);
    }
    this.track = name;
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
    if (!name) { this.musicBus = null; return; }
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0;
    this.musicBus.gain.setTargetAtTime(1, this.ctx.currentTime, 0.3);
    this.musicBus.connect(this.music);
    this.step = 0; this.melodyIdx = 0; this.melodyLeft = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  private schedule() {
    if (!this.track || !this.musicBus) return;
    const song = SONGS[this.track];
    const eighth = 60 / song.bpm / 2;
    const bus = this.musicBus;
    while (this.nextTime < this.ctx.currentTime + 0.2) {
      const t = this.nextTime;
      const barCount = song.chords.length;
      const bar = Math.floor(this.step / 8) % barCount;
      const inBar = this.step % 8;
      const chord = song.chords[bar];
      // lute arpeggio
      this.lute(chord[song.arp[inBar]] + 12, t, 0.22, bus);
      if (inBar === 0) this.lute(chord[0], t, 0.3, bus);
      // drums
      const d = song.drums[this.step % song.drums.length];
      if (d !== '.') this.drum(d, t, bus, 0.8);
      if (this.track !== 'base' && inBar % 2 === 1) this.drum('T', t + eighth / 2, bus, 0.6);
      // melody
      if (this.melodyLeft <= 0) {
        const [note, len] = song.melody[this.melodyIdx % song.melody.length];
        this.melodyIdx++;
        this.melodyLeft = len;
        if (note > 0) {
          this.flute(note, t, len * eighth * 0.95, song.flute, bus);
          if (song.harmony) this.flute(diatonicShift(note, song.scale, -song.harmony), t, len * eighth * 0.95, song.flute * 0.6, bus);
        }
      }
      this.melodyLeft--;
      this.step++;
      this.nextTime += eighth;
    }
  }

  // ---------- sfx ----------
  private tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, opts: { slide?: number; attack?: number; dest?: AudioNode; reverb?: boolean } = {}) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (opts.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(opts.dest ?? this.sfx);
    if (opts.reverb) g.connect(this.reverb);
    o.start(t); o.stop(t + dur + 0.02);
  }
  private noise(t: number, dur: number, vol: number, filter: BiquadFilterType, freq: number, q = 1, sweepTo?: number) {
    const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = filter; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(this.sfx);
    n.start(t); n.stop(t + dur + 0.02);
  }
  private get now() { return this.ctx.currentTime; }

  click() { this.tone(900, this.now, 0.06, 'square', 0.06, { slide: 600 }); }
  spinStart() { this.noise(this.now, 0.35, 0.12, 'bandpass', 400, 1, 2400); }
  reelStop(i = 0) {
    const t = this.now;
    this.tone(160 - i * 6, t, 0.12, 'sine', 0.3, { slide: 70 });
    this.noise(t, 0.05, 0.12, 'bandpass', 2000, 2);
  }
  crownLand(n: number) {
    const t = this.now;
    const base = 784 * Math.pow(2, (Math.min(n, 14) * 2) / 12);
    for (const [m, v] of [[1, 0.22], [2.01, 0.1], [3.02, 0.05]] as const) this.tone(base * m, t, 1.0, 'sine', v, { reverb: true });
    this.tone(base * 1.5, t + 0.06, 0.6, 'sine', 0.08, { reverb: true });
  }
  heartbeat(intensity = 1) {
    const t = this.now;
    this.tone(70, t, 0.18, 'sine', 0.5 * intensity, { slide: 40 });
    this.tone(64, t + 0.22, 0.2, 'sine', 0.38 * intensity, { slide: 38 });
  }
  meterFill() {
    const t = this.now;
    [1318, 1568, 2093].forEach((f, i) => this.tone(f, t + i * 0.05, 0.25, 'sine', 0.08, { reverb: true }));
  }
  meterFull() {
    const t = this.now;
    [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, t + i * 0.07, 0.6, 'triangle', 0.12, { reverb: true }));
  }
  drumroll(dur = 1.2) {
    const t0 = this.now;
    for (let t = 0; t < dur; t += 0.045) {
      const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100;
      const g = this.ctx.createGain();
      const v = 0.05 + 0.2 * (t / dur);
      g.gain.setValueAtTime(v, t0 + t); g.gain.exponentialRampToValueAtTime(0.001, t0 + t + 0.05);
      n.connect(bp).connect(g).connect(this.sfx); n.start(t0 + t, Math.random()); n.stop(t0 + t + 0.06);
    }
  }
  fanfare(big = false) {
    const t = this.now;
    const notes = big ? [523, 659, 784, 1047, 784, 1047, 1319] : [523, 659, 784, 1047];
    const lens = big ? [0.12, 0.12, 0.12, 0.3, 0.12, 0.2, 0.7] : [0.1, 0.1, 0.1, 0.45];
    let tt = t;
    notes.forEach((f, i) => {
      for (const det of [0, 4]) {
        const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.07, tt + 0.02);
        g.gain.setValueAtTime(0.06, tt + lens[i] * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, tt + lens[i] + 0.15);
        o.connect(lp).connect(g).connect(this.sfx); g.connect(this.reverb);
        o.start(tt); o.stop(tt + lens[i] + 0.2);
      }
      tt += lens[i];
    });
    this.drum('K', t, this.sfx, 1);
  }
  inactive() { this.tone(220, this.now, 0.35, 'triangle', 0.1, { slide: 150 }); }
  coinTick(p = 0) { this.tone(1800 + p * 600, this.now, 0.05, 'square', 0.025); }
  coins(n = 6) {
    const t = this.now;
    for (let i = 0; i < n; i++) {
      const f = 2000 + Math.random() * 2000;
      this.tone(f, t + i * 0.05 + Math.random() * 0.03, 0.15, 'sine', 0.05);
      this.tone(f * 1.34, t + i * 0.05 + 0.02, 0.12, 'sine', 0.03);
    }
  }
  winSmall() { const t = this.now; [784, 988, 1175].forEach((f, i) => this.tone(f, t + i * 0.08, 0.3, 'triangle', 0.1)); }
  respinTick() { this.tone(520, this.now, 0.08, 'triangle', 0.08); }
  collect(i: number) { const t = this.now; this.tone(660 * Math.pow(2, (i % 12) / 12), t, 0.25, 'triangle', 0.12, { reverb: true }); this.coinTick(); }
  rumble(dur = 1.5) { this.noise(this.now, dur, 0.35, 'lowpass', 180, 1); this.tone(50, this.now, dur, 'sine', 0.3); }
  scroll() { this.noise(this.now, 0.7, 0.18, 'bandpass', 600, 0.7, 2600); }
  knight() {
    const t = this.now;
    for (let i = 0; i < 6; i++) { this.drum('S', t + i * 0.11, this.sfx, 0.8); this.drum('K', t + i * 0.11 + 0.05, this.sfx, 0.5); }
    [392, 523, 659, 784].forEach((f, i) => this.tone(f, t + 0.3 + i * 0.09, 0.3, 'sawtooth', 0.05));
  }
  firework() { const t = this.now; this.tone(300, t, 0.4, 'sine', 0.06, { slide: 1500 }); this.noise(t + 0.4, 0.5, 0.25, 'lowpass', 1500, 0.5); }
  gasp() { this.tone(500, this.now, 0.3, 'sine', 0.06, { slide: 900 }); }
  snore() { this.noise(this.now, 0.9, 0.05, 'lowpass', 300, 3); }
}
