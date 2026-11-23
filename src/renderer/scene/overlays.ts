import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { TEX } from '../art/textures';
import { tween, wait, ease, every, Skipper } from '../tween';
import { textStyle, fmt, JACKPOT_TINT, FONT } from './symbols';
import type { Effects } from './effects';
import type { Audio } from '../audio';
import type { Mascot } from './mascot';
import type { BoostKey, JackpotTier } from '../../config/math';
import { BOOST_NAMES, WIN_TIERS } from '../../config/math';
import { L } from '../layout';

/** Shrink a title so it fits the stage width (portrait is only 1080 wide). */
const fit = (t: Text, max = L.w - 70) => { if (t.width > max) t.scale.set(max / t.width); return t; };
/** Random point in the upper part of the stage, for fireworks. */
const skyX = () => L.w * (0.15 + Math.random() * 0.7);
const skyY = () => L.h * (0.15 + Math.random() * 0.35);

export class Overlays extends Container {
  dim = new Graphics();
  layer = new Container();
  feastBorder = new Graphics();
  private catcher = new Graphics();
  private skipper: Skipper | null = null;
  private borderT = 0;

  constructor(private fx: Effects, private audio: Audio, private mascot: Mascot) {
    super();
    this.dim.alpha = 0;
    this.dim.visible = false;
    this.catcher.eventMode = 'static';
    this.catcher.cursor = 'pointer';
    this.catcher.visible = false;
    this.catcher.on('pointerdown', () => this.skipper?.skip());
    this.relayout();
    this.feastBorder.visible = false;
    this.addChild(this.feastBorder, this.dim, this.layer, this.catcher);
  }

  /** Redraw full-screen pieces for the current stage size. */
  private lastCx = L.cx;
  private lastCy = L.cy;
  relayout() {
    // keep anything currently on screen (court shields, celebrations) centred after a rotation
    const dx = L.cx - this.lastCx, dy = L.cy - this.lastCy;
    for (const c of this.layer.children) { c.x += dx; c.y += dy; }
    this.lastCx = L.cx; this.lastCy = L.cy;
    this.dim.clear().rect(0, 0, L.w, L.h).fill(0x0c0a08);
    this.catcher.clear().rect(0, 0, L.w, L.h).fill({ color: 0, alpha: 0.001 });
    this.drawBorder();
  }

  private drawBorder() {
    const g = this.feastBorder;
    g.clear();
    g.rect(0, 0, L.w, L.h).stroke({ color: 0x2a1d12, width: 18, alignment: 1 });
    g.rect(6, 6, L.w - 12, L.h - 12).stroke({ color: 0xcfae6c, width: 3, alignment: 1 });
    g.rect(14, 14, L.w - 28, L.h - 28).stroke({ color: 0x8a6a38, width: 1.5, alignment: 1 });
    for (const [x, y] of [[18, 18], [L.w - 18, 18], [18, L.h - 18], [L.w - 18, L.h - 18]]) {
      g.circle(x, y, 10).fill(0xcfae6c).stroke({ color: 0x2a1d12, width: 2 });
      g.circle(x, y, 4).fill(0x7e3a31);
    }
  }
  update(dt: number) {
    if (this.feastBorder.visible) {
      this.borderT += dt;
      this.feastBorder.alpha = 0.8 + Math.sin(this.borderT * 0.006) * 0.2;
    }
  }

  onDim: (on: boolean) => void = () => {};
  private async showDim(a = 0.65) { this.dim.visible = true; this.onDim(true); await tween(this.dim, { alpha: a }, 250); }
  private async hideDim() { this.onDim(false); await tween(this.dim, { alpha: 0 }, 250); this.dim.visible = false; }
  private beginSkip() { this.skipper = new Skipper(); this.catcher.visible = true; return this.skipper; }
  private endSkip() { this.catcher.visible = false; this.skipper = null; }
  skipCurrent() { this.skipper?.skip(); }

  /** Simple headline banner. */
  async banner(text: string, sub = '', color = '#e9d6a6', ms = 1600, dim = true) {
    if (dim) await this.showDim(0.45);
    const c = new Container();
    c.position.set(L.cx, L.cy);
    const t = new Text({ text, style: textStyle(110, color, 12) });
    t.anchor.set(0.5); fit(t);
    c.addChild(t);
    if (sub) {
      const s = new Text({ text: sub, style: textStyle(44, '#f1e8d4', 7) });
      s.anchor.set(0.5); fit(s); s.y = 100;
      c.addChild(s);
    }
    c.scale.set(0.2);
    this.layer.addChild(c);
    await tween(c.scale, { x: 1, y: 1 }, 450, ease.outBack);
    const sk = this.beginSkip();
    await sk.wait(ms);
    this.endSkip();
    await tween(c, { alpha: 0 }, 250);
    c.destroy({ children: true });
    if (dim) await this.hideDim();
  }

  /** Big / Mega / Royal win with count-up. Click to skip. */
  async bigWin(amount: number, bet: number, onCount?: (shown: number) => void) {
    const x = amount / bet;
    const tiers: [number, string, string][] = [[WIN_TIERS.big, 'BIG WIN!', '#e9d6a6'], [WIN_TIERS.mega, 'MEGA WIN!', '#b9a8c9'], [WIN_TIERS.royal, 'ROYAL WIN!', '#a9c4d4']];
    const reached = tiers.filter((t) => x >= t[0]);
    if (!reached.length) return;
    await this.showDim(0.7);
    this.mascot.dance(6000);
    const sk = this.beginSkip();
    const c = new Container();
    c.position.set(L.cx, L.cy - 40);
    const title = new Text({ text: reached[0][1], style: textStyle(140, reached[0][2], 14) });
    title.anchor.set(0.5); fit(title);
    const num = new Text({ text: '0.00', style: textStyle(120, '#f1e8d4', 12) });
    num.anchor.set(0.5); fit(num); num.y = 170;
    const rays = new Sprite(TEX.glow);
    rays.anchor.set(0.5); rays.scale.set(9); rays.tint = 0xcfae6c; rays.alpha = 0.5; rays.blendMode = 'add';
    c.addChild(rays, title, num);
    this.layer.addChild(c);
    c.scale.set(0.3);
    tween(c.scale, { x: 1, y: 1 }, 500, ease.outBack);
    this.fx.coinShower(80, 3000);
    this.audio.fanfare(true);
    const dur = Math.min(9000, 2500 + reached.length * 1800);
    let shown = 0;
    let tierIdx = 0;
    let lastCoin = 0;
    await every((_dt, el) => {
      if (sk.skipped) return false;
      const p = Math.min(1, el / dur);
      shown = amount * (1 - Math.pow(1 - p, 2));
      num.text = fmt(shown);
      onCount?.(shown);
      const cur = shown / bet;
      if (tierIdx + 1 < reached.length && cur >= reached[tierIdx + 1][0]) {
        tierIdx++;
        title.text = reached[tierIdx][1];
        title.style.fill = reached[tierIdx][2];
        title.scale.set(1.4);
        tween(title.scale, { x: 1, y: 1 }, 400, ease.outBack);
        this.audio.fanfare(true);
        this.fx.firework(skyX(), skyY());
        this.fx.coinShower(50, 2000);
      }
      if (el - lastCoin > 90) { this.audio.coinTick(p); lastCoin = el; }
      rays.rotation += 0.004;
      if (Math.random() < 0.03) this.fx.firework(skyX(), skyY());
      return p < 1;
    }, dur + 100);
    title.text = reached[reached.length - 1][1];
    title.style.fill = reached[reached.length - 1][2];
    num.text = fmt(amount);
    onCount?.(amount);
    this.audio.coins(10);
    this.fx.confettiBurst(140);
    const sk2 = this.beginSkip();
    await sk2.wait(1800);
    this.endSkip();
    await tween(c, { alpha: 0 }, 300);
    c.destroy({ children: true });
    await this.hideDim();
  }

  /** Three shields flip to reveal active boosts. */
  /** One-line explanation of each boost, shown in the Royal Court and on the Boosts card. */
  static BOOST_HELP: Record<BoostKey, string> = {
    castle: 'The grid grows to 5x6.\nFill it for the GRAND!',
    decree: 'A multiplier for every\nCrown at the end.',
    knight: 'Knights add value to\nCrowns or collect them.',
  };

  /**
   * Three shields flip to reveal the boosts, each with a short explanation. If `waitForStart`
   * is given, the court stays up until the player presses SPIN, so there's time to read it.
   */
  async courtReveal(boosts: Record<BoostKey, boolean>, sources: Partial<Record<BoostKey, string>>, turbo: boolean, waitForStart?: () => Promise<void>) {
    await this.showDim(0.75);
    const c = new Container();
    this.layer.addChild(c);
    const title = new Text({ text: 'THE ROYAL COURT', style: textStyle(84, '#e9d6a6', 10) });
    title.anchor.set(0.5); fit(title); title.position.set(L.cx, L.cy - 240); fit(title);
    const sub = new Text({ text: 'Which boosts will the King grant?', style: textStyle(36, '#f1e8d4', 6) });
    sub.anchor.set(0.5); sub.position.set(L.cx, L.cy - 160); fit(sub);
    c.addChild(title, sub);
    const keys: BoostKey[] = ['castle', 'decree', 'knight'];
    const shields = keys.map((k, i) => {
      const s = new Sprite(TEX.shieldBack);
      s.anchor.set(0.5);
      s.position.set(L.courtX[i], L.cy + 90);
      s.scale.set(0);
      c.addChild(s);
      const label = new Text({ text: '', style: textStyle(36, '#f1e8d4', 6) });
      label.anchor.set(0.5); label.position.set(L.courtX[i], L.cy + 250);
      c.addChild(label);
      const help = new Text({ text: '', style: { fontFamily: FONT, fontSize: L.orientation === 'portrait' ? 29 : 25, fill: '#e9e0cc', align: 'center', lineHeight: L.orientation === 'portrait' ? 36 : 32, stroke: { color: '#14100b', width: 4 } } });
      help.anchor.set(0.5, 0); help.position.set(L.courtX[i], L.cy + 300);
      c.addChild(help);
      return { s, label, k, help };
    });
    // quick reveal: the Crown colors already hint at the result, so the shields flip in fast succession
    const sk = this.beginSkip();
    await Promise.all(shields.map((sh, i) => tween(sh.s.scale, { x: 1.1, y: 1.1 }, 260, ease.outBack, i * 70)));
    let anyOn = false;
    await Promise.all(shields.map(async (sh, i) => {
      await wait(sk.skipped ? 0 : (turbo ? 60 : 120) + i * (turbo ? 90 : 170));
      await tween(sh.s.scale, { x: 0 }, 110, ease.inQuad);
      const on = boosts[sh.k];
      sh.s.texture = TEX[`shield_${sh.k}_${on ? 'on' : 'off'}`];
      await tween(sh.s.scale, { x: 1.1 }, 160, ease.outBack);
      if (on) {
        anyOn = true;
        this.fx.sparkleBurst(sh.s.x, sh.s.y, sh.k === 'castle' ? 0x6f8ea4 : sh.k === 'decree' ? 0x8e7ca0 : 0xb46a52, 24, 1);
        const src = sources[sh.k];
        // boosts that don't come from a colored Crown get a note, since they're the surprise
        sh.label.text = BOOST_NAMES[sh.k] + (src === 'meter' ? '\n(Full meter!)' : src === 'gold' ? '\n(Gold Crown bonus!)' : '');
        sh.label.style.fill = '#e9d6a6';
        sh.help.text = Overlays.BOOST_HELP[sh.k];
        if (src === 'meter' || src === 'gold') sh.help.y += 34;
        tween(sh.s.scale, { x: 1.22, y: 1.22 }, 150, ease.outQuad).then(() => tween(sh.s.scale, { x: 1.1, y: 1.1 }, 150));
        this.audio.collect(i * 3);
      } else {
        sh.label.text = 'Not this time';
        sh.label.style.fill = '#a89cb8';
        sh.s.alpha = 0.65;
      }
    }));
    if (anyOn) this.audio.fanfare(false); else this.audio.inactive();
    if (waitForStart) {
      // stay up until the player starts the bonus
      this.endSkip();
      // the subtitle becomes the prompt (visible in both orientations, never behind the control bar)
      const prompt = sub;
      prompt.text = 'Press SPIN to begin';
      prompt.style.fill = '#f1e2b4';
      prompt.scale.set(1); fit(prompt);
      const pulse = every((_d, el) => { if (prompt.destroyed) return false; prompt.alpha = 0.55 + Math.sin(el * 0.006) * 0.45; });
      await waitForStart();
      void pulse;
    } else {
      await sk.wait(turbo ? 550 : 1000);
      this.endSkip();
    }
    await tween(c, { alpha: 0 }, 300);
    c.destroy({ children: true });
    await this.hideDim();
  }

  async feastIntro() {
    await this.showDim(0.8);
    this.feastBorder.visible = true;
    this.mascot.setFeast(true);
    this.mascot.dance(4000);
    const c = new Container();
    c.position.set(L.cx, L.cy);
    const t = new Text({ text: "KING'S FEAST!", style: textStyle(150, '#d8bb78', 14) });
    t.anchor.set(0.5); fit(t);
    const s = new Text({ text: 'All three boosts! Let the banquet begin!', style: textStyle(44, '#f1e8d4', 7) });
    s.anchor.set(0.5); fit(s); s.y = 120;
    c.addChild(t, s);
    this.layer.addChild(c);
    c.scale.set(0.1);
    this.audio.fanfare(true);
    await tween(c.scale, { x: 1, y: 1 }, 700, ease.outElastic);
    for (let i = 0; i < 6; i++) setTimeout(() => { this.fx.firework(skyX(), skyY()); this.audio.firework(); }, i * 300);
    this.fx.confettiBurst(160);
    const sk = this.beginSkip();
    await sk.wait(2600);
    this.endSkip();
    await tween(c, { alpha: 0 }, 300);
    c.destroy({ children: true });
    await this.hideDim();
  }

  async decreeReveal(mult: number) {
    await this.showDim(0.6);
    const c = new Container();
    c.position.set(L.cx, L.cy + 30);
    const scroll = new Sprite(TEX.scroll);
    scroll.anchor.set(0.5);
    const head = new Text({ text: 'ROYAL DECREE', style: { ...textStyle(40, '#43364f', 0), dropShadow: undefined } });
    head.anchor.set(0.5); head.y = -78;
    const mt = new Text({ text: `x${mult}`, style: textStyle(110, '#8e7ca0', 10) });
    mt.anchor.set(0.5); mt.y = -4;
    const sub = new Text({ text: 'applied to every Crown collected', style: { fontFamily: FONT, fontSize: 22, fill: '#5a3a22', fontStyle: 'italic' } });
    sub.anchor.set(0.5); sub.y = 60;
    c.addChild(scroll, head, mt, sub);
    this.layer.addChild(c);
    c.scale.set(0.05, 1);
    mt.alpha = 0;
    this.audio.scroll();
    await tween(c.scale, { x: 1.2 }, 700, ease.outCubic);
    this.audio.drumroll(0.8);
    await wait(800);
    mt.alpha = 1; mt.scale.set(2.5);
    this.audio.fanfare(mult >= 5);
    await tween(mt.scale, { x: 1, y: 1 }, 400, ease.outBack);
    this.fx.sparkleBurst(L.cx, L.cy + 50, 0x8e7ca0, 30, 1);
    const sk = this.beginSkip();
    await sk.wait(1300);
    this.endSkip();
    await tween(c, { alpha: 0, 'scale.y': 0.2 }, 300);
    c.destroy({ children: true });
    await this.hideDim();
  }

  async jackpot(tier: JackpotTier, amount: number) {
    await this.showDim(0.8);
    this.mascot.dance(6000);
    const color = JACKPOT_TINT[tier];
    const c = new Container();
    c.position.set(L.cx, L.cy - 20);
    const glow = new Sprite(TEX.glow);
    glow.anchor.set(0.5); glow.scale.set(10); glow.tint = parseInt(color.slice(1), 16); glow.alpha = 0.55; glow.blendMode = 'add';
    const t = new Text({ text: `${tier} JACKPOT!`, style: textStyle(tier === 'GRAND' ? 150 : 120, color, 14) });
    t.anchor.set(0.5); fit(t);
    const n = new Text({ text: '0.00', style: textStyle(110, '#f1e8d4', 12) });
    n.anchor.set(0.5); fit(n); n.y = 160;
    c.addChild(glow, t, n);
    this.layer.addChild(c);
    c.scale.set(0.1);
    this.audio.fanfare(true);
    await tween(c.scale, { x: 1, y: 1 }, 600, ease.outBack);
    this.fx.coinShower(tier === 'GRAND' ? 160 : 70, 3000);
    this.fx.confettiBurst(tier === 'GRAND' ? 200 : 100);
    const sk = this.beginSkip();
    const dur = tier === 'GRAND' ? 4500 : tier === 'MAJOR' ? 3200 : 2000;
    await every((_d, el) => {
      if (sk.skipped) return false;
      const p = Math.min(1, el / dur);
      n.text = fmt(amount * p);
      glow.rotation += 0.01;
      if (Math.random() < (tier === 'GRAND' ? 0.08 : 0.03)) { this.fx.firework(skyX(), skyY()); }
      if (Math.random() < 0.15) this.audio.coinTick(p);
      return p < 1;
    }, dur + 50);
    n.text = fmt(amount);
    const sk2 = this.beginSkip();
    await sk2.wait(1800);
    this.endSkip();
    await tween(c, { alpha: 0 }, 300);
    c.destroy({ children: true });
    await this.hideDim();
  }

  async featureSummary(total: number, label: string) {
    await this.showDim(0.6);
    const c = new Container();
    c.position.set(L.cx, L.cy);
    const t = new Text({ text: label, style: textStyle(80, '#e9d6a6', 10) });
    t.anchor.set(0.5); fit(t);
    const s = new Text({ text: `TOTAL WIN  ${fmt(total)}`, style: textStyle(72, '#f1e8d4', 9) });
    s.anchor.set(0.5); fit(s); s.y = 110;
    c.addChild(t, s);
    this.layer.addChild(c);
    c.scale.set(0.3);
    await tween(c.scale, { x: 1, y: 1 }, 450, ease.outBack);
    const sk = this.beginSkip();
    await sk.wait(2000);
    this.endSkip();
    await tween(c, { alpha: 0 }, 300);
    c.destroy({ children: true });
    await this.hideDim();
  }

  endFeast() { this.feastBorder.visible = false; this.mascot.setFeast(false); }
}
