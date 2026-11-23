/**
 * Screen layouts. The game is designed on a fixed stage that is scaled to fit the window:
 *   landscape 1920x1080 (desktop, Steam Deck, phones held sideways)
 *   portrait  1080x1920 (phones held upright)
 * Everything that is positioned in stage coordinates reads it from here.
 */
import { CELL_W, CELL_H } from './scene/symbols';

export type Orientation = 'landscape' | 'portrait';
type Pt = { x: number; y: number };

export interface Layout {
  orientation: Orientation;
  w: number; h: number;
  /** centre for overlays (titles, celebrations) */
  cx: number; cy: number;
  /** top-left of the 5x3 reel window */
  reelX: number; reelY: number;
  /** expanded 5x6 grid: top-left and scale */
  six: { x: number; y: number; s: number };
  mascot: { x: number; y: number; s: number };
  /** background hall: scale and x offset (the art is 1920x1080) */
  bg: { s: number; x: number; y: number };
  /** where crown values fly to during collection (TREASURY card) */
  totalPos: Pt;
  meters: Record<'blue' | 'purple' | 'red', Pt>;
  /** x positions of the three Royal Court shields */
  courtX: number[];
  /** portrait: how far the upper UI is shifted down on tall phones */
  dy?: number;
}

const REELS_W = CELL_W * 5, ROWS3_H = CELL_H * 3, ROWS6_H = CELL_H * 6;

export const LANDSCAPE: Layout = {
  orientation: 'landscape', w: 1920, h: 1080, cx: 960, cy: 470,
  reelX: 500, reelY: 250,
  six: { s: 0.68, x: 960 - (REELS_W * 0.68) / 2, y: 140 },
  mascot: { x: 55, y: 392, s: 0.86 },
  bg: { s: 1, x: 0, y: 0 },
  totalPos: { x: 1690, y: 470 },
  meters: { blue: { x: 661, y: 163 }, purple: { x: 960, y: 163 }, red: { x: 1259, y: 163 } },
  courtX: [600, 960, 1320],
  dy: 0,
};

const P6 = 0.655;
export const PORTRAIT: Layout = {
  orientation: 'portrait', w: 1080, h: 1920, cx: 540, cy: 760,
  reelX: (1080 - REELS_W) / 2, reelY: 350,
  six: { s: P6, x: 540 - (REELS_W * P6) / 2, y: 300 },
  mascot: { x: 22, y: 1010, s: 0.78 },
  // cover the tall stage with the hall art, centred on the middle window
  bg: { s: 1920 / 1080, x: 540 - 960 * (1920 / 1080), y: 0 },
  totalPos: { x: 726, y: 1110 },
  meters: { blue: { x: 200, y: 266 }, purple: { x: 540, y: 266 }, red: { x: 880, y: 266 } },
  courtX: [215, 540, 865],
};
void ROWS3_H; void ROWS6_H;

/** The active layout (mutated in place so importers always see the current one). */
export const L: Layout = { ...LANDSCAPE };

/**
 * Activate a layout. Portrait stretches to the phone's shape (taller than 16:9 phones get a taller
 * stage): the control bar stays at the bottom and everything above shifts down by half the extra height.
 */
export function setLayout(o: Orientation, vw = 1080, vh = 1920) {
  if (o === 'landscape') { Object.assign(L, LANDSCAPE); return; }
  const h = Math.max(1920, Math.min(2400, Math.round((1080 * vh) / vw)));
  const dy = Math.round((h - 1920) / 2);
  const P = PORTRAIT;
  const s = h / 1080;
  Object.assign(L, {
    ...P, h, cy: P.cy + dy, reelY: P.reelY + dy,
    six: { ...P.six, y: P.six.y + dy },
    mascot: { ...P.mascot, y: P.mascot.y + dy },
    bg: { s, x: 540 - 960 * s, y: 0 },
    totalPos: { x: P.totalPos.x, y: P.totalPos.y + dy },
    meters: { blue: { x: 200, y: 266 + dy }, purple: { x: 540, y: 266 + dy }, red: { x: 880, y: 266 + dy } },
    dy,
  });
}

/** Which layout suits a viewport: portrait when it's clearly taller than wide. */
export function preferredOrientation(w: number, h: number): Orientation {
  return h > w * 1.1 ? 'portrait' : 'landscape';
}
