import { Container, Sprite, Texture, Graphics } from 'pixi.js';
import { TEX } from '../art/textures';
import { L } from '../layout';

interface P {
  s: Sprite; vx: number; vy: number; g: number; life: number; age: number;
  spin: number; flip?: number; fade?: boolean; drag?: number; scale0: number; shrink?: boolean;
}

let confettiTex: Texture | null = null;

export class Effects extends Container {
  parts: P[] = [];
  pool: Sprite[] = [];
  constructor(private renderer: any) {
    super();
  }
  private get confetti() {
    if (!confettiTex) {
      const g = new Graphics().rect(0, 0, 14, 22).fill(0xffffff);
      confettiTex = this.renderer.generateTexture(g);
    }
    return confettiTex!;
  }
  private spawn(tex: Texture, x: number, y: number, o: Partial<P> & { tint?: number; scale?: number; blend?: 'add' | 'normal' }): P {
    const s = this.pool.pop() ?? new Sprite();
    s.texture = tex;
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.tint = o.tint ?? 0xffffff;
    s.alpha = 1;
    s.rotation = Math.random() * Math.PI * 2;
    s.blendMode = o.blend ?? 'normal';
    const sc = o.scale ?? 1;
    s.scale.set(sc);
    this.addChild(s);
    const p: P = { s, vx: o.vx ?? 0, vy: o.vy ?? 0, g: o.g ?? 0, life: o.life ?? 1500, age: 0, spin: o.spin ?? 0, flip: o.flip, fade: o.fade ?? true, drag: o.drag ?? 0, scale0: sc, shrink: o.shrink };
    this.parts.push(p);
    return p;
  }
  update(dt: number) {
    const k = dt / 1000;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      p.vy += p.g * k;
      if (p.drag) { p.vx *= 1 - p.drag * k; p.vy *= 1 - p.drag * k; }
      p.s.x += p.vx * k;
      p.s.y += p.vy * k;
      p.s.rotation += p.spin * k;
      if (p.flip !== undefined) { p.flip += k * 9; p.s.scale.x = p.scale0 * Math.cos(p.flip); }
      const life = p.age / p.life;
      if (p.fade && life > 0.7) p.s.alpha = Math.max(0, (1 - life) / 0.3);
      if (p.shrink) p.s.scale.set(p.scale0 * (1 - life));
      if (p.age >= p.life || p.s.y > L.h + 170) {
        this.removeChild(p.s);
        this.pool.push(p.s);
        this.parts.splice(i, 1);
      }
    }
  }
  coinShower(n = 60, dur = 2500) {
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        const sp = this.spawn(TEX.coin, Math.random() * L.w, -40, { vx: (Math.random() - 0.5) * 200, vy: 200 + Math.random() * 300, g: 900, life: 3000, spin: 0, scale: 0.7 + Math.random() * 0.6, fade: false });
        sp.flip = Math.random() * 6;
        sp.s.rotation = 0;
      }, Math.random() * dur);
    }
  }
  coinFountain(x: number, y: number, n = 30) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const v = 600 + Math.random() * 700;
      const p = this.spawn(TEX.coin, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1600, life: 2200, scale: 0.6 + Math.random() * 0.5, fade: false });
      p.flip = Math.random() * 6; p.s.rotation = 0;
    }
  }
  confettiBurst(n = 120) {
    const cols = [0xb46a52, 0xcfae6c, 0x6f8ea4, 0x8e7ca0, 0x7f9a5a, 0xd9c39a];
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0;
      const x = left ? 0 : L.w, y = L.h * 0.83;
      const a = left ? -Math.PI / 3 - Math.random() * 0.5 : -Math.PI * 2 / 3 + Math.random() * 0.5;
      const v = 900 + Math.random() * 900;
      const p = this.spawn(this.confetti, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 700, drag: 1.2, life: 4000, spin: (Math.random() - 0.5) * 12, tint: cols[i % cols.length], scale: 0.8 + Math.random() * 0.6 });
      p.flip = Math.random() * 6;
    }
  }
  firework(x: number, y: number, tint?: number) {
    const cols = [0xcfae6c, 0xc0866a, 0x8fa9bf, 0x9a88a8, 0x8fae7a];
    const c = tint ?? cols[Math.floor(Math.random() * cols.length)];
    const n = 36;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const v = 300 + Math.random() * 120;
      this.spawn(TEX.sparkle, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 160, drag: 1.4, life: 1300, tint: c, scale: 0.55, blend: 'add', shrink: true });
    }
    this.spawn(TEX.glow, x, y, { life: 500, scale: 3, tint: c, blend: 'add', shrink: true });
  }
  sparkleBurst(x: number, y: number, tint = 0xffffff, n = 12, scale = 0.6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 80 + Math.random() * 220;
      this.spawn(TEX.sparkle, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2, life: 700, tint, scale: scale * (0.5 + Math.random()), blend: 'add', shrink: true, spin: 3 });
    }
  }
  /** Fly a glowing orb from a to b, resolving on arrival. */
  fly(from: { x: number; y: number }, to: { x: number; y: number }, tint: number, ms = 650, tex: Texture = TEX.sparkle, scale = 0.9): Promise<void> {
    return new Promise((resolve) => {
      const s = this.pool.pop() ?? new Sprite();
      s.texture = tex; s.anchor.set(0.5); s.tint = tint; s.alpha = 1; s.blendMode = 'add'; s.scale.set(scale); s.rotation = 0;
      this.addChild(s);
      const cx = (from.x + to.x) / 2 + (Math.random() - 0.5) * 300;
      const cy = Math.min(from.y, to.y) - 160;
      let t = 0;
      const trail = () => this.spawn(TEX.sparkle, s.x, s.y, { life: 300, tint, scale: scale * 0.5, blend: 'add', shrink: true });
      const p: P = { s, vx: 0, vy: 0, g: 0, life: ms + 50, age: 0, spin: 0, fade: false, scale0: scale };
      // custom bezier motion via a fake particle with update override
      const step = (dt: number) => {
        t += dt;
        const u = Math.min(1, t / ms);
        const e = u * u * (3 - 2 * u);
        s.x = (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * cx + e * e * to.x;
        s.y = (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * cy + e * e * to.y;
        if (Math.random() < 0.6) trail();
        if (u >= 1) { this.removeChild(s); this.pool.push(s); this.flyers.splice(this.flyers.indexOf(step), 1); resolve(); }
      };
      void p;
      this.flyers.push(step);
    });
  }
  flyers: ((dt: number) => void)[] = [];
  tick(dt: number) {
    this.update(dt);
    for (const f of [...this.flyers]) f(dt);
  }
}
