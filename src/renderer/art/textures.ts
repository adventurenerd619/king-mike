import { Texture } from 'pixi.js';
import * as A from './svg';

async function svgToTexture(svg: string, scale = 1): Promise<Texture> {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(img.width * scale);
  canvas.height = Math.ceil(img.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const t = Texture.from(canvas);
  t.source.scaleMode = 'linear';
  return t;
}

export const TEX: Record<string, Texture> = {};
/** resolution factor textures are rendered at (sprites are scaled by 1/RES) */
export const RES = 1.5;

export async function loadTextures(onProgress?: (p: number) => void) {
  const jobs: [string, string, number][] = [
    ['sym0', A.kingSymbol(), RES],
    ['sym1', A.queenSymbol(), RES],
    ['sym2', A.knightSymbol(), RES],
    ['sym3', A.dragonSymbol(), RES],
    ['sym4', A.jesterSymbol(), RES],
    ['sym5', A.letterSymbol('A', '#f0c2a6', '#a8533c'), RES],
    ['sym6', A.letterSymbol('K', '#dbe7ee', '#6a8ba2'), RES],
    ['sym7', A.letterSymbol('Q', '#dde6be', '#6e8a4e'), RES],
    ['sym8', A.letterSymbol('J', '#c37bff', '#43364f'), RES],
    ['sym9', A.letterSymbol('10', '#f6e4b4', '#b48a44'), RES],
    ['sym10', A.wildSymbol(), RES],
    ['crown_gold', A.crownSymbol('gold'), RES],
    ['crown_blue', A.crownSymbol('blue'), RES],
    ['crown_purple', A.crownSymbol('purple'), RES],
    ['crown_red', A.crownSymbol('red'), RES],
    ['knightRed', A.knightSymbol(true), RES],
    ['coin', A.coinSvg(), 1],
    ['sparkle', A.sparkleSvg(), 1],
    ['sparkleBlue', A.sparkleSvg('#7cc8ff'), 1],
    ['sparklePurple', A.sparkleSvg('#d49bff'), 1],
    ['sparkleRed', A.sparkleSvg('#ff8a8a'), 1],
    ['glow', A.glowSvg(), 1],
    ['bg', A.backgroundSvg(), 1],
    ['shaft', A.lightShaftSvg(), 1],
    ['bannerRed', A.bannerSvg('#6e2f29', A.EMBLEM_CROWN), 1],
    ['bannerPurple', A.bannerSvg('#3f5868', A.EMBLEM_LION), 1],
    ['torch', A.torchSvg(), 1],
    ['flame', A.flameSvg(), 1],
    ['shieldBack', A.courtShieldBack(), 1],
    ['shield_castle_on', A.courtShieldFront('castle', true), 1],
    ['shield_decree_on', A.courtShieldFront('decree', true), 1],
    ['shield_knight_on', A.courtShieldFront('knight', true), 1],
    ['shield_castle_off', A.courtShieldFront('castle', false), 1],
    ['shield_decree_off', A.courtShieldFront('decree', false), 1],
    ['shield_knight_off', A.courtShieldFront('knight', false), 1],
    ['scroll', A.scrollSvg(), 1],
    ['frame3', A.frameSvg(1000, 590), 1],
    ['frame6', A.frameSvg(1000, 1100), 1],
    ['wall', A.wallSvg(184, 510), 1],
    ['m_throne', A.mascotThrone(), 1],
    ['m_body', A.mascotBody(false), 1],
    ['m_bodyFeast', A.mascotBody(true), 1],
    ['m_armL', A.mascotArm('L'), 1],
    ['m_armR', A.mascotArm('R'), 1],
    ['m_armLFeast', A.mascotArm('L', true), 1],
    ['m_armRFeast', A.mascotArm('R', true), 1],
    ['m_head', A.mascotHead(), 1],
    ['m_beard', A.mascotBeard(), 1],
    ['m_eyes_open', A.mascotEyes('open'), 1],
    ['m_eyes_wink', A.mascotEyes('wink'), 1],
    ['m_eyes_closed', A.mascotEyes('closed'), 1],
    ['m_eyes_wide', A.mascotEyes('wide'), 1],
    ['m_eyes_happy', A.mascotEyes('happy'), 1],
    ['m_mouth_smile', A.mascotMouth('smile'), 1],
    ['m_mouth_laugh', A.mascotMouth('laugh'), 1],
    ['m_mouth_gasp', A.mascotMouth('gasp'), 1],
    ['m_mouth_sleep', A.mascotMouth('sleep'), 1],
    ['m_crown', A.mascotCrown(false), 1],
    ['m_crownFeast', A.mascotCrown(true), 1],
  ];
  let done = 0;
  await Promise.all(jobs.map(async ([k, svg, s]) => {
    TEX[k] = await svgToTexture(svg, s);
    done++;
    onProgress?.(done / jobs.length);
  }));
}

export async function makeTexture(svg: string, scale = 1) {
  return svgToTexture(svg, scale);
}
