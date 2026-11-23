// Runs inside a hidden Electron window (see steam-art.cjs): composes Steam library art from the game's own SVG art.
import * as A from '../src/renderer/art/svg';

const load = (svg: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const i = new Image();
  i.onload = () => resolve(i);
  i.onerror = reject;
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
});
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** "KING MIKE" logo with a crown, transparent background. */
function logoSvg(w = 1280, h = 720) {
  const [b0, b1, b2, b3] = A.PAL.brass;
  const ink = A.INK;
  const cx = w / 2;
  const crown = (x: number, y: number, s: number) => {
    const p = (px: number, py: number) => `${(x + px * s).toFixed(1)},${(y + py * s).toFixed(1)}`;
    return `<path d="M${p(-100, 60)} L${p(-104, -10)} L${p(-58, 26)} L${p(-30, -46)} L${p(0, 20)} L${p(30, -46)} L${p(58, 26)} L${p(104, -10)} L${p(100, 60)} Z" fill="url(#br)" stroke="${ink}" stroke-width="${5 * s}" stroke-linejoin="round"/>
      <rect x="${x - 104 * s}" y="${y + 48 * s}" width="${208 * s}" height="${26 * s}" rx="${4 * s}" fill="url(#br)" stroke="${ink}" stroke-width="${5 * s}"/>
      ${[[-104, -10], [-30, -46], [30, -46], [104, -10]].map(([px, py]) => `<circle cx="${x + px * s}" cy="${y + py * s}" r="${9 * s}" fill="${b0}" stroke="${ink}" stroke-width="${3 * s}"/>`).join('')}
      <path d="M${p(-10, 61)} l${10 * s},${-9 * s} l${10 * s},${9 * s} l${-10 * s},${9 * s} Z" fill="#7a2a22" stroke="${ink}" stroke-width="${2.5 * s}"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="br" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b0}"/><stop offset="0.45" stop-color="${b1}"/><stop offset="0.8" stop-color="${b2}"/><stop offset="1" stop-color="${b3}"/></linearGradient>
      <filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#000" flood-opacity="0.65"/></filter>
    </defs>
    <g filter="url(#sh)">
      ${crown(cx, 150, 1.3)}
      <text x="${cx}" y="${h * 0.68}" text-anchor="middle" font-family="'Palatino Linotype', 'Book Antiqua', Georgia, serif" font-weight="bold" font-size="${h * 0.235}" letter-spacing="${h * 0.006}" textLength="${w * 0.86}" lengthAdjust="spacingAndGlyphs"
        fill="url(#br)" stroke="${ink}" stroke-width="${h * 0.018}" stroke-linejoin="round" paint-order="stroke">KING MIKE</text>
      <path d="M${cx - 330},${h * 0.8} H${cx - 60} M${cx + 60},${h * 0.8} H${cx + 330}" stroke="${b1}" stroke-width="4"/>
      <circle cx="${cx}" cy="${h * 0.8}" r="10" fill="${b1}" stroke="${ink}" stroke-width="3"/>
      <text x="${cx}" y="${h * 0.9}" text-anchor="middle" font-family="'Palatino Linotype', 'Book Antiqua', Georgia, serif" font-weight="bold" font-size="${h * 0.065}" letter-spacing="${h * 0.02}"
        fill="#efe3c4" stroke="${ink}" stroke-width="5" paint-order="stroke">ROYAL TREASURY SLOTS</text>
    </g>
  </svg>`;
}

/** Draw the hall background covering a w x h canvas, with the focus point (fx, fy) of the 1920x1080 art centred. */
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number, fx = 960, fy = 560, zoom = 1) {
  const s = Math.max(w / 1920, h / 1080) * zoom;
  let x = w / 2 - fx * s, y = h / 2 - fy * s;
  x = Math.min(0, Math.max(w - 1920 * s, x));
  y = Math.min(0, Math.max(h - 1080 * s, y));
  ctx.drawImage(img, x, y, 1920 * s, 1080 * s);
}
function vignette(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.55) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(12,8,4,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

(window as any).makeArt = async () => {
  const [bg, shaft] = await Promise.all([load(A.backgroundSvg()), load(A.lightShaftSvg())]);
  // King Mike, cheerful, from his rig parts (all share a 400x520 canvas)
  const parts = await Promise.all([
    A.mascotThrone(), A.mascotBody(false), A.mascotArm('L'), A.mascotArm('R'),
    A.mascotHead(), A.mascotMouth('laugh'), A.mascotBeard(), A.mascotEyes('happy'), A.mascotCrown(false),
  ].map(load));
  const king = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number) => { for (const p of parts) ctx.drawImage(p, x, y, 400 * s, 520 * s); };
  const [crownGold, crownBlue, crownRed, crownPurple, coin, medKing, medDragon] = await Promise.all([
    A.crownSymbol('gold'), A.crownSymbol('blue'), A.crownSymbol('red'), A.crownSymbol('purple'), A.coinSvg(), A.kingSymbol(), A.dragonSymbol(),
  ].map(load));
  const logoImg = await load(logoSvg());
  const shafts = (ctx: CanvasRenderingContext2D, xs: number[], s: number) => {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.28;
    for (const x of xs) ctx.drawImage(shaft, x, 0, 420 * s, 820 * s);
    ctx.restore();
  };
  /** Crowns without the value plaque (top 140 of 200 units). */
  const crownAt = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, size: number) => ctx.drawImage(img, 0, 0, img.width, img.height * 0.7, x, y, size, size * 0.7);
  const coins = (ctx: CanvasRenderingContext2D, pts: [number, number, number][]) => { for (const [x, y, s] of pts) ctx.drawImage(coin, x, y, 64 * s, 64 * s); };
  const out: Record<string, string> = {};

  // logo (transparent)
  { const c = canvas(1280, 720); c.getContext('2d')!.drawImage(logoImg, 0, 0); out.logo = c.toDataURL('image/png'); }

  // hero banner 1920x620 (Steam shows the logo on top of it, so no text here)
  {
    const w = 1920, h = 620, c = canvas(w, h), x = c.getContext('2d')!;
    drawCover(x, bg, w, h, 960, 470, 1.05);
    shafts(x, [380, 1050], 0.9);
    king(x, 1240, 40, 1.12);
    crownAt(x, crownGold, 240, 330, 230); crownAt(x, crownBlue, 480, 390, 180); crownAt(x, crownRed, 60, 410, 180);
    coins(x, [[680, 470, 1.4], [760, 520, 1.1], [180, 250, 1], [590, 300, 0.9], [1120, 480, 1.3]]);
    vignette(x, w, h, 0.5);
    out.hero = c.toDataURL('image/png');
  }

  // wide capsule 920x430 (store / library header)
  {
    const w = 920, h = 430, c = canvas(w, h), x = c.getContext('2d')!;
    drawCover(x, bg, w, h, 960, 500, 1.1);
    shafts(x, [520], 0.6);
    vignette(x, w, h, 0.6);
    king(x, 18, 46, 0.72);
    x.drawImage(logoImg, 300, 40, 600, 338);
    coins(x, [[330, 360, 0.8], [860, 360, 0.7]]);
    out.capsuleWide = c.toDataURL('image/png');
  }

  // tall capsule 600x900 (library grid)
  {
    const w = 600, h = 900, c = canvas(w, h), x = c.getContext('2d')!;
    drawCover(x, bg, w, h, 960, 520, 1.15);
    shafts(x, [140], 1.0);
    vignette(x, w, h, 0.55);
    x.drawImage(logoImg, 10, 20, 580, 326);
    king(x, 90, 380, 0.98);
    crownAt(x, crownGold, 18, 720, 160); crownAt(x, crownPurple, 430, 730, 150);
    x.drawImage(medKing, 430, 380, 130, 130); x.drawImage(medDragon, 20, 420, 120, 120);
    coins(x, [[160, 820, 0.9], [400, 830, 0.8]]);
    out.capsuleTall = c.toDataURL('image/png');
  }

  // square icon 512x512 (King Mike's medallion)
  { const c = canvas(512, 512), x = c.getContext('2d')!; x.drawImage(medKing, 0, 0, 512, 512); out.icon = c.toDataURL('image/png'); }
  return out;
};
(window as any).artReady = true;
