import { Container, Sprite } from 'pixi.js';
import { TEX } from '../art/textures';
import { L } from '../layout';

interface Mote { s: Sprite; vx: number; vy: number; ph: number }

/** Castle great hall with animated sunbeams, drifting dust, torches and banners. */
export class Background extends Container {
  banners: Sprite[] = [];
  flames: Sprite[] = [];
  glows: Sprite[] = [];
  shafts: Sprite[] = [];
  motes: Mote[] = [];
  t = 0;
  constructor() {
    super();
    this.addChild(new Sprite(TEX.bg));

    // sunbeams falling from the three windows onto the floor
    for (const [x, i] of [[250, 0], [960, 1], [1670, 2]] as const) {
      const s = new Sprite(TEX.shaft);
      s.anchor.set(0.5, 0);
      s.position.set(x + 40, 240);
      s.skew.x = -0.32;
      s.scale.set(1.05, 0.95);
      s.blendMode = 'add';
      s.alpha = 0.45;
      (s as any)._i = i;
      this.shafts.push(s);
      this.addChild(s);
    }

    // banners hang on the foreground pillars
    for (const [x, k] of [[48, 'bannerRed'], [1872, 'bannerPurple']] as const) {
      const b = new Sprite(TEX[k]);
      b.anchor.set(0.5, 0);
      b.position.set(x, 196);
      b.scale.set(0.68);
      this.banners.push(b);
      this.addChild(b);
    }

    // wall torches in the gaps beside the reels
    for (const x of [430, 1482]) {
      const glow = new Sprite(TEX.glow);
      glow.anchor.set(0.5);
      glow.tint = 0xffa23f;
      glow.blendMode = 'add';
      glow.position.set(x, 300);
      glow.scale.set(2.8);
      const torch = new Sprite(TEX.torch);
      torch.anchor.set(0.5, 0.5);
      torch.position.set(x, 330);
      const flame = new Sprite(TEX.flame);
      flame.anchor.set(0.5, 1);
      flame.position.set(x, 330);
      this.glows.push(glow);
      this.flames.push(flame);
      this.addChild(glow, torch, flame);
    }

    // dust motes drifting through the light
    for (let i = 0; i < 46; i++) {
      const s = new Sprite(TEX.sparkle);
      s.anchor.set(0.5);
      s.scale.set(0.07 + Math.random() * 0.1);
      s.tint = 0xfff0c0;
      s.blendMode = 'add';
      s.position.set(Math.random() * 1920, 220 + Math.random() * 700);
      this.motes.push({ s, vx: (Math.random() - 0.3) * 8, vy: -2 - Math.random() * 6, ph: Math.random() * 6 });
      this.addChild(s);
    }
  }
  relayout() { this.scale.set(L.bg.s); this.position.set(L.bg.x, L.bg.y); }
  update(dt: number) {
    this.t += dt / 1000;
    const k = dt / 1000;
    this.shafts.forEach((s, i) => { s.alpha = 0.38 + Math.sin(this.t * 0.5 + i * 2.1) * 0.08; });
    this.banners.forEach((b, i) => {
      b.skew.x = Math.sin(this.t * 1.6 + i) * 0.05;
      b.scale.x = 0.68 + Math.sin(this.t * 2.2 + i * 2) * 0.025;
    });
    this.flames.forEach((f, i) => {
      f.scale.set(0.9 + Math.sin(this.t * 17 + i) * 0.06 + Math.random() * 0.05, 0.95 + Math.sin(this.t * 13 + i) * 0.1);
      f.skew.x = Math.sin(this.t * 7 + i) * 0.08;
      this.glows[i].alpha = 0.6 + Math.sin(this.t * 11 + i) * 0.1 + Math.random() * 0.06;
    });
    for (const m of this.motes) {
      m.ph += k;
      m.s.x += (m.vx + Math.sin(m.ph * 0.7) * 6) * k;
      m.s.y += m.vy * k;
      m.s.alpha = 0.35 + Math.sin(m.ph * 1.3) * 0.3;
      if (m.s.y < 160) { m.s.y = 900; m.s.x = Math.random() * 1920; }
      if (m.s.x < -10) m.s.x = 1930; else if (m.s.x > 1930) m.s.x = -10;
    }
  }
}
