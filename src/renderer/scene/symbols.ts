import { Container, Sprite, Text } from 'pixi.js';
import { TEX, RES } from '../art/textures';
import { SYM } from '../../config/math';
import type { Crown, FeatureCell, GlowColor } from '../../engine/game';

export const CELL_W = 184;
export const CELL_H = 170;
export const SYMBOL_PX = 168;
export const FONT = "'Palatino Linotype', 'Book Antiqua', Georgia, serif";

export const GLOW_TINT: Record<string, number> = { blue: 0x6f8ea4, purple: 0x8e7ca0, red: 0xb46a52, gold: 0xcfae6c };
export const JACKPOT_TINT: Record<string, string> = { MINI: '#a3bf8a', MINOR: '#9fb7c9', MAJOR: '#d09a74', GRAND: '#d8bb78' };

/**
 * Money display. All amounts in the game are dollars internally; the player can
 * view them as dollars or as credits at the current denomination.
 */
export const money = { mode: 'dollars' as 'credits' | 'dollars', denom: 0.01 };
const toCredits = (x: number) => Math.round((x / money.denom) * 100) / 100;
const num = (v: number, dec: 0 | 2) => v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
/** Full amount: "$12.40" or "1,240". */
export const fmt = (x: number) => {
  if (money.mode === 'dollars') return (x < 0 ? '-$' : '$') + num(Math.abs(x), 2);
  const c = toCredits(x);
  return num(c, Number.isInteger(c) ? 0 : 2);
};
/** Compact amount for symbol labels: "$1.20", "120", "12.5K". */
export const fmtShort = (x: number) => {
  if (money.mode === 'dollars') return x >= 1000 ? '$' + num(Math.round(x), 0) : '$' + x.toFixed(2);
  const c = toCredits(x);
  if (c >= 100000) return num(Math.round(c / 1000), 0) + 'K';
  if (c >= 10000) return (Math.round(c / 100) / 10).toString() + 'K';
  return Number.isInteger(c) ? num(c, 0) : c.toFixed(2);
};
export const denomLabel = (d: number) => (d < 1 ? `${Math.round(d * 100)}¢` : `$${d}`);

export function textStyle(size: number, fill: string = '#e9d6a6', strokeW = 6) {
  return {
    fontFamily: FONT, fontSize: size, fontWeight: 'bold' as const, fill,
    stroke: { color: '#1e1610', width: Math.max(2, Math.round(strokeW * 0.45)), join: 'round' as const },
    dropShadow: { color: '#000000', alpha: 0.55, blur: 6, distance: 2, angle: Math.PI / 2 },
    align: 'center' as const,
    letterSpacing: size >= 60 ? 3 : 0.5,
  };
}

export class SymbolView extends Container {
  glow = new Sprite(TEX.glow);
  sprite = new Sprite();
  valueText: Text;
  sym = 0;
  crown?: Crown;
  glowColor: GlowColor | null = null;
  private glowPhase = Math.random() * 6;

  constructor() {
    super();
    this.glow.anchor.set(0.5);
    this.glow.visible = false;
    this.glow.blendMode = 'add';
    this.sprite.anchor.set(0.5);
    this.valueText = new Text({ text: '', style: textStyle(34) });
    this.valueText.anchor.set(0.5);
    this.valueText.y = 58;
    this.addChild(this.glow, this.sprite, this.valueText);
  }

  setSymbol(sym: number, crown?: Crown | null, glow?: GlowColor | null, bet = 1) {
    this.sym = sym;
    this.crown = crown ?? undefined;
    this.glowColor = glow ?? null;
    if (sym === SYM.CROWN) {
      const c = crown ?? { color: 'gold', value: 1 };
      this.sprite.texture = TEX['crown_' + c.color];
      this.setCrownLabel(c.value * bet, c.jackpot);
    } else {
      this.sprite.texture = TEX['sym' + sym];
      this.valueText.text = '';
    }
    this.sprite.scale.set(SYMBOL_PX / (200 * RES));
    this.sprite.alpha = 1;
    this.alpha = 1;
    if (glow) {
      this.glow.visible = true;
      this.glow.tint = GLOW_TINT[glow];
      this.glow.scale.set(1.7);
      this.glow.alpha = 0.8;
    } else this.glow.visible = false;
  }

  setCrownLabel(credits: number, jackpot?: string) {
    if (jackpot) {
      this.valueText.text = jackpot;
      this.valueText.style.fill = JACKPOT_TINT[jackpot];
      this.valueText.style.fontSize = 30;
    } else {
      this.valueText.text = fmtShort(Math.round(credits * 100) / 100);
      this.valueText.style.fill = '#e9d6a6';
      this.valueText.style.fontSize = this.valueText.text.length > 5 ? 26 : 32;
    }
  }

  setFeatureCell(cell: FeatureCell, bet: number) {
    if (cell.kind === 'knight') {
      this.sprite.texture = TEX.knightRed;
      this.sprite.scale.set(SYMBOL_PX / (200 * RES));
      this.valueText.text = fmtShort(Math.round(cell.value * bet * 100) / 100);
      this.valueText.style.fill = '#e9d6a6';
      this.valueText.style.fontSize = 30;
      this.valueText.y = 62;
    } else {
      this.sprite.texture = TEX['crown_' + cell.color];
      this.sprite.scale.set(SYMBOL_PX / (200 * RES));
      this.setCrownLabel(cell.value * bet, cell.jackpot);
      this.valueText.y = 58;
    }
    this.glow.visible = false;
  }

  tick(dt: number) {
    if (this.glow.visible && this.glowColor) {
      this.glowPhase += dt * 0.004;
      this.glow.alpha = 0.55 + Math.sin(this.glowPhase) * 0.3;
    }
  }
}
