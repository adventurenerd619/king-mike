import { Container, Graphics } from 'pixi.js';
import { SymbolView, CELL_W, CELL_H } from './symbols';
import { STRIPS, randomCrown, type SpinResult, type Crown, type GlowColor } from '../../engine/game';
import { REELS, ROWS, SYM } from '../../config/math';
import { clock } from '../tween';
import { TEX } from '../art/textures';

import { L } from '../layout';

interface Entry { sym: number; crown?: Crown | null; glow?: GlowColor | null }
type State = 'idle' | 'windup' | 'spin' | 'feeding' | 'bounce';

class Reel {
  container = new Container();
  views: SymbolView[] = [];
  entries: Entry[] = [];
  offset = 0;
  state: State = 'idle';
  stripPos = 0;
  t = 0;
  speed = 0;
  stopAt = 0;
  queue: Entry[] = [];
  resolve: (() => void) | null = null;
  anticipating = false;
  bounceFrom = 0;
  highlight: 'none' | 'win' | 'dim' = 'none';
  constructor(public index: number, public getBet: () => number) {
    this.container.x = index * CELL_W;
    for (let i = 0; i < ROWS + 2; i++) {
      const v = new SymbolView();
      v.x = CELL_W / 2;
      this.views.push(v);
      this.container.addChild(v);
    }
    this.stripPos = Math.floor(Math.random() * STRIPS[index].length);
    for (let i = 0; i < ROWS + 2; i++) this.entries.push(this.randomEntry());
    this.render();
  }
  randomEntry(): Entry {
    const strip = STRIPS[this.index];
    this.stripPos = (this.stripPos - 1 + strip.length) % strip.length;
    const sym = strip[this.stripPos];
    return { sym, crown: sym === SYM.CROWN ? randomCrown(Math.random) : null };
  }
  render() {
    const bet = this.getBet();
    for (let i = 0; i < this.views.length; i++) {
      const v = this.views[i];
      v.y = (i - 1) * CELL_H + CELL_H / 2 + this.offset;
      const e = this.entries[i];
      if ((v as any)._e !== e) { v.setSymbol(e.sym, e.crown, e.glow, bet); (v as any)._e = e; }
      // motion stretch grows with reel speed (a cheap motion blur that also works on phones)
      const moving = this.state === 'spin' || this.state === 'feeding';
      v.sprite.scale.y = v.sprite.scale.x * (moving ? 1 + Math.min(this.speed, 4.6) * 0.045 : 1);
      v.sprite.alpha = moving ? 1 - Math.min(this.speed, 4.6) * 0.03 : 1;
    }
  }
  shift() {
    this.entries.pop();
    const next = this.state === 'feeding' && this.queue.length ? this.queue.shift()! : this.randomEntry();
    this.entries.unshift(next);
  }
  update(dt: number) {
    if (this.state === 'idle') return;
    this.t += dt;
    if (this.state === 'windup') {
      this.offset = -Math.sin(Math.min(1, this.t / 120) * Math.PI) * 22;
      if (this.t >= 120) { this.state = 'spin'; this.offset = 0; this.t = 0; }
    } else if (this.state === 'spin' || this.state === 'feeding') {
      const max = this.anticipating ? 2.2 : 4.6;
      this.speed = Math.min(max, this.speed + dt * 0.02);
      if (this.anticipating) this.speed = Math.max(max, this.speed - dt * 0.01);
      this.offset += this.speed * dt;
      while (this.offset >= CELL_H) {
        this.offset -= CELL_H;
        this.shift();
        if (this.state === 'feeding' && this.queue.length === 0) {
          // final symbols are in place: bounce from the overshoot back to rest
          this.bounceFrom = Math.min(this.offset, 30);
          this.offset = this.bounceFrom;
          this.state = 'bounce';
          this.t = 0;
          break;
        }
      }
      if (this.state === 'spin' && clock.now >= this.stopAt) this.state = 'feeding';
    } else if (this.state === 'bounce') {
      const d = 260;
      const p = Math.min(1, this.t / d);
      this.offset = Math.sin(p * Math.PI) * 24 * (1 - p / 2) + this.bounceFrom * (1 - p);
      if (this.t >= d) {
        this.offset = 0;
        this.state = 'idle';
        this.anticipating = false;
        const r = this.resolve; this.resolve = null; r?.();
      }
    }
    this.render();
  }
  start() { this.state = 'windup'; this.t = 0; this.speed = 0.5; }
  setFinal(entries: Entry[], stopAt: number): Promise<void> {
    // entering order is bottom row first; plus the one above the window
    this.queue = [entries[2], entries[1], entries[0], this.randomEntry()];
    this.stopAt = stopAt;
    return new Promise((r) => (this.resolve = r));
  }
}

export class Reels extends Container {
  reels: Reel[] = [];
  inner = new Container();
  antGlow: Graphics[] = [];
  /** gold frames drawn around winning cells */
  frames = new Container();
  private pulse = 0;
  private hlStart = 0;
  constructor(public getBet: () => number) {
    super();
    this.relayout();
    const mask = new Graphics().rect(0, 0, CELL_W * REELS, CELL_H * ROWS).fill(0xffffff);
    this.addChild(mask);
    this.inner.mask = mask;
    this.addChild(this.inner);
    for (let i = 0; i < REELS; i++) {
      const g = new Graphics().roundRect(i * CELL_W + 4, 4, CELL_W - 8, CELL_H * ROWS - 8, 14).fill({ color: 0xcfae6c, alpha: 0.18 }).stroke({ color: 0xe8d2a0, width: 6, alpha: 0.9 });
      g.visible = false;
      this.antGlow.push(g);
    }
    for (let i = 0; i < REELS; i++) {
      const r = new Reel(i, getBet);
      this.reels.push(r);
      this.inner.addChild(r.container);
    }
    for (const g of this.antGlow) this.addChild(g);
    this.addChild(this.frames);
  }

  update(dt: number) {
    this.pulse += dt;
    for (const r of this.reels) {
      r.update(dt);
      for (let i = 1; i <= ROWS; i++) {
        const v = r.views[i];
        v.tick(dt);
        if (r.state !== 'idle') continue;
        const hl = (v as any)._hl as string | undefined;
        // winning cells pop in reel by reel (a left-to-right sweep), then breathe gently
        const e = this.pulse - this.hlStart - r.index * 70;
        if (hl === 'win') {
          const pop = e > 0 && e < 320 ? Math.sin((e / 320) * Math.PI) * 0.16 : 0;
          const breathe = e > 0 ? 0.04 + Math.sin((this.pulse - this.hlStart) * 0.007) * 0.035 : 0;
          v.scale.set(1 + pop + breathe);
          v.alpha = 1;
        } else if (hl === 'dim') { v.scale.set(1); v.alpha = 1 - 0.58 * Math.min(1, Math.max(0, (this.pulse - this.hlStart) / 260)); }
        else { v.scale.set(1); v.alpha = 1; }
      }
    }
    for (const f of this.frames.children) {
      const e = this.pulse - this.hlStart - (f as any)._delay;
      f.alpha = e <= 0 ? 0 : Math.min(1, e / 180) * (0.75 + Math.sin(this.pulse * 0.007) * 0.25);
    }
    for (const g of this.antGlow) if (g.visible) g.alpha = 0.6 + Math.sin(this.pulse * 0.012) * 0.4;
  }

  /** Spin all reels to the result. Calls onStop(reelIndex) as each reel lands. */
  async spin(res: SpinResult, turbo: boolean, onStop: (i: number) => void, onAnticipate: (i: number) => void) {
    this.clearHighlight();
    const base = turbo ? 260 : 650;
    const stagger = turbo ? 90 : 210;
    // anticipation: after the reel where the 2nd crown lands
    let count = 0;
    let antFrom = -1;
    for (let i = 0; i < REELS; i++) {
      for (let y = 0; y < ROWS; y++) if (res.grid[i][y] === SYM.CROWN) count++;
      if (count >= 2 && i < REELS - 1 && antFrom < 0) antFrom = i + 1;
    }
    const now = clock.now;
    let t = now + base;
    const promises: Promise<void>[] = [];
    for (let i = 0; i < REELS; i++) {
      const r = this.reels[i];
      r.start();
      if (antFrom >= 0 && i >= antFrom) t += turbo ? 900 : 1500;
      else if (i > 0) t += stagger;
      const entries: Entry[] = [0, 1, 2].map((y) => ({ sym: res.grid[i][y], crown: res.crowns[i][y], glow: res.glows[i][y] }));
      const idx = i;
      promises.push(r.setFinal(entries, t).then(() => {
        this.antGlow[idx].visible = false;
        onStop(idx);
        // start anticipation on the next reel
        if (antFrom >= 0 && idx + 1 >= antFrom && idx + 1 < REELS) {
          this.reels[idx + 1].anticipating = true;
          this.antGlow[idx + 1].visible = true;
          onAnticipate(idx + 1);
        }
      }));
    }
    if (antFrom === 0) { this.reels[0].anticipating = true; }
    await Promise.all(promises);
  }

  relayout() { this.x = L.reelX; this.y = L.reelY; }

  view(reel: number, row: number): SymbolView { return this.reels[reel].views[row + 1]; }

  cellCenter(reel: number, row: number) {
    return { x: this.x + reel * CELL_W + CELL_W / 2, y: this.y + row * CELL_H + CELL_H / 2 };
  }

  highlight(cells: [number, number][]) {
    const set = new Set(cells.map(([r, y]) => r * 10 + y));
    for (let r = 0; r < REELS; r++) for (let y = 0; y < ROWS; y++) (this.view(r, y) as any)._hl = set.has(r * 10 + y) ? 'win' : 'dim';
    this.hlStart = this.pulse;
    this.clearFrames();
    for (const k of set) {
      const r = Math.floor(k / 10), y = k % 10;
      const x0 = r * CELL_W + 7, y0 = y * CELL_H + 7, w = CELL_W - 14, h = CELL_H - 14;
      const g = new Graphics()
        .roundRect(x0 - 3, y0 - 3, w + 6, h + 6, 18).stroke({ color: 0xcfae6c, width: 10, alpha: 0.22 })
        .roundRect(x0, y0, w, h, 15).fill({ color: 0xcfae6c, alpha: 0.1 }).stroke({ color: 0xe8cf8f, width: 3.5, alpha: 0.95 });
      (g as any)._delay = r * 70;
      g.alpha = 0;
      this.frames.addChild(g);
    }
  }
  clearHighlight() {
    for (let r = 0; r < REELS; r++) for (let y = 0; y < ROWS; y++) (this.view(r, y) as any)._hl = 'none';
    this.clearFrames();
  }
  private clearFrames() { for (const c of this.frames.removeChildren()) c.destroy(); }
  /** Set every visible cell (used when returning from the feature). */
  setGrid(res: SpinResult) {
    for (let r = 0; r < REELS; r++) for (let y = 0; y < ROWS; y++) {
      const e: Entry = { sym: res.grid[r][y], crown: res.crowns[r][y], glow: res.glows[r][y] };
      this.reels[r].entries[y + 1] = e;
      this.reels[r].render();
    }
  }
  refreshLabels() {
    const bet = this.getBet();
    for (const r of this.reels) for (const v of r.views) { (v as any)._e = null; }
    for (const r of this.reels) r.render();
    void bet;
  }
  get glowTexture() { return TEX.glow; }
}
