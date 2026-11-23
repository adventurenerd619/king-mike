import { wrap } from './svg';

/** Seeded random so the procedural stonework is identical every launch. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** Castle great hall: timber ceiling, stone walls, gothic windows, warm sunlight. */
export function backgroundSvg() {
  const W = 1920, H = 1080;
  const FLOOR_Y = 830;
  const rnd = seeded(42);
  const WOOD_OL = '#2e1a0c';
  const defs = `
    <linearGradient id="wallLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a10" stop-opacity="0.55"/><stop offset="0.35" stop-color="#2a1a10" stop-opacity="0"/><stop offset="1" stop-color="#1a0f08" stop-opacity="0.35"/></linearGradient>
    <radialGradient id="warm" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#ffc870" stop-opacity="0.38"/><stop offset="1" stop-color="#ffc870" stop-opacity="0"/></radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset="0.5" stop-color="#fff1c2"/><stop offset="1" stop-color="#bfe0f5"/></linearGradient>
    <linearGradient id="ceil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2012"/><stop offset="1" stop-color="#6a3c1e"/></linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98a4a"/><stop offset="1" stop-color="#8a5228"/></linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7350"/><stop offset="1" stop-color="#4a3020"/></linearGradient>
    <linearGradient id="pillar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6440"/><stop offset="0.45" stop-color="#c8945c"/><stop offset="1" stop-color="#6e4c2e"/></linearGradient>
    <radialGradient id="vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#140a04" stop-opacity="0.6"/></radialGradient>
    <radialGradient id="bloom" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffd27a" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
    <linearGradient id="pool" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0" stop-opacity="0.55"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0.1"/></linearGradient>`;

  // ---- irregular stone blocks for the back wall ----
  const stoneCols = ['#6e6656', '#77705e', '#655d50', '#7d735f', '#5f584b', '#726a5c', '#6a6455'];
  let stones = '';
  for (let y = 140, row = 0; y < FLOOR_Y; row++) {
    const h = 44 + Math.floor(rnd() * 10);
    let x = -((row * 37) % 90);
    while (x < W) {
      const w = 68 + Math.floor(rnd() * 70);
      stones += `<rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" rx="${8 + rnd() * 6}" fill="${stoneCols[Math.floor(rnd() * stoneCols.length)]}" stroke="#3a3026" stroke-width="3"/>`;
      if (rnd() < 0.25) stones += `<path d="M${x + 12},${y + 12} q${w * 0.3},-4 ${w * 0.55},2" stroke="#a89880" stroke-width="3" fill="none" opacity="0.5"/>`;
      x += w;
    }
    y += h;
  }

  // ---- gothic windows ----
  const gothicWindow = (cx: number) => {
    const w = 196, top = 200, bottom = 600, l = cx - w / 2, r = cx + w / 2, spring = top + 110;
    const arch = `M${l},${bottom} L${l},${spring} Q${l},${top + 10} ${cx},${top - 30} Q${r},${top + 10} ${r},${spring} L${r},${bottom} Z`;
    let bars = '';
    for (const f of [1 / 3, 2 / 3]) bars += `<path d="M${l + w * f},${top + 10} V${bottom}" stroke="#4a3e3a" stroke-width="7"/>`;
    for (let y = spring + 10; y < bottom; y += 62) bars += `<path d="M${l},${y} H${r}" stroke="#4a3e3a" stroke-width="7"/>`;
    bars += `<path d="M${l + w / 3},${spring + 10} Q${cx},${top + 40} ${l + (2 * w) / 3},${spring + 10}" stroke="#4a3e3a" stroke-width="6" fill="none"/>`;
    const mountains = `<path d="M${l},${bottom - 20} L${l + 40},${bottom - 120} L${l + 80},${bottom - 60} L${l + 130},${bottom - 170} L${r},${bottom - 70} L${r},${bottom} L${l},${bottom}Z" fill="#8fb8d8" opacity="0.55"/>`;
    return `
      <path d="${arch}" fill="#3a3026" transform="translate(${cx} ${(top + bottom) / 2}) scale(1.16 1.08) translate(${-cx} ${-(top + bottom) / 2})"/>
      <path d="${arch}" fill="#b49572" stroke="#3a3026" stroke-width="4" transform="translate(${cx} ${(top + bottom) / 2}) scale(1.12 1.06) translate(${-cx} ${-(top + bottom) / 2})"/>
      <path d="${arch}" fill="url(#glass)" stroke="#3a3026" stroke-width="5"/>
      ${mountains}${bars}
      <path d="${arch}" fill="none" stroke="#3a3026" stroke-width="5"/>
      <rect x="${l - 30}" y="${bottom}" width="${w + 60}" height="26" rx="6" fill="#b49572" stroke="#3a3026" stroke-width="4"/>`;
  };

  // ---- timber ceiling converging to a vanishing point ----
  const VP = { x: 960, y: 620 };
  const CEIL = 150;
  let ceiling = `<rect x="0" y="0" width="${W}" height="${CEIL}" fill="url(#ceil)"/>`;
  for (let x = -400; x <= W + 400; x += 110) {
    const t = CEIL / VP.y;
    const xb = x + (VP.x - x) * t;
    ceiling += `<path d="M${x},0 L${xb},${CEIL}" stroke="${WOOD_OL}" stroke-width="5"/>`;
  }
  for (const [y, h] of [[18, 22], [74, 18], [CEIL - 22, 26]] as const) {
    ceiling += `<rect x="-10" y="${y}" width="${W + 20}" height="${h}" fill="url(#wood)" stroke="${WOOD_OL}" stroke-width="4"/>`;
  }

  // ---- big wooden arched braces ----
  const arch = (d: string) => `
    <path d="${d}" stroke="${WOOD_OL}" stroke-width="58" fill="none" stroke-linecap="butt"/>
    <path d="${d}" stroke="#5e3018" stroke-width="46" fill="none"/>
    <path d="${d}" stroke="#7a4222" stroke-width="24" fill="none"/>
    <path d="${d}" stroke="#b8743e" stroke-width="5" fill="none" transform="translate(-9 -6)" opacity="0.75"/>`;
  const braces = arch(`M200,${FLOOR_Y} L200,520 Q200,150 700,${CEIL - 12}`) + arch(`M1720,${FLOOR_Y} L1720,520 Q1720,150 1220,${CEIL - 12}`);

  // ---- upper balcony beams (left/right) ----
  const balcony = (x: number, w: number) => `
    <rect x="${x}" y="430" width="${w}" height="44" fill="url(#wood)" stroke="${WOOD_OL}" stroke-width="5"/>
    <rect x="${x}" y="474" width="${w}" height="16" fill="#6a3c1e" stroke="${WOOD_OL}" stroke-width="4"/>`;

  // ---- foreground stone pillars ----
  const pillar = (x: number, w: number) => {
    let s = `<rect x="${x}" y="${CEIL}" width="${w}" height="${H - CEIL}" fill="url(#pillar)" stroke="${WOOD_OL}" stroke-width="5"/>`;
    for (let y = CEIL + 60; y < H; y += 64) s += `<path d="M${x},${y} H${x + w}" stroke="${WOOD_OL}" stroke-width="4" opacity="0.7"/>`;
    s += `<rect x="${x - 18}" y="${CEIL - 6}" width="${w + 36}" height="40" rx="6" fill="url(#wood)" stroke="${WOOD_OL}" stroke-width="5"/>`;
    s += `<rect x="${x - 14}" y="${FLOOR_Y + 70}" width="${w + 28}" height="34" rx="4" fill="#7a5a3a" stroke="${WOOD_OL}" stroke-width="5"/>`;
    return s;
  };

  // ---- floor with perspective tiles and sunlight pools ----
  let floor = `<rect x="0" y="${FLOOR_Y}" width="${W}" height="${H - FLOOR_Y}" fill="url(#floor)"/>`;
  for (let i = 0, y = FLOOR_Y; y < H; i++) { floor += `<path d="M0,${y} H${W}" stroke="#2e1e12" stroke-width="3" opacity="0.6"/>`; y += 22 + i * 14; }
  for (let x = -1600; x <= W + 1600; x += 120) {
    const x1 = VP.x + (x - VP.x) * ((H - VP.y) / (FLOOR_Y - VP.y));
    floor += `<path d="M${x},${FLOOR_Y} L${x1},${H}" stroke="#2e1e12" stroke-width="3" opacity="0.5"/>`;
  }
  for (const cx of [250, 960, 1670]) floor += `<path d="M${cx - 70},${FLOOR_Y} L${cx + 130},${FLOOR_Y} L${cx + 330},${H} L${cx - 170},${H}Z" fill="url(#pool)"/>`;

  return wrap(W, H, `
    <rect width="${W}" height="${H}" fill="#5a4636"/>
    ${stones}
    <rect x="0" y="0" width="${W}" height="${FLOOR_Y}" fill="url(#wallLight)"/>
    ${[250, 960, 1670].map((x) => `<ellipse cx="${x}" cy="420" rx="210" ry="300" fill="url(#bloom)"/>`).join('')}
    ${gothicWindow(250)}${gothicWindow(960)}${gothicWindow(1670)}
    <rect x="0" y="${FLOOR_Y - 18}" width="${W}" height="22" fill="#5e5244" stroke="#3a3026" stroke-width="4"/>
    ${floor}
    ${balcony(0, 230)}${balcony(1690, 230)}
    ${braces}
    ${ceiling}
    ${pillar(0, 96)}${pillar(1824, 96)}
    <rect width="${W}" height="${H}" fill="url(#warm)"/>
    <rect width="${W}" height="${H}" fill="url(#vig)"/>
  `, defs);
}

/** A soft diagonal beam of sunlight (drawn additively over the background). */
export function lightShaftSvg() {
  return wrap(420, 820, `
    <defs>
      <linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2c8" stop-opacity="0.75"/><stop offset="0.7" stop-color="#ffd98a" stop-opacity="0.25"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></linearGradient>
      <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.3" stop-color="#fff" stop-opacity="1"/><stop offset="0.7" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="m"><rect width="420" height="820" fill="url(#edge)"/></mask>
    </defs>
    <path d="M110,0 L290,0 L420,820 L0,820Z" fill="url(#sh)" mask="url(#m)"/>`);
}

