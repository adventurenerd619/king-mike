/**
 * All game art is authored here as code-generated SVG (original work), then
 * rasterized to Pixi textures at load time.
 *
 * Style: refined storybook-heraldic. Fine engraved linework, metallic relief,
 * and an earthy palette (slate, moss, walnut, stone, antique brass).
 */
export { backgroundSvg, lightShaftSvg } from './hall';

export const INK = '#2a2119';
export const OL = INK;

export const wrap = (w: number, h: number, body: string, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;

// ---------- palette ----------
export const PAL = {
  brass: ['#f1e2b4', '#cfae6c', '#9a7740', '#5e4622'],
  silver: ['#f2f3ef', '#c3c8c4', '#868e8a', '#4d5452'],
  bronze: ['#e8c49a', '#b8844f', '#7e522c', '#4a2f17'],
  copper: ['#f0c0a0', '#c07a54', '#86492c', '#4e2615'],
  slate: ['#5d7586', '#2a3a46'],
  moss: ['#6b7d4c', '#2e3a20'],
  umber: ['#7a5a3c', '#3a2818'],
  oxblood: ['#7e3a31', '#3a1713'],
  stone: ['#77756d', '#3e3c37'],
  heather: ['#7a6a88', '#3b3145'],
};

const metal = (id: string, m: string[], vertical = true) => `
  <linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0.25 : 1}" y2="${vertical ? 1 : 0.2}">
    <stop offset="0" stop-color="${m[0]}"/><stop offset="0.38" stop-color="${m[1]}"/>
    <stop offset="0.72" stop-color="${m[2]}"/><stop offset="1" stop-color="${m[3]}"/>
  </linearGradient>`;
const enamel = (id: string, c: string[]) => `
  <radialGradient id="${id}" cx="0.45" cy="0.38" r="0.7">
    <stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/>
  </radialGradient>`;

/** Embossed relief: drop shadow, rim light, metal face. `shape` must not set its own fill. */
const emboss = (shape: string, fill: string) => `
  <g transform="translate(2 3)" fill="#0d0905" opacity="0.5">${shape}</g>
  <g transform="translate(-1 -1)" fill="#fff8e6" opacity="0.45">${shape}</g>
  <g fill="${fill}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round">${shape}</g>`;

// ---------- medallion (high symbols) ----------
function medallion(rim: string[], field: string[]) {
  let beads = '';
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    beads += `<circle cx="${(100 + Math.cos(a) * 83).toFixed(1)}" cy="${(100 + Math.sin(a) * 83).toFixed(1)}" r="2.3" fill="${rim[1]}" stroke="${rim[3]}" stroke-width="0.8"/>`;
  }
  let rings = '';
  for (let r = 10; r < 74; r += 7) rings += `<circle cx="100" cy="100" r="${r}" fill="none" stroke="#fff" stroke-width="0.6" opacity="0.05"/>`;
  return {
    defs: metal('rim', rim) + enamel('field', field) + `
      <radialGradient id="shine" cx="0.35" cy="0.25" r="0.6"><stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    body: `
      <circle cx="100" cy="102" r="93" fill="#000" opacity="0.35"/>
      <circle cx="100" cy="100" r="92" fill="url(#rim)" stroke="${INK}" stroke-width="2"/>
      <circle cx="100" cy="100" r="88" fill="none" stroke="${rim[0]}" stroke-width="1" opacity="0.7"/>
      ${beads}
      <circle cx="100" cy="100" r="77" fill="none" stroke="${rim[3]}" stroke-width="2"/>
      <circle cx="100" cy="100" r="75" fill="url(#field)" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="100" cy="100" r="72" fill="none" stroke="#000" stroke-width="4" opacity="0.25"/>
      ${rings}`,
    shine: `<circle cx="100" cy="100" r="75" fill="url(#shine)"/>`,
  };
}

const engrave = (d: string, c = INK, w = 1.6, op = 0.75) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;

export function kingSymbol() {
  const m = medallion(PAL.brass, PAL.moss);
  const bust = `
    <path d="M78,68 L126,68 C130,74 130,80 129,84 C133,88 140,92 141,96 C138,99 134,99 132,100 C134,103 134,105 131,107 C134,112 132,122 128,132 C124,142 116,150 108,152 C104,150 100,146 98,144 L100,152 C116,156 132,160 142,170 L58,170 C62,158 72,152 84,150 L86,136 C74,128 68,112 68,96 C68,84 72,74 78,68 Z"/>
    <path d="M74,62 L77,34 L89,50 L102,27 L114,50 L127,34 L130,62 Z"/>
    <rect x="72" y="58" width="60" height="12" rx="2"/>`;
  return wrap(200, 200, m.body + emboss(bust, 'url(#mt)') + `
    ${['77,34', '102,27', '127,34'].map((p) => { const [x, y] = p.split(','); return `<circle cx="${x}" cy="${y}" r="3.4" fill="${PAL.brass[0]}" stroke="${INK}" stroke-width="1.2"/>`; }).join('')}
    <circle cx="102" cy="64" r="3" fill="#7a2a22" stroke="${INK}" stroke-width="1"/><circle cx="86" cy="64" r="2.2" fill="#3f5a6a"/><circle cx="118" cy="64" r="2.2" fill="#3f5a6a"/>
    ${engrave('M118,83 Q123,80 127,83')}
    ${engrave('M120,84.5 L124,84.5', INK, 2.2, 0.9)}
    ${engrave('M92,86 C86,84 84,94 90,98')}
    ${engrave('M80,74 C76,84 76,98 82,110 M88,74 C84,86 84,100 90,114')}
    ${engrave('M131,108 C126,110 120,110 116,108 M128,116 C122,124 116,134 110,144 M122,112 C118,122 112,132 104,140 M116,110 C112,120 106,128 100,134', INK, 1.3, 0.6)}
    ${engrave('M116,112 C122,106 128,106 132,108', INK, 1.6, 0.8)}
    ${engrave('M64,164 C80,158 120,158 136,166', '#f6e9c4', 2, 0.5)}
    ${m.shine}`,
  m.defs + metal('mt', PAL.brass));
}

export function queenSymbol() {
  const m = medallion(PAL.silver, PAL.slate);
  const bust = `
    <path d="M120,62 C104,56 84,58 76,70 C72,76 72,82 72,86 C68,90 62,94 61,97 C64,99 68,100 70,100 C67,103 68,106 70,107 C68,110 70,113 72,114 C76,120 84,122 90,121 L92,140 C84,150 70,158 62,170 L142,170 C142,150 138,132 132,118 C140,104 140,80 120,62 Z"/>
    <path d="M80,66 Q98,52 118,60 L117,48 L109,55 L100,40 L91,55 L83,50 Z"/>`;
  return wrap(200, 200, m.body + emboss(bust, 'url(#mt)') + `
    <circle cx="100" cy="40" r="3.4" fill="#d9c9e0" stroke="${INK}" stroke-width="1.2"/>
    <ellipse cx="100" cy="54" rx="3" ry="4" fill="#4a6a80" stroke="${INK}" stroke-width="1"/>
    ${engrave('M75,84 Q79,81 83,84')}
    ${engrave('M76,85.5 L80,85.5', INK, 2.2, 0.9)}
    ${engrave('M70,104 Q73,105 74,103', INK, 1.4)}
    ${engrave('M104,64 C122,72 132,92 128,116 M98,66 C112,78 118,96 116,118 M112,70 C128,86 136,104 134,128', INK, 1.3, 0.6)}
    ${engrave('M92,122 C102,128 116,128 126,124', INK, 1.2, 0.5)}
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${92 + i * 5}" cy="${142 + Math.sin(i / 6 * Math.PI) * 6}" r="2" fill="#f2efe6" stroke="${INK}" stroke-width="0.8"/>`).join('')}
    ${m.shine}`,
  m.defs + metal('mt', PAL.silver));
}

export function knightSymbol(charge = false) {
  const m = medallion(PAL.silver, charge ? ['#a5503c', '#4a1a12'] : PAL.oxblood);
  const helm = `
    <path d="M62,152 L62,82 Q62,42 100,40 Q138,42 138,82 L138,152 Q100,164 62,152 Z"/>`;
  const plume = `<path d="M100,42 C112,24 140,18 160,30 C146,30 134,36 126,46 C140,42 150,46 156,54 C140,50 124,52 110,58 Z"/>`;
  return wrap(200, 200, m.body + emboss(plume, 'url(#pl)') + emboss(helm, 'url(#mt)') + `
    <path d="M70,88 H96 V99 H70 Z M104,88 H130 V99 H104 Z" fill="#14110d" stroke="${INK}" stroke-width="1.2"/>
    <path d="M96,84 H104 V150 H96 Z" fill="url(#mt)" stroke="${INK}" stroke-width="1.2"/>
    ${engrave('M100,42 L100,84', INK, 1.4, 0.6)}
    ${engrave('M64,80 Q100,70 136,80', PAL.silver[0], 2, 0.8)}
    ${engrave('M64,106 Q100,98 136,106', INK, 1.4, 0.6)}
    ${[0, 1, 2, 3, 4].map((i) => `<circle cx="${80 + (i % 3) * 6}" cy="${116 + Math.floor(i / 3) * 8}" r="1.8" fill="#14110d"/><circle cx="${120 - (i % 3) * 6}" cy="${116 + Math.floor(i / 3) * 8}" r="1.8" fill="#14110d"/>`).join('')}
    ${[[70, 70], [130, 70], [70, 144], [130, 144]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${PAL.brass[1]}" stroke="${INK}" stroke-width="0.8"/>`).join('')}
    ${engrave('M112,40 C126,30 140,28 152,30 M118,48 C130,42 142,42 150,48', '#3a1713', 1.2, 0.6)}
    ${m.shine}`,
  m.defs + metal('mt', PAL.silver) + metal('pl', ['#d9a08a', '#a5503c', '#6e2a20', '#3a1210']));
}

export function dragonSymbol() {
  const m = medallion(PAL.bronze, PAL.moss);
  const head = `
    <path d="M112,78 C128,60 150,50 176,52 C154,60 138,72 126,90 Z"/>
    <path d="M102,74 C108,56 122,42 142,36 C128,50 118,62 112,80 Z"/>
    <path d="M128,94 L144,90 L136,102 L152,102 L140,114 L156,118 L142,128 L156,136 L142,142 L154,152 L144,160 Z"/>
    <path d="M150,162 C146,128 138,106 128,92 C120,80 108,72 94,72 C80,72 64,78 46,84 C42,86 41,91 45,94 L94,98 C104,98 112,104 116,112 C120,126 124,142 124,162 Z"/>
    <path d="M52,110 C64,104 80,104 96,106 C108,108 114,116 118,128 C108,126 96,124 84,122 C70,120 58,118 52,110 Z"/>
    <path d="M116,108 L128,104 L122,114 L132,114 L122,122 Z"/>`;
  let teeth = '';
  for (let i = 0; i < 6; i++) teeth += `<path d="M${52 + i * 7},${94.5 + i * 0.5} l3,6 l3,-6Z" fill="#efe6d2" stroke="${INK}" stroke-width="0.8"/>`;
  for (let i = 0; i < 5; i++) teeth += `<path d="M${58 + i * 7},${106 - i * 0.2} l3,-5 l3,5Z" fill="#efe6d2" stroke="${INK}" stroke-width="0.8"/>`;
  return wrap(200, 200, m.body + `<path d="M48,96 C60,100 80,102 96,104 L96,108 C80,106 62,106 50,108Z" fill="#1a0e08"/>` + emboss(head, 'url(#mt)') + teeth + `
    <path d="M86,82 Q93,77 100,82 Q93,86 86,82 Z" fill="#c9b04a" stroke="${INK}" stroke-width="1.2"/>
    <path d="M93,79 L93,85" stroke="${INK}" stroke-width="1.8"/>
    ${engrave('M80,78 Q92,70 106,76', INK, 2, 0.85)}
    ${engrave('M50,87 q3,-2 6,0', INK, 1.6, 0.9)}
    ${engrave('M60,78 Q74,74 86,74 M112,96 C116,110 118,126 116,142 M106,110 C110,122 110,136 108,150', INK, 1.2, 0.5)}
    ${engrave('M110,102 q4,3 8,0 M110,114 q4,3 8,0 M110,126 q4,3 8,0 M110,138 q4,3 8,0 M110,150 q4,3 8,0', INK, 1, 0.45)}
    ${m.shine}`,
  m.defs + metal('mt', PAL.bronze));
}

export function jesterSymbol() {
  const m = medallion(PAL.copper, PAL.umber);
  const cap = `
    <path d="M70,92 C58,68 38,60 26,78 C40,74 54,82 62,102 Z"/>
    <path d="M88,84 C86,58 98,40 118,36 C106,50 102,64 106,84 Z"/>
    <path d="M130,92 C142,68 162,60 174,78 C160,74 146,82 138,102 Z"/>
    <path d="M64,96 Q100,78 136,96 L136,108 Q100,92 64,108 Z"/>`;
  const mask = `<path d="M70,112 Q70,100 100,100 Q130,100 130,112 Q132,146 100,158 Q68,146 70,112 Z"/>`;
  return wrap(200, 200, m.body + emboss(mask, 'url(#fc)') + emboss(cap, 'url(#mt)') + `
    ${[[26, 80], [118, 38], [174, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="url(#bell)" stroke="${INK}" stroke-width="1.2"/><path d="M${x - 2},${y + 2} h4" stroke="${INK}" stroke-width="1"/>`).join('')}
    <path d="M78,118 Q86,112 94,118 Q86,123 78,118 Z M106,118 Q114,112 122,118 Q114,123 106,118 Z" fill="#14110d"/>
    ${engrave('M84,138 Q100,148 116,138', INK, 1.8, 0.85)}
    <path d="M118,128 l4,5 l-4,5 l-4,-5 Z" fill="#7e3a31" stroke="${INK}" stroke-width="0.8"/>
    ${engrave('M66,102 Q100,88 134,102', PAL.copper[0], 1.4, 0.7)}
    ${engrave('M74,74 C80,86 82,92 80,98 M120,48 C110,60 108,72 108,84 M156,74 C148,82 144,90 142,98', INK, 1.1, 0.45)}
    ${m.shine}`,
  m.defs + metal('mt', PAL.copper) + metal('fc', ['#f4ecdc', '#d9cbb0', '#a8977a', '#6e5f48']) + metal('bell', PAL.brass));
}

/** Low symbols: engraved serif letter in a muted metal tone. */
export function letterSymbol(label: string, a: string, b: string) {
  const defs = `
    <linearGradient id="lf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="0.55" stop-color="${b}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <clipPath id="top"><rect x="0" y="0" width="200" height="92"/></clipPath>`;
  const two = label.length > 1;
  const fs = two ? 124 : 148;
  const y = two ? 146 : 152;
  const t = (extra: string) => `<text x="100" y="${y}" text-anchor="middle" font-family="'Palatino Linotype', 'Book Antiqua', Georgia, serif" font-weight="bold" font-size="${fs}" letter-spacing="${two ? -10 : 0}" ${extra}>${label}</text>`;
  return wrap(200, 200, `
    <g transform="translate(3 5)" opacity="0.55">${t('fill="#0d0905"')}</g>
    ${t(`fill="url(#lf)" stroke="${INK}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"`)}
    <g transform="translate(-1.2 -1.2)" clip-path="url(#top)" opacity="0.35">${t('fill="none" stroke="#fff6e0" stroke-width="1.4"')}</g>
    <g clip-path="url(#top)" opacity="0.18">${t('fill="#ffffff"')}</g>
  `, defs);
}

export function wildSymbol() {
  const defs = metal('wg', PAL.brass) + enamel('wbg', ['#3e5260', '#1c262e']) + `
    <linearGradient id="rib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a4034"/><stop offset="1" stop-color="#4a1a14"/></linearGradient>
    <radialGradient id="orb" cx="0.35" cy="0.3" r="0.7"><stop offset="0" stop-color="#e8a08a"/><stop offset="0.5" stop-color="#8e2a22"/><stop offset="1" stop-color="#3a0e0a"/></radialGradient>
    <radialGradient id="halo" cx="0.5" cy="0.45" r="0.5"><stop offset="0" stop-color="#f1d79a" stop-opacity="0.55"/><stop offset="1" stop-color="#f1d79a" stop-opacity="0"/></radialGradient>`;
  let ticks = '';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ticks += `<path d="M${100 + Math.cos(a) * 66},${96 + Math.sin(a) * 66} L${100 + Math.cos(a) * 72},${96 + Math.sin(a) * 72}" stroke="${PAL.brass[1]}" stroke-width="1.4" opacity="0.6"/>`;
  }
  return wrap(200, 200, `
    <circle cx="100" cy="98" r="88" fill="#000" opacity="0.35"/>
    <circle cx="100" cy="96" r="86" fill="url(#wg)" stroke="${INK}" stroke-width="2"/>
    <circle cx="100" cy="96" r="78" fill="url(#wbg)" stroke="${INK}" stroke-width="1.5"/>
    ${ticks}
    <circle cx="100" cy="90" r="60" fill="url(#halo)"/>
    <g transform="rotate(35 100 100)">
      <rect x="95" y="64" width="10" height="112" rx="4" fill="url(#wg)" stroke="${INK}" stroke-width="1.6"/>
      <path d="M95,92 h10 M95,120 h10 M95,148 h10" stroke="${INK}" stroke-width="1.2"/>
      <rect x="88" y="160" width="24" height="9" rx="3" fill="url(#wg)" stroke="${INK}" stroke-width="1.6"/>
      <path d="M84,70 Q100,56 116,70 L110,76 Q100,68 90,76 Z" fill="url(#wg)" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="100" cy="46" r="17" fill="url(#orb)" stroke="${INK}" stroke-width="1.8"/>
      <path d="M100,46 m-17,0 a17,17 0 0,0 34,0" fill="none" stroke="${PAL.brass[1]}" stroke-width="2.4"/>
      <path d="M100,29 V12 M93,18 H107" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
      <path d="M100,29 V12 M93,18 H107" stroke="${PAL.brass[1]}" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="94" cy="40" rx="4" ry="2.5" fill="#fff" opacity="0.5"/>
    </g>
    <path d="M22,150 L42,142 L42,174 L22,180 L30,164Z M178,150 L158,142 L158,174 L178,180 L170,164Z" fill="#4a1a14" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M38,138 Q100,152 162,138 L162,170 Q100,184 38,170Z" fill="url(#rib)" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M42,144 Q100,157 158,144" stroke="${PAL.brass[1]}" stroke-width="1" fill="none" opacity="0.7"/>
    <text x="100" y="168" text-anchor="middle" font-family="'Palatino Linotype', Georgia, serif" font-weight="bold" font-size="27" letter-spacing="5" fill="${PAL.brass[0]}" stroke="${INK}" stroke-width="2" paint-order="stroke">WILD</text>
  `, defs);
}

// ---------- crowns ----------
export const CROWN_COLORS: Record<string, string[]> = {
  gold: PAL.brass,
  blue: ['#d2dfe6', '#7d9db2', '#466477', '#22333f'],
  purple: ['#ddd2e4', '#998aaa', '#5e4e70', '#33283f'],
  red: ['#ecc4b2', '#b46a52', '#7a3526', '#43170f'],
};
const GEM = { garnet: '#7a2a22', sapphire: '#33546a', emerald: '#3f5e3a' };

function crownShape(x: number, y: number, w: number, h: number, fill: string, light: string, dark: string) {
  const b = y + h, m = y + h * 0.45;
  const p = (f: number) => (x + w * f).toFixed(1);
  const peaks: [number, number][] = [[0.02, m], [0.3, y + h * 0.06], [0.5, y - h * 0.1], [0.7, y + h * 0.06], [0.98, m]];
  return `
  <path d="M${p(0)},${b} L${p(0.02)},${m} L${p(0.17)},${y + h * 0.6} L${p(0.3)},${y + h * 0.06} L${p(0.41)},${y + h * 0.55}
    L${p(0.5)},${y - h * 0.1} L${p(0.59)},${y + h * 0.55} L${p(0.7)},${y + h * 0.06} L${p(0.83)},${y + h * 0.6}
    L${p(0.98)},${m} L${p(1)},${b} Z" fill="${fill}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M${p(0.06)},${b - h * 0.24} L${p(0.06)},${m + 4} M${p(0.3)},${y + h * 0.14} L${p(0.36)},${y + h * 0.5}" stroke="${light}" stroke-width="1.5" opacity="0.7"/>
  <rect x="${p(-0.02)}" y="${b - h * 0.22}" width="${w * 1.04}" height="${h * 0.26}" rx="2" fill="${fill}" stroke="${INK}" stroke-width="2"/>
  <path d="M${p(0)},${b - h * 0.19} H${p(1)}" stroke="${light}" stroke-width="1" opacity="0.6"/>
  <path d="M${p(0)},${b - h * 0.0} H${p(1)}" stroke="${dark}" stroke-width="1"/>
  ${peaks.map(([f, py]) => `<circle cx="${p(f)}" cy="${py}" r="${(h * 0.07).toFixed(1)}" fill="${light}" stroke="${INK}" stroke-width="1.3"/>`).join('')}
  <path d="M${p(0.5)},${b - h * 0.17} l${h * 0.09},${h * 0.08} l${-h * 0.09},${h * 0.08} l${-h * 0.09},${-h * 0.08} Z" fill="${GEM.garnet}" stroke="${INK}" stroke-width="1.2"/>
  <ellipse cx="${p(0.23)}" cy="${b - h * 0.09}" rx="${h * 0.065}" ry="${h * 0.06}" fill="${GEM.sapphire}" stroke="${INK}" stroke-width="1.1"/>
  <ellipse cx="${p(0.77)}" cy="${b - h * 0.09}" rx="${h * 0.065}" ry="${h * 0.06}" fill="${GEM.emerald}" stroke="${INK}" stroke-width="1.1"/>`;
}

/**
 * Boost emblem on colored Crowns so they can be told apart by shape, not just color:
 * blue = castle tower (Castle Expansion), purple = scroll (Royal Decree), red = sword (Knight's Charge).
 */
function crownEmblem(color: string, c: string[]) {
  const icon: Record<string, string> = {
    blue: `<path d="M-9,10 V-3 H-11 V-10 H-6.5 V-6 H-2.2 V-10 H2.2 V-6 H6.5 V-10 H11 V-3 H9 V10 Z" fill="#efe6d2" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M-3,10 V4 Q0,0 3,4 V10Z" fill="${INK}"/>`,
    purple: `<rect x="-8" y="-7" width="16" height="14" fill="#efe6d2" stroke="${INK}" stroke-width="1.2"/><rect x="-11" y="-11" width="22" height="5" rx="2.5" fill="#b8955a" stroke="${INK}" stroke-width="1.1"/><rect x="-11" y="6" width="22" height="5" rx="2.5" fill="#b8955a" stroke="${INK}" stroke-width="1.1"/><path d="M-5,-2.5 H5 M-5,1.5 H3" stroke="${INK}" stroke-width="1.2"/>`,
    red: `<path d="M0,-13 L3,-9 L3,5 L-3,5 L-3,-9 Z" fill="#efe6d2" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><rect x="-9" y="4" width="18" height="4" rx="1.5" fill="#b8955a" stroke="${INK}" stroke-width="1.1"/><rect x="-2" y="8" width="4" height="6" fill="#5a3a22" stroke="${INK}" stroke-width="1"/>`,
  };
  if (!icon[color]) return '';
  return `<g transform="translate(100 88)">
    <circle r="17" fill="#000" opacity="0.3" transform="translate(1 2)"/>
    <circle r="17" fill="${c[3]}" stroke="${INK}" stroke-width="1.6"/>
    <circle r="14.5" fill="none" stroke="${PAL.brass[1]}" stroke-width="1.8"/>
    ${icon[color]}
  </g>`;
}

export function crownSymbol(color: string) {
  const c = CROWN_COLORS[color];
  const defs = metal('cg', c) + `
    <radialGradient id="cglow" cx="0.5" cy="0.45" r="0.5"><stop offset="0" stop-color="${c[1]}" stop-opacity="0.45"/><stop offset="1" stop-color="${c[1]}" stop-opacity="0"/></radialGradient>
    <linearGradient id="plq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a1c"/><stop offset="1" stop-color="#1c140c"/></linearGradient>`;
  return wrap(200, 200, `
    <circle cx="100" cy="92" r="92" fill="url(#cglow)"/>
    <ellipse cx="100" cy="134" rx="66" ry="8" fill="#000" opacity="0.35"/>
    ${crownShape(34, 42, 132, 88, 'url(#cg)', c[0], c[3])}
    ${crownEmblem(color, c)}
    <path d="M28,150 Q100,140 172,150 L176,188 Q100,178 24,188Z" fill="url(#plq)" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M32,154 Q100,144 168,154" stroke="${PAL.brass[1]}" stroke-width="1.2" fill="none" opacity="0.8"/>
    <path d="M30,183 Q100,173 170,183" stroke="${PAL.brass[2]}" stroke-width="1" fill="none" opacity="0.6"/>
  `, defs);
}

export function coinSvg() {
  return wrap(64, 64, `
    <circle cx="32" cy="32" r="28" fill="url(#cg2)" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="32" cy="32" r="22" fill="none" stroke="${PAL.brass[2]}" stroke-width="1.4"/>
    <path d="M21,39 L22,27 L27,32 L32,23 L37,32 L42,27 L43,39Z" fill="${PAL.brass[1]}" stroke="${PAL.brass[3]}" stroke-width="1.2" stroke-linejoin="round"/>
    <ellipse cx="24" cy="20" rx="6" ry="3" fill="#fff" opacity="0.45" transform="rotate(-30 24 20)"/>
  `, metal('cg2', PAL.brass));
}

export function sparkleSvg(color = '#f6e7c0') {
  return wrap(64, 64, `
    <radialGradient id="sp" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="${color}" stop-opacity="0.85"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>
    <circle cx="32" cy="32" r="30" fill="url(#sp)"/>
    <path d="M32,6 Q34,30 58,32 Q34,34 32,58 Q30,34 6,32 Q30,30 32,6Z" fill="#fff" opacity="0.9"/>`);
}

export function glowSvg() {
  return wrap(128, 128, `
    <radialGradient id="gl" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity="1"/><stop offset="0.4" stop-color="#ffffff" stop-opacity="0.45"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
    <circle cx="64" cy="64" r="64" fill="url(#gl)"/>`);
}

// ---------- hall props ----------
export function bannerSvg(color: string, emblem: string) {
  return wrap(120, 260, `
    <defs>${metal('bb', PAL.brass)}<linearGradient id="cl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.35"/><stop offset="0.3" stop-color="#000" stop-opacity="0"/><stop offset="0.7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/></linearGradient></defs>
    <rect x="2" y="2" width="116" height="10" rx="4" fill="url(#bb)" stroke="${INK}" stroke-width="1.6"/>
    <path d="M10,11 H110 V234 L60,208 L10,234Z" fill="${color}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M10,11 H110 V234 L60,208 L10,234Z" fill="url(#cl)"/>
    <path d="M18,11 V222 M102,11 V222" stroke="${PAL.brass[1]}" stroke-width="2"/>
    <path d="M22,11 V220 M98,11 V220" stroke="${PAL.brass[2]}" stroke-width="0.8"/>
    <g transform="translate(60 100)">${emblem}</g>`);
}
export const EMBLEM_CROWN = `<path d="M-28,16 L-30,-10 L-15,2 L0,-22 L15,2 L30,-10 L28,16Z" fill="${PAL.brass[1]}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M-28,10 H28" stroke="${PAL.brass[3]}" stroke-width="1.2"/>`;
export const EMBLEM_LION = `<circle r="25" fill="none" stroke="${PAL.brass[1]}" stroke-width="2.5"/><circle r="20" fill="none" stroke="${PAL.brass[2]}" stroke-width="1"/><text y="11" text-anchor="middle" font-family="'Palatino Linotype', Georgia, serif" font-weight="bold" font-size="30" fill="${PAL.brass[1]}">M</text>`;

export function torchSvg() {
  return wrap(80, 200, `
    <defs>${metal('ir', ['#8a8780', '#5a5751', '#3a3833', '#1e1d1a'])}</defs>
    <path d="M30,92 L50,92 L45,186 L35,186Z" fill="#4a3220" stroke="${INK}" stroke-width="1.6"/>
    <path d="M36,100 L38,180 M44,100 L42,180" stroke="#2e1f13" stroke-width="1" opacity="0.6"/>
    <path d="M20,80 L60,80 L54,98 L26,98 Z" fill="url(#ir)" stroke="${INK}" stroke-width="1.6"/>
    <path d="M24,86 H56" stroke="#a5a29a" stroke-width="1" opacity="0.6"/>
    <rect x="34" y="140" width="12" height="10" fill="url(#ir)" stroke="${INK}" stroke-width="1.2"/>`);
}
export function flameSvg() {
  return wrap(80, 110, `
    <path d="M40,4 Q68,46 61,74 Q56,104 40,106 Q24,104 19,74 Q12,46 40,4Z" fill="#d9772e" opacity="0.95"/>
    <path d="M40,30 Q57,60 53,80 Q50,100 40,100 Q30,100 27,80 Q23,60 40,30Z" fill="#efb04e"/>
    <path d="M40,60 Q47,76 45,88 Q44,98 40,98 Q36,98 35,88 Q33,76 40,60Z" fill="#fbecc0"/>`);
}

// ---------- reel frame: walnut with brass inlay ----------
export function frameSvg(w: number, h: number) {
  const defs = metal('br', PAL.brass) + `
    <linearGradient id="wal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4a30"/><stop offset="0.5" stop-color="#4a3220"/><stop offset="1" stop-color="#2e1f13"/></linearGradient>
    <linearGradient id="fin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f2a2c"/><stop offset="1" stop-color="#12191a"/></linearGradient>
    <radialGradient id="ros" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="${PAL.brass[0]}"/><stop offset="0.6" stop-color="${PAL.brass[1]}"/><stop offset="1" stop-color="${PAL.brass[3]}"/></radialGradient>`;
  const pad = 26;
  let grain = '';
  for (let i = 0; i < 6; i++) grain += `<path d="M10,${8 + i * 3} Q${w / 2},${4 + i * 3 + (i % 2) * 4} ${w - 10},${8 + i * 3}" stroke="#2e1f13" stroke-width="0.8" fill="none" opacity="0.35"/>`;
  const rosette = (x: number, y: number) => `
    <circle cx="${x}" cy="${y}" r="15" fill="url(#ros)" stroke="${INK}" stroke-width="1.6"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * Math.PI * 2; return `<circle cx="${(x + Math.cos(a) * 9).toFixed(1)}" cy="${(y + Math.sin(a) * 9).toFixed(1)}" r="2.6" fill="${PAL.brass[2]}"/>`; }).join('')}
    <circle cx="${x}" cy="${y}" r="4" fill="${PAL.brass[0]}" stroke="${INK}" stroke-width="1"/>`;
  return wrap(w, h, `
    <rect x="6" y="8" width="${w - 12}" height="${h - 12}" rx="20" fill="#000" opacity="0.4"/>
    <rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="20" fill="url(#wal)" stroke="${INK}" stroke-width="2.5"/>
    ${grain}
    <rect x="12" y="12" width="${w - 24}" height="${h - 24}" rx="15" fill="none" stroke="url(#br)" stroke-width="3"/>
    <rect x="${pad - 4}" y="${pad - 4}" width="${w - (pad - 4) * 2}" height="${h - (pad - 4) * 2}" rx="12" fill="url(#br)" stroke="${INK}" stroke-width="1.5"/>
    <rect x="${pad}" y="${pad}" width="${w - pad * 2}" height="${h - pad * 2}" rx="9" fill="url(#fin)" stroke="${INK}" stroke-width="2"/>
    <rect x="${pad + 3}" y="${pad + 3}" width="${w - pad * 2 - 6}" height="${h - pad * 2 - 6}" rx="7" fill="none" stroke="#000" stroke-width="6" opacity="0.35"/>
    ${rosette(26, 26)}${rosette(w - 26, 26)}${rosette(26, h - 26)}${rosette(w - 26, h - 26)}
  `, defs);
}

// ---------- Royal Court shields & scroll ----------
const SHIELD = 'M22,16 H178 V100 Q178,178 100,210 Q22,178 22,100Z';
const SHIELD_IN = 'M34,28 H166 V100 Q166,168 100,196 Q34,168 34,100Z';
export function courtShieldBack() {
  return wrap(200, 220, `
    <path d="${SHIELD}" fill="url(#sb)" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="${SHIELD_IN}" fill="none" stroke="url(#br)" stroke-width="4"/>
    <g transform="translate(100 96)">${EMBLEM_CROWN}</g>
    <text x="100" y="158" text-anchor="middle" font-family="'Palatino Linotype', Georgia, serif" font-weight="bold" font-size="36" fill="${PAL.brass[1]}" stroke="${INK}" stroke-width="1.5" paint-order="stroke">?</text>`,
  metal('br', PAL.brass) + `<linearGradient id="sb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4030"/><stop offset="1" stop-color="#2e1f13"/></linearGradient>`);
}
export function courtShieldFront(kind: 'castle' | 'decree' | 'knight', active: boolean) {
  const col = active ? ({ castle: ['#6f8ea4', '#2f4352'], decree: ['#8e7ca0', '#43364f'], knight: ['#a8604a', '#4a1d14'] } as const)[kind] : ['#77756d', '#3e3c37'];
  const icon = {
    castle: `<path d="M-40,40 V-8 H-30 V-22 H-18 V-8 H-6 V-22 H6 V-8 H18 V-22 H30 V-8 H40 V40Z" fill="#d9d1bf" stroke="${INK}" stroke-width="1.8"/><path d="M-10,40 V18 Q0,6 10,18 V40Z" fill="#3a2818" stroke="${INK}" stroke-width="1.5"/><path d="M-30,6 h8 M22,6 h8 M-30,22 h8 M22,22 h8" stroke="#8a826e" stroke-width="1.4"/>`,
    decree: `<rect x="-32" y="-28" width="64" height="58" fill="#ecdfc0" stroke="${INK}" stroke-width="1.8"/><rect x="-40" y="-36" width="80" height="12" rx="6" fill="#8a6440" stroke="${INK}" stroke-width="1.6"/><rect x="-40" y="24" width="80" height="12" rx="6" fill="#8a6440" stroke="${INK}" stroke-width="1.6"/><path d="M-20,-12 H20 M-20,-2 H20 M-20,8 H8" stroke="#6e5a3a" stroke-width="1.6"/><circle cx="16" cy="16" r="6" fill="#7e3a31" stroke="${INK}" stroke-width="1"/>`,
    knight: `<g transform="rotate(-35)"><rect x="-4" y="-46" width="8" height="68" fill="#d6dad6" stroke="${INK}" stroke-width="1.5"/><rect x="-20" y="22" width="40" height="7" rx="2" fill="${PAL.brass[1]}" stroke="${INK}" stroke-width="1.5"/><rect x="-4" y="29" width="8" height="15" fill="#4a3220" stroke="${INK}" stroke-width="1.2"/></g><g transform="rotate(35)"><rect x="-4" y="-46" width="8" height="68" fill="#d6dad6" stroke="${INK}" stroke-width="1.5"/><rect x="-20" y="22" width="40" height="7" rx="2" fill="${PAL.brass[1]}" stroke="${INK}" stroke-width="1.5"/><rect x="-4" y="29" width="8" height="15" fill="#4a3220" stroke="${INK}" stroke-width="1.2"/></g>`,
  }[kind];
  return wrap(200, 220, `
    <path d="${SHIELD}" fill="url(#sf)" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="${SHIELD_IN}" fill="none" stroke="${active ? 'url(#br)' : '#9a978e'}" stroke-width="4"/>
    <g transform="translate(100 96)" opacity="${active ? 1 : 0.4}">${icon}</g>
    ${active ? '' : `<path d="M62,62 L138,148 M138,62 L62,148" stroke="#1e1d1a" stroke-width="6" stroke-linecap="round" opacity="0.5"/>`}`,
  metal('br', PAL.brass) + `<linearGradient id="sf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col[0]}"/><stop offset="1" stop-color="${col[1]}"/></linearGradient>`);
}
export function scrollSvg() {
  return wrap(520, 300, `
    <defs><linearGradient id="pa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1e6c8"/><stop offset="1" stop-color="#dcc89c"/></linearGradient>
    <linearGradient id="rl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2818"/><stop offset="0.5" stop-color="#7a5a3c"/><stop offset="1" stop-color="#3a2818"/></linearGradient></defs>
    <rect x="50" y="40" width="420" height="220" fill="url(#pa)" stroke="${INK}" stroke-width="2"/>
    <path d="M70,66 H450 M70,234 H450" stroke="#a08458" stroke-width="1.5"/>
    <path d="M70,72 H450 M70,228 H450" stroke="#a08458" stroke-width="0.8"/>
    <rect x="24" y="22" width="36" height="256" rx="18" fill="url(#rl)" stroke="${INK}" stroke-width="2"/>
    <rect x="460" y="22" width="36" height="256" rx="18" fill="url(#rl)" stroke="${INK}" stroke-width="2"/>
    <circle cx="410" cy="244" r="20" fill="#7e3a31" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="410" cy="244" r="13" fill="none" stroke="#5a221b" stroke-width="1.5"/>
    <path d="M402,262 l-6,22 l14,-8 l14,8 l-6,-22" fill="#7e3a31" stroke="${INK}" stroke-width="1.5"/>`);
}
export function wallSvg(w: number, h: number) {
  let s = '';
  const cols = ['#77756d', '#6e6b63', '#807d74', '#6a675f'];
  let k = 0;
  for (let y = 0; y < h; y += 44) {
    const off = (y / 44) % 2 ? 0 : 48;
    for (let x = -off; x < w; x += 96) s += `<rect x="${x + 2}" y="${y + 2}" width="92" height="40" rx="4" fill="${cols[k++ % cols.length]}" stroke="#34322d" stroke-width="2"/>`;
  }
  return wrap(w, h, `<rect width="${w}" height="${h}" fill="#4a4842"/>${s}<rect width="${w}" height="10" fill="${PAL.brass[2]}" stroke="${INK}" stroke-width="1.5"/>`);
}

// ---------- King Mike (parts share a 400x520 canvas; rig pivots unchanged) ----------
const MW = 400, MH = 520;
const mascot = (body: string, defs = '') => wrap(MW, MH, body, defs);
const SKIN = ['#e3b495', '#c48b6c', '#9a6448'];
const skinDefs = `
  <radialGradient id="skin" cx="0.42" cy="0.38" r="0.7"><stop offset="0" stop-color="${SKIN[0]}"/><stop offset="0.75" stop-color="${SKIN[1]}"/><stop offset="1" stop-color="${SKIN[2]}"/></radialGradient>`;

export function mascotThrone() {
  return mascot(`
    <path d="M64,476 L64,130 Q64,46 200,28 Q336,46 336,130 L336,476Z" fill="url(#oak)" stroke="${INK}" stroke-width="2.5"/>
    <path d="M78,470 L78,134 Q80,62 200,44 Q320,62 322,134 L322,470Z" fill="none" stroke="url(#br)" stroke-width="3"/>
    <path d="M96,456 L96,140 Q98,80 200,66 Q302,80 304,140 L304,456Z" fill="url(#vel)" stroke="${INK}" stroke-width="2"/>
    ${[0, 1, 2, 3].map((i) => `<path d="M${120 + i * 54},90 V450" stroke="#1e2c36" stroke-width="2" opacity="0.5"/>`).join('')}
    ${[120, 174, 228, 282].flatMap((x) => [150, 260, 370].map((y) => `<circle cx="${x}" cy="${y}" r="3" fill="${PAL.brass[1]}" stroke="${INK}" stroke-width="0.8"/>`)).join('')}
    <path d="M200,18 L212,40 L200,52 L188,40 Z" fill="url(#br)" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="64" cy="132" r="16" fill="url(#br)" stroke="${INK}" stroke-width="1.8"/><circle cx="336" cy="132" r="16" fill="url(#br)" stroke="${INK}" stroke-width="1.8"/>
    <rect x="26" y="384" width="348" height="118" rx="10" fill="url(#oak)" stroke="${INK}" stroke-width="2.5"/>
    <rect x="36" y="392" width="328" height="10" rx="3" fill="url(#br)" stroke="${INK}" stroke-width="1.2"/>
    <rect x="46" y="406" width="308" height="34" rx="8" fill="url(#vel)" stroke="${INK}" stroke-width="1.8"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${50 + i * 56},452 v40" stroke="#2e1f13" stroke-width="1.5" opacity="0.6"/>`).join('')}`,
  metal('br', PAL.brass) + `
    <linearGradient id="oak" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2818"/><stop offset="0.5" stop-color="#6a4a30"/><stop offset="1" stop-color="#3a2818"/></linearGradient>
    <linearGradient id="vel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f5868"/><stop offset="1" stop-color="#1e2c36"/></linearGradient>`);
}

export function mascotBody(feast = false) {
  const robe = feast ? ['#a07a3c', '#5e4420'] : ['#5a6e45', '#2e3a20'];
  const cape = feast ? ['#6e2f29', '#3a1713'] : ['#3f5868', '#1e2c36'];
  return mascot(`
    <path d="M96,506 Q84,360 132,290 Q200,262 268,290 Q316,360 304,506Z" fill="url(#cape)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M128,500 Q120,380 146,300 Q200,284 254,300 Q280,380 272,500Z" fill="url(#robe)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M150,330 Q148,420 156,498 M250,330 Q252,420 244,498 M176,320 Q174,420 178,498 M224,320 Q226,420 222,498" stroke="#1e2614" stroke-width="1.2" fill="none" opacity="0.45"/>
    <path d="M196,300 H204 V500 H196 Z" fill="url(#br)" stroke="${INK}" stroke-width="1" opacity="0.9"/>
    <path d="M122,292 Q200,330 278,292 L272,318 Q200,352 128,318Z" fill="url(#erm)" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    ${[146, 172, 200, 228, 254].map((x, i) => `<path d="M${x},${312 + (i % 2) * 6} l2,7 l2,-7Z" fill="#1e1a16"/>`).join('')}
    <rect x="134" y="410" width="132" height="16" rx="3" fill="#3a2818" stroke="${INK}" stroke-width="1.6"/>
    <rect x="186" y="404" width="28" height="28" rx="3" fill="none" stroke="url(#br)" stroke-width="4"/>
    <path d="M200,404 V432" stroke="${PAL.brass[2]}" stroke-width="2"/>
    <path d="M200,346 l10,10 l-10,10 l-10,-10Z" fill="url(#br)" stroke="${INK}" stroke-width="1.2"/>
    <path d="M140,500 Q138,508 170,510 Q180,500 176,496Z M260,500 Q262,508 230,510 Q220,500 224,496Z" fill="#2e1f13" stroke="${INK}" stroke-width="1.5"/>
    ${feast ? `<path d="M156,326 Q200,350 244,326 L236,360 Q200,378 164,360Z" fill="#ece2cc" stroke="${INK}" stroke-width="1.5"/><path d="M168,338 h64 M172,348 h56" stroke="${PAL.brass[2]}" stroke-width="1.4"/>` : ''}
  `, metal('br', PAL.brass) + `
    <linearGradient id="robe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${robe[0]}"/><stop offset="1" stop-color="${robe[1]}"/></linearGradient>
    <linearGradient id="cape" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${cape[1]}"/><stop offset="0.5" stop-color="${cape[0]}"/><stop offset="1" stop-color="${cape[1]}"/></linearGradient>
    <linearGradient id="erm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ede0"/><stop offset="1" stop-color="#cfc6b2"/></linearGradient>`);
}

export function mascotArm(side: 'L' | 'R', feast = false) {
  const sx = side === 'L' ? 1 : -1;
  const t = side === 'L' ? '' : `transform="translate(${MW} 0) scale(-1 1)"`;
  const sleeve = feast ? ['#a07a3c', '#5e4420'] : ['#5a6e45', '#2e3a20'];
  return mascot(`<g ${t}>
    <path d="M134,288 Q86,316 80,388 L112,396 Q118,346 152,316Z" fill="url(#sl)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M108,312 Q94,340 92,380" stroke="#1e2614" stroke-width="1.2" fill="none" opacity="0.5"/>
    <path d="M74,382 Q94,372 116,390 L112,404 Q94,394 78,400Z" fill="url(#erm)" stroke="${INK}" stroke-width="1.6"/>
    <path d="M78,402 Q74,420 84,432 Q96,440 106,430 Q112,418 108,402 Z" fill="url(#skin)" stroke="${INK}" stroke-width="1.6"/>
    <path d="M84,428 q4,4 8,2 M90,432 q4,3 8,0" stroke="${SKIN[2]}" stroke-width="1.2" fill="none"/>
    <path d="M106,408 Q114,416 108,424" fill="url(#skin)" stroke="${INK}" stroke-width="1.4"/>
    ${feast && side === 'R' ? `<g transform="translate(94 404) rotate(${-15 * sx})">
      <path d="M-16,-46 L16,-46 Q14,-20 4,-14 L3,6 L12,12 L-12,12 L-3,6 L-4,-14 Q-14,-20 -16,-46Z" fill="url(#gob)" stroke="${INK}" stroke-width="1.6"/>
      <ellipse cx="0" cy="-46" rx="16" ry="4" fill="#5a1a14" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="0" cy="-30" r="3" fill="#7a2a22"/></g>` : ''}
  </g>`, skinDefs + metal('gob', PAL.brass) + `
    <linearGradient id="sl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${sleeve[0]}"/><stop offset="1" stop-color="${sleeve[1]}"/></linearGradient>
    <linearGradient id="erm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ede0"/><stop offset="1" stop-color="#cfc6b2"/></linearGradient>`);
}

export function mascotHead() {
  return mascot(`
    <path d="M138,184 Q126,182 126,198 Q128,214 142,214Z M262,184 Q274,182 274,198 Q272,214 258,214Z" fill="url(#skin)" stroke="${INK}" stroke-width="1.6"/>
    <path d="M200,108 C238,108 262,138 262,184 C262,222 244,258 200,266 C156,258 138,222 138,184 C138,138 162,108 200,108 Z" fill="url(#skin)" stroke="${INK}" stroke-width="2"/>
    <ellipse cx="168" cy="210" rx="14" ry="9" fill="#b85a4a" opacity="0.18"/><ellipse cx="232" cy="210" rx="14" ry="9" fill="#b85a4a" opacity="0.18"/>
    <path d="M146,140 Q170,122 200,124 Q230,122 254,140" stroke="${SKIN[2]}" stroke-width="1.2" fill="none" opacity="0.5"/>
    <path d="M140,150 Q138,124 160,112 M260,150 Q262,124 240,112" stroke="#6e6a62" stroke-width="10" fill="none" stroke-linecap="round"/>
    <path d="M140,150 Q138,124 160,112 M260,150 Q262,124 240,112" stroke="#8e8a80" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  skinDefs);
}

export function mascotBeard() {
  return mascot(`
    <path d="M140,196 Q138,262 168,296 Q188,322 200,330 Q212,322 232,296 Q262,262 260,196 Q252,240 230,256 Q214,262 200,258 Q186,262 170,256 Q148,240 140,196Z" fill="url(#bd)" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    ${['M156,236 Q162,270 180,300', 'M170,252 Q176,282 192,314', 'M200,256 Q200,290 200,322', 'M230,252 Q224,282 208,314', 'M244,236 Q238,270 220,300', 'M148,214 Q150,240 160,262', 'M252,214 Q250,240 240,262'].map((d) => `<path d="${d}" stroke="#4a4640" stroke-width="1.3" fill="none" opacity="0.6"/>`).join('')}
    <path d="M200,226 Q182,216 162,224 Q150,230 144,240 Q160,238 172,236 Q190,234 200,230 Q210,234 228,236 Q240,238 256,240 Q250,230 238,224 Q218,216 200,226Z" fill="url(#bd)" stroke="${INK}" stroke-width="1.6"/>
    <path d="M196,226 Q180,224 160,232 M204,226 Q220,224 240,232" stroke="#4a4640" stroke-width="1" fill="none" opacity="0.6"/>
    <path d="M192,170 Q188,196 184,206 Q190,216 200,216 Q210,216 216,206 Q212,196 208,170" fill="url(#skin)" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M186,208 Q192,212 196,208 M204,208 Q208,212 214,208" stroke="${SKIN[2]}" stroke-width="1.4" fill="none"/>
    <path d="M202,180 Q206,194 208,202" stroke="#f0c8ae" stroke-width="2" fill="none" opacity="0.6"/>`,
  skinDefs + `<linearGradient id="bd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a49e92"/><stop offset="1" stop-color="#6e6a62"/></linearGradient>`);
}

export function mascotEyes(kind: 'open' | 'wink' | 'closed' | 'wide' | 'happy') {
  const brow = (dy = 0, tilt = 0) => `
    <path d="M154,${158 + dy + tilt} Q170,${148 + dy} 188,${154 + dy}" stroke="#6e6a62" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M212,${154 + dy} Q230,${148 + dy} 246,${158 + dy + tilt}" stroke="#6e6a62" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M156,${157 + dy + tilt} Q170,${149 + dy} 186,${154 + dy}" stroke="#a49e92" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M214,${154 + dy} Q230,${149 + dy} 244,${157 + dy + tilt}" stroke="#a49e92" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  const open = (x: number, s = 1) => `
    <path d="M${x - 13 * s},176 Q${x},${166 - 4 * s} ${x + 13 * s},176 Q${x},${184 + 3 * (s - 1) * 4} ${x - 13 * s},176Z" fill="#efe7d6" stroke="${INK}" stroke-width="1.4"/>
    <circle cx="${x + 1}" cy="176" r="${5.6 * s}" fill="#5a6a4a" stroke="#2a2119" stroke-width="0.8"/>
    <circle cx="${x + 1}" cy="176" r="${2.6 * s}" fill="#14110d"/>
    <circle cx="${x + 3}" cy="174" r="1.4" fill="#fff" opacity="0.9"/>
    <path d="M${x - 14 * s},175 Q${x},${164 - 4 * s} ${x + 14 * s},175" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  const shut = (x: number) => `<path d="M${x - 13},176 Q${x},182 ${x + 13},176" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M${x - 10},180 Q${x},184 ${x + 10},180" stroke="${SKIN[2]}" stroke-width="1" fill="none"/>`;
  const happy = (x: number) => `<path d="M${x - 13},178 Q${x},168 ${x + 13},178" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M${x - 10},184 Q${x},180 ${x + 10},184" stroke="${SKIN[2]}" stroke-width="1" fill="none"/>`;
  let body = '';
  if (kind === 'open') body = brow() + open(171) + open(229);
  if (kind === 'wink') body = brow(0, 0) + open(171) + happy(229);
  if (kind === 'closed') body = brow(4, 2) + shut(171) + shut(229);
  if (kind === 'happy') body = brow(-3) + happy(171) + happy(229);
  if (kind === 'wide') body = brow(-10, -2) + open(171, 1.2) + open(229, 1.2);
  return mascot(body);
}

export function mascotMouth(kind: 'smile' | 'laugh' | 'gasp' | 'sleep') {
  let body = '';
  if (kind === 'smile') body = `<path d="M182,236 Q200,250 218,236 Q200,244 182,236Z" fill="#5a2620" stroke="${INK}" stroke-width="1.4"/>`;
  if (kind === 'laugh') body = `<path d="M178,232 Q200,262 222,232 Z" fill="#3a1410" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M182,234 H218 L215,240 H185Z" fill="#ece4d4"/><path d="M190,250 Q200,256 210,250 Q200,246 190,250Z" fill="#9a4a40"/>`;
  if (kind === 'gasp') body = `<ellipse cx="200" cy="244" rx="10" ry="14" fill="#3a1410" stroke="${INK}" stroke-width="1.6"/>`;
  if (kind === 'sleep') body = `<path d="M188,240 Q200,244 212,240" stroke="#5a2620" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  return mascot(body);
}

export function mascotCrown(feast = false) {
  return mascot(`
    <ellipse cx="200" cy="124" rx="66" ry="10" fill="#000" opacity="0.25"/>
    ${crownShape(136, 56, 128, 66, 'url(#kg)', PAL.brass[0], PAL.brass[3])}
    <path d="M132,118 Q200,106 268,118" stroke="#f3ede0" stroke-width="6" fill="none"/>
    <path d="M132,118 Q200,106 268,118" stroke="${INK}" stroke-width="1" fill="none" stroke-dasharray="2 10"/>
    ${feast ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<ellipse cx="${146 + i * 15}" cy="${112 - Math.sin(i / 7 * Math.PI) * 6}" rx="7" ry="3.5" fill="#5a6e45" stroke="${INK}" stroke-width="1" transform="rotate(${-30 + (i % 2) * 60} ${146 + i * 15} ${112 - Math.sin(i / 7 * Math.PI) * 6})"/>`).join('') : ''}`,
  metal('kg', PAL.brass));
}
export const MASCOT_SIZE = { w: MW, h: MH };
