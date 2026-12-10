/* =====================================================================
   A SECOND CHANCE — Visual Novel Engine
   Vanilla JS. Semua aset (sprite, background, musik, sfx) punya fallback
   prosedural; letakkan file asli di folder assets/ untuk menggantinya.
   ===================================================================== */
(() => {
'use strict';

/* ============================== UTIL ============================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let UID = 0;
const f1 = n => (+n).toFixed(1);

/* ============================ SETTINGS ============================ */
const DEF = { speed: 6, bgm: 0.6, sfx: 0.7, auto: 3, size: 100, mute: false };
const cfg = Object.assign({}, DEF, LS.get('asc_cfg', {}));
const saveCfg = () => LS.set('asc_cfg', cfg);

/* ============================ ASSET PROBE ========================= */
/* Letakkan PNG transparan di assets/characters/<karakter>_<ekspresi>.png
   dan background di assets/backgrounds/<id>.png|jpg|webp — otomatis dipakai. */
const BG_IDS = ['title', 'rain', 'meadow', 'cottage', 'bedroom', 'village', 'forest', 'porch', 'ruins', 'guild', 'bakery', 'festival', 'dream', 'rift', 'capital', 'library', 'camp', 'cave', 'gate', 'limbo', 'dawn'];
const EXPRS = ['neutral', 'smile', 'happy', 'sad', 'surprised', 'worried', 'angry'];
const CHAR_EXPR = {
  gyro: ['neutral', 'sad', 'surprised', 'smile'],
  ara: ['happy', 'smile', 'surprised', 'worried', 'angry', 'neutral'],
  shiro: ['neutral', 'happy', 'surprised'],
  selene: ['neutral', 'surprised', 'smile'],
  observer: ['neutral'],
  shade: ['neutral'],
  wisp: ['neutral'],
  wolf: ['neutral'],
  golem: ['neutral']
};
const FILES = { bg: {}, ch: {}, music: new Set() };
function probeImg(url) {
  return new Promise(res => {
    const im = new Image(); let done = false;
    const fin = ok => { if (!done) { done = true; res(ok ? url : null); } };
    im.onload = () => fin(true); im.onerror = () => fin(false);
    setTimeout(() => fin(false), 2500);
    im.src = url;
  });
}
async function probeAll() {
  const jobs = [];
  BG_IDS.forEach(id => jobs.push((async () => {
    for (const ext of ['png', 'jpg', 'webp']) { const u = await probeImg(`assets/backgrounds/${id}.${ext}`); if (u) { FILES.bg[id] = u; return; } }
  })()));
  Object.keys(CHAR_EXPR).forEach(who => EXPRS.forEach(ex => jobs.push((async () => {
    const u = await probeImg(`assets/characters/${who}_${ex}.png`); if (u) FILES.ch[`${who}_${ex}`] = u;
  })())));
  ['menu', 'emotional', 'rain', 'cottage', 'village', 'funny', 'wonder', 'mystery', 'battle', 'travel', 'sad', 'hope'].forEach(id => jobs.push((async () => {
    try { const r = await fetch(`assets/music/${id}.mp3`, { method: 'HEAD' }); if (r.ok) FILES.music.add(id); } catch (e) {}
  })()));
  await Promise.all(jobs);
}

/* ======================== PROCEDURAL SPRITES ====================== */
const INK = '#2a1f3d';
const EX = {
  neutral:  { eye: 'open',  brow: [0, 0],    mouth: 'flat' },
  smile:    { eye: 'open',  brow: [0, -2],   mouth: 'smile', blush: .5 },
  happy:    { eye: 'happy', brow: [-3, -4],  mouth: 'grin',  blush: .8 },
  sad:      { eye: 'half',  brow: [5, -7],   mouth: 'frown', tear: 1 },
  surprised:{ eye: 'wide',  brow: [-9, -11], mouth: 'o' },
  worried:  { eye: 'open',  brow: [4, -7],   mouth: 'wavy',  sweat: 1 },
  angry:    { eye: 'half',  brow: [-5, 6],   mouth: 'pout',  blush: .4 }
};
function eyeSVG(cx, cy, kind, gid) {
  if (kind === 'happy') return `<path d="M${cx - 16} ${cy + 7} Q${cx} ${cy - 15} ${cx + 16} ${cy + 7}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
  const w = kind === 'wide' ? 1.15 : 1, h = kind === 'wide' ? 1.2 : kind === 'half' ? .78 : 1, oy = cy + (kind === 'half' ? 3 : 0);
  return `<ellipse cx="${cx}" cy="${oy}" rx="${f1(15 * w)}" ry="${f1(19 * h)}" fill="#fff"/>
<ellipse cx="${cx}" cy="${f1(oy + 2)}" rx="${f1(11.5 * w)}" ry="${f1(16.5 * h)}" fill="url(#${gid})"/>
<ellipse cx="${cx}" cy="${f1(oy + 3)}" rx="${f1(5.5 * w)}" ry="${f1(9 * h)}" fill="#1a1230"/>
<circle cx="${f1(cx - 4.5 * w)}" cy="${f1(oy - 5 * h)}" r="${f1(4.2 * w)}" fill="#fff"/><circle cx="${f1(cx + 5 * w)}" cy="${f1(oy + 8 * h)}" r="${f1(2 * w)}" fill="#fff" opacity=".8"/>
<path d="M${f1(cx - 17 * w)} ${f1(oy - 3 * h)} Q${cx} ${f1(oy - 27 * h)} ${f1(cx + 17 * w)} ${f1(oy - 3 * h)}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
}
function browSVG(cx, by, side, br, col) {
  const ox = cx + side * 21, ix = cx - side * 19, oy = by + br[0], iy = by + br[1];
  return `<path d="M${ox} ${oy} Q${(ox + ix) / 2} ${(oy + iy) / 2 - 4} ${ix} ${iy}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round"/>`;
}
function mouthSVG(k, x, y) {
  const c = '#a8484f', st = `fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"`;
  switch (k) {
    case 'smile': return `<path d="M${x - 14} ${y} Q${x} ${y + 13} ${x + 14} ${y}" ${st}/>`;
    case 'grin': return `<path d="M${x - 18} ${y - 3} Q${x} ${y + 4} ${x + 18} ${y - 3} Q${x} ${y + 28} ${x - 18} ${y - 3}Z" fill="#8c2a3c" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/><path d="M${x - 9} ${y + 11} Q${x} ${y + 6} ${x + 9} ${y + 11} Q${x} ${y + 18} ${x - 9} ${y + 11}Z" fill="#ff8fa0"/>`;
    case 'frown': return `<path d="M${x - 11} ${y + 6} Q${x} ${y - 5} ${x + 11} ${y + 6}" ${st}/>`;
    case 'o': return `<ellipse cx="${x}" cy="${y + 4}" rx="7" ry="9" fill="#8c2a3c" stroke="${c}" stroke-width="2.5"/>`;
    case 'wavy': return `<path d="M${x - 13} ${y + 2} Q${x - 6.5} ${y - 5} ${x} ${y + 2} T${x + 13} ${y + 2}" ${st}/>`;
    case 'pout': return `<path d="M${x - 12} ${y + 5} Q${x} ${y - 4} ${x + 12} ${y + 5}" ${st}/>`;
    default: return `<path d="M${x - 9} ${y + 1} L${x + 9} ${y + 1}" ${st}/>`;
  }
}
function faceSVG(o) {
  const e = EX[o.expr] || EX.neutral; let s = '';
  if (e.blush) s += `<ellipse cx="${o.cx - o.sep - 10}" cy="${o.ey + 32}" rx="15" ry="8" fill="#ff8aa0" opacity="${f1(e.blush * .55)}"/><ellipse cx="${o.cx + o.sep + 10}" cy="${o.ey + 32}" rx="15" ry="8" fill="#ff8aa0" opacity="${f1(e.blush * .55)}"/>`;
  s += eyeSVG(o.cx - o.sep, o.ey, e.eye, o.gid) + eyeSVG(o.cx + o.sep, o.ey, e.eye, o.gid);
  s += browSVG(o.cx - o.sep, o.ey - 36, -1, e.brow, o.brow) + browSVG(o.cx + o.sep, o.ey - 36, 1, e.brow, o.brow);
  s += `<path d="M${o.cx - 3} ${o.ey + 26} Q${o.cx} ${o.ey + 30} ${o.cx + 3} ${o.ey + 26}" fill="none" stroke="#e5ae98" stroke-width="2.4" stroke-linecap="round"/>`;
  s += mouthSVG(e.mouth, o.cx, o.my);
  if (e.tear) s += `<path d="M${o.cx - o.sep - 8} ${o.ey + 22} q-7 14 0 20 q7 -6 0 -20z" fill="#9fd4ff" opacity=".85"/>`;
  if (e.sweat) s += `<path d="M${o.cx + o.sep + 36} ${o.ey - 46} q-9 16 0 24 q9 -8 0 -24z" fill="#a9dcff" stroke="#6bb4e8" stroke-width="1.5"/>`;
  return s;
}
const SKIN = '#ffe3d2', SKIN2 = '#f3c3ab';

function araSVG(expr) {
  const u = 'a' + (UID++);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800">
<defs>
<linearGradient id="${u}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f8ff"/><stop offset="1" stop-color="#a9b6dc"/></linearGradient>
<linearGradient id="${u}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcebfc"/><stop offset="1" stop-color="#8fb2e2"/></linearGradient>
<radialGradient id="${u}i" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#e6ceff"/><stop offset=".6" stop-color="#9a68e8"/><stop offset="1" stop-color="#5b2fb5"/></radialGradient>
<radialGradient id="${u}o" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff6c8"/><stop offset="1" stop-color="#f0b84a"/></radialGradient>
</defs>
<g>
<rect x="338" y="160" width="9" height="650" rx="4" fill="#7a5233"/>
<circle cx="342" cy="140" r="34" fill="#ffe9a8" opacity=".3"/>
<path d="M322 150 Q342 196 362 150" fill="none" stroke="#c9922b" stroke-width="5" stroke-linecap="round"/>
<circle cx="342" cy="138" r="17" fill="url(#${u}o)" stroke="#c9922b" stroke-width="4"/>
</g>
<path d="M122 205 C108 110 150 68 200 68 C250 68 292 110 278 205 C302 330 294 520 274 650 Q200 696 126 650 C106 520 98 330 122 205Z" fill="url(#${u}h)"/>
<path d="M150 300 C148 400 150 520 160 620 M250 300 C252 400 250 520 240 620" fill="none" stroke="#fff" stroke-width="3" opacity=".5"/>
<path d="M128 345 Q200 316 272 345 L298 520 L326 800 L74 800 L102 520Z" fill="url(#${u}r)"/>
<path d="M150 560 L140 800 M200 560 L200 800 M250 560 L260 800" stroke="#7c9fd4" stroke-width="2" opacity=".5"/>
<path d="M168 322 L200 404 L232 322Z" fill="#fff"/>
<path d="M162 322 L200 412 L238 322" fill="none" stroke="#e0b45a" stroke-width="4" stroke-linejoin="round"/>
<path d="M200 396 L174 382 L178 416Z M200 396 L226 382 L222 416Z" fill="#9b7cff"/><circle cx="200" cy="396" r="8" fill="#c7b2ff" stroke="#7a56d6" stroke-width="2"/>
<rect x="106" y="520" width="188" height="20" rx="6" fill="#b2813e"/><rect x="106" y="526" width="188" height="3" fill="#e8c27a" opacity=".7"/>
<circle cx="200" cy="530" r="12" fill="#9b7cff" stroke="#e0b45a" stroke-width="3"/>
<path d="M140 640 l5 12 l12 5 l-12 5 l-5 12 l-5 -12 l-12 -5 l12 -5z M262 700 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z" fill="#e8c27a" opacity=".85"/>
<path d="M130 348 Q92 392 90 530 Q88 590 112 606 L158 598 Q162 470 172 404Z" fill="#c9dcf6" stroke="#9bb9e6" stroke-width="2"/>
<path d="M270 348 Q308 392 310 530 Q312 590 288 606 L242 598 Q238 470 228 404Z" fill="#c9dcf6" stroke="#9bb9e6" stroke-width="2"/>
<rect x="96" y="580" width="62" height="16" rx="8" fill="#fff" transform="rotate(-8 127 588)"/><rect x="242" y="580" width="62" height="16" rx="8" fill="#fff" transform="rotate(8 273 588)"/>
<circle cx="122" cy="622" r="17" fill="${SKIN}"/><circle cx="278" cy="622" r="17" fill="${SKIN}"/>
<path d="M184 280 L184 336 Q200 350 216 336 L216 280Z" fill="${SKIN2}"/>
<ellipse cx="136" cy="224" rx="9" ry="14" fill="${SKIN}"/><ellipse cx="264" cy="224" rx="9" ry="14" fill="${SKIN}"/>
<ellipse cx="200" cy="214" rx="64" ry="74" fill="${SKIN}"/>
${faceSVG({ cx: 200, ey: 232, sep: 33, my: 270, gid: u + 'i', expr, brow: '#7f8ab3' })}
<path d="M134 214 C126 128 168 90 204 92 C248 94 278 134 266 214 C258 176 240 150 214 146 C206 168 186 178 168 172 C152 178 142 196 134 214Z" fill="url(#${u}h)" stroke="#9aa8d0" stroke-width="1.5"/>
<path d="M170 106 C160 130 156 150 160 168 M204 98 C196 120 196 138 202 154 M236 108 C246 128 250 146 248 166" fill="none" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>
<path d="M136 200 C120 270 124 350 138 424 C154 362 158 290 152 214Z" fill="url(#${u}h)" stroke="#9aa8d0" stroke-width="1.5"/>
<path d="M264 200 C280 270 276 350 262 424 C246 362 242 290 248 214Z" fill="url(#${u}h)" stroke="#9aa8d0" stroke-width="1.5"/>
<path d="M204 94 C196 66 214 54 226 62 C212 68 210 82 216 98Z" fill="url(#${u}h)" stroke="#9aa8d0" stroke-width="1.5"/>
<path d="M138 424 l-16 -14 l4 24z M138 424 l16 -14 l-4 24z" fill="#e8c27a"/><circle cx="138" cy="424" r="6" fill="#f0b84a"/>
</svg>`;
}

function gyroSVG(expr) {
  const u = 'g' + (UID++);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800">
<defs>
<linearGradient id="${u}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a87445"/><stop offset="1" stop-color="#6b4526"/></linearGradient>
<linearGradient id="${u}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2540"/><stop offset="1" stop-color="#0d0b18"/></linearGradient>
<radialGradient id="${u}i" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#8c97b8"/><stop offset=".6" stop-color="#3a4262"/><stop offset="1" stop-color="#171a2c"/></radialGradient>
</defs>
<path d="M136 196 C128 112 166 78 206 78 C252 78 278 114 266 196 L254 236 L148 236Z" fill="url(#${u}k)"/>
<path d="M126 350 Q200 322 274 350 L296 520 L322 800 L78 800 L104 520Z" fill="url(#${u}t)"/>
<path d="M170 328 L200 396 L230 328 Q200 316 170 328Z" fill="#efe3cf"/>
<path d="M166 326 L200 404 L234 326" fill="none" stroke="#4a2f18" stroke-width="5" stroke-linejoin="round"/>
<path d="M120 352 L290 560" stroke="#3b2414" stroke-width="16" stroke-linecap="round"/><rect x="236" y="488" width="26" height="22" rx="4" fill="#caa05a" transform="rotate(38 249 499)"/>
<rect x="104" y="522" width="192" height="24" rx="6" fill="#2c1b0e"/><rect x="186" y="518" width="28" height="32" rx="5" fill="#d8b068" stroke="#7a5a28" stroke-width="3"/>
<path d="M150 640 L142 800 M250 640 L258 800" stroke="#5a3a20" stroke-width="2" opacity=".6"/>
<path d="M128 352 Q92 396 90 536 Q88 596 114 610 L160 602 Q164 470 174 408Z" fill="#8a5a33" stroke="#5a3a20" stroke-width="2"/>
<path d="M272 352 Q308 396 310 536 Q312 596 286 610 L240 602 Q236 470 226 408Z" fill="#8a5a33" stroke="#5a3a20" stroke-width="2"/>
<rect x="94" y="560" width="68" height="44" rx="10" fill="#3b2414" transform="rotate(-6 128 582)"/><rect x="238" y="560" width="68" height="44" rx="10" fill="#3b2414" transform="rotate(6 272 582)"/>
<circle cx="126" cy="626" r="17" fill="${SKIN}"/><circle cx="274" cy="626" r="17" fill="${SKIN}"/>
<path d="M184 282 L184 338 Q200 352 216 338 L216 282Z" fill="${SKIN2}"/>
<path d="M140 204 C140 152 166 142 200 142 C234 142 260 152 260 204 C260 252 232 294 200 294 C168 294 140 252 140 204Z" fill="${SKIN}"/>
${faceSVG({ cx: 200, ey: 232, sep: 30, my: 268, gid: u + 'i', expr, brow: '#1a1522' })}
<path d="M130 210 C122 120 160 76 206 76 C254 76 284 120 270 210 L262 176 L252 214 L240 164 L224 200 L206 152 L188 200 L170 164 L158 206 L146 176Z" fill="url(#${u}k)"/>
<path d="M150 112 L132 66 L174 98Z M200 82 L214 34 L234 86Z M246 96 L280 60 L270 114Z M134 160 L104 178 L138 194Z M268 150 L298 160 L270 186Z" fill="#14111f"/>
<path d="M172 100 C166 122 168 140 176 156 M214 88 C210 108 214 128 224 144" fill="none" stroke="#5a5480" stroke-width="3" opacity=".7" stroke-linecap="round"/>
<path d="M176 168 L168 214 L186 176Z" fill="#14111f"/>
</svg>`;
}

function shiroSVG(expr) {
  const u = 's' + (UID++); const ex = expr === 'happy' ? 'happy' : expr === 'surprised' ? 'wide' : 'open';
  const eyes = ex === 'happy'
    ? `<path d="M104 108 Q116 94 128 108 M172 108 Q184 94 196 108" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
    : (() => { const r = ex === 'wide' ? 17 : 14; return [116, 184].map(x => `<ellipse cx="${x}" cy="108" rx="${r}" ry="${r + 2}" fill="#fff"/><ellipse cx="${x}" cy="110" rx="${r - 3}" ry="${r}" fill="url(#${u}e)"/><ellipse cx="${x}" cy="111" rx="${ex === 'wide' ? 4 : 6}" ry="${ex === 'wide' ? 6 : 9}" fill="#12203a"/><circle cx="${x - 4}" cy="102" r="4.5" fill="#fff"/>`).join(''); })();
  const mouth = ex === 'happy' ? `<path d="M138 132 Q150 148 162 132 Z" fill="#c4505a"/>` : ex === 'wide' ? `<ellipse cx="150" cy="138" rx="5" ry="7" fill="#c4505a"/>` : `<path d="M140 130 Q145 138 150 132 Q155 138 160 130" fill="none" stroke="#c9707a" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 280">
<defs><radialGradient id="${u}e" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#b9e4ff"/><stop offset="1" stop-color="#4a8fd8"/></radialGradient>
<linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfe6f6"/></linearGradient></defs>
<path d="M225 205 C285 190 292 120 262 98 C282 130 258 170 214 180Z" fill="url(#${u}b)" stroke="#cfd7ee" stroke-width="3"/>
<ellipse cx="150" cy="205" rx="82" ry="64" fill="url(#${u}b)" stroke="#cfd7ee" stroke-width="3"/>
<ellipse cx="108" cy="258" rx="26" ry="16" fill="#fff" stroke="#cfd7ee" stroke-width="3"/><ellipse cx="192" cy="258" rx="26" ry="16" fill="#fff" stroke="#cfd7ee" stroke-width="3"/>
<path d="M82 74 L70 22 L124 56Z" fill="#fff" stroke="#cfd7ee" stroke-width="3" stroke-linejoin="round"/><path d="M86 66 L80 38 L110 58Z" fill="#ffc4d4"/>
<path d="M218 74 L230 22 L176 56Z" fill="#fff" stroke="#cfd7ee" stroke-width="3" stroke-linejoin="round"/><path d="M214 66 L220 38 L190 58Z" fill="#ffc4d4"/>
<path d="M78 112 C70 60 110 44 150 44 C190 44 230 60 222 112 C236 124 224 150 206 146 L198 160 L180 150 L164 164 L150 152 L136 164 L120 150 L102 160 L94 146 C76 150 64 124 78 112Z" fill="url(#${u}b)" stroke="#cfd7ee" stroke-width="3" stroke-linejoin="round"/>
${eyes}
<ellipse cx="96" cy="130" rx="12" ry="7" fill="#ffb3c6" opacity=".7"/><ellipse cx="204" cy="130" rx="12" ry="7" fill="#ffb3c6" opacity=".7"/>
<path d="M144 120 L156 120 L150 128Z" fill="#ff9fb5"/>${mouth}
<path d="M60 124 L98 128 M60 138 L98 134 M240 124 L202 128 M240 138 L202 134" stroke="#c4cbe0" stroke-width="2" stroke-linecap="round"/>
<path d="M112 168 Q150 186 188 168" fill="none" stroke="#d63a56" stroke-width="9" stroke-linecap="round"/><circle cx="150" cy="184" r="9" fill="#f6c453" stroke="#c9922b" stroke-width="2.5"/>
</svg>`;
}

function seleneSVG(expr) {
  const u = 'l' + (UID++);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800">
<defs>
<linearGradient id="${u}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6fc"/><stop offset="1" stop-color="#b4bdd8"/></linearGradient>
<linearGradient id="${u}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4a6e"/><stop offset="1" stop-color="#1c2540"/></linearGradient>
<radialGradient id="${u}i" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#f0fbff"/><stop offset=".6" stop-color="#9fd0f2"/><stop offset="1" stop-color="#5a8fc8"/></radialGradient>
</defs>
<path d="M126 200 C112 120 150 76 200 76 C250 76 288 120 274 200 C292 300 286 470 262 560 L138 560 C114 470 108 300 126 200Z" fill="url(#${u}h)"/>
<path d="M128 348 Q200 320 272 348 L296 520 L320 800 L80 800 L104 520Z" fill="url(#${u}c)"/>
<path d="M166 326 L200 400 L234 326" fill="none" stroke="#c9d4f2" stroke-width="5" stroke-linejoin="round"/>
<rect x="104" y="520" width="192" height="22" rx="6" fill="#2a1d15"/><rect x="190" y="516" width="22" height="30" rx="4" fill="#cfd8f0" stroke="#7f8db8" stroke-width="3"/>
<rect x="300" y="520" width="14" height="260" rx="5" fill="#5a4630"/><rect x="288" y="512" width="38" height="12" rx="4" fill="#cfd8f0"/><path d="M307 780 l0 40" stroke="#cfd8f0" stroke-width="6"/>
<path d="M130 350 Q96 394 94 530 Q92 590 116 604 L160 596 Q164 470 174 406Z" fill="#2c3858" stroke="#1c2540" stroke-width="2"/>
<path d="M270 350 Q304 394 306 530 Q308 590 284 604 L240 596 Q236 470 226 406Z" fill="#2c3858" stroke="#1c2540" stroke-width="2"/>
<circle cx="124" cy="618" r="16" fill="${SKIN}"/><circle cx="276" cy="618" r="16" fill="${SKIN}"/>
<path d="M184 282 L184 336 Q200 350 216 336 L216 282Z" fill="${SKIN2}"/>
<ellipse cx="200" cy="214" rx="62" ry="72" fill="${SKIN}"/>
${faceSVG({ cx: 200, ey: 232, sep: 32, my: 268, gid: u + 'i', expr, brow: '#8a93b8' })}
<path d="M136 214 C128 130 168 92 204 94 C246 96 276 134 264 214 C256 176 238 152 214 148 C204 170 184 178 166 172 C152 180 144 196 136 214Z" fill="url(#${u}h)" stroke="#a8b2d2" stroke-width="1.5"/>
<path d="M138 200 C124 270 130 340 146 400 C158 340 158 270 152 212Z M262 200 C276 270 270 340 254 400 C242 340 242 270 248 212Z" fill="url(#${u}h)" stroke="#a8b2d2" stroke-width="1.5"/>
</svg>`;
}
const SPR = { wolf: wolfSVG, golem: golemSVG, wisp: wispSVG, gyro: gyroSVG, ara: araSVG, shiro: shiroSVG, selene: seleneSVG, observer: observerSVG, shade: shadeSVG };
function spriteHTML(who, expr) {
  const key = `${who}_${expr}`;
  if (FILES.ch[key]) return { html: `<img src="${FILES.ch[key]}" alt="">`, custom: true };
  const fb = FILES.ch[`${who}_neutral`];
  if (fb && !SPR[who]) return { html: `<img src="${fb}" alt="">`, custom: true };
  return { html: SPR[who](expr), custom: false };
}

/* =========================== BACKGROUNDS ========================== */
const SV = () => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">';
const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
const rg = (id, stops) => `<radialGradient id="${id}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
const BLUR = (id, d) => `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${d}"/></filter>`;

function bgTitle() {
  const u = 't' + (UID++), R = rng(3);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#050823'], [.38, '#1a1e58'], [.64, '#59408f'], [.84, '#c8739c'], [1, '#ffb978']])}${rg(u + 'm', [[0, '#fff6dc', .9], [1, '#fff6dc', 0]])}${BLUR(u + 'b', 14)}${lg(u + 'g', [[0, '#ffd88a', .9], [1, '#ffd88a', 0]])}</defs>
<rect width="1280" height="720" fill="url(#${u}s)"/>`;
  for (let i = 0; i < 110; i++) s += `<circle cx="${f1(R() * 1280)}" cy="${f1(R() * 380)}" r="${f1(.5 + R() * 1.3)}" fill="#fff" opacity="${f1(.3 + R() * .7)}" class="${R() < .3 ? 'glowp' : ''}"/>`;
  s += `<circle cx="300" cy="170" r="200" fill="url(#${u}m)"/><circle cx="300" cy="170" r="70" fill="#fff6dc"/><circle cx="282" cy="156" r="13" fill="#e8dcb8" opacity=".6"/><circle cx="322" cy="190" r="9" fill="#e8dcb8" opacity=".6"/><circle cx="310" cy="140" r="6" fill="#e8dcb8" opacity=".5"/>`;
  s += `<path d="M-50 330 C250 250 500 360 800 280 C1000 230 1150 300 1350 250" fill="none" stroke="#8fb4ff" stroke-width="70" opacity=".12" filter="url(#${u}b)"/>`;
  s += `<g class="drift">${[[200, 360, 220], [760, 300, 260], [1100, 380, 200]].map(([x, y, w]) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="26" fill="#6c5aa8" opacity=".4"/>`).join('')}</g>`;
  const isle = (cx, cy, w, castle) => `<g>
<path d="M${cx - w} ${cy} Q${cx} ${cy + w * .9} ${cx + w} ${cy} Z" fill="#3a3070"/><path d="M${cx - w * .6} ${cy + w * .2} Q${cx} ${cy + w * 1.1} ${cx + w * .5} ${cy + w * .15}" fill="#2b2458" opacity=".6"/>
<ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="${w * .16}" fill="#4bb06e"/><ellipse cx="${cx}" cy="${cy - 3}" rx="${w * .9}" ry="${w * .11}" fill="#76d38a"/>
${castle ? `<g fill="#20224e"><rect x="${cx - 40}" y="${cy - 70}" width="80" height="62"/><rect x="${cx - 52}" y="${cy - 100}" width="20" height="92"/><rect x="${cx + 32}" y="${cy - 112}" width="20" height="104"/><path d="M${cx - 56} ${cy - 100} L${cx - 42} ${cy - 128} L${cx - 28} ${cy - 100}Z M${cx + 28} ${cy - 112} L${cx + 42} ${cy - 144} L${cx + 56} ${cy - 112}Z M${cx - 20} ${cy - 70} L${cx} ${cy - 100} L${cx + 20} ${cy - 70}Z"/></g><g fill="#ffd88a"><rect x="${cx - 8}" y="${cy - 50}" width="6" height="10"/><rect x="${cx + 8}" y="${cy - 36}" width="6" height="10"/><rect x="${cx - 46}" y="${cy - 80}" width="5" height="9"/><rect x="${cx + 38}" y="${cy - 92}" width="5" height="9"/></g>` :
    `<g><rect x="${cx - 3}" y="${cy - 40}" width="6" height="36" fill="#4a3a60"/><circle cx="${cx}" cy="${cy - 50}" r="24" fill="#3fa062"/><circle cx="${cx - 16}" cy="${cy - 38}" r="14" fill="#52b872"/></g>`}
<path d="M${cx + w * .55} ${cy + w * .12} L${cx + w * .55} ${cy + w * 1.4}" stroke="#bfe0ff" stroke-width="4" opacity=".45" stroke-dasharray="6 5"/></g>`;
  s += `<g class="drift2">${isle(960, 250, 140, true)}</g>` + isle(210, 330, 90, false) + `<g class="drift">${isle(640, 160, 60, false)}</g>`;
  s += `<path d="M0 560 C200 500 380 540 560 520 C760 500 960 470 1280 530 L1280 720 L0 720Z" fill="#2a2a68"/>`;
  s += `<path d="M0 620 C240 570 420 610 640 590 C860 570 1060 560 1280 600 L1280 720 L0 720Z" fill="#1a1f50"/>`;
  s += `<path d="M0 620 C240 570 420 610 640 590 C860 570 1060 560 1280 600" fill="none" stroke="#ffd88a" stroke-width="3" opacity=".55"/>`;
  s += `<path d="M0 680 C300 640 520 670 760 650 C980 632 1120 650 1280 640 L1280 720 L0 720Z" fill="#0f1538"/><path d="M0 680 C300 640 520 670 760 650 C980 632 1120 650 1280 640" fill="none" stroke="#ffd88a" stroke-width="2" opacity=".4"/>`;
  s += `<rect y="520" width="1280" height="200" fill="url(#${u}g)" opacity=".12"/></svg>`;
  return s;
}

function neon(x, y, w, h, c, t, u) {
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#0b0f2e" stroke="${c}" stroke-width="3"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="none" stroke="${c}" stroke-width="7" opacity=".7" filter="url(#${u}b)"/><text x="${x + w / 2}" y="${y + h / 2 + 8}" text-anchor="middle" font-size="22" font-weight="700" fill="${c}" font-family="Arial,sans-serif" letter-spacing="3">${t}</text></g>`;
}
function bgRain() {
  const u = 'r' + (UID++), R = rng(11);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#060a20'], [.55, '#1a1f4e'], [1, '#43306b']])}${lg(u + 'g', [[0, '#1b2050'], [1, '#080b22']])}${BLUR(u + 'b', 6)}${BLUR(u + 'c', 14)}${rg(u + 'l', [[0, '#ffe7a8', .9], [1, '#ffe7a8', 0]])}${lg(u + 'k', [[0, '#ffe7a8', .22], [1, '#ffe7a8', 0]])}</defs>
<rect width="1280" height="720" fill="url(#${u}s)"/>
<circle cx="1010" cy="110" r="150" fill="#8f86d8" opacity=".14" filter="url(#${u}c)"/>`;
  for (let i = 0; i < 6; i++) s += `<ellipse cx="${f1(R() * 1280)}" cy="${f1(40 + R() * 160)}" rx="${f1(160 + R() * 180)}" ry="${f1(26 + R() * 26)}" fill="#2a2866" opacity=".4" filter="url(#${u}c)"/>`;
  let x = -20; const wc = ['#ffd88a', '#ffe9b8', '#9fd0ff'];
  while (x < 1300) {
    const w = 60 + R() * 80, h = 150 + R() * 210;
    s += `<rect x="${f1(x)}" y="${f1(500 - h)}" width="${f1(w)}" height="${f1(h + 80)}" fill="#161b46"/>`;
    for (let wy = 500 - h + 12; wy < 480; wy += 20) for (let wx = x + 8; wx < x + w - 12; wx += 16) if (R() < .25) s += `<rect x="${f1(wx)}" y="${f1(wy)}" width="7" height="10" fill="${wc[R() * 3 | 0]}" opacity="${f1(.25 + R() * .4)}"/>`;
    x += w + R() * 6;
  }
  x = -40;
  while (x < 1300) {
    const w = 110 + R() * 110, h = 230 + R() * 180;
    s += `<rect x="${f1(x)}" y="${f1(590 - h)}" width="${f1(w)}" height="${f1(h + 40)}" fill="#0b0f2e"/><rect x="${f1(x)}" y="${f1(590 - h)}" width="${f1(w)}" height="4" fill="#2b2f70" opacity=".7"/>`;
    for (let wy = 590 - h + 22; wy < 560; wy += 28) for (let wx = x + 12; wx < x + w - 18; wx += 24) if (R() < .3) s += `<rect x="${f1(wx)}" y="${f1(wy)}" width="11" height="15" fill="${wc[R() * 3 | 0]}" opacity="${f1(.35 + R() * .45)}"/>`;
    x += w + R() * 18;
  }
  const signs = [[90, 330, 100, 44, '#ff4fa3', 'BAR'], [400, 250, 110, 44, '#36e0ff', 'RAMEN'], [700, 360, 90, 44, '#b88bff', '24H'], [1020, 290, 120, 44, '#ff7a5c', 'HOTEL']];
  signs.forEach(([a, b, c, d, e, t]) => { s += neon(a, b, c, d, e, t, u); });
  s += `<rect y="585" width="1280" height="135" fill="url(#${u}g)"/><rect y="583" width="1280" height="4" fill="#4a4f9a" opacity=".6"/>`;
  signs.forEach(([a, , c, , e]) => { s += `<rect x="${a + c * .2}" y="592" width="${c * .6}" height="120" fill="${e}" opacity=".3" filter="url(#${u}b)"/>`; });
  s += `<rect x="868" y="330" width="9" height="255" fill="#0a0d26"/><rect x="860" y="322" width="26" height="10" rx="4" fill="#0a0d26"/><circle cx="873" cy="338" r="70" fill="url(#${u}l)"/><circle cx="873" cy="336" r="8" fill="#fff4cf"/><path d="M873 340 L800 590 L946 590Z" fill="url(#${u}k)"/><rect x="858" y="592" width="30" height="120" fill="#ffe7a8" opacity=".25" filter="url(#${u}b)"/>`;
  for (let i = 0; i < 14; i++) s += `<ellipse cx="${f1(R() * 1280)}" cy="${f1(600 + R() * 110)}" rx="${f1(30 + R() * 60)}" ry="${f1(3 + R() * 5)}" fill="none" stroke="#9fb0ff" stroke-width="1.5" opacity=".22"/>`;
  return s + '</svg>';
}

function bgMeadow() {
  const u = 'm' + (UID++), R = rng(5);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#3f9fec'], [.55, '#a9defa'], [.8, '#eaf8ff']])}${rg(u + 'sun', [[0, '#fffbe0', 1], [.3, '#ffeeaa', .55], [1, '#ffe9a0', 0]])}${BLUR(u + 'b', 8)}${lg(u + 'ray', [[0, '#fff3c0', .35], [1, '#fff3c0', 0]])}</defs>
<rect width="1280" height="720" fill="url(#${u}s)"/><circle cx="980" cy="150" r="280" fill="url(#${u}sun)"/><circle cx="980" cy="150" r="46" fill="#fffbe6"/>`;
  s += `<g class="drift">${[[220, 130, 1], [560, 90, .8], [820, 210, 1.1], [1120, 80, .7], [60, 250, .8]].map(([x, y, k]) => `<g opacity=".92" transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="0" rx="90" ry="26" fill="#fff"/><ellipse cx="-40" cy="-16" rx="46" ry="26" fill="#fff"/><ellipse cx="22" cy="-26" rx="52" ry="30" fill="#fff"/><ellipse cx="60" cy="-6" rx="40" ry="20" fill="#fff"/></g>`).join('')}</g>`;
  s += `<path d="M0 420 L120 330 L230 410 L360 300 L500 420 L640 340 L780 430 L920 320 L1080 420 L1280 340 L1280 480 L0 480Z" fill="#9cc2e6" opacity=".55"/>`;
  s += `<path d="M0 470 C180 410 340 450 520 430 C720 410 900 440 1280 410 L1280 720 L0 720Z" fill="#82d08f"/>`;
  for (let i = 0; i < 18; i++) { const x = R() * 1280, y = 425 + R() * 40; s += `<rect x="${f1(x)}" y="${f1(y - 14)}" width="4" height="14" fill="#6a4a2c"/><circle cx="${f1(x + 2)}" cy="${f1(y - 22)}" r="${f1(11 + R() * 7)}" fill="#3fa05c"/>`; }
  s += `<path d="M0 540 C200 490 400 540 640 510 C860 484 1060 520 1280 490 L1280 720 L0 720Z" fill="#5cbd74"/><path d="M0 620 C260 570 460 620 700 592 C900 570 1100 600 1280 580 L1280 720 L0 720Z" fill="#3fa65a"/>`;
  for (let i = 0; i < 260; i++) { const x = R() * 1280, y = 560 + R() * 160, h = 8 + R() * 18; s += `<path d="M${f1(x)} ${f1(y)} q${f1(R() * 6 - 3)} ${f1(-h / 2)} ${f1(R() * 8 - 4)} ${f1(-h)}" stroke="${R() < .5 ? '#2f8c4a' : '#6ed082'}" stroke-width="2" fill="none"/>`; }
  const fc = ['#fff', '#ffe27a', '#ffb3d1', '#c4b0ff'];
  for (let i = 0; i < 90; i++) { const x = R() * 1280, y = 530 + R() * 190, r = 2 + R() * 3.5 + (y - 530) / 60; s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fc[R() * 4 | 0]}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * .4)}" fill="#f2a93b"/>`; }
  s += `<path d="M980 150 L1280 720 L600 720Z" fill="url(#${u}ray)" opacity=".5" class="glowp"/>`;
  return s + '</svg>';
}

function plankWall(u, c1, c2) {
  let s = `<rect width="1280" height="520" fill="${c1}"/>`;
  for (let x = 0; x < 1280; x += 64) s += `<rect x="${x}" y="0" width="62" height="520" fill="${(x / 64) % 2 ? c1 : c2}" opacity=".55"/><rect x="${x + 62}" y="0" width="2" height="520" fill="#3a2212" opacity=".5"/>`;
  return s;
}
function bgCottage() {
  const u = 'c' + (UID++), R = rng(9);
  let s = SV() + `<defs>${lg(u + 'w', [[0, '#a9e0ff'], [1, '#d9f2c4']])}${lg(u + 'f', [[0, '#7a4a28'], [1, '#432712']])}${rg(u + 'l', [[0, '#ffd88a', .75], [1, '#ffd88a', 0]])}${lg(u + 'k', [[0, '#fff0b8', .5], [1, '#fff0b8', 0]])}${rg(u + 'fi', [[0, '#ffb04a', 1], [1, '#ff6a1a', 0]])}${BLUR(u + 'b', 10)}</defs>`;
  s += plankWall(u, '#94623a', '#8a5a34');
  s += `<rect width="1280" height="64" fill="#4b2d17"/><rect y="56" width="1280" height="10" fill="#2f1b0d"/>`;
  s += `<rect y="520" width="1280" height="200" fill="url(#${u}f)"/>`;
  for (let y = 548; y < 720; y += 34) s += `<rect y="${y}" width="1280" height="2" fill="#2a170a" opacity=".6"/>`;
  s += `<rect x="868" y="124" width="236" height="250" rx="8" fill="#5a3418"/><rect x="882" y="138" width="208" height="222" fill="url(#${u}w)"/><path d="M882 300 C940 270 1010 300 1090 276 L1090 360 L882 360Z" fill="#7ac47a"/><circle cx="1040" cy="190" r="22" fill="#fff8d6" opacity=".9"/><rect x="982" y="138" width="8" height="222" fill="#5a3418"/><rect x="882" y="246" width="208" height="8" fill="#5a3418"/>`;
  s += `<path d="M862 118 Q890 250 868 380 L832 380 Q850 250 836 118Z M1110 118 Q1082 250 1104 380 L1140 380 Q1122 250 1136 118Z" fill="#f0dcc4" opacity=".95"/>`;
  s += `<path d="M882 374 L1090 374 L840 700 L330 700Z" fill="url(#${u}k)" class="glowp"/>`;
  s += `<rect x="70" y="200" width="330" height="10" fill="#4b2d17"/><rect x="70" y="310" width="330" height="10" fill="#4b2d17"/>`;
  [['#e0524d', 100], ['#f0b84a', 150], ['#6cc2a0', 200], ['#9b7cff', 250], ['#e7e0d0', 310]].forEach(([c, x]) => { s += `<rect x="${x}" y="${150}" width="30" height="50" rx="6" fill="${c}" opacity=".9"/><rect x="${x + 4}" y="${142}" width="22" height="9" fill="#6b4526"/>`; });
  [['#e0524d', 110], ['#f0b84a', 180], ['#6cc2a0', 250]].forEach(([c, x]) => { s += `<circle cx="${x}" cy="285" r="22" fill="${c}" opacity=".9"/><rect x="${x - 10}" y="256" width="20" height="8" fill="#6b4526"/>`; });
  s += `<rect x="320" y="226" width="60" height="84" rx="6" fill="#d9c7a6"/><rect x="326" y="232" width="48" height="12" fill="#b99e6e"/>`;
  [[480, 90], [560, 110], [640, 84]].forEach(([x, l]) => { s += `<path d="M${x} 66 L${x} ${66 + l * .4}" stroke="#3a2212" stroke-width="2"/><path d="M${x} ${66 + l * .4} q-14 22 -6 ${l * .6} q10 -4 12 -${l * .3} q10 14 -6 ${l * .3}z" fill="#6aa05a"/>`; });
  s += `<circle cx="330" cy="90" r="120" fill="url(#${u}l)" class="glowp"/><path d="M330 56 L330 76" stroke="#222" stroke-width="3"/><rect x="316" y="76" width="28" height="36" rx="5" fill="#ffe7a8" stroke="#3a2212" stroke-width="3"/>`;
  s += `<ellipse cx="560" cy="640" rx="260" ry="48" fill="#b5533c"/><ellipse cx="560" cy="640" rx="210" ry="36" fill="none" stroke="#f0c98a" stroke-width="5"/><ellipse cx="560" cy="640" rx="150" ry="24" fill="none" stroke="#f0c98a" stroke-width="3"/>`;
  s += `<g><rect x="380" y="500" width="360" height="22" rx="6" fill="#a8723d"/><rect x="400" y="522" width="22" height="130" fill="#7a4a28"/><rect x="698" y="522" width="22" height="130" fill="#7a4a28"/>
<path d="M470 500 q0 -38 40 -38 q40 0 40 38z" fill="#e8dcc4"/><path d="M485 470 q25 -12 50 0" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>
<path d="M590 500 l0 -50 q30 -10 60 0 l0 50z" fill="#d9a05a"/><circle cx="700" cy="488" r="10" fill="#e0524d"/><circle cx="716" cy="490" r="9" fill="#f0b84a"/>
<path d="M528 440 q-10 -16 0 -32 q10 -16 0 -32" stroke="#fff" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round" class="glowp"/></g>`;
  s += `<g><rect x="1130" y="400" width="150" height="320" fill="#6b6a78"/>`;
  for (let y = 410; y < 710; y += 40) for (let x = 1130 + ((y / 40) % 2) * 25; x < 1280; x += 50) s += `<rect x="${x}" y="${y}" width="46" height="36" rx="4" fill="#85849a" stroke="#4a4958" stroke-width="2"/>`;
  s += `<rect x="1150" y="520" width="110" height="130" rx="10" fill="#1a0f08"/><ellipse cx="1205" cy="640" rx="46" ry="38" fill="url(#${u}fi)" class="glowp"/><path d="M1180 640 q10 -50 25 -10 q8 -40 22 10z" fill="#ffd25a"/></g>`;
  s += `<circle cx="1180" cy="580" r="200" fill="url(#${u}l)" opacity=".35"/>`;
  return s + '</svg>';
}

function bgBedroom() {
  const u = 'd' + (UID++), R = rng(13);
  let s = SV() + `<defs>${lg(u + 'w', [[0, '#7d6bd1'], [.45, '#ff9a5c'], [1, '#ffd27a']])}${lg(u + 'f', [[0, '#734525'], [1, '#3e2312']])}${lg(u + 'k', [[0, '#ffd27a', .55], [1, '#ffb45a', 0]], 1, .4)}${rg(u + 'l', [[0, '#ffd88a', .7], [1, '#ffd88a', 0]])}${BLUR(u + 'b', 10)}</defs>`;
  s += plankWall(u, '#9a6a42', '#906038');
  s += `<rect y="500" width="1280" height="20" fill="#4b2d17"/><rect y="520" width="1280" height="200" fill="url(#${u}f)"/>`;
  for (let y = 548; y < 720; y += 36) s += `<rect y="${y}" width="1280" height="2" fill="#2a170a" opacity=".55"/>`;
  s += `<rect x="130" y="110" width="260" height="290" rx="10" fill="#5a3418"/><rect x="146" y="126" width="228" height="258" fill="url(#${u}w)"/><circle cx="260" cy="320" r="48" fill="#fff2b8"/><circle cx="260" cy="320" r="90" fill="#ffe08a" opacity=".35"/><path d="M146 350 C200 330 300 345 374 330 L374 384 L146 384Z" fill="#4a3a7a"/><rect x="254" y="126" width="8" height="258" fill="#5a3418"/><rect x="146" y="240" width="228" height="8" fill="#5a3418"/>`;
  s += `<path d="M120 104 Q146 250 126 410 L92 410 Q108 250 96 104Z M400 104 Q374 250 394 410 L428 410 Q412 250 424 104Z" fill="#f2e0c8" opacity=".95"/>`;
  s += `<path d="M146 384 L374 384 L1100 720 L520 720Z" fill="url(#${u}k)" class="glowp"/><path d="M146 126 L374 126 L1280 380 L1280 120Z" fill="#ffd27a" opacity=".07"/>`;
  s += `<g><rect x="860" y="290" width="360" height="40" rx="8" fill="#6b4020"/><rect x="850" y="260" width="30" height="270" rx="6" fill="#5a3418"/><rect x="1210" y="300" width="26" height="230" rx="6" fill="#5a3418"/>
<rect x="870" y="400" width="350" height="110" rx="14" fill="#f5eee0"/><rect x="870" y="428" width="350" height="82" rx="14" fill="#6d8fd1"/><path d="M870 470 H1220" stroke="#8aa9e6" stroke-width="5" stroke-dasharray="14 10"/><path d="M880 428 Q960 408 1040 428" stroke="#9db8ee" stroke-width="3" fill="none"/>
<ellipse cx="930" cy="396" rx="60" ry="26" fill="#fff" stroke="#e6dcc8" stroke-width="3"/><rect x="866" y="510" width="360" height="24" rx="6" fill="#5a3418"/></g>`;
  s += `<g><rect x="720" y="430" width="100" height="110" rx="6" fill="#7a4a28"/><rect x="730" y="444" width="80" height="40" rx="4" fill="#5a3418"/><rect x="752" y="380" width="36" height="50" rx="6" fill="#e8e0cc"/><path d="M770 380 q-8 -24 0 -40 q8 16 0 40z" fill="#ffc94a" class="glowp"/><circle cx="770" cy="372" r="80" fill="url(#${u}l)" class="glowp"/></g>`;
  s += `<ellipse cx="620" cy="640" rx="230" ry="46" fill="#b8584a"/><ellipse cx="620" cy="640" rx="180" ry="34" fill="none" stroke="#f0d49a" stroke-width="5"/>`;
  s += `<g><rect x="70" y="620" width="150" height="64" rx="32" fill="#c9a26a"/><ellipse cx="70" cy="652" rx="24" ry="32" fill="#e0bf86" stroke="#a07c46" stroke-width="3"/><ellipse cx="70" cy="652" rx="12" ry="18" fill="none" stroke="#a07c46" stroke-width="3"/><rect x="100" y="620" width="6" height="64" fill="#8a6a3a" opacity=".6"/><rect x="150" y="620" width="6" height="64" fill="#8a6a3a" opacity=".6"/></g>`;
  s += `<rect x="440" y="330" width="120" height="14" fill="#4b2d17"/><rect x="450" y="290" width="30" height="40" rx="4" fill="#6aa05a"/><circle cx="465" cy="282" r="16" fill="#7cc276"/><circle cx="520" cy="320" r="10" fill="#e0524d"/>`;
  return s + '</svg>';
}

function house(x, by, w, h, wall, roof, u, R) {
  let s = `<rect x="${x}" y="${by - h}" width="${w}" height="${h}" fill="${wall}"/><rect x="${x}" y="${by - h}" width="${w}" height="${h}" fill="#000" opacity=".06"/>`;
  s += `<path d="M${x - 14} ${by - h} L${x + w / 2} ${by - h - w * .5} L${x + w + 14} ${by - h}Z" fill="${roof}"/><path d="M${x - 14} ${by - h} L${x + w + 14} ${by - h}" stroke="#00000033" stroke-width="5"/>`;
  s += `<rect x="${x}" y="${by - h}" width="5" height="${h}" fill="#6b4526" opacity=".8"/><rect x="${x + w - 5}" y="${by - h}" width="5" height="${h}" fill="#6b4526" opacity=".8"/><rect x="${x}" y="${by - h * .5}" width="${w}" height="5" fill="#6b4526" opacity=".8"/>`;
  s += `<rect x="${x + w * .1}" y="${by - h * .85}" width="${w * .22}" height="${h * .22}" fill="#ffd88a"/><rect x="${x + w * .66}" y="${by - h * .85}" width="${w * .22}" height="${h * .22}" fill="#ffd88a"/>`;
  s += `<rect x="${x + w * .4}" y="${by - h * .46}" width="${w * .22}" height="${h * .46}" rx="4" fill="#5a3418"/><circle cx="${x + w * .58}" cy="${by - h * .22}" r="3" fill="#f0b84a"/>`;
  s += `<rect x="${x + w * .66}" y="${by - h * .35}" width="${w * .26}" height="6" fill="#5a3418"/>${[0, 1, 2].map(i => `<circle cx="${x + w * .7 + i * w * .08}" cy="${by - h * .38}" r="4" fill="${['#ff7a8a', '#ffd88a', '#c4b0ff'][i]}"/>`).join('')}`;
  s += `<rect x="${x + w * .74}" y="${by - h - w * .42}" width="${w * .1}" height="${w * .2}" fill="#6b4a3a"/>`;
  return s;
}
function bgVillage() {
  const u = 'v' + (UID++), R = rng(17);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#6ab6f0'], [.6, '#cfeaff'], [1, '#ffeccb']])}${rg(u + 'sun', [[0, '#fff6cc', .9], [1, '#fff6cc', 0]])}${lg(u + 'r', [[0, '#cbb9a0'], [1, '#9e8a72']])}</defs>
<rect width="1280" height="720" fill="url(#${u}s)"/><circle cx="640" cy="300" r="300" fill="url(#${u}sun)"/>`;
  s += `<g class="drift">${[[300, 100, 1], [900, 140, .9]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})" opacity=".9"><ellipse rx="90" ry="24" fill="#fff"/><ellipse cx="-34" cy="-14" rx="44" ry="24" fill="#fff"/><ellipse cx="30" cy="-20" rx="48" ry="26" fill="#fff"/></g>`).join('')}</g>`;
  s += `<path d="M0 360 L160 250 L300 340 L470 230 L640 340 L800 240 L980 340 L1130 260 L1280 330 L1280 440 L0 440Z" fill="#9fbfe4" opacity=".6"/>`;
  s += `<g fill="#8896bf" opacity=".8"><rect x="560" y="290" width="40" height="80"/><rect x="620" y="270" width="30" height="100"/><rect x="670" y="300" width="36" height="70"/><path d="M556 290 L580 256 L604 290Z M616 270 L635 232 L654 270Z M666 300 L688 270 L710 300Z"/></g>`;
  s += `<rect y="430" width="1280" height="290" fill="#8fd08a"/>`;
  s += `<path d="M450 720 L830 720 L672 440 L618 440Z" fill="url(#${u}r)"/>`;
  for (let i = 0; i < 90; i++) { const t = R(), y = 445 + t * 270, half = 27 + t * 190, cx = 645 + (R() - .5) * 2 * half * .9; s += `<ellipse cx="${f1(cx)}" cy="${f1(y)}" rx="${f1(5 + t * 22)}" ry="${f1(2 + t * 7)}" fill="#${R() < .5 ? 'b3a086' : 'd2c0a4'}" stroke="#7c6a54" stroke-width="1" opacity=".85"/>`; }
  s += house(646, 470, 40, 36, '#e8d5b0', '#b85a4a', u, R) + house(584, 470, 40, 30, '#d9c7a0', '#4f7bb0', u, R);
  s += house(500, 520, 90, 70, '#e8d2a8', '#c0553f', u, R) + house(700, 520, 90, 70, '#dccaa0', '#3f6aa8', u, R);
  s += house(330, 600, 150, 120, '#ecd9b2', '#d0623f', u, R) + house(820, 600, 150, 120, '#e0cca6', '#4a78b8', u, R);
  s += house(90, 700, 210, 180, '#f0dcb4', '#b8483a', u, R) + house(1000, 700, 210, 180, '#e6d2aa', '#3f6a9e', u, R);
  s += `<g><path d="M300 520 L370 520 L370 546 L300 546Z" fill="#8a5a33" stroke="#4b2d17" stroke-width="3"/><path d="M335 520 L335 500" stroke="#4b2d17" stroke-width="3"/><path d="M322 548 l26 0 l-4 22 l-18 0z" fill="#7ad0e8"/><circle cx="335" cy="540" r="3" fill="#fff"/></g>`;
  s += `<path d="M300 400 Q640 340 980 400" fill="none" stroke="#6b4526" stroke-width="2"/>`;
  for (let i = 0; i < 14; i++) { const t = i / 13, x = 300 + t * 680, y = 400 - Math.sin(t * Math.PI) * 60 + 4; s += `<path d="M${f1(x)} ${f1(y)} l10 0 l-5 16z" fill="${['#e0524d', '#f0b84a', '#6aa8e8', '#8be08a'][i % 4]}"/>`; }
  [[60, 640], [1210, 660]].forEach(([x, y]) => { s += `<rect x="${x - 6}" y="${y - 90}" width="12" height="90" fill="#6b4526"/><circle cx="${x}" cy="${y - 120}" r="54" fill="#3fa05c"/><circle cx="${x - 28}" cy="${y - 100}" r="34" fill="#52b872"/><circle cx="${x + 30}" cy="${y - 104}" r="34" fill="#46aa66"/>`; });
  s += `<g><rect x="760" y="640" width="46" height="56" rx="8" fill="#8a5a33" stroke="#4b2d17" stroke-width="3"/><rect x="760" y="656" width="46" height="5" fill="#4b2d17"/><rect x="760" y="676" width="46" height="5" fill="#4b2d17"/></g>`;
  s += `<rect width="1280" height="720" fill="#ffd88a" opacity=".07"/>`;
  return s + '</svg>';
}

function treeTrunk(x, w, col, u) {
  return `<path d="M${x} 730 L${x + w * .12} 330 L${x + w * .06} 0 L${x + w * .94} 0 L${x + w * .88} 330 L${x + w} 730Z" fill="${col}"/>`;
}
function bgForest(porch) {
  const u = 'f' + (UID++), R = rng(21);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#1d5a3c'], [.6, '#3b8a58'], [1, '#78b878']])}${lg(u + 'ray', [[0, '#fff4b8', .55], [1, '#fff4b8', 0]])}${BLUR(u + 'b', 7)}${BLUR(u + 'c', 3)}${lg(u + 'g', [[0, '#2f7a46'], [1, '#17402a']])}</defs>
<rect width="1280" height="720" fill="url(#${u}s)"/>`;
  for (let i = 0; i < 12; i++) s += treeTrunk(R() * 1300 - 30, 26 + R() * 20, '#4f8a62', u).replace('<path', '<path opacity=".55" filter="url(#' + u + 'c)"');
  for (let i = 0; i < 9; i++) s += treeTrunk(i * 150 + R() * 60 - 30, 44 + R() * 26, '#3a2a1f', u);
  [[-10, 120], [1180, 130]].forEach(([x, w]) => { s += treeTrunk(x, w, '#2a1d15', u); s += `<path d="M${x + w * .3} 100 L${x + w * .34} 700 M${x + w * .6} 60 L${x + w * .56} 700" stroke="#150f0a" stroke-width="5" opacity=".6"/>`; });
  for (let i = 0; i < 26; i++) { const x = R() * 1400 - 60, y = R() * 120 - 30, r = 60 + R() * 90; s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${['#1f6a3c', '#2b8348', '#349a54'][R() * 3 | 0]}" opacity=".9"/>`; }
  s += `<g class="glowp">${[[300, 90], [560, 60], [800, 110], [1000, 70]].map(([x, w]) => `<path d="M${x} 0 L${x + w} 0 L${x + w * 2.6 - 120} 720 L${x - 120} 720Z" fill="url(#${u}ray)" opacity=".5"/>`).join('')}</g>`;
  s += `<path d="M0 560 C300 520 560 550 800 530 C1000 514 1160 536 1280 520 L1280 720 L0 720Z" fill="url(#${u}g)"/>`;
  for (let i = 0; i < 160; i++) { const x = R() * 1280, y = 540 + R() * 180, h = 16 + R() * 40; s += `<path d="M${f1(x)} ${f1(y)} q${f1(R() * 20 - 10)} ${f1(-h * .6)} ${f1(R() * 30 - 15)} ${f1(-h)}" stroke="${R() < .5 ? '#1f5a35' : '#4fb070'}" stroke-width="3" fill="none"/>`; }
  for (let i = 0; i < 30; i++) s += `<circle cx="${f1(R() * 1280)}" cy="${f1(560 + R() * 150)}" r="${f1(2 + R() * 3)}" fill="${['#fff', '#ffe27a', '#ffb3d1'][R() * 3 | 0]}"/>`;
  if (porch) {
    s += `<path d="M0 560 L1280 560 L1280 720 L0 720Z" fill="#8a5a33"/>`;
    for (let x = 0; x < 1280; x += 96) s += `<rect x="${x}" y="560" width="2" height="160" fill="#4b2d17" opacity=".7"/>`;
    s += `<rect y="556" width="1280" height="10" fill="#b07a46"/><rect y="556" width="1280" height="3" fill="#d9a468" opacity=".7"/>`;
    s += `<path d="M0 470 H1280" stroke="#6b4526" stroke-width="10"/><path d="M0 520 H1280" stroke="#6b4526" stroke-width="6"/>`;
    [80, 420, 760, 1100].forEach(x => { s += `<rect x="${x}" y="440" width="22" height="126" fill="#7a4a28"/><rect x="${x - 4}" y="430" width="30" height="14" rx="4" fill="#9a6538"/>`; });
    s += `<g><ellipse cx="900" cy="640" rx="120" ry="30" fill="#7a4a28"/><path d="M780 640 L800 700 Q900 726 1000 700 L1020 640Z" fill="#a8723d"/><ellipse cx="900" cy="640" rx="112" ry="24" fill="#8fd4f0"/><ellipse cx="900" cy="640" rx="112" ry="24" fill="#fff" opacity=".25"/>${[[860, 628, 12], [900, 620, 16], [940, 632, 10], [920, 646, 8], [880, 648, 7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".75" stroke="#cfe9ff" stroke-width="1.5"/>`).join('')}</g>`;
  }
  return s + '</svg>';
}

function bgRuins() {
  return bgForest(false).replace('</svg>', `<rect width="1280" height="720" fill="#0a1030" opacity=".45"/>
<path d="M470 600 L490 250 L640 210 L790 250 L810 600Z" fill="#4a4e5e" stroke="#2a2d3c" stroke-width="6"/>
<path d="M520 560 L530 300 M760 560 L750 300 M600 600 L610 420" stroke="#2a2d3c" stroke-width="4"/>
<circle cx="640" cy="400" r="46" fill="none" stroke="#7fd0ff" stroke-width="5" class="glowp"/><path d="M640 360 L640 440 M600 400 L680 400 M612 372 L668 428 M668 372 L612 428" stroke="#7fd0ff" stroke-width="4" class="glowp"/>
<circle cx="640" cy="400" r="150" fill="#7fd0ff" opacity=".12" class="glowp"/>
<rect x="400" y="590" width="110" height="40" fill="#3a3e4e"/><rect x="770" y="580" width="120" height="50" fill="#3a3e4e"/></svg>`);
}

function bgGuild() {
  const u = 'q' + (UID++), R = rng(31);
  let s = SV() + `<defs>${lg(u + 'f', [[0, '#7a4a28'], [1, '#432712']])}${rg(u + 'l', [[0, '#ffd88a', .7], [1, '#ffd88a', 0]])}</defs>` + plankWall(u, '#8a5a34', '#7e4f2c');
  s += `<rect y="520" width="1280" height="200" fill="url(#${u}f)"/><rect y="56" width="1280" height="10" fill="#2f1b0d"/>`;
  s += `<rect x="70" y="110" width="340" height="270" rx="8" fill="#5a3418"/><rect x="84" y="124" width="312" height="242" fill="#c9a26a"/>`;
  for (let i = 0; i < 10; i++) s += `<rect x="${f1(98 + (i % 5) * 58)}" y="${f1(140 + (i / 5 | 0) * 100 + R() * 10)}" width="44" height="60" fill="${['#f4ecd8', '#fff2b8', '#e8d4b0'][i % 3]}" transform="rotate(${f1(R() * 8 - 4)} 120 170)"/><circle cx="${f1(120 + (i % 5) * 58)}" cy="${f1(146 + (i / 5 | 0) * 100)}" r="4" fill="#e0524d"/>`;
  [[520, '#b8483a'], [1100, '#3f6aa8']].forEach(([x, c]) => { s += `<path d="M${x} 66 L${x + 90} 66 L${x + 90} 300 L${x + 45} 270 L${x} 300Z" fill="${c}"/><circle cx="${x + 45}" cy="150" r="22" fill="none" stroke="#ffd88a" stroke-width="5"/>`; });
  s += `<rect x="640" y="380" width="560" height="150" fill="#6b4020"/><rect x="630" y="366" width="580" height="22" rx="6" fill="#a8723d"/><rect x="900" y="300" width="60" height="66" fill="#e8e0cc"/><path d="M930 300 l-14 -26 l28 0z" fill="#ffc94a"/>`;
  s += `<circle cx="760" cy="150" r="130" fill="url(#${u}l)" class="glowp"/><rect x="750" y="66" width="4" height="50" fill="#222"/><rect x="736" y="116" width="32" height="40" rx="6" fill="#ffe7a8" stroke="#3a2212" stroke-width="3"/>`;
  [[90, 570], [420, 600]].forEach(([x, y]) => { s += `<rect x="${x}" y="${y}" width="260" height="22" rx="6" fill="#a8723d"/><rect x="${x + 20}" y="${y + 22}" width="20" height="90" fill="#7a4a28"/><rect x="${x + 220}" y="${y + 22}" width="20" height="90" fill="#7a4a28"/><rect x="${x + 60}" y="${y - 26}" width="26" height="26" rx="5" fill="#d9a05a"/><rect x="${x + 150}" y="${y - 26}" width="26" height="26" rx="5" fill="#d9a05a"/>`; });
  return s + '</svg>';
}
function bgBakery() {
  const u = 'k' + (UID++);
  let s = SV() + `<defs>${lg(u + 'w', [[0, '#a9e0ff'], [1, '#fff1c8']])}${rg(u + 'l', [[0, '#ffd88a', .8], [1, '#ffd88a', 0]])}</defs>` + plankWall(u, '#c08a54', '#b47e4a');
  s += `<rect y="520" width="1280" height="200" fill="#7a4a28"/><rect x="850" y="110" width="260" height="240" rx="8" fill="#5a3418"/><rect x="864" y="124" width="232" height="212" fill="url(#${u}w)"/><rect x="974" y="124" width="8" height="212" fill="#5a3418"/>`;
  [200, 330].forEach(y => { s += `<rect x="60" y="${y}" width="620" height="12" fill="#4b2d17"/>`; for (let i = 0; i < 6; i++) s += `<ellipse cx="${110 + i * 100}" cy="${y - 20}" rx="${36 + (i % 2) * 8}" ry="22" fill="${['#d9a05a', '#c88a44', '#e8b870'][i % 3]}" stroke="#8a5a2a" stroke-width="3"/><path d="M${90 + i * 100} ${y - 24} q20 -10 40 0" stroke="#f4d49a" stroke-width="3" fill="none"/>`; });
  s += `<rect x="120" y="470" width="900" height="130" fill="#6b4020"/><rect x="100" y="452" width="940" height="26" rx="6" fill="#a8723d"/><ellipse cx="260" cy="438" rx="60" ry="26" fill="#d9a05a"/><ellipse cx="420" cy="438" rx="60" ry="26" fill="#c88a44"/><ellipse cx="600" cy="436" rx="50" ry="24" fill="#e8b870"/>`;
  s += `<path d="M740 40 L740 90" stroke="#222" stroke-width="3"/><circle cx="740" cy="100" r="140" fill="url(#${u}l)" class="glowp"/><rect x="660" y="90" width="160" height="50" rx="8" fill="#5a3418"/><circle cx="700" cy="115" r="14" fill="#f0c98a"/>`;
  return s + '</svg>';
}
function bgFestival() {
  const u = 'z' + (UID++), R = rng(41);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#0a0f35'], [.6, '#3a2a7a'], [1, '#d8709a']])}${rg(u + 'g', [[0, '#ffd88a', .85], [1, '#ffd88a', 0]])}</defs><rect width="1280" height="720" fill="url(#${u}s)"/>`;
  for (let i = 0; i < 70; i++) s += `<circle cx="${f1(R() * 1280)}" cy="${f1(R() * 300)}" r="${f1(.5 + R() * 1.2)}" fill="#fff" opacity="${f1(.3 + R() * .6)}"/>`;
  s += `<path d="M0 480 L180 400 L360 470 L560 380 L760 470 L980 390 L1280 460 L1280 560 L0 560Z" fill="#241d5a"/><rect y="540" width="1280" height="180" fill="#2c2466"/><path d="M0 610 C300 580 900 580 1280 610 L1280 720 L0 720Z" fill="#3b2f7e"/>`;
  [[110, '#ff6f91'], [420, '#ffd25a'], [730, '#6cc2e8'], [1030, '#9b7cff']].forEach(([x, c]) => {
    s += `<circle cx="${x + 80}" cy="520" r="130" fill="url(#${u}g)" class="glowp"/><rect x="${x}" y="470" width="160" height="110" fill="#5a3418"/>`;
    for (let i = 0; i < 6; i++) s += `<path d="M${x - 12 + i * 31} 470 L${x + 19 + i * 31} 470 L${x + 15 + i * 25 + 5} 420 L${x + 10 + i * 25} 420Z" fill="${i % 2 ? '#fff' : c}"/>`;
    s += `<rect x="${x + 10}" y="505" width="140" height="14" fill="#8a5a33"/><circle cx="${x + 40}" cy="495" r="9" fill="${c}"/><circle cx="${x + 80}" cy="495" r="9" fill="#ffe7a8"/><circle cx="${x + 120}" cy="495" r="9" fill="${c}"/>`;
  });
  for (let r = 0; r < 3; r++) { let d = `M-20 ${70 + r * 70}`; for (let i = 0; i <= 17; i++) d += ` L${i * 80} ${f1(90 + r * 70 + Math.sin(i * .9 + r) * 18)}`; s += `<path d="${d}" stroke="#2a1a40" stroke-width="2" fill="none"/>`; for (let i = 0; i <= 17; i++) { const y = 90 + r * 70 + Math.sin(i * .9 + r) * 18; s += `<circle cx="${i * 80}" cy="${f1(y + 14)}" r="26" fill="url(#${u}g)" class="${i % 2 ? 'glowp' : ''}"/><ellipse cx="${i * 80}" cy="${f1(y + 14)}" rx="9" ry="13" fill="${['#ff6f91', '#ffd25a', '#8fe0ff'][(i + r) % 3]}"/>`; } }
  return s + '</svg>';
}
function bgDream() {
  return bgRain().replace('</svg>', '<rect width="1280" height="720" fill="#e9eeff" opacity=".3"/><path d="M0 380 L1280 340" stroke="#fff" stroke-width="3" opacity=".6" class="glowp"/><path d="M640 0 L610 360 L680 720" stroke="#fff" stroke-width="4" fill="none" opacity=".5" class="glowp"/></svg>');
}
function observerSVG() {
  const u = 'o' + (UID++);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800"><defs><linearGradient id="${u}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a80"/><stop offset="1" stop-color="#0b0820"/></linearGradient></defs>
<path d="M200 70 C140 70 118 140 124 210 C80 330 60 600 40 800 L360 800 C340 600 320 330 276 210 C282 140 260 70 200 70Z" fill="url(#${u}c)" stroke="#7fd0ff" stroke-width="2" opacity=".96"/>
<path d="M200 70 C140 70 118 140 124 210 C150 190 250 190 276 210 C282 140 260 70 200 70Z" fill="#241a5a"/>
<ellipse cx="200" cy="192" rx="50" ry="62" fill="#05030f"/>
<ellipse cx="180" cy="190" rx="10" ry="5" fill="#7fd0ff" class="glowp"/><ellipse cx="220" cy="190" rx="10" ry="5" fill="#7fd0ff" class="glowp"/>
<path d="M130 330 Q200 360 270 330" fill="none" stroke="#ffd88a" stroke-width="4"/>
<circle cx="200" cy="440" r="36" fill="none" stroke="#7fd0ff" stroke-width="3" class="glowp"/><path d="M200 404 L200 476 M164 440 L236 440 M174 414 L226 466 M226 414 L174 466" stroke="#7fd0ff" stroke-width="2.5" class="glowp"/>
<circle cx="120" cy="560" r="14" fill="#e8dcd0"/><circle cx="280" cy="560" r="14" fill="#e8dcd0"/>
</svg>`;
}

function bgRift() {
  return bgVillage().replace('</svg>', `<rect width="1280" height="720" fill="#2a0a45" opacity=".55"/><ellipse cx="640" cy="260" rx="190" ry="270" fill="#ff7acb" opacity=".13" class="glowp"/><path d="M640 0 L600 120 L670 190 L610 300 L690 380 L640 470" stroke="#ff7acb" stroke-width="10" fill="none" class="glowp"/><path d="M640 0 L600 120 L670 190 L610 300 L690 380 L640 470" stroke="#fff" stroke-width="3" fill="none"/><path d="M670 190 L790 240 L850 330 M610 300 L500 330 L430 420 M600 120 L480 100" stroke="#ff7acb" stroke-width="5" fill="none" class="glowp"/></svg>`);
}
function bgCapital() {
  const u = 'y' + (UID++), R = rng(51);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#5aa8f0'], [1, '#fde7c8']])}</defs><rect width="1280" height="720" fill="url(#${u}s)"/>`;
  s += `<path d="M0 420 L200 330 L420 400 L640 300 L860 400 L1080 330 L1280 410 L1280 520 L0 520Z" fill="#9fbfe4" opacity=".6"/>`;
  s += `<g fill="#c4cdee" stroke="#8a96c8" stroke-width="3"><rect x="520" y="130" width="240" height="330"/><rect x="470" y="210" width="62" height="250"/><rect x="748" y="210" width="62" height="250"/></g><g fill="#5a6ab8"><path d="M514 130 L640 30 L766 130Z M462 210 L501 135 L540 210Z M740 210 L779 135 L818 210Z"/></g><rect x="610" y="330" width="60" height="130" rx="30" fill="#3a3a78"/>`;
  const W = ['#ecd9b2', '#e0cca6', '#f0dcb4'], Rf = ['#b8483a', '#3f6a9e', '#c0553f', '#4f7bb0'];
  for (let i = 0; i < 9; i++) if (i < 3 || i > 5) s += house(i * 150 - 20, 520, 130, 100 + R() * 40, W[i % 3], Rf[i % 4], u, R);
  s += `<path d="M560 720 L720 720 L680 520 L600 520Z" fill="#bfb09a"/><rect y="560" width="1280" height="160" fill="#a89880" opacity=".0"/>`;
  s += `<path d="M0 560 L1280 560 L1280 720 L0 720Z" fill="#b9a98f"/>`;
  for (let i = 0; i < 70; i++) s += `<ellipse cx="${f1(R() * 1280)}" cy="${f1(570 + R() * 140)}" rx="${f1(20 + R() * 20)}" ry="6" fill="#cdbfa6" stroke="#8a7a62" stroke-width="1"/>`;
  [[200, '#e0524d'], [1000, '#3f6aa8']].forEach(([x, c]) => { s += `<rect x="${x}" y="440" width="6" height="140" fill="#6b4526"/><path d="M${x + 6} 446 h60 v90 l-30 -20 l-30 20z" fill="${c}"/>`; });
  return s + '</svg>';
}
function bgLibrary() {
  const u = 'b' + (UID++), R = rng(61);
  let s = SV() + `<defs>${lg(u + 'w', [[0, '#2a1a14'], [1, '#120a08']])}${rg(u + 'l', [[0, '#ffd88a', .7], [1, '#ffd88a', 0]])}</defs><rect width="1280" height="720" fill="url(#${u}w)"/>`;
  for (let x = 0; x < 1280; x += 320) {
    s += `<rect x="${x + 20}" y="40" width="280" height="560" fill="#3a2418" stroke="#1b0f09" stroke-width="6"/>`;
    for (let r = 0; r < 6; r++) {
      const y0 = 48 + r * 93; s += `<rect x="${x + 20}" y="${y0 + 85}" width="280" height="8" fill="#5a3a24"/>`;
      let bx = x + 30; while (bx < x + 285) { const w = 10 + R() * 14, h = 50 + R() * 30; s += `<rect x="${f1(bx)}" y="${f1(y0 + 85 - h)}" width="${f1(w)}" height="${f1(h)}" fill="${['#8a3a3a', '#3a5a8a', '#4a7a4a', '#a8823a', '#6a4a8a'][R() * 5 | 0]}"/>`; bx += w + 1; }
    }
  }
  s += `<rect y="600" width="1280" height="120" fill="#2a170c"/><rect x="430" y="540" width="420" height="30" rx="6" fill="#6b4020"/><rect x="450" y="570" width="24" height="80" fill="#4a2a14"/><rect x="806" y="570" width="24" height="80" fill="#4a2a14"/>`;
  s += `<path d="M560 540 L640 520 L720 540 L640 560Z" fill="#f4ecd8"/><circle cx="640" cy="500" r="120" fill="url(#${u}l)" class="glowp"/>`;
  [[170, 590], [1110, 590]].forEach(([x, y]) => { s += `<rect x="${x}" y="${y}" width="10" height="40" fill="#e8dcc4"/><path d="M${x + 5} ${y} q-8 -18 0 -30 q8 12 0 30z" fill="#ffc94a" class="glowp"/><circle cx="${x + 5}" cy="${y - 14}" r="70" fill="url(#${u}l)" class="glowp"/>`; });
  return s + '</svg>';
}
function bgCamp() {
  return bgForest(false).replace('</svg>', `<rect width="1280" height="720" fill="#050a28" opacity=".62"/><ellipse cx="640" cy="610" rx="260" ry="70" fill="#ffb04a" opacity=".28" class="glowp"/><rect x="560" y="640" width="160" height="14" rx="6" fill="#4b2d17" transform="rotate(-6 640 647)"/><rect x="560" y="640" width="160" height="14" rx="6" fill="#5a3a20" transform="rotate(6 640 647)"/><path d="M590 640 L640 540 L690 640Z" fill="#ff8a1a" class="glowp"/><path d="M612 640 L640 580 L668 640Z" fill="#ffd25a"/></svg>`);
}
function bgCave() {
  const u = 'e' + (UID++), R = rng(71);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#0a0f2a'], [1, '#1a2a50']])}</defs><rect width="1280" height="720" fill="url(#${u}s)"/>`;
  for (let i = 0; i < 16; i++) { const x = R() * 1280, w = 20 + R() * 40; s += `<path d="M${f1(x)} 0 L${f1(x + w)} 0 L${f1(x + w / 2)} ${f1(80 + R() * 160)}Z" fill="#1d2c5a"/>`; }
  s += `<path d="M0 600 C300 560 900 560 1280 600 L1280 720 L0 720Z" fill="#14204a"/>`;
  const C = ['#7fd0ff', '#c79bff', '#ff8fc8', '#8fffe0'];
  for (let i = 0; i < 22; i++) { const x = R() * 1280, y = 480 + R() * 200, h = 50 + R() * 130, w = 18 + R() * 26, c = C[R() * 4 | 0]; s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(w * 3)}" ry="${f1(h * .5)}" fill="${c}" opacity=".12" class="${i % 3 ? '' : 'glowp'}"/><path d="M${f1(x - w)} ${f1(y)} L${f1(x - w * .4)} ${f1(y - h)} L${f1(x + w * .4)} ${f1(y - h * .9)} L${f1(x + w)} ${f1(y)}Z" fill="${c}" opacity=".82" stroke="#fff" stroke-width="1.5"/>`; }
  return s + '</svg>';
}
function bgGate() {
  const u = 'a' + (UID++), R = rng(81);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#080426'], [.6, '#3a1a6a'], [1, '#c8509a']])}${rg(u + 'p', [[0, '#fff', 1], [.4, '#9fd8ff', .7], [1, '#7a5aff', 0]])}</defs><rect width="1280" height="720" fill="url(#${u}s)"/>`;
  for (let i = 0; i < 80; i++) s += `<circle cx="${f1(R() * 1280)}" cy="${f1(R() * 500)}" r="${f1(.6 + R() * 1.4)}" fill="#fff" opacity=".7"/>`;
  s += `<circle cx="640" cy="300" r="230" fill="url(#${u}p)" class="glowp"/><circle cx="640" cy="300" r="190" fill="none" stroke="#fff" stroke-width="22"/><circle cx="640" cy="300" r="190" fill="none" stroke="#9fd8ff" stroke-width="40" opacity=".45" class="glowp"/>`;
  s += `<path d="M640 110 L610 200 L660 260 M830 300 L740 320 L700 370 M450 300 L540 280 L580 330" stroke="#ff7acb" stroke-width="6" fill="none" class="glowp"/>`;
  [[150, 180, 90], [1120, 220, 70], [260, 420, 60], [1020, 440, 80]].forEach(([x, y, w]) => { s += `<path d="M${x - w} ${y} Q${x} ${y + w} ${x + w} ${y}Z" fill="#2a2058"/><ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * .2}" fill="#4a3a90"/>`; });
  s += `<path d="M300 720 L400 600 L880 600 L980 720Z" fill="#3a2a78"/><rect x="400" y="590" width="480" height="14" fill="#6a5ac8"/>`;
  for (let i = 0; i < 6; i++) s += `<rect x="${330 + i * 6}" y="${700 - i * 18}" width="${620 - i * 12}" height="3" fill="#8a7ae8" opacity=".6"/>`;
  return s + '</svg>';
}
function shadeSVG() {
  const u = 'h' + (UID++);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800"><defs><radialGradient id="${u}"><stop offset="0" stop-color="#3a1a5a"/><stop offset="1" stop-color="#0a0414"/></radialGradient></defs><path d="M200 120 C110 120 90 260 110 380 C60 470 70 700 120 790 L280 790 C330 700 340 470 290 380 C310 260 290 120 200 120Z" fill="url(#${u})" opacity=".95"/><path d="M100 430 L40 530 M300 430 L360 530" stroke="#2a1040" stroke-width="22" stroke-linecap="round"/><ellipse cx="165" cy="250" rx="16" ry="9" fill="#ff5a9a" class="glowp"/><ellipse cx="235" cy="250" rx="16" ry="9" fill="#ff5a9a" class="glowp"/><path d="M160 310 Q200 340 240 310" stroke="#ff5a9a" stroke-width="5" fill="none"/></svg>`;
}

function bgLimbo() {
  const u = 'x' + (UID++), R = rng(91);
  let s = SV() + `<defs>${lg(u + 's', [[0, '#04031a'], [.5, '#1b1450'], [1, '#4a2a8a']])}${rg(u + 'g', [[0, '#fff', .9], [.4, '#9fd8ff', .5], [1, '#9fd8ff', 0]])}</defs><rect width="1280" height="720" fill="url(#${u}s)"/>`;
  for (let i = 0; i < 120; i++) s += `<circle cx="${f1(R() * 1280)}" cy="${f1(R() * 720)}" r="${f1(.6 + R() * 1.8)}" fill="#fff" opacity="${f1(.3 + R() * .6)}" class="${R() < .35 ? 'glowp' : ''}"/>`;
  s += `<path d="M0 640 C300 560 520 600 640 500 C760 400 980 440 1280 330" fill="none" stroke="#bfe6ff" stroke-width="26" opacity=".25" class="glowp"/><path d="M0 640 C300 560 520 600 640 500 C760 400 980 440 1280 330" fill="none" stroke="#fff" stroke-width="5" opacity=".8"/>`;
  for (let i = 0; i < 9; i++) { const x = 100 + i * 135, y = 600 - i * 36 + R() * 30; s += `<circle cx="${x}" cy="${f1(y)}" r="46" fill="url(#${u}g)" class="glowp"/><ellipse cx="${x}" cy="${f1(y)}" rx="9" ry="13" fill="#fff6dc"/>`; }
  return s + '</svg>';
}
function bgDawn() {
  return bgMeadow().replace('</svg>', `<rect width="1280" height="720" fill="#ff9ab0" opacity=".2"/><g fill="#5a3a50"><rect x="1010" y="380" width="90" height="70"/><path d="M996 380 L1055 330 L1114 380Z"/></g><rect x="1040" y="410" width="12" height="20" fill="#ffd88a"/></svg>`);
}
function wolfSVG() {
  const u = 'u' + (UID++);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800"><defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1a5a"/><stop offset="1" stop-color="#0a0414"/></linearGradient></defs>
<path d="M60 760 C40 600 90 520 130 480 L110 380 L160 420 L200 400 L250 420 L290 380 L270 480 C320 520 360 600 340 760Z" fill="url(#${u})"/><path d="M140 470 C140 440 160 430 200 430 C240 430 260 440 260 470 C260 520 230 560 200 560 C170 560 140 520 140 470Z" fill="#1a0a2e"/>
<path d="M120 400 L110 340 L160 390Z M280 400 L290 340 L240 390Z" fill="#2a1040"/><ellipse cx="168" cy="476" rx="15" ry="9" fill="#ff5a9a" class="glowp"/><ellipse cx="232" cy="476" rx="15" ry="9" fill="#ff5a9a" class="glowp"/>
<path d="M170 530 L180 560 L190 534 M210 534 L220 560 L230 530" fill="#fff"/><path d="M40 680 C0 640 20 560 60 540 M360 680 C400 640 380 560 340 540" stroke="#2a1040" stroke-width="22" fill="none" stroke-linecap="round"/></svg>`;
}
function golemSVG() {
  const u = 'm' + (UID++);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800"><defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a8c9e"/><stop offset="1" stop-color="#4a4c5e"/></linearGradient></defs>
<rect x="110" y="330" width="180" height="260" rx="20" fill="url(#${u})" stroke="#2a2d3c" stroke-width="5"/><rect x="150" y="200" width="100" height="120" rx="16" fill="url(#${u})" stroke="#2a2d3c" stroke-width="5"/>
<rect x="30" y="350" width="80" height="250" rx="22" fill="url(#${u})" stroke="#2a2d3c" stroke-width="5"/><rect x="290" y="350" width="80" height="250" rx="22" fill="url(#${u})" stroke="#2a2d3c" stroke-width="5"/>
<rect x="120" y="590" width="60" height="190" rx="14" fill="url(#${u})" stroke="#2a2d3c" stroke-width="5"/><rect x="220" y="590" width="60" height="190" rx="14" fill="url(#${u})" stroke="#2a2d3c" stroke-width="5"/>
<ellipse cx="178" cy="255" rx="13" ry="9" fill="#7fd0ff" class="glowp"/><ellipse cx="222" cy="255" rx="13" ry="9" fill="#7fd0ff" class="glowp"/><path d="M175 295 L225 295" stroke="#2a2d3c" stroke-width="6"/>
<circle cx="200" cy="440" r="30" fill="none" stroke="#7fd0ff" stroke-width="5" class="glowp"/><circle cx="200" cy="440" r="10" fill="#7fd0ff" class="glowp"/><path d="M130 360 L160 400 M270 520 L240 560" stroke="#2a2d3c" stroke-width="4"/></svg>`;
}
function wispSVG() {
  const u = 'w' + (UID++);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800"><defs><radialGradient id="${u}" cx=".5" cy=".4"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#9fd8ff"/><stop offset="1" stop-color="#5a3fd0" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="200" cy="520" rx="170" ry="190" fill="url(#${u})" class="glowp"/><path d="M200 330 C120 400 110 560 150 640 Q200 700 250 640 C290 560 280 400 200 330Z" fill="#dff3ff" stroke="#9fd8ff" stroke-width="4" opacity=".92"/>
<ellipse cx="170" cy="500" rx="13" ry="19" fill="${INK}"/><ellipse cx="230" cy="500" rx="13" ry="19" fill="${INK}"/><circle cx="165" cy="493" r="5" fill="#fff"/><circle cx="225" cy="493" r="5" fill="#fff"/><path d="M184 545 Q200 560 216 545" fill="none" stroke="#a8484f" stroke-width="4" stroke-linecap="round"/><ellipse cx="146" cy="538" rx="14" ry="8" fill="#ff8aa0" opacity=".5"/><ellipse cx="254" cy="538" rx="14" ry="8" fill="#ff8aa0" opacity=".5"/>
<path d="M200 330 q-10 -40 6 -70 q14 30 -6 70z" fill="#fff6dc" class="glowp"/></svg>`;
}

const BG_ART = { limbo: bgLimbo, dawn: bgDawn, ruins: bgRuins, bakery: bgBakery, guild: bgGuild, festival: bgFestival, dream: bgDream, rift: bgRift, capital: bgCapital, library: bgLibrary, camp: bgCamp, cave: bgCave, gate: bgGate, title: bgTitle, rain: bgRain, meadow: bgMeadow, cottage: bgCottage, bedroom: bgBedroom, village: bgVillage, forest: () => bgForest(false), porch: () => bgForest(true) };
function bgHTML(id) {
  if (FILES.bg[id]) return `<img src="${FILES.bg[id]}" alt="">`;
  return (BG_ART[id] || BG_ART.title)();
}
const BG_FX = { title: 'sparkle', rain: 'rain', meadow: 'petals', cottage: 'motes', bedroom: 'motes', village: 'petals', forest: 'motes', porch: 'motes', ruins: 'motes', bakery: 'motes', guild: 'motes', festival: 'sparkle', dream: 'motes', rift: 'motes', capital: 'petals', library: 'motes', camp: 'motes', cave: 'sparkle', gate: 'sparkle', limbo: 'sparkle', dawn: 'petals' };
const BG_NAMES = { title: 'Twilight Realm', rain: 'Rainy City', meadow: 'Green Meadow', cottage: "Ara's Cottage", bedroom: 'Cottage Bedroom', village: 'Village Lissel', forest: 'Forest', porch: 'Cottage Porch', ruins: 'Ancient Ruins', guild: 'Adventurers Guild', bakery: 'Bakery of Bernard', festival: 'Lantern Festival', dream: 'Fragmen Mimpi', rift: 'Retakan Langit', capital: 'Ibu Kota Valmoor', library: 'Perpustakaan Kuno', camp: 'Api Unggun', cave: 'Gua Cermin', gate: 'Gerbang Jiwa', limbo: 'Ruang di Antara', dawn: 'Fajar Lissel' };

/* ============================== AUDIO ============================= */
const Snd = (() => {
  let ctx, bgmBus, sfxBus, reverb, noiseBuf, cur = null, pending = null;
  const INST = {
    piano: { wave: 'triangle', parts: [[1, 1], [2, .3, 'sine'], [3, .08, 'sine']], atk: .006, tau: .5, dur: 2.4, lp: 3400, lpEnd: 800 },
    pluck: { wave: 'sawtooth', parts: [[1, .55], [2, .12, 'triangle']], atk: .003, tau: .2, dur: 1.2, lp: 2800, lpEnd: 500 },
    bell:  { wave: 'sine', parts: [[1, 1], [2.76, .16], [5.4, .04]], atk: .003, tau: .55, dur: 2.6, lp: 6000 },
    pad:   { wave: 'sine', parts: [[1, .7], [1.004, .5, 'triangle']], atk: 1.1, tau: .5, dur: 4, lp: 1800, sus: 1 },
    pizz:  { wave: 'triangle', parts: [[1, 1]], atk: .002, tau: .06, dur: .35, lp: 2400 },
    bass:  { wave: 'sine', parts: [[1, 1], [2, .22]], atk: .01, tau: .45, dur: 1.8, lp: 700 }
  };
  const CH = { M: [0, 4, 7, 12], M7: [0, 4, 7, 11], m: [0, 3, 7, 12], m7: [0, 3, 7, 10] };
  const SC = { maj: [0, 2, 4, 7, 9], min: [0, 3, 5, 7, 10] };
  const TRACKS = {
    menu:      { bpm: 68, key: 60, prog: [[0, 'M7'], [9, 'm7'], [5, 'M7'], [7, 'M']], arp: [0, 1, 2, 3, 2, 1, 2, 1], inst: 'piano', pad: 1, lead: { inst: 'bell', p: .26, sc: 'maj', o: 12 } },
    wonder:    { bpm: 76, key: 65, prog: [[0, 'M7'], [2, 'M'], [4, 'm7'], [7, 'M']], arp: [0, 2, 1, 3, 2, 3, 1, 2], inst: 'piano', pad: 1, lead: { inst: 'bell', p: .3, sc: 'maj', o: 12 } },
    emotional: { bpm: 54, key: 57, prog: [[0, 'm7'], [8, 'M7'], [3, 'M'], [7, 'M']], arp: [0, null, 2, null, 1, null, 3, null], inst: 'piano', pad: 1, lead: { inst: 'piano', p: .3, sc: 'min', o: 12 } },
    rain:      { bpm: 58, key: 62, prog: [[0, 'm'], [8, 'M7'], [3, 'M'], [10, 'M']], arp: [0, null, 1, 2, null, 1, 3, null], inst: 'piano', pad: 1, lead: { inst: 'piano', p: .24, sc: 'min', o: 12 }, rain: 1 },
    cottage:   { bpm: 92, key: 55, prog: [[0, 'M'], [5, 'M'], [4, 'm'], [2, 'M']], arp: [0, 2, 1, 2, 3, 2, 1, 2], inst: 'pluck', pad: 0, lead: { inst: 'bell', p: .2, sc: 'maj', o: 24 } },
    village:   { bpm: 84, key: 62, prog: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']], arp: [0, 1, 2, 1, 3, 2, 1, 2], inst: 'bell', pad: 1, lead: { inst: 'piano', p: .3, sc: 'maj', o: 12 } },
    mystery:   { bpm: 60, key: 57, prog: [[0, 'm'], [5, 'm'], [3, 'M'], [7, 'M']], arp: [0, 2, 1, 3, 2, 1, 3, 2], inst: 'piano', pad: 1, lead: { inst: 'bell', p: .22, sc: 'min', o: 12 } },
    battle:    { bpm: 132, key: 57, prog: [[0, 'm'], [8, 'M'], [5, 'm'], [7, 'M']], arp: [0, 2, 1, 3, 0, 2, 3, 1], inst: 'pluck', pad: 0, bassAt: [0, 2, 4, 6], lead: { inst: 'bell', p: .5, sc: 'min', o: 12 } },
    travel:    { bpm: 104, key: 60, prog: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']], arp: [0, 1, 2, 1, 3, 2, 1, 2], inst: 'pluck', pad: 1, lead: { inst: 'bell', p: .32, sc: 'maj', o: 12 } },
    sad:       { bpm: 50, key: 57, prog: [[0, 'm7'], [5, 'M7'], [3, 'M'], [10, 'M']], arp: [0, null, 1, null, 2, null, 1, null], inst: 'piano', pad: 1, lead: { inst: 'piano', p: .34, sc: 'min', o: 12 } },
    hope:      { bpm: 74, key: 64, prog: [[0, 'M7'], [7, 'M'], [9, 'm7'], [5, 'M7']], arp: [0, 1, 2, 3, 2, 1, 3, 2], inst: 'piano', pad: 1, lead: { inst: 'bell', p: .36, sc: 'maj', o: 12 } },
    limbo:     { bpm: 48, key: 52, prog: [[0, 'm7'], [8, 'M7'], [5, 'M7'], [7, 'M']], arp: [0, null, null, 2, null, 1, null, null], inst: 'bell', pad: 1, lead: { inst: 'bell', p: .22, sc: 'min', o: 24 } },
    finale:    { bpm: 66, key: 60, prog: [[0, 'M7'], [9, 'm7'], [5, 'M7'], [7, 'M'], [0, 'M7'], [4, 'm7'], [5, 'M7'], [7, 'M']], arp: [0, 1, 2, 3, 2, 1, 3, 2], inst: 'piano', pad: 1, lead: { inst: 'bell', p: .4, sc: 'maj', o: 12 } },
    funny:     { bpm: 124, key: 60, prog: [[0, 'M'], [5, 'M'], [7, 'M'], [0, 'M']], arp: [0, null, 2, null, 1, null, 2, 3], inst: 'pizz', pad: 0, bassAt: [0, 4], swing: .18, lead: { inst: 'bell', p: .5, sc: 'maj', o: 12 } }
  };
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const ext = FILES.music;

  function impulse(sec) {
    const n = ctx.sampleRate * sec | 0, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    return b;
  }
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    bgmBus = ctx.createGain(); sfxBus = ctx.createGain();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    bgmBus.connect(comp); sfxBus.connect(comp);
    reverb = ctx.createConvolver(); reverb.buffer = impulse(2.6); reverb.connect(bgmBus);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    apply(); if (ctx.state === 'suspended') ctx.resume();
    if (pending !== null) { const p = pending; pending = null; playBgm(p); }
  }
  function apply() {
    if (!ctx) return;
    bgmBus.gain.setTargetAtTime(cfg.mute ? 0 : cfg.bgm * .9, ctx.currentTime, .05);
    sfxBus.gain.setTargetAtTime(cfg.mute ? 0 : cfg.sfx, ctx.currentTime, .05);
  }
  function voice(t, when, f, vel, o, dur) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(), d = dur || o.dur;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(o.lp, when);
    if (o.lpEnd) lp.frequency.exponentialRampToValueAtTime(o.lpEnd, when + d);
    g.gain.setValueAtTime(.0001, when); g.gain.linearRampToValueAtTime(vel, when + o.atk);
    if (o.sus) g.gain.setTargetAtTime(0, when + d, o.tau); else g.gain.setTargetAtTime(0, when + o.atk, o.tau);
    lp.connect(g); g.connect(t.out);
    o.parts.forEach(([m, a, w]) => { const os = ctx.createOscillator(); os.type = w || o.wave; os.frequency.value = f * m; const pg = ctx.createGain(); pg.gain.value = a; os.connect(pg); pg.connect(lp); os.start(when); os.stop(when + d + 2.2); });
  }
  function leadNote(d, t) {
    const sc = SC[d.lead.sc], len = sc.length * 2;
    t.li = clamp((t.li == null ? 5 : t.li) + (Math.random() * 5 | 0) - 2, 0, len - 1);
    return d.key + d.lead.o + sc[t.li % sc.length] + 12 * Math.floor(t.li / sc.length);
  }
  function playStep(t, d, step, when, sd) {
    const bar = Math.floor(step / 8) % d.prog.length, s = step % 8, [root, q] = d.prog[bar], tones = CH[q];
    if ((d.bassAt || [0]).includes(s)) voice(t, when, mtof(d.key + root - 12), .15, INST[d.inst === 'pizz' ? 'pizz' : 'bass'], d.inst === 'pizz' ? .3 : sd * 7);
    if (s === 0 && d.pad) tones.slice(0, 3).forEach(n => voice(t, when, mtof(d.key + root + n), .03, INST.pad, sd * 8 * .98));
    const a = d.arp[s];
    if (a != null) voice(t, when, mtof(d.key + root + tones[a % 4] + (a >= 4 ? 12 : 0)), .09 + (s === 0 ? .03 : 0), INST[d.inst]);
    if (Math.random() < d.lead.p * (s % 2 === 0 ? 1.3 : .5)) voice(t, when, mtof(leadNote(d, t)), .07, INST[d.lead.inst]);
  }
  function startRain(t) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.value = .16; src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(t.out); src.start(); t.noise = src;
  }
  function playBgm(id) {
    if (!ctx) { pending = id; return; }
    if (cur && cur.id === id) return;
    if (cur) fadeOut(cur);
    cur = null;
    if (!id || (!TRACKS[id] && !ext.has(id))) return;
    const t = { id, out: ctx.createGain(), timer: null, step: 0, next: ctx.currentTime + .2 };
    t.out.gain.value = 0; t.out.connect(bgmBus);
    const rs = ctx.createGain(); rs.gain.value = .32; t.out.connect(rs); rs.connect(reverb);
    t.out.gain.setTargetAtTime(1, ctx.currentTime, .8);
    if (ext.has(id)) {
      const a = new Audio(`assets/music/${id}.mp3`); a.loop = true; a.crossOrigin = 'anonymous';
      try { const src = ctx.createMediaElementSource(a); src.connect(t.out); a.play().catch(() => {}); t.audio = a; } catch (e) {}
    } else {
      const d = TRACKS[id]; if (d.rain) startRain(t);
      const sd = 60 / d.bpm / 2;
      t.timer = setInterval(() => {
        while (t.next < ctx.currentTime + .5) {
          const sw = (t.step % 2 && d.swing) ? sd * d.swing : 0;
          playStep(t, d, t.step, t.next + sw, sd); t.step++; t.next += sd;
        }
      }, 100);
    }
    cur = t;
  }
  function fadeOut(t) {
    t.out.gain.cancelScheduledValues(ctx.currentTime); t.out.gain.setTargetAtTime(0, ctx.currentTime, .5);
    clearInterval(t.timer);
    setTimeout(() => { try { if (t.noise) t.noise.stop(); if (t.audio) t.audio.pause(); t.out.disconnect(); } catch (e) {} }, 3000);
  }
  function sfx(id) {
    if (!ctx || cfg.mute) return; const t = ctx.currentTime;
    const tone = (a, b, dur, type, vol, dl = 0) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(a, t + dl); if (b) o.frequency.exponentialRampToValueAtTime(b, t + dl + dur); g.gain.setValueAtTime(vol, t + dl); g.gain.exponentialRampToValueAtTime(.0001, t + dl + dur); o.connect(g); g.connect(sfxBus); o.start(t + dl); o.stop(t + dl + dur + .03); };
    const noise = (dur, a, b, vol, type = 'bandpass', dl = 0) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(a, t + dl); if (b) f.frequency.exponentialRampToValueAtTime(b, t + dl + dur); const g = ctx.createGain(); g.gain.setValueAtTime(vol, t + dl); g.gain.exponentialRampToValueAtTime(.0001, t + dl + dur); s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t + dl); s.stop(t + dl + dur + .05); };
    switch (id) {
      case 'click': tone(900, 1400, .07, 'sine', .2); break;
      case 'tick': tone(1300, 1000, .025, 'triangle', .035); break;
      case 'next': tone(620, 820, .06, 'sine', .08); break;
      case 'choice': tone(660, 990, .12, 'sine', .2); tone(990, 1320, .14, 'sine', .14, .07); break;
      case 'whoosh': noise(.7, 400, 3200, .3); break;
      case 'thud': tone(110, 40, .35, 'sine', .55); noise(.25, 400, 80, .35, 'lowpass'); break;
      case 'thunder': noise(2.6, 300, 50, .6, 'lowpass', .1); tone(60, 34, 2, 'sine', .35); break;
      case 'step': for (let i = 0; i < 5; i++) noise(.08, 800, 300, .14, 'bandpass', i * .33); break;
      case 'chime': [880, 1109, 1319, 1760].forEach((f, i) => tone(f, null, 1.3, 'sine', .11, i * .12)); break;
      case 'meow': tone(650, 1050, .18, 'triangle', .15); tone(1050, 620, .3, 'triangle', .15, .16); break;
      case 'crack': noise(.7, 3000, 200, .5); tone(80, 30, .7, 'sawtooth', .3); break;
      case 'clash': noise(.18, 5000, 2000, .4); tone(1200, 500, .2, 'square', .12); break;
      case 'roar': tone(120, 60, .9, 'sawtooth', .3); noise(.8, 600, 120, .3); break;
      case 'heal': [523, 659, 784, 1047].forEach((f, i) => tone(f, null, 1, 'sine', .1, i * .1)); break;
      case 'heartbeat': tone(70, 40, .18, 'sine', .5); tone(70, 40, .18, 'sine', .4, .28); tone(70, 40, .18, 'sine', .5, 1.1); tone(70, 40, .18, 'sine', .4, 1.38); break;
      case 'wind': noise(2.4, 300, 1400, .16, 'bandpass'); break;
      case 'slash': noise(.18, 6000, 1500, .4); tone(1800, 600, .14, 'sawtooth', .18); break;
      case 'hit': tone(160, 50, .22, 'square', .3); noise(.2, 900, 150, .35, 'lowpass'); break;
      case 'magic': [440, 660, 880, 1320, 1760].forEach((f, i) => tone(f, f * 1.5, .4, 'sine', .1, i * .05)); noise(.5, 1000, 5000, .1); break;
      case 'shield': tone(300, 900, .3, 'triangle', .18); tone(600, 1200, .4, 'sine', .12, .08); break;
      case 'howl': tone(300, 700, .6, 'sawtooth', .16); tone(700, 380, .8, 'sawtooth', .14, .6); break;
      case 'rumble': noise(1.4, 200, 50, .5, 'lowpass'); tone(50, 30, 1.2, 'sine', .4); break;
      case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, null, .8, 'triangle', .14, i * .1)); break;
      case 'splash': noise(.5, 2000, 700, .22); noise(.4, 1500, 600, .16, 'bandpass', .12); break;
    }
  }
  return { init, apply, playBgm, sfx, get cur() { return cur && cur.id; } };
})();

/* ============================== FX LAYER ========================== */
const FX = { cv: $('#fx'), c: null, mode: 'none', P: [], w: 0, h: 0, last: 0 };
function fxResize() {
  const d = Math.min(window.devicePixelRatio || 1, 2);
  FX.w = innerWidth; FX.h = innerHeight; FX.cv.width = FX.w * d; FX.cv.height = FX.h * d;
  FX.c = FX.cv.getContext('2d'); FX.c.setTransform(d, 0, 0, d, 0, 0);
}
function fxSpawn(init) {
  const r = Math.random, w = FX.w, h = FX.h;
  switch (FX.mode) {
    case 'rain': return { x: r() * w * 1.25, y: init ? r() * h : -30, l: 12 + r() * 20, v: 900 + r() * 500, a: .12 + r() * .3 };
    case 'sparkle': return { x: r() * w, y: init ? r() * h : h + 10, r: 1 + r() * 2.6, vy: -(8 + r() * 22), vx: (r() - .5) * 12, ph: r() * 6.28, hue: r() < .5 ? '255,226,150' : r() < .5 ? '170,200,255' : '255,255,255' };
    case 'motes': return { x: r() * w, y: init ? r() * h : h + 10, r: 1.2 + r() * 2.8, vy: -(4 + r() * 12), vx: (r() - .5) * 10, ph: r() * 6.28 };
    case 'petals': return { x: init ? r() * w : -20, y: init ? r() * h : r() * h * .6, r: 3 + r() * 3.5, vx: 25 + r() * 35, vy: 18 + r() * 30, rot: r() * 6.28, ph: r() * 6.28, col: r() < .6 ? '255,190,215' : '255,255,255' };
  }
  return null;
}
function fxMode(m) {
  FX.mode = m || 'none'; FX.P = [];
  const n = { rain: 190, sparkle: 80, motes: 46, petals: 34 }[FX.mode] || 0;
  for (let i = 0; i < n; i++) FX.P.push(fxSpawn(true));
  if (FX.c) FX.c.clearRect(0, 0, FX.w, FX.h);
}
function fxLoop(now) {
  requestAnimationFrame(fxLoop);
  const dt = Math.min((now - FX.last) / 1000 || 0, .05); FX.last = now;
  const c = FX.c; if (!c || FX.mode === 'none') return;
  c.clearRect(0, 0, FX.w, FX.h);
  for (let i = 0; i < FX.P.length; i++) {
    const p = FX.P[i];
    if (FX.mode === 'rain') {
      p.x -= p.v * .18 * dt; p.y += p.v * dt;
      c.strokeStyle = `rgba(190,210,255,${p.a})`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + p.l * .18, p.y - p.l); c.stroke();
      if (p.y > FX.h + 10) FX.P[i] = fxSpawn(false);
    } else if (FX.mode === 'petals') {
      p.ph += dt * 2; p.x += p.vx * dt + Math.sin(p.ph) * 18 * dt; p.y += p.vy * dt; p.rot += dt * 2;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = `rgba(${p.col},.8)`; c.beginPath(); c.ellipse(0, 0, p.r, p.r * .55, 0, 0, 6.28); c.fill(); c.restore();
      if (p.x > FX.w + 20 || p.y > FX.h + 20) FX.P[i] = fxSpawn(false);
    } else {
      p.ph += dt * 1.6; p.x += (p.vx + Math.sin(p.ph) * 10) * dt; p.y += p.vy * dt;
      const a = .35 + .4 * Math.sin(p.ph * 1.4), col = p.hue || '255,226,150';
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r * 5, 0, 6.28); c.fill();
      c.fillStyle = `rgba(255,255,255,${a + .2})`; c.beginPath(); c.arc(p.x, p.y, p.r * .6, 0, 6.28); c.fill();
      if (p.y < -20) FX.P[i] = fxSpawn(false);
    }
  }
}

/* ============================== STORY ============================= */
const bg = (id, ms = 1000, tone = 'day') => ({ t: 'bg', id, ms, tone });
const bgm = id => ({ t: 'bgm', id });
const show = (who, expr, pos) => ({ t: 'show', who, expr, pos });
const hide = who => ({ t: 'hide', who });
const n = (x, ex) => ({ t: 'say', who: null, x, ex });
const g = (x, e, ex) => ({ t: 'say', who: 'Gyro', x, ex: Object.assign({ gyro: e }, ex) });
const a = (x, e, ex) => ({ t: 'say', who: 'Ara', x, ex: Object.assign({ ara: e }, ex) });
const sc = (id, tone, m) => [fade('black', 800), hide('gyro'), hide('ara'), hide('selene'), hide('shiro'), hide('shade'), hide('observer'), bg(id, 10, tone || 'day'), bgm(m), wait(250), fade('clear', 900)];
const sl = (x, e) => ({ t: 'say', who: 'Selene', x, ex: { selene: e } });
const sd = (x, ex) => ({ t: 'say', who: 'Selene', x, ex: { selene: ex } });
const ob = x => ({ t: 'say', who: 'Sang Pengamat', x, ex: { observer: 'neutral' } });
const np = (w, x) => ({ t: 'say', who: w, x, ex: {} });
const sh = (x, e) => ({ t: 'say', who: 'Shiro', x, ex: { shiro: e } });
const th = (x, e) => ({ t: 'say', who: 'Gyro', x, think: 1, ex: { gyro: e } });
const fade = (to, ms = 900) => ({ t: 'fade', to, ms });
const chap = (num, title, sub) => ({ t: 'chapter', num, title, sub });
const label = nm => ({ t: 'label', n: nm });
const go = nm => ({ t: 'goto', n: nm });
const ch = (...o) => ({ t: 'choice', o: o.map(([x, j]) => ({ x, j })) });
const sfx = id => ({ t: 'sfx', id });
const shake = () => ({ t: 'shake' });
const flash = () => ({ t: 'flash' });
const cg = id => ({ t: 'cg', id });
const wait = ms => ({ t: 'wait', ms });

const hit = () => [sfx('slash'), shake(), sfx('hit')];
const STORY = [
  /* ---------------- BAB 1 ---------------- */
  chap('BAB 1', 'Dunia yang Tidak Kukenal', 'A SECOND CHANCE'),
  bg('rain', 10), bgm('rain'), fade('clear', 1600),
  n('Hujan turun deras malam itu. Jalanan kota dipenuhi pantulan lampu neon yang berkilauan di atas aspal basah. Namun, bagi Hanaki Gyro, semuanya terasa begitu suram.'),
  show('gyro', 'sad', 'center'),
  n('Malam itu, pikirannya dipenuhi berbagai macam hal. Kegagalan, penyesalan, dan perkataan orang-orang yang terus terngiang di kepalanya.'),
  n('Ia merasa seperti seseorang yang tersesat di tengah keramaian. Ada begitu banyak orang di sekitarnya, tetapi tak satu pun terasa benar-benar dekat.'),
  n('Kemudian, semuanya perlahan menjadi sunyi.'),
  bgm('emotional'), sfx('whoosh'),
  n('Dan ketika kesadarannya kembali, dunia yang dikenalnya telah menghilang.'),
  fade('white', 1400), hide('gyro'), bg('meadow', 10), bgm('wonder'), wait(500), fade('clear', 1800),
  n('Saat membuka mata, cahaya terang menyilaukan pandangannya.'),
  n('Bukan cahaya lampu kota, melainkan sinar matahari dari langit biru jernih yang sama sekali tidak dikenalnya.'),
  n('Angin hangat berembus lembut. Ia terbaring di tengah padang rumput hijau, sementara beberapa burung kecil beterbangan di atasnya.'),
  show('gyro', 'surprised', 'center'),
  g('...Hah?', 'surprised'),
  n('Gyro perlahan bangkit dan mengamati sekelilingnya.', { gyro: 'neutral' }),
  th('Ia masih hidup?', 'surprised'),
  n('Ia memeriksa tubuhnya. Tidak ada luka yang terlihat. Bahkan, pakaian yang dikenakannya pun telah berubah menjadi pakaian sederhana berwarna cokelat, mirip seragam seorang petualang dalam permainan RPG.', { gyro: 'neutral' }),
  g('Ini... bukan rumah sakit?', 'surprised'),
  n('Ia mencoba berdiri, tetapi tubuhnya masih terasa lemas. Kepalanya sedikit pusing dan pandangannya belum sepenuhnya jelas.', { gyro: 'sad' }),
  n('Dunia ini terlalu nyata untuk disebut mimpi, tetapi terlalu asing untuk dianggap sebagai kenyataan.'),
  g('Kalau ini neraka... kenapa nggak ada api?', 'sad'),
  n('Gumamnya pelan.'),
  n('Tiba-tiba, suara langkah kaki terdengar mendekat. Pelan, ringan, dan penuh kehati-hatian.', { gyro: 'surprised' }), sfx('step'),
  n('Kemudian, muncullah sosok seorang gadis.'),
  show('gyro', 'surprised', 'left'), show('ara', 'smile', 'right'),
  n('Seorang gadis cantik dengan rambut perak yang diikat longgar dan mata ungu yang terlihat lembut. Sebuah tongkat sihir tersampir di punggungnya, sementara jubah biru pucat membalut tubuhnya.'),
  a('Heii... kamu baik-baik saja?', 'worried'),
  n('Tanyanya sambil mendekat. Gyro hanya terdiam.', { gyro: 'neutral' }),
  n('Gadis itu berlutut di sampingnya, kemudian menyentuh dahinya dengan punggung tangan.'),
  a('Demam... tubuhmu panas sekali. Kamu berasal dari mana? Apa kamu sendirian?', 'worried'),
  n('Gyro mencoba menjawab, tetapi suaranya tidak kunjung keluar. Ia hanya bisa mengangguk lemah.', { gyro: 'sad' }),
  n('Perlahan, matanya kembali terpejam karena kelelahan.'),
  n('Sebelum benar-benar kehilangan kesadaran, ia mendengar suara gadis itu sekali lagi.'),
  sfx('chime'),
  a('Tenang saja... kamu aman sekarang. Aku akan membawamu pulang.', 'smile'),
  n('Lalu, semuanya kembali gelap.'),
  fade('black', 1600), hide('gyro'), hide('ara'), bg('bedroom', 10), bgm('cottage'), wait(900), fade('clear', 1600),
  n('Ketika Gyro terbangun, ia sudah berada di tempat yang berbeda.'),
  n('Sebuah ruangan kayu sederhana yang terasa hangat. Cahaya matahari sore masuk melalui jendela kecil, sementara aroma sup sayuran memenuhi udara.'),
  n('Ia berbaring di atas tempat tidur empuk dengan selimut hangat yang menutupi tubuhnya.'),
  show('gyro', 'neutral', 'left'),
  n('Di dekat jendela, gadis yang ditemuinya tadi sedang mengaduk sup di dalam panci kecil.'),
  show('ara', 'smile', 'right'),
  a('Oh? Kamu sudah sadar.', 'smile'),
  a('Kamu tidur seharian penuh, tahu?', 'happy'),
  n('Gyro mencoba duduk, tetapi gadis itu segera menghampirinya.', { gyro: 'surprised' }),
  a('Pelan-pelan. Tubuhmu masih lemah.', 'worried'),
  g('Ini... di mana?', 'neutral'),
  n('Tanya Gyro dengan suara serak.'),
  a('Rumahku. Aku tinggal di pinggiran Desa Lissel.', 'smile'),
  n('Gadis itu meletakkan mangkuk di atas meja kecil sebelum memperkenalkan dirinya.'),
  a('Namaku Ara Karana. Aku seorang petualang... yah, bisa dibilang penyihir kelana.', 'happy'),
  n('Gyro menatap wajahnya. Rambut perak, mata ungu, tongkat sihir, dan pakaian khas seorang penyihir.', { gyro: 'surprised' }),
  n('Benar-benar seperti karakter heroine dalam permainan isekai.'),
  n('Namun, berbeda dengan karakter dalam permainan, Ara terlihat begitu nyata. Senyumnya, ekspresinya, bahkan cara bicaranya terasa alami.', { ara: 'smile' }),
  ch(['Aku... Hanaki Gyro. Tapi aku nggak tahu bagaimana bisa sampai di sini.', 'c1a'], ['Hanaki Gyro. ...Kenapa kamu menolongku?', 'c1b']),
  label('c1a'),
  g('Aku... Hanaki Gyro. Tapi aku nggak tahu bagaimana bisa sampai di sini.', 'sad'),
  go('c1j'),
  label('c1b'),
  g('Hanaki Gyro. ...Kenapa kamu menolongku?', 'neutral'),
  a('Karena kamu pingsan di tengah padang rumput. Siapa pun pasti akan melakukan hal yang sama.', 'smile'),
  g('Aku sendiri nggak tahu bagaimana bisa sampai di sini.', 'sad'),
  label('c1j'),
  n('Ara tidak bertanya lebih jauh. Ia hanya tersenyum dan menyodorkan semangkuk sup hangat.'),
  a('Nggak apa-apa. Kalau kamu mau cerita, nanti saja. Untuk sekarang, makan dulu. Kamu butuh tenaga.', 'smile'),
  bgm('emotional'),
  n('Gyro menerima mangkuk itu dengan tangan sedikit gemetar.', { gyro: 'sad' }),
  n('Untuk pertama kalinya setelah sekian lama, ia merasakan kehangatan dari seseorang yang bersedia memperhatikannya.', { gyro: 'smile' }),
  th('Aku sebenarnya berada di mana? Dan kenapa dunia ini terasa begitu berbeda dari tempat asalku?', 'sad'),
  fade('black', 1800), hide('gyro'), hide('ara'), wait(500),

  /* ---------------- BAB 2 ---------------- */
  chap('BAB 2', 'Ara, Si Penyelamat', 'Tiga hari kemudian'),
  bg('cottage', 10), bgm('cottage'), fade('clear', 1600),
  n('Tiga hari telah berlalu sejak Gyro terbangun di rumah Ara.'),
  show('gyro', 'neutral', 'center'),
  n('Kondisi tubuhnya mulai membaik. Demamnya sudah turun dan nafsu makannya perlahan kembali normal.'),
  n('Namun, pikirannya masih dipenuhi kebingungan.', { gyro: 'sad' }),
  n('Setiap kali mencoba mengingat bagaimana ia bisa sampai di dunia ini, ingatannya terasa seperti potongan puzzle yang tidak cocok satu sama lain.'),
  n('Selama beberapa hari terakhir, Gyro lebih banyak menghabiskan waktunya di dalam rumah. Kadang ia membantu Ara menyapu lantai, sesekali duduk di teras sambil memperhatikan hutan yang mengelilingi rumah tersebut.', { gyro: 'neutral' }),
  n('Ara tinggal sendirian. Meskipun begitu, rumahnya selalu terlihat rapi dan nyaman, mencerminkan kepribadian pemiliknya.'),
  hide('gyro'), bg('porch', 1200),
  show('gyro', 'neutral', 'left'), show('ara', 'smile', 'right'), show('shiro', 'neutral', 'center'),
  n('Gyro duduk di tangga depan sambil memperhatikan embun yang masih menempel di dedaunan.'),
  n('Di halaman, Ara sedang memandikan seekor kucing putih kecil.'), sfx('splash'),
  sh('Nyaa~', 'happy'), sfx('meow'),
  a('Kamu masih belum mau cerita dari mana asalmu, ya?', 'smile'),
  ch(['Nggak yakin kamu bakal percaya...', 'c2a'], ['Mungkin... suatu saat nanti. Tapi ceritanya aneh banget.', 'c2b']),
  label('c2a'),
  g('Nggak yakin kamu bakal percaya...', 'sad'),
  go('c2j'),
  label('c2b'),
  g('Mungkin... suatu saat nanti. Tapi ceritanya aneh banget.', 'neutral'),
  a('Aneh, ya? Hmm.', 'smile'),
  label('c2j'),
  n('Ara tersenyum kecil.'),
  a('Aku tinggal di dunia yang dipenuhi monster, sihir, bahkan slime yang bisa bicara. Menurutmu, masih ada hal yang nggak bisa kupercaya?', 'happy'),
  n('Gyro terdiam sebentar sebelum akhirnya tertawa pelan.', { gyro: 'smile' }),
  n('Itu pertama kalinya ia tertawa sejak... entah kapan.'),
  sh('Nyaa!', 'happy'),
  n('Setelah beberapa hari tinggal bersama Ara, Gyro mulai menyadari satu hal.', { gyro: 'neutral' }),
  n('Gadis itu tidak pernah memaksanya untuk bercerita. Ia juga tidak terlalu banyak bertanya mengenai masa lalunya.'),
  n('Ara hanya melakukan hal-hal sederhana. Menyiapkan makanan, memastikan Gyro beristirahat, dan sesekali mengajaknya berbincang.'),
  n('Hal-hal kecil yang selama ini terasa begitu jauh dari kehidupannya.', { gyro: 'smile' }),
  fade('black', 1400), hide('shiro'), wait(300),
  bg('bedroom', 10, 'night'), show('gyro', 'neutral', 'left'), show('ara', 'smile', 'right'), wait(500), fade('clear', 1400),
  n('Setiap malam, mereka tidur di ruangan yang sama, tetapi dipisahkan oleh sebuah tirai tipis. Ara tidur di atas kasur, sementara Gyro menggunakan tikar gulung yang telah disiapkan untuknya.'),
  n('Terkadang, mereka mengobrol sebelum tidur.'),
  g('Jadi, kamu tinggal sendirian terus selama ini?', 'neutral'),
  n('Tanya Gyro ketika malam mulai turun.'),
  a('Iya. Ayahku mantan petualang, tapi sudah lama pergi. Ibuku... meninggal waktu aku masih kecil.', 'worried'),
  n('Jawab Ara pelan. Gyro menoleh ke arahnya.'),
  g('Oh... maaf.', 'sad'),
  a('Nggak apa-apa. Itu sudah lama sekali.', 'smile'),
  n('Ara menghentikan aktivitasnya sejenak, kemudian menatap langit-langit kayu.'),
  a('Sejak itu, aku belajar melakukan banyak hal sendiri. Memasak, membersihkan rumah, mencari uang, bahkan memperbaiki beberapa peralatan.', 'smile'),
  g('Wah... kamu hebat juga.', 'smile'),
  a('Hehe, tentu saja! Aku ini penyihir kelana yang cukup terkenal, tahu?', 'happy'),
  n('Ara mengangkat dagunya dengan bangga. Gyro hanya tersenyum tipis.'),
  g('Terkenal di mana?', 'smile'),
  a('...Di sekitar desa.', 'worried'),
  g('Berarti cuma terkenal di desa sendiri?', 'smile'),
  a('Hei! Jangan meremehkanku!', 'angry'),
  n('Ara sedikit menggembungkan pipinya. Gyro tertawa kecil melihat reaksinya.', { gyro: 'smile' }),
  n('Suasana malam yang sebelumnya tenang kini dipenuhi percakapan ringan mereka.'),
  bgm('emotional'),
  n('Namun, setelah beberapa saat, Ara kembali berbicara.', { ara: 'smile' }),
  a('Kalau boleh tahu, bagaimana dengan keluargamu, Gyro?', 'neutral'),
  n('Senyum di wajah Gyro perlahan memudar. Ia terdiam cukup lama sebelum menjawab.', { gyro: 'sad' }),
  ch(['Entahlah... aku nggak terlalu ingin membicarakannya.', 'c3a'], ['...Mungkin suatu saat nanti aku bakal cerita. Tapi bukan malam ini.', 'c3b']),
  label('c3a'),
  g('Entahlah... aku nggak terlalu ingin membicarakannya.', 'sad'),
  go('c3j'),
  label('c3b'),
  g('...Mungkin suatu saat nanti aku bakal cerita. Tapi bukan malam ini.', 'sad'),
  label('c3j'),
  n('Ara memperhatikan ekspresinya.'),
  a('Begitu, ya.', 'worried'),
  n('Ia tidak melanjutkan pertanyaannya.'),
  a('Kalau begitu, nggak perlu dipaksakan. Kita bisa membicarakan hal lain.', 'smile'),
  n('Gyro menatap punggung Ara yang kini kembali berbaring.'),
  g('...Makasih.', 'neutral'),
  a('Untuk apa?', 'neutral'),
  g('Karena nggak banyak bertanya.', 'sad'),
  n('Ara tersenyum kecil.'),
  a('Sudah kubilang, kan? Kamu boleh cerita kapan saja kalau memang sudah siap.', 'smile'),
  n('Gyro tidak menjawab. Ia hanya memandangi langit-langit rumah, mencoba memahami perasaan aneh yang muncul di dalam dirinya.'),
  th('Gadis ini... benar-benar orang yang aneh.', 'neutral'),
  n('Namun, untuk pertama kalinya, ia tidak merasa keberatan dengan keanehan tersebut.', { gyro: 'smile' }),
  fade('black', 1600), hide('gyro'), hide('ara'), wait(400),
  bg('bedroom', 10, 'day'), bgm('funny'), wait(500), fade('clear', 1200),
  n('Keesokan paginya.'),
  show('gyro', 'sad', 'left'), show('ara', 'angry', 'right'), show('shiro', 'neutral', 'center'),
  shake(), sfx('thud'),
  a('GYROOO! BANGUN!', 'angry'),
  n('Suara keras Ara terdengar dari dekat tempat tidurnya.'),
  g('Ugh... lima menit lagi...', 'sad'),
  a('Nggak ada lima menit! Matahari sudah tinggi!', 'angry'),
  n('Gyro menarik selimut hingga menutupi kepalanya.'),
  ch(['Aku masih ngantuk...', 'c4a'], ['Tapi selimutnya hangat banget...', 'c4b']),
  label('c4a'),
  g('Aku masih ngantuk...', 'sad'),
  go('c4j'),
  label('c4b'),
  g('Tapi selimutnya hangat banget...', 'sad'),
  label('c4j'),
  n('Ara menghela napas panjang.'),
  a('Astaga... ternyata kamu tipe orang yang susah bangun, ya?', 'worried'),
  n('Ia kemudian menarik sedikit selimut Gyro.'),
  a('Kalau kamu terus begini, nanti aku makan sarapanmu sendiri.', 'smile'),
  n('Seketika Gyro membuka matanya.'),
  shake(),
  g('Jangan!', 'surprised'),
  sh('Nyaa!', 'surprised'), sfx('meow'),
  n('Ara tertawa puas.', { ara: 'happy' }),
  a('Hehe. Akhirnya bangun juga.', 'happy'),
  n('Gyro duduk sambil mengusap matanya.', { gyro: 'neutral' }),
  g('Licik banget...', 'neutral'),
  a('Terima kasih atas pujiannya!', 'happy'),
  g('Itu bukan pujian...', 'smile'),
  n('Pagi itu, rumah kecil di pinggiran Desa Lissel kembali dipenuhi suara mereka.'),
  n('Dan tanpa disadari Gyro, hari-harinya di dunia baru tersebut mulai terasa sedikit lebih menyenangkan.', { gyro: 'smile', ara: 'smile' }),
  fade('black', 1800), hide('gyro'), hide('ara'), hide('shiro'),
  bg('porch', 10, 'day'), bgm('cottage'), wait(400), fade('clear', 1400),
  chap('BAB 2', 'Ara, Si Penyelamat (lanjutan)', 'Beberapa jam kemudian'),
  show('gyro', 'neutral', 'left'), show('ara', 'happy', 'right'),
  a('Gyro, ikut aku ke desa, yuk!', 'happy'),
  g('Ke desa? Buat apa?', 'neutral'),
  a('Membeli bahan makanan. Persediaan di rumah sudah hampir habis.', 'smile'),
  g('Kenapa nggak pergi sendiri?', 'neutral'),
  a('Karena aku mau kamu ikut!', 'angry'),
  g('Alasan yang bagus.', 'smile'),
  a('Hei!', 'angry'),
  n('Mereka berjalan melewati jalan setapak di antara pepohonan. Sepanjang jalan, Ara terus bercerita tentang Desa Lissel: toko roti milik kakek yang galak, anak-anak di alun-alun, hingga pedagang yang pernah menjual ramuan dengan rasa sangat buruk.', { ara: 'smile' }),
  g('Sudah berapa lama kamu tinggal di sini?', 'neutral'),
  a('Sejak kecil. Tapi aku lebih sering bepergian, kadang jadi petualang, kadang mencari bahan ramuan.', 'smile'),
  g('Berarti kamu cukup berpengalaman.', 'smile'),
  a('Jelas! Aku bahkan pernah mengalahkan monster serigala sendirian!', 'happy'),
  g('Hebat juga.', 'smile'),
  a('...Sebenarnya, aku sempat lari dulu.', 'worried'),
  g('Hah?', 'surprised'),
  a('JANGAN KETAWA!', 'angry'), shake(),
  n('Gyro akhirnya tertawa, dan Ara hanya bisa menghela napas sambil memalingkan wajah.', { gyro: 'smile', ara: 'worried' }),
  fade('black', 900), hide('gyro'), hide('ara'), bg('village', 10), bgm('village'), wait(300), fade('clear', 1200),
  n('Desa Lissel ternyata jauh lebih ramai daripada yang dibayangkan Gyro. Rumah kayu berjejer di jalan berbatu, para pedagang menawarkan dagangan, dan anak-anak berlarian di sekitar air mancur.'),
  show('gyro', 'surprised', 'left'), show('ara', 'happy', 'right'),
  np('Penduduk', 'Pagi, Ara! Sudah lama tidak melihatmu. Siapa anak muda yang bersamamu?'),
  a('Ah, dia temanku. Namanya Gyro.', 'happy'),
  n('Gyro sedikit terkejut. Teman. Sebuah kata sederhana, tetapi entah kenapa terasa asing.', { gyro: 'surprised' }),
  g('Salam kenal.', 'neutral'),
  np('Penduduk', 'Salam kenal juga. Jaga dirimu baik-baik, Nak.'),
  g('Teman, ya?', 'neutral'),
  a('Memangnya kenapa?', 'neutral'),
  g('Nggak. Cuma... kamu memperkenalkanku seperti itu.', 'sad'),
  a('Kalau kamu nggak keberatan, aku ingin menganggapmu sebagai temanku.', 'smile'),
  g('...Aku nggak keberatan.', 'smile'),
  a('Bagus!', 'happy'),
  n('Ara kembali berjalan dengan langkah ringan. Tanpa disadarinya, Gyro tersenyum kecil.'),
  fade('black', 800), hide('gyro'), hide('ara'), bg('bakery', 10), bgm('cottage'), wait(300), fade('clear', 1000),
  n('Setelah berbelanja, Ara mengajak Gyro mampir ke toko roti. Aroma roti hangat langsung menyambut mereka.'),
  show('gyro', 'neutral', 'left'), show('ara', 'smile', 'right'),
  np('Kakek Bernard', 'Selamat datang! Oh, Ara? Lama tidak mampir.'),
  a('Pagi, Kakek Bernard! Kenalkan, ini Gyro. Dia sedang tinggal di rumahku untuk sementara.', 'happy'),
  np('Kakek Bernard', 'Hmm... wajah baru, ya? Dari desa sebelah?'),
  g('Ah... bisa dibilang begitu.', 'worried'),
  np('Kakek Bernard', 'Anak muda zaman sekarang memang aneh-aneh. Mau roti apa?'),
  a('Yang bulat itu! Dua!', 'happy'),
  n('Gyro mengeluarkan beberapa keping uang, tetapi Ara menahan tangannya.', { gyro: 'neutral' }),
  a('Biar aku yang bayar.', 'smile'),
  g('Nggak perlu. Aku punya uang.', 'neutral'),
  a('Tapi kamu belum punya pekerjaan. Pokoknya aku yang bayar.', 'angry'),
  g('Baiklah...', 'sad'),
  np('Kakek Bernard', 'Pasangan yang cukup menarik.'),
  a('APA?! BUKAN! BUKAN BEGITU!', 'surprised'), shake(),
  g('Kakek, kami cuma teman.', 'neutral'),
  np('Kakek Bernard', 'HAHAHA! Aku cuma bercanda!'),
  a('Kenapa hari ini semua orang menggangguku...', 'worried'),
  fade('black', 800), hide('gyro'), hide('ara'), bg('meadow', 10), bgm('emotional'), wait(300), fade('clear', 1200),
  n('Matahari mulai tenggelam ketika mereka meninggalkan desa. Suasana menjadi jauh lebih tenang.'),
  show('gyro', 'neutral', 'left'), show('ara', 'smile', 'right'),
  a('Bagaimana menurutmu tentang desa tadi?', 'smile'),
  g('Tempatnya bagus. Orang-orangnya juga ramah.', 'smile'),
  a('Kalau kamu sudah pulih sepenuhnya, apa yang akan kamu lakukan?', 'neutral'),
  g('Entahlah. Belum punya tujuan.', 'sad'),
  a('Kalau begitu, bagaimana kalau kamu tinggal sedikit lebih lama? Rumahku masih punya banyak tempat kosong. Lagipula... aku agak kesepian kalau sendirian.', 'worried'),
  n('Gyro terdiam. Ia tidak tahu harus menjawab apa.', { gyro: 'surprised' }),
  g('Kalau kamu nggak keberatan, aku akan tinggal.', 'smile'),
  a('Benarkah?! Yay! Berarti mulai besok kamu harus membantuku membersihkan rumah!', 'happy'),
  g('...Tunggu. Kenapa jadi begitu?', 'surprised'),
  a('Karena kamu sudah menjadi penghuni rumahku!', 'happy'),
  g('Sepertinya aku baru saja membuat keputusan yang buruk.', 'smile'),
  a('Sudah terlambat!', 'happy'),
  cg('sunset'),
  n('Dan sore itu, untuk pertama kalinya, Gyro tidak merasa perlu terburu-buru menuju hari esok.', { gyro: 'smile' }),
  cg(null),
  fade('black', 1400), hide('gyro'), hide('ara'), wait(400),

  /* ---------------- BAB 3 ---------------- */
  chap('BAB 3', 'Kehidupan Baru dan Rahasia yang Tersembunyi', 'Malam hari'),
  bg('porch', 10, 'night'), bgm('emotional'), fade('clear', 1600),
  show('gyro', 'sad', 'center'),
  n('Setelah makan malam, Gyro duduk sendirian di teras rumah Ara. Angin malam terasa dingin, tetapi langit yang dipenuhi bintang membuatnya enggan masuk.'),
  th('Sudah beberapa hari sejak aku terbangun di dunia ini. Bagaimana aku bisa sampai di sini? Dan kenapa aku masih mengingat dunia sebelumnya?', 'sad'),
  show('ara', 'smile', 'right'),
  a('Gyro? Kamu belum tidur? Ini, teh herbal.', 'smile'),
  g('Makasih. Susah tidur.', 'neutral'),
  a('Sejak pertama bertemu, aku merasa ada sesuatu yang berbeda darimu. Waktu kutemukan di padang rumput, kamu terlihat seperti seseorang yang sudah kehilangan seluruh harapannya.', 'worried'),
  n('Gyro terdiam.'),
  a('Aku nggak tahu apa yang sudah kamu alami. Tapi aku harap kamu bisa menemukan sesuatu yang membuatmu ingin tersenyum lagi.', 'smile'),
  g('...Ara. Makasih sudah menyelamatkanku.', 'smile'),
  a('Sama-sama.', 'happy'),
  a('Sudah malam. Ayo tidur! Oh, hampir lupa. Besok kamu yang mencuci piring!', 'happy'),
  g('HAH?!', 'surprised'),
  hide('ara'),
  g('Dasar penyihir aneh...', 'smile'),
  fade('black', 1400), hide('gyro'), wait(300),
  bg('ruins', 10, 'night'), bgm('wonder'), fade('clear', 1600),
  n('Sementara itu, jauh di dalam hutan, sebuah reruntuhan kuno mulai memancarkan cahaya samar. Simbol-simbol pada batu perlahan menyala.'), sfx('chime'),
  np('Sosok misterius', '...Akhirnya. Jiwa dari dunia lain telah tiba.'),
  np('Sosok misterius', 'Namun, mengapa kali ini... takdirnya terasa berbeda?'),
  flash(),
  n('Cahaya biru semakin terang. Lalu semuanya kembali sunyi.'),
  fade('black', 1400), wait(300),
  bg('cottage', 10, 'day'), bgm('funny'), fade('clear', 1200),
  n('Keesokan paginya, aroma sesuatu yang terbakar menyebar ke seluruh rumah.'),
  show('gyro', 'surprised', 'left'),
  a('AAAA! PANAS! PANAS!', 'surprised'), shake(),
  g('Ara?!', 'surprised'),
  show('ara', 'worried', 'right'),
  g('Kenapa ada asap sebanyak ini?', 'neutral'),
  a('...Mungkin apinya terlalu besar?', 'worried'),
  g('Geser sedikit.', 'neutral'),
  a('H-hei! Aku bisa mengatasinya sendiri!', 'angry'),
  n('Perut Ara tiba-tiba berbunyi. Keduanya terdiam.'),
  a('...Aku lapar.', 'worried'),
  g('Baiklah. Minggir dulu, koki.', 'smile'),
  a('Jangan panggil aku begitu!', 'angry'),
  n('Pagi itu Gyro mengambil alih dapur. Meski hanya telur dadar dan sup sayuran, hasilnya jauh lebih baik daripada masakan Ara.', { ara: 'smile' }),
  a('Kamu ternyata bisa memasak. Aku pikir kamu cuma bisa tidur.', 'smile'),
  g('...Aku mulai menyesal tinggal di sini.', 'smile'),
  a('Hehehe!', 'happy'),
  fade('black', 900), hide('gyro'), hide('ara'),
  chap('BAB 4', 'Petualang Pemula', 'Guild Petualang Lissel'),
  bg('guild', 10), bgm('village'), wait(300), fade('clear', 1000),
  n('Setelah sarapan, Ara mengajak Gyro ke pusat desa. Kali ini bukan ke pasar, melainkan ke sebuah bangunan besar berpapan kayu: ADVENTURERS GUILD — LISSEL BRANCH.'),
  show('gyro', 'surprised', 'left'), show('ara', 'happy', 'right'),
  g('Guild Petualang? Jadi, semacam kantor pekerjaan?', 'neutral'),
  a('...Kantor?', 'neutral'),
  g('Ah, lupakan.', 'smile'),
  n('Di dalam, para petualang berbincang, membersihkan perlengkapan, atau memelototi papan misi. Ada manusia, elf, dan beberapa ras yang belum pernah Gyro lihat.', { gyro: 'surprised' }),
  a('Selamat datang di dunia para petualang!', 'happy'),
  np('Liana', 'Selamat pagi, Ara. Lama tidak melihatmu. Mau mengambil misi?'),
  a('Yup! Tapi bukan itu saja. Aku ingin mendaftarkan temanku sebagai petualang!', 'happy'),
  n('Gyro mengisi formulir pendaftaran. Namun ketika sampai pada bagian asal daerah, ia berhenti. Ia tidak mungkin menuliskan nama kota dari dunia asalnya.', { gyro: 'worried' }),
  n('Setelah berpikir sejenak, ia menulis: "Tidak diketahui."'),
  np('Liana', 'Begitu rupanya.'),
  n('Liana tidak bertanya lebih jauh.'),
  np('Liana', 'Untuk sementara, kamu mendapat status petualang peringkat F.'),
  g('Peringkat F?', 'neutral'),
  a('Itu peringkat paling rendah! Tapi jangan khawatir, semua petualang mulai dari bawah!', 'happy'),
  g('Setidaknya aku nggak perlu khawatir kehilangan peringkat.', 'smile'),
  np('Liana', 'Sepertinya temanmu cukup santai, Ara.'),
  a('Kadang terlalu santai.', 'smile'),
  g('Hei.', 'neutral'),
  chap('BAB 5', 'Gadis dari Guild', 'Pertemuan yang tidak terduga'), fade('clear', 900),
  bgm('emotional'),
  n('Ketika pendaftaran selesai, terdengar suara dari belakang.'),
  show('selene', 'neutral', 'center'),
  sl('Jadi, kamu orang yang sedang tinggal bersama Ara?', 'neutral'),
  n('Seorang gadis berambut perak dengan mata biru pucat berdiri di sana. Sebuah pedang tergantung di pinggangnya, dan ekspresinya tenang, hampir tanpa emosi.', { gyro: 'surprised' }),
  a('Ah! Selene! Kenalkan, ini Gyro. Dia baru saja mendaftar!', 'happy'),
  sl('Dia?', 'surprised'),
  g('Memangnya ada masalah?', 'neutral'),
  sl('Kamu terlihat seperti seseorang yang bahkan belum pernah memegang pedang.', 'neutral'),
  a('HAHAHA! Selene, kamu benar-benar blak-blakan!', 'happy'),
  g('Setidaknya aku tidak menyangkalnya.', 'smile'),
  sl('Jadi, kamu memang tidak punya pengalaman bertarung?', 'surprised'),
  g('Kurang lebih.', 'neutral'),
  sl('Hmm. Ara, kamu seharusnya tidak membiarkan orang tanpa pengalaman pergi ke hutan sendirian.', 'neutral'),
  a('Hei! Aku tahu apa yang kulakukan!', 'angry'),
  a('Selene itu salah satu petualang terbaik di Desa Lissel!', 'happy'),
  sl('Jangan berlebihan.', 'neutral'),
  g('Kalau begitu, aku berharap bisa belajar banyak darimu.', 'smile'),
  sl('...Kita lihat saja nanti.', 'neutral'),
  hide('selene'),
  a('Jangan tersinggung, ya. Dia memang agak sulit didekati.', 'worried'),
  g('Aku nggak masalah. Setidaknya dia kelihatan lebih bisa diandalkan daripada seseorang yang hampir membakar sarapan.', 'smile'),
  a('AKU DENGAR ITU!', 'angry'), shake(),
  fade('black', 900), hide('gyro'), hide('ara'), bg('forest', 10), bgm('wonder'), wait(300), fade('clear', 1100),
  n('Sore harinya, Ara mengambil misi sederhana: mengumpulkan tanaman obat di hutan dekat Desa Lissel.'),
  show('gyro', 'neutral', 'left'), show('ara', 'smile', 'right'),
  a('Namanya Lunaria. Biasanya tumbuh di dekat aliran sungai. Tapi jangan terlalu percaya diri. Hutan tetaplah hutan.', 'smile'),
  g('Yang ini juga?', 'neutral'),
  a('Jangan! Itu tanaman biasa.', 'surprised'),
  g('Bagaimana kamu bisa membedakannya?', 'neutral'),
  a('Pengalaman!', 'happy'),
  n('Ara mulai menjelaskan perbedaan bentuk daun dan warna batang. Gyro mendengarkan dengan saksama. Entah kenapa, ia mulai menikmati kegiatan sederhana ini.', { gyro: 'smile' }),
  n('Namun, di antara pepohonan, ia melihat sesuatu: sebuah batu tua dengan ukiran yang tidak biasa.', { gyro: 'surprised' }),
  fade('black', 700), bg('ruins', 10, 'day'), wait(200), fade('clear', 900),
  g('Hei, Ara. Itu apa?', 'surprised'),
  a('...Oh. Gyro, jangan terlalu dekat. Ini reruntuhan kuno. Bahkan para peneliti dari ibu kota belum berhasil mengetahui asal-usulnya.', 'worried'),
  n('Gyro mengamati simbol yang terukir. Ada sesuatu yang terasa aneh. Ia pernah melihat simbol itu. Entah di mana.', { gyro: 'surprised' }),
  sfx('thud'), shake(),
  n('Kepalanya mendadak terasa berat. Suara samar bergema di dalam pikirannya.', { gyro: 'sad' }),
  th('...Selamat datang kembali...', 'surprised'),
  a('Gyro? Kamu baik-baik saja?', 'worried'),
  g('Iya. Cuma sedikit pusing.', 'sad'),
  a('Kita pulang saja. Tanamannya sudah cukup.', 'worried'),
  n('Sebelum pergi, Gyro menoleh sekali lagi. Untuk sesaat, salah satu simbol di batu itu tampak berkilau. Lalu menghilang.'), sfx('chime'),
  fade('black', 1400), hide('gyro'), hide('ara'), wait(300),
  bg('bedroom', 10, 'night'), bgm('emotional'), fade('clear', 1400),
  show('gyro', 'sad', 'left'),
  n('Malam itu, Gyro tidak bisa tidur. Pikirannya terus kembali pada simbol di hutan.'),
  th('Selamat datang kembali... Apa sebenarnya tempat itu?', 'sad'),
  n('Terdengar ketukan kecil di pintu. Ara masuk dengan bantal kecil di pelukannya.'),
  show('ara', 'worried', 'right'),
  a('Kamu tadi benar-benar baik-baik saja?', 'worried'),
  g('Iya. Jangan terlalu khawatir.', 'neutral'),
  a('Kamu tahu, kamu itu buruk sekali kalau sedang berbohong.', 'smile'),
  g('...Apa kelihatan?', 'smile'),
  a('Jelas!', 'happy'),
  g('Ara, menurutmu apakah seseorang bisa memulai kehidupan baru tanpa benar-benar meninggalkan masa lalunya?', 'sad'),
  n('Ara tidak langsung menjawab. Ia memandang jendela.', { ara: 'neutral' }),
  a('Menurutku bisa. Masa lalu adalah bagian dari diri kita. Kita tidak harus membuangnya hanya untuk bisa melangkah ke depan.', 'smile'),
  a('Yang penting, jangan sampai kamu lupa menjalani hari ini.', 'smile'),
  g('...Kamu kadang bisa mengatakan sesuatu yang cukup bijak.', 'smile'),
  a('Tentu saja! Aku ini penyihir hebat!', 'happy'),
  g('Dan koki yang buruk.', 'smile'),
  a('GYRO!', 'angry'),
  hide('ara'),
  n('Setelah Ara meninggalkan kamar, Gyro kembali memandang tangannya.', { gyro: 'neutral' }),
  flash(), sfx('chime'), cg('mark'),
  n('Di telapak tangannya, terdapat sebuah tanda samar yang sebelumnya tidak pernah ada. Sebuah simbol kecil. Sama persis dengan ukiran pada batu di hutan.', { gyro: 'surprised' }),
  th('...Apa ini?', 'surprised'),
  cg(null),
  fade('black', 1200), hide('gyro'), bg('ruins', 10, 'night'), bgm('wonder'), wait(300), fade('clear', 1200),
  n('Dan jauh di tempat lain, seseorang membuka matanya.'),
  np('Sosok misterius', 'Jadi, tanda itu sudah muncul. Sepertinya permainan takdir benar-benar telah dimulai.'),
  fade('black', 1600), wait(300),

  /* ---------------- BAB 6 ---------------- */
  chap('BAB 6', 'Festival Desa Lissel', 'Seminggu kemudian'),
  bg('cottage', 10, 'day'), bgm('cottage'), fade('clear', 1200),
  show('gyro', 'neutral', 'left'), show('ara', 'happy', 'right'), show('shiro', 'happy', 'center'),
  n('Seminggu berlalu. Gyro mulai terbiasa mencuci piring, menyapu lantai, dan dibangunkan oleh teriakan Ara.'),
  a('Gyro! Malam ini Festival Lentera di Lissel! Kamu harus ikut!', 'happy'),
  g('Aku baru saja selesai mengepel...', 'sad'),
  a('Dan sekarang kamu selesai! Ayo ganti baju!', 'happy'),
  sh('Nyaa!', 'happy'), sfx('meow'),
  g('Bahkan kucingnya ikut memaksa...', 'smile'),
  fade('black', 900), hide('gyro'), hide('ara'), hide('shiro'), bg('festival', 10, 'night'), bgm('funny'), wait(300), fade('clear', 1200),
  n('Malam itu, Desa Lissel berubah menjadi lautan cahaya. Ratusan lentera tergantung di sepanjang jalan, dan aroma makanan memenuhi udara.'),
  show('gyro', 'surprised', 'left'), show('ara', 'happy', 'right'),
  g('Wow... ini jauh lebih meriah dari yang kubayangkan.', 'surprised'),
  a('Sudah kubilang! Ayo, kita mulai dari permainan lempar cincin!', 'happy'),
  np('Penjaga Kios', 'Tiga lemparan, satu boneka kelinci untuk yang berhasil!'),
  n('Ara melempar cincin pertamanya. Cincin itu melayang jauh... ke arah topi si penjaga kios.'), sfx('thud'),
  a('I-itu bukan salahku! Anginnya!', 'worried'),
  g('Nggak ada angin, Ara.', 'smile'),
  a('Kalau begitu coba saja sendiri!', 'angry'),
  n('Gyro menarik napas, melempar sekali, dan cincinnya mendarat sempurna di leher botol.', { ara: 'surprised' }),
  sfx('chime'),
  g('...Beginner\'s luck?', 'surprised'),
  a('KAMU CURANG!', 'surprised'), shake(),
  np('Penjaga Kios', 'Selamat! Ini bonekamu, Nak.'),
  n('Gyro menatap boneka kelinci di tangannya, lalu menyodorkannya pada Ara.', { gyro: 'smile' }),
  g('Nih. Anggap saja bayaran numpang tinggal.', 'smile'),
  a('...Kamu nggak perlu begitu.', 'worried'),
  n('Namun, Ara memeluk boneka itu erat-erat dengan pipi yang memerah.', { ara: 'smile' }),
  np('Liana', 'Wah, wah. Pemandangan yang manis.'),
  n('Liana muncul sambil menyeret seseorang di sampingnya. Seorang gadis berambut perak dengan wajah tidak senang.'),
  show('selene', 'neutral', 'center'),
  sl('Aku sudah bilang aku tidak suka keramaian.', 'neutral'),
  np('Liana', 'Dan aku sudah bilang kamu terlalu banyak bekerja, Selene.'),
  a('Selene! Kamu datang juga!', 'happy'),
  sl('...Aku diseret.', 'neutral'),
  g('Selamat malam, Selene.', 'smile'),
  sl('Hm. Kamu masih hidup rupanya.', 'neutral'),
  g('Sapaan yang hangat sekali.', 'smile'),
  n('Sudut bibir Selene bergerak sedikit, hampir seperti senyuman. Hampir.', { selene: 'smile' }),
  fade('black', 900), hide('selene'), wait(300), bgm('emotional'), fade('clear', 1200),
  n('Menjelang tengah malam, penduduk desa berkumpul di tepi lapangan. Mereka menulis harapan pada lentera kertas, lalu melepaskannya ke langit.'),
  a('Tuliskan sesuatu, Gyro. Katanya, harapan yang ditulis malam ini akan sampai ke bintang.', 'smile'),
  g('Aku nggak tahu mau menulis apa.', 'sad'),
  a('Apa saja. Yang jujur.', 'smile'),
  n('Gyro menatap kertas kosong di tangannya. Wajah-wajah dari dunia lamanya melintas sesaat, lalu memudar.', { gyro: 'sad' }),
  th('Kesempatan kedua... aku ingin benar-benar menggunakannya dengan baik kali ini.', 'sad'),
  cg('lantern'),
  n('Lentera mereka naik perlahan bersama ratusan lentera lain, menyatu dengan bintang di langit.'), sfx('chime'),
  a('Aku menulis... agar aku nggak sendirian lagi.', 'worried'),
  g('...Harapanmu sudah terkabul, kan?', 'smile'),
  a('Eh?', 'surprised'),
  g('Terima kasih sudah menemukanku, Ara.', 'smile'),
  n('Ara terdiam, lalu tersenyum dengan mata berkaca-kaca.', { ara: 'smile' }),
  a('Terima kasih sudah memilih tinggal.', 'happy'),
  cg(null),
  n('Di kejauhan, Selene berdiri sendirian di bawah pohon, memandangi dua orang itu dalam diam.'),

  /* ---------------- BAB 7 ---------------- */
  chap('BAB 7', 'Fragmen Masa Lalu', 'Malam setelah festival'),
  bg('bedroom', 10, 'night'), bgm('emotional'), fade('clear', 1400),
  show('gyro', 'neutral', 'center'),
  n('Gyro tertidur dengan perasaan yang lebih ringan dari biasanya. Namun, malam itu ia tidak bermimpi tentang dunia barunya.'),
  fade('white', 1400), hide('gyro'), bg('dream', 10), bgm('mystery'), fade('clear', 1600),
  n('Hujan. Gedung-gedung tinggi. Lampu neon yang berkilauan di atas aspal basah. Dunia yang sudah ia tinggalkan.'),
  show('gyro', 'sad', 'center'),
  np('Suara atasan', 'Sekali lagi gagal. Kami butuh orang yang bisa diandalkan, Hanaki.'),
  np('Suara teman lama', 'Kamu terlalu banyak berharap...'),
  np('Suara ibu', 'Gyro... kamu sudah makan?'),
  g('Aku sudah berusaha... aku benar-benar sudah berusaha...', 'sad'),
  n('Suara-suara itu bergema semakin keras, semakin menjauh, hingga seluruh jalan terasa runtuh.'), shake(), sfx('thunder'),
  n('Di tengah kegelapan, sebuah tangan terulur. Sebuah simbol bercahaya di telapaknya.', { gyro: 'surprised' }),
  np('Suara misterius', 'Kamu belum selesai. Ingat... kenapa kamu berada di sini.'),
  flash(),
  fade('black', 700), hide('gyro'), bg('bedroom', 10, 'night'), bgm('emotional'), fade('clear', 900),
  show('gyro', 'surprised', 'left'), show('ara', 'worried', 'right'),
  a('Gyro! Gyro, bangun! Kamu mengigau!', 'worried'),
  g('...Ara?', 'surprised'),
  a('Tanganmu... bercahaya.', 'surprised'),
  n('Di telapak tangan Gyro, simbol itu berpendar redup. Lalu perlahan padam.'),
  g('Ara. Kamu pernah bilang, di dunia ini masih ada hal yang nggak bisa kamu percaya?', 'sad'),
  a('...Aku nggak keberatan mendengarkan, kalau kamu siap.', 'smile'),
  n('Gyro menarik napas panjang.'),
  g('Aku bukan berasal dari desa sebelah. Aku bahkan bukan dari dunia ini.', 'sad'),
  n('Ara tidak tertawa. Ia tidak terkejut berlebihan. Ia hanya mendengarkan sampai Gyro selesai bercerita.', { ara: 'neutral' }),
  a('Jadi itu sebabnya kamu terlihat seperti kehilangan segalanya waktu kutemukan.', 'worried'),
  g('Kamu percaya?', 'neutral'),
  a('Aku sudah bilang, kan? Dunia ini penuh slime yang bisa bicara. Apa anehnya satu orang dari dunia lain?', 'smile'),
  g('...Makasih, Ara.', 'smile'),
  a('Tapi simbol itu... aku nggak suka. Besok kita cari tahu bersama, ya?', 'worried'),
  n('Di luar jendela, bulan tertutup awan. Dan dari kejauhan hutan, sesuatu sedang menunggu.'),

  /* ---------------- BAB 8 ---------------- */
  chap('BAB 8', 'Sang Pengamat', 'Hutan di pagi hari'),
  fade('black', 400), hide('gyro'), hide('ara'), bg('forest', 10, 'day'), bgm('wonder'), fade('clear', 1000),
  show('gyro', 'neutral', 'left'), show('selene', 'neutral', 'right'),
  n('Keesokan paginya, Selene tiba-tiba muncul di depan rumah Ara dengan dua pedang kayu.'),
  sl('Aku tidak mau kamu mati karena tersandung di hutan. Ayo latihan.', 'neutral'),
  g('Itu... kepedulian atau ancaman?', 'surprised'),
  sl('Terserah kamu.', 'neutral'),
  n('Mereka berlatih di dalam hutan. Gyro jatuh sepuluh kali, mengeluh sebelas kali, tetapi tidak menyerah.'),
  sl('Kamu lamban. Tapi kamu tidak berhenti.', 'smile'),
  g('Itu... pujian?', 'smile'),
  sl('Anggap saja begitu.', 'neutral'),
  sfx('thud'), shake(),
  n('Mendadak, telapak tangan Gyro terasa panas. Simbol di tangannya menyala, menarik pandangannya ke kedalaman hutan.', { gyro: 'surprised' }),
  g('Selene... aku harus ke sana.', 'surprised'),
  sl('Gyro? Tunggu!', 'surprised'),
  fade('black', 700), hide('gyro'), hide('selene'), bg('ruins', 10, 'day'), bgm('mystery'), fade('clear', 1100),
  show('gyro', 'surprised', 'left'), show('selene', 'surprised', 'right'),
  n('Reruntuhan itu bercahaya biru. Dan di hadapan monumen batu, berdiri sesosok berjubah gelap.'),
  show('observer', 'neutral', 'center'),
  cg('reveal'),
  ob('Akhirnya kita berhadapan, Hanaki Gyro.'),
  sl('Mundur, Gyro.', 'neutral'),
  n('Selene menghunus pedangnya. Sosok itu tidak bergerak sedikit pun.'),
  ob('Aku tidak berniat menyakitimu. Orang-orang tidak pernah melihatku, tetapi aku selalu melihat mereka. Panggil saja aku Sang Pengamat.'),
  g('Kamu yang memanggilku ke dunia ini?', 'neutral'),
  ob('Bukan. Gerbang itu terbuka sendiri. Aku hanya menunggu jiwa yang tepat.'),
  ob('Kamu bukan yang pertama. Sebelum kamu, ada banyak jiwa dari duniamu. Tidak satu pun bertahan.'),
  g('Apa maksudmu... tidak bertahan?', 'surprised'),
  ob('Tanda di tanganmu bukan kutukan. Itu kunci. Dunia ini sedang retak, dan kamu dipanggil untuk memilih: menambalnya... atau menghancurkannya.'),
  sl('Cukup omong kosongmu!', 'surprised'),
  n('Selene melesat maju. Pedangnya menebas udara kosong. Sosok itu sudah berada di belakangnya, perlahan memudar menjadi cahaya.'), sfx('whoosh'),
  ob('Aku akan menemuimu lagi. Ketika retakan pertama muncul.'),
  hide('observer'), cg(null), flash(), shake(),
  n('Cahaya biru padam. Hutan kembali sunyi.'),
  g('Selene... apa itu tadi?', 'surprised'),
  sl('Aku tidak tahu. Tapi satu hal pasti.', 'neutral'),
  sl('Kamu tidak akan menghadapinya sendirian.', 'smile'),
  n('Dari kejauhan terdengar suara Ara yang berlari panik memanggil nama mereka. Gyro menatap telapak tangannya, simbol itu kini diam, namun terasa hidup.'),
  th('Memulai dari awal... ternyata bukan sesuatu yang sederhana.', 'sad'),
fade('black', 1400), wait(300),

  /* ---------------- BAB 9 ---------------- */
  chap('BAB 9', 'Retakan di Langit', 'Senja di Desa Lissel'),
  ...sc('village', 'day', 'village'),
  show('gyro', 'neutral', 'left'), show('ara', 'smile', 'right'),
  n('Mereka kembali ke desa menjelang senja. Ara ingin membeli roti hangat untuk makan malam, sekaligus menceritakan semuanya pada Liana.'),
  a('Selene masih di hutan. Katanya dia mau memeriksa reruntuhan sendirian.', 'worried'),
  g('Dan Sang Pengamat itu... apa maksudnya "retakan pertama"?', 'neutral'),
  a('Entahlah. Tapi perasaanku nggak enak.', 'worried'),
  sfx('thunder'), shake(),
  n('Langit yang tadinya jingga mendadak bergetar. Dari satu titik di atas alun-alun, muncul garis tipis berwarna merah muda, lalu melebar seperti kaca yang pecah.'),
  ...sc('rift', 'night', 'battle'),
  show('gyro', 'surprised', 'left'), show('ara', 'surprised', 'right'),
  sfx('crack'),
  n('Retakan itu menganga. Dari dalamnya merayap sosok-sosok hitam bermata merah muda: Bayangan.'),
  show('shade', 'neutral', 'center'), sfx('roar'),
  np('Penduduk', 'MONSTER! LARI! SEMUANYA LARI!'),
  n('Penduduk berhamburan. Di depan toko roti, Kakek Bernard berdiri menghadang di depan anak-anak dengan sebatang pengguling adonan.'),
  np('Kakek Bernard', 'Pergi dari sini, makhluk jelek! Ini roti terakhirku yang akan kalian rusak!'),
  g('Kakek!', 'surprised'),
  a('Gyro, aku akan membuat perisai! Bawa anak-anak ke guild!', 'angry'),
  g('Aku? Tapi aku belum bisa bertarung!', 'surprised'),
  a('Kamu bisa berlari, kan?! Itu sudah cukup!', 'angry'),
  n('Gyro menggendong dua anak kecil dan berlari sekuat tenaga melewati jalan berbatu. Bayangan itu mengejar, semakin dekat.'),
  sfx('step'),
  n('Satu Bayangan melompat. Gyro terjatuh melindungi anak-anak itu. Cakar hitam terangkat tepat di atas kepalanya.'),
  th('Tidak... bukan di sini. Bukan lagi!', 'surprised'),
  flash(), sfx('heal'), shake(),
  n('Telapak tangannya menyala. Cahaya biru meledak, menghantam Bayangan itu hingga menjadi debu hitam.'),
  g('Apa... ini?', 'surprised'),
  sl('Bagus. Jangan berhenti.', 'neutral'),
  show('selene', 'neutral', 'right'),
  n('Selene tiba dengan pedang terhunus, menebas tiga Bayangan sekaligus.'), sfx('clash'),
  sl('Tanda itu bereaksi pada retakan. Arahkan ke langit!', 'angry'),
  g('Ke langit?!', 'surprised'),
  sl('Sekarang!', 'angry'),
  n('Gyro mengangkat tangannya. Cahaya biru melesat ke atas, menyentuh tepi retakan. Perlahan, garis merah muda itu menyempit, lalu tertutup dengan bunyi seperti kaca yang disatukan.'), sfx('chime'),
  n('Hening. Hanya debu hitam yang berjatuhan seperti salju.'),
  ...sc('guild', 'night', 'emotional'),
  show('gyro', 'sad', 'left'), show('ara', 'worried', 'right'), show('selene', 'neutral', 'center'),
  n('Malam itu guild dipenuhi penduduk yang mengungsi. Tidak ada korban jiwa. Kakek Bernard bahkan bersikeras membagikan roti gratis.'),
  np('Liana', 'Sejak kapan kamu bisa melakukan itu, Gyro?'),
  g('Aku sendiri baru tahu hari ini.', 'sad'),
  a('Gyro, tanganmu gemetar.', 'worried'),
  g('Aku takut, Ara. Bukan pada monsternya. Tapi pada diriku. Rasanya seperti ada sesuatu yang mengambil sebagian dariku tiap kali cahaya itu keluar.', 'sad'),
  n('Ara menggenggam tangannya erat. Selene memalingkan wajah, tetapi tidak pergi.'),
  sl('Itu baru retakan pertama. Akan ada lebih banyak.', 'neutral'),

  /* ---------------- BAB 10 ---------------- */
  ...sc('cottage', 'night', 'cottage'),
  show('gyro', 'sad', 'left'), show('ara', 'worried', 'right'),
  n('Malam itu rumah Ara terasa lebih sunyi dari biasanya. Retakan di langit masih terbayang di mata mereka berdua.'),
  a('Kamu diam saja dari tadi. Biasanya kamu sudah mengomentari supku.', 'worried'),
  g('Supnya enak kok. Cuma... aku kepikiran sesuatu.', 'sad'),
  a('Tentang Pengamat itu?', 'neutral'),
  g('Dia bilang aku kunci. Aku bahkan belum bisa menebas satu hal pun dengan benar.', 'sad'),
  a('Kamu menemukan jalan pulang dari kota ke rumah ini tanpa peta. Itu juga bukan hal kecil.', 'smile'),
  g('Itu karena kamu yang menemukanku.', 'smile'),
  n('Shiro melompat ke pangkuan Gyro dan mendengkur keras, seakan menolak membiarkan malam itu menjadi terlalu muram.'), sfx('meow'),
  a('Apa pun yang terjadi, aku ikut. Titik.', 'angry'),
  g('Aku belum bilang aku akan pergi.', 'surprised'),
  a('Wajahmu sudah bilang dari tadi.', 'smile'),
  chap('BAB 10', 'Perjalanan ke Valmoor', 'Perintah Ketua Guild'),
  ...sc('guild', 'day', 'village'),
  show('gyro', 'neutral', 'left'), show('ara', 'neutral', 'right'), show('selene', 'neutral', 'center'),
  n('Keesokan paginya, ketua guild, seorang pria tua bertubuh besar bernama Orsen, memanggil mereka bertiga.'),
  np('Ketua Orsen', 'Tiga retakan muncul semalam di tiga desa. Semuanya tertutup. Dan semuanya terjadi setelah seorang anak laki-laki berperingkat F muncul di daftar guild.'),
  g('Saya... minta maaf?', 'worried'),
  np('Ketua Orsen', 'Jangan minta maaf. Aku ingin kamu pergi ke Valmoor. Perpustakaan Kerajaan menyimpan Kronik Gerbang Jiwa. Jika ada jawaban, di sanalah tempatnya.'),
  sl('Aku ikut. Aku yang menemukan Pengamat itu pertama kali.', 'neutral'),
  a('Aku juga! Kalian nggak akan menyingkirkanku!', 'angry'),
  np('Liana', 'Tentu saja. Ini surat jalan kalian. Dan Gyro... selamat. Peringkatmu naik menjadi E.'),
  g('Cuma satu tingkat?', 'smile'),
  np('Liana', 'Satu tingkat setelah menyelamatkan desa. Birokrasi, Gyro.'),
  ...sc('village', 'day', 'travel'),
  show('gyro', 'smile', 'left'), show('ara', 'happy', 'right'), show('shiro', 'happy', 'center'),
  n('Penduduk melepas mereka di gerbang desa. Kakek Bernard menyodorkan sekantong roti dan sebuah pesan yang disampaikannya dengan wajah galak.'),
  np('Kakek Bernard', 'Pulanglah dengan selamat. Kalau tidak, aku tidak akan bikin roti bulat lagi seumur hidupku!'),
  a('Itu... cara dia bilang sayang.', 'smile'),
  sh('Nyaa!', 'happy'), sfx('meow'),
  g('Shiro ikut?', 'surprised'),
  a('Dia menyelinap ke keranjang. Terlambat untuk memulangkannya.', 'happy'),
  ...sc('meadow', 'day', 'travel'),
  show('gyro', 'neutral', 'left'), show('ara', 'happy', 'right'), show('selene', 'neutral', 'center'),
  n('Perjalanan ke Valmoor memakan waktu empat hari. Hari pertama dihabiskan dengan perdebatan tentang siapa yang harus memasak.'),
  sl('Aku tidak memasak.', 'neutral'),
  a('Aku nggak boleh memasak...', 'worried'),
  g('Jadi aku?', 'surprised'),
  a('Kamu yang terbaik, Chef Gyro!', 'happy'),
  n('Hari kedua, Selene mengajari Gyro memegang pedang yang benar. Hari ketiga, Gyro berhasil tidak menjatuhkan pedangnya. Hari keempat, hujan.'),
  sl('Kamu berkembang.', 'smile'),
  g('Itu pujian dari Selene?!', 'surprised'),
  sl('Jangan membuatku menyesal.', 'neutral'),
  n('Di kejauhan, menara-menara putih Valmoor menyembul dari balik kabut pagi.'),

  /* ---------------- BAB 11 ---------------- */
  ...sc('village', 'day', 'travel'),
  show('gyro', 'neutral', 'left'), show('selene', 'neutral', 'right'),
  n('Di hari ketiga perjalanan, mereka singgah di sebuah desa kecil untuk membeli perbekalan. Selene berjalan di depan, tanpa menoleh.'),
  g('Selene, boleh aku tanya sesuatu?', 'neutral'),
  sl('Selama bukan tentang masa laluku.', 'neutral'),
  g('Kalau begitu aku tanya tentang pedangmu. Kenapa kamu memegangnya begitu... hati-hati?', 'smile'),
  sl('Karena pedang ini bukan milikku. Ini milik seseorang yang masih harus kuselesaikan janjinya.', 'neutral'),
  n('Gyro tidak bertanya lagi. Ia hanya berjalan di sampingnya, dan untuk pertama kalinya Selene tidak mempercepat langkah.'),
  /* ---- PERTEMPURAN: Serigala Bayangan ---- */
  ...sc('forest', 'night', 'battle'),
  show('gyro', 'neutral', 'left'), show('selene', 'neutral', 'center'), show('ara', 'worried', 'right'),
  n('Hujan deras memaksa mereka melewati hutan tua. Bau tanah basah bercampur sesuatu yang lain. Sesuatu yang busuk dan dingin.'), sfx('wind'),
  sl('Berhenti. Ada yang mengikuti kita.', 'neutral'),
  show('wolf', 'neutral', 'center'), sfx('howl'), shake(),
  np('Serigala Bayangan', 'GRRRRR...'),
  a('Itu Bayangan! Jumlahnya banyak!', 'surprised'),
  g('Aku... aku belum pernah melawan apa pun yang bernapas.', 'sad'),
  sl('Kalau begitu hari ini hari pertamamu. Pegang pedangmu.', 'neutral'),
  n('Serigala itu melompat. Gyro membeku. Taring hitam melesat ke tenggorokannya.'), sfx('roar'), shake(),
  sfx('shield'), a('GYRO, AWAS!', 'angry'),
  n('Perisai ungu Ara muncul sepersekian detik sebelum taring itu menggigit. Retak, tetapi bertahan.'),
  ...hit(),
  n('Selene menebas dari samping. Serigala itu mengaung dan mundur, namun dua ekor lain keluar dari balik pohon.'), sfx('howl'),
  sl('Gyro! Jangan menutup mata! Lihat gerakannya!', 'surprised'),
  g('Kiri... ia selalu melompat dari kiri!', 'surprised'),
  ch(['Tebas ke kiri saat ia melompat', 'f1a'], ['Mundur dan lindungi Ara', 'f1b']),
  label('f1a'),
  ...hit(), flash(),
  n('Pedang Gyro menyentuh sesuatu. Serigala itu meledak menjadi asap ungu. Tangan Gyro bergetar hebat.'), sfx('win'),
  go('f1end'),
  label('f1b'),
  sfx('clash'), shake(),
  n('Gyro menarik Ara ke belakang tubuhnya. Cakar menggores lengannya, sakit dan panas. Tetapi Ara selamat, dan Selene menuntaskan sisanya.'), sfx('hit'),
  label('f1end'),
  hide('wolf'),
  a('Gyro! Lenganmu berdarah!', 'worried'), sfx('heal'),
  g('Cuma goresan. Tapi... aku takut sekali tadi.', 'sad'),
  sl('Takut itu wajar. Yang tidak wajar adalah lari. Kamu tidak lari.', 'smile'),
  n('Untuk pertama kalinya Selene tersenyum kepadanya. Gyro menyadari ia baru saja dipercaya.'),
  chap('BAB 11', 'Kronik Gerbang Jiwa', 'Ibu Kota Valmoor'),
  ...sc('capital', 'day', 'village'),
  show('gyro', 'surprised', 'left'), show('ara', 'happy', 'right'),
  g('Ini... ibu kota? Ramai sekali.', 'surprised'),
  a('Aku jarang ke sini. Terakhir waktu aku kecil, bersama Ayah.', 'smile'),
  n('Mereka menembus pasar yang penuh pedagang dan pesulap jalanan, lalu berhenti di depan sebuah bangunan megah berdinding buku-buku batu.'),
  ...sc('library', 'night', 'mystery'),
  show('gyro', 'neutral', 'left'), show('ara', 'neutral', 'right'), show('selene', 'neutral', 'center'),
  n('Penjaga perpustakaan adalah seorang nenek kecil berkacamata tebal. Ia mengamati Ara sangat lama.'),
  np('Nenek Pustakawan', 'Mata ungu itu... Kamu putri Kael Karana, bukan?'),
  a('Nenek... mengenal Ayahku?', 'surprised'),
  np('Nenek Pustakawan', 'Ayahmu duduk di meja itu sepuluh tahun lalu, mencari hal yang sama dengan kalian. Aku masih menyimpan bukunya.'),
  n('Sebuah buku bersampul hitam dengan segel berbentuk lingkaran bercelah diletakkan di atas meja. Gyro menyentuhnya, dan simbol di tangannya menyala.'), sfx('chime'),
  n('Halaman-halamannya membuka sendiri.'),
  np('Isi Kronik', 'Sembilan jiwa dari dunia lain telah dipanggil. Gerbang hanya dapat ditutup oleh jiwa yang menanggung tanda, dan penutup gerbang tidak pernah kembali.'),
  g('Tidak pernah... kembali?', 'surprised'),
  sl('Berhenti membaca di situ.', 'surprised'),
  n('Namun Gyro terus membaca. Halaman terakhir sobek. Hanya tersisa satu kalimat yang tintanya hampir pudar.'),
  np('Isi Kronik', 'Kunci harus dibayar dengan sesuatu yang paling berharga bagi penjaganya.'),
  g('Paling berharga...', 'sad'),
  a('Gyro, jangan dipikirkan dulu. Kita belum tahu semuanya.', 'worried'),
  np('Nenek Pustakawan', 'Ada satu hal lagi. Ayahmu meninggalkan sesuatu untukmu, Nak. Katanya, "Berikan pada Ara kalau ia membawa seorang pemuda dengan tanda di tangannya."'),
  n('Ara terpaku. Nenek itu menyerahkan sebuah buku catatan kecil yang sudah lusuh.'),

  /* ---------------- BAB 12 ---------------- */
  ...sc('capital', 'day', 'wonder'),
  show('ara', 'surprised', 'left'), show('gyro', 'surprised', 'right'), show('shiro', 'happy', 'center'),
  n('Valmoor jauh lebih besar dari bayangan Ara. Menara putih, jembatan batu, dan pasar yang riuh membuat gadis itu berputar-putar seperti anak kecil.'),
  a('Gyro, lihat! Ada kue berbentuk naga! Dan itu pedang yang bisa bernyanyi!', 'happy'),
  g('Ara, kita datang untuk menyelidiki gerbang, bukan wisata.', 'smile'),
  a('Sepuluh menit saja. Please?', 'happy'),
  n('Sepuluh menit berubah menjadi dua jam. Tetapi Gyro tidak memprotes. Ia sudah lama tidak melihat Ara tertawa selepas itu.'),
  sh('Nyaa!', 'happy'), sfx('meow'),
  chap('BAB 12', 'Surat dari Ayah', 'Penginapan Valmoor'),
  ...sc('bedroom', 'night', 'sad'),
  show('gyro', 'neutral', 'left'), show('ara', 'sad', 'right'),
  n('Malam itu, Ara duduk di ujung tempat tidur sambil memegang buku catatan ayahnya. Ia belum membukanya sejak sore.'),
  a('Aku takut membacanya.', 'sad'),
  g('Mau kutemani?', 'neutral'),
  a('...Tolong.', 'worried'),
  n('Mereka membuka halaman pertama bersama-sama. Tulisan tangan yang rapi dan hangat.'),
  np('Catatan Kael', 'Untuk Ara, putriku. Jika kamu membaca ini, berarti aku gagal pulang. Maafkan Ayah.'),
  np('Catatan Kael', 'Sepuluh tahun lalu, retakan pertama membelah langit di atas desa kita. Ibumu melindungimu dan tidak selamat. Aku bersumpah akan menutup retakan itu apa pun harganya.'),
  np('Catatan Kael', 'Aku bukan jiwa dari dunia lain. Aku hanya penjaga yang meminjam kekuatan sebuah tanda. Itu sebabnya aku hanya mampu menunda, bukan menutupnya.'),
  np('Catatan Kael', 'Suatu hari akan datang seorang jiwa dengan tanda yang sebenarnya. Jangan membencinya, Ara. Ia tidak memilih beban itu. Jadilah temannya, seperti Ibumu pernah menjadi temanku.'),
  n('Ara menutup bukunya. Bahunya gemetar.'),
  a('Jadi... waktu aku menemukanmu di padang rumput... Ayah sudah menulis semua ini.', 'sad'),
  g('Ara...', 'sad'),
  a('Aku tidak menolongmu karena itu, Gyro. Aku bahkan belum tahu waktu itu. Tapi... aku takut kamu mengira semuanya hanya rencana.', 'sad'),
  ch(['Aku tahu. Kamu menolongku karena kamu orang baik.', 'c12a'], ['Aku nggak peduli alasannya. Kamu temanku.', 'c12b']),
  label('c12a'),
  g('Aku tahu. Kamu menolongku karena kamu orang baik.', 'smile'),
  a('Aku... ini lebih berat dari kelihatannya.', 'sad'),
  go('c12j'),
  label('c12b'),
  g('Aku nggak peduli alasannya. Kamu temanku.', 'smile'),
  a('Bodoh. Kamu bodoh sekali.', 'sad'),
  label('c12j'),
  n('Ara menangis tanpa suara. Gyro tidak mengatakan apa-apa. Ia hanya duduk di sampingnya sampai tangisnya reda.'),
  a('Gyro... jangan pergi tanpa memberitahuku. Janji?', 'worried'),
  g('...Aku janji.', 'sad'),
  th('Entah aku bisa menepati janji itu atau tidak.', 'sad'),

  /* ---------------- BAB 13 ---------------- */
  ...sc('library', 'night', 'mystery'),
  show('gyro', 'worried', 'left'), show('selene', 'neutral', 'right'),
  n('Penjaga arsip hanya mengizinkan mereka membaca sampai tengah malam. Debu menari di bawah cahaya lilin.'),
  g('Di sini disebut ada penjaga pertama. Tapi namanya dihapus dari semua halaman.', 'worried'),
  sl('Seseorang tidak ingin kita menemukannya. Atau seseorang ingin dunia melupakannya.', 'neutral'),
  g('Kedengarannya terlalu kesepian.', 'sad'),
  sl('Kesepian bukan hal yang asing bagi orang-orang seperti kita.', 'neutral'),
  /* ---- KONFLIK: pertengkaran di penginapan ---- */
  ...sc('capital', 'night', 'sad'),
  show('gyro', 'sad', 'left'), show('selene', 'angry', 'right'),
  n('Surat ayah Selene membuat semuanya tegang. Di lorong penginapan, ketegangan itu akhirnya meledak.'),
  sl('Kamu menyembunyikan sesuatu sejak Pengamat itu muncul. Tanda di tanganmu. Mimpimu. Katakan semuanya.', 'angry'),
  g('Aku nggak mau kalian khawatir.', 'sad'),
  sl('Itu bukan pilihanmu. Aku sudah kehilangan Lian karena ia menyimpan semuanya sendiri.', 'angry'),
  n('Keheningan jatuh. Gyro mengepalkan tangan.'),
  g('Kalau aku cerita, kalian akan menahanku. Kalian akan memilih keselamatanku daripada dunia ini.', 'sad'),
  show('ara', 'sad', 'center'),
  a('Kami memang akan memilihmu. Itu bukan kesalahan, Gyro.', 'sad'),
  g('Tapi itu akan membuat orang lain mati.', 'sad'),
  sl('...Aku bertarung bukan karena dunia. Aku bertarung karena kalian.', 'sad'),
  n('Selene membuang muka, bahunya bergetar. Untuk pertama kalinya ia membiarkan seseorang melihat air matanya.'),
  g('Maaf. Aku egois. Aku akan cerita semuanya. Mulai dari malam aku tiba di dunia ini.', 'sad'),
  n('Malam itu mereka berbicara sampai fajar. Tidak ada yang tidur, tetapi tidak ada lagi yang menyimpan rahasia.'), sfx('chime'),
  chap('BAB 13', 'Api Unggun di Kaki Gunung', 'Menuju Gerbang'),
  ...sc('camp', 'night', 'emotional'),
  show('gyro', 'neutral', 'left'), show('selene', 'neutral', 'right'),
  n('Menurut petunjuk Kael, Gerbang Jiwa berada di puncak Gunung Hallow, tiga hari perjalanan dari Valmoor. Malam kedua, Ara tertidur lebih dulu.'),
  n('Gyro dan Selene berjaga di dekat api unggun.'),
  sl('Kamu belum tidur.', 'neutral'),
  g('Kamu juga.', 'neutral'),
  n('Hening cukup lama. Kayu bakar berderak.'),
  sl('Aku punya adik laki-laki. Namanya Lian.', 'sad'),
  g('...Punya?', 'worried'),
  sl('Dia hilang waktu usianya delapan tahun. Retakan kecil muncul di dekat sungai tempat kami bermain. Aku memegang tangannya, lalu tangannya terlepas.', 'sad'),
  g('Selene...', 'sad'),
  sl('Sejak itu aku belajar pedang. Supaya aku tidak pernah lagi hanya bisa menonton.', 'sad'),
  cg('campfire'),
  g('Kalau begitu, kenapa kamu dingin pada orang lain?', 'neutral'),
  sl('Karena orang yang dekat bisa hilang.', 'neutral'),
  g('Aku pernah mengira begitu juga. Aku dulu berpikir, kalau aku tidak berharap, aku tidak bisa kecewa.', 'sad'),
  sl('Dan?', 'neutral'),
  g('Ternyata hidup seperti itu cuma terasa sepi.', 'smile'),
  n('Selene menatap api lama sekali, lalu melepas liontin perak kecil dari lehernya.'),
  sl('Ini milik Lian. Aku selalu membawanya. Pegang ini selama kita di gunung.', 'smile'),
  g('Aku tidak bisa menerimanya...', 'surprised'),
  sl('Bukan hadiah. Pinjaman. Kamu harus mengembalikannya hidup-hidup.', 'smile'),
  n('Untuk pertama kalinya, Selene tersenyum tanpa ragu.'),
  cg(null),
  n('Dari balik selimutnya, Ara pura-pura tidur dengan senyum yang tidak bisa disembunyikan.'),

  /* ---------------- BAB 14 ---------------- */
  ...sc('camp', 'night', 'cottage'),
  show('gyro', 'smile', 'left'), show('ara', 'happy', 'center'), show('selene', 'neutral', 'right'),
  n('Malam sebelum mendaki, Ara memaksa semua orang makan sup buatannya sendiri. Katanya demi semangat tim.'),
  g('Ini... sedikit asin.', 'smile'),
  a('Sedikit?!', 'angry'),
  sl('Ini sangat asin.', 'neutral'),
  a('Selene! Kamu juga?!', 'angry'),
  n('Tetapi Selene menghabiskan semangkuknya, dan diam-diam meminta tambah. Tidak ada yang berkomentar.'),
  a('Hehe. Tuh, kan, enak.', 'happy'),
  chap('BAB 14', 'Gua Cermin', 'Kaki Gunung Hallow'),
  ...sc('cave', 'night', 'mystery'),
  show('gyro', 'surprised', 'left'), show('ara', 'surprised', 'center'), show('selene', 'neutral', 'right'),
  n('Satu-satunya jalan menuju puncak adalah Gua Cermin. Dinding kristalnya memantulkan bukan wajah, tetapi kenangan.'),
  a('Cantik sekali... tapi kenapa aku merasa diawasi?', 'worried'),
  sl('Jangan lihat ke dinding terlalu lama.', 'neutral'),
  n('Namun Gyro sudah terlanjur melihat. Di salah satu kristal, tampak sebuah kamar sempit. Seorang wanita tua duduk memandangi ponsel yang tidak pernah berdering.'),
  th('Ibu...', 'sad'),
  np('Suara ibu', 'Gyro... kamu sudah makan?'),
  g('Ibu... aku belum sempat pulang...', 'sad'),
  a('Gyro! Jangan dengarkan!', 'worried'),
  show('shade', 'neutral', 'center'), sfx('roar'),
  n('Dari kristal itu, Bayangan raksasa muncul menyerupai sosok atasannya yang pernah mencaci Gyro.'),
  np('Bayangan', 'Kamu tidak berguna. Pulanglah. Lupakan dunia ini. Tidak ada yang akan menunggu.'),
  g('Aku...', 'sad'),
  sl('Gyro!', 'angry'),
  n('Selene menebas, tetapi sosok itu hanya terbelah lalu menyatu kembali.'), sfx('clash'),
  a('Kalau dia terbuat dari kata-kata yang menyakitkan, kita nggak bisa melawannya dengan pedang!', 'surprised'),
  g('Kamu benar...', 'surprised'),
  n('Gyro menarik napas panjang. Ia mengingat sup hangat, teh herbal, pagi yang gosong, lentera yang terbang ke langit.'),
  g('Mungkin aku dulu gagal. Mungkin aku dulu nggak berguna di dunia itu. Tapi hari ini...', 'neutral'),
  g('...ada orang yang menungguku pulang. Aku nggak akan percaya padamu lagi.', 'angry'),
  flash(), sfx('heal'),
  n('Tanda di tangannya menyala hangat. Bayangan itu meledak menjadi serpihan cahaya.'),
  hide('shade'),
  sl('Tandamu... berubah.', 'surprised'),
  n('Simbol di telapak tangan Gyro kini bercabang menjadi tiga garis. Satu menyala biru, satu ungu, satu perak.'),
  a('Biru untuk Gyro... ungu untuk aku... perak untuk Selene?', 'surprised'),
  g('Kita... terhubung?', 'surprised'),

  /* ---------------- BAB 15 ---------------- */
  ...sc('cave', 'night', 'mystery'),
  show('gyro', 'worried', 'center'),
  n('Cermin-cermin di dinding gua memantulkan versi lain dari dirinya. Seorang Gyro yang berdiri sendirian di tengah keramaian.'),
  th('Itu aku di dunia lama. Tidak ada yang menoleh, tidak ada yang bertanya.', 'sad'),
  th('Dan itu aku di dunia ini. Menggenggam tangan orang-orang yang mau menunggu.', 'smile'),
  n('Pantulan itu perlahan memudar, meninggalkan kehangatan aneh di dada Gyro.'), sfx('chime'),
  /* ---- PERTEMPURAN: Golem Batu ---- */
  ...sc('cave', 'night', 'battle'),
  show('gyro', 'neutral', 'left'), show('ara', 'neutral', 'center'), show('selene', 'neutral', 'right'),
  n('Di mulut lorong mendaki, tanah bergetar. Sebongkah gunung bangkit dan membuka sepasang mata biru.'), sfx('rumble'), shake(),
  show('golem', 'neutral', 'center'),
  np('Golem Batu', 'GERBANG... TERTUTUP. PENYUSUP... DIHANCURKAN.'),
  sl('Pedangku tidak akan menembus batu itu.', 'surprised'),
  a('Sihirku bisa menahannya, tapi cuma sebentar!', 'worried'),
  n('Kepalan batu menghantam tanah. Retakan menjalar dan melempar mereka ke segala arah.'), sfx('hit'), shake(),
  g('Lingkaran di dadanya. Setiap kali ia menyerang, cahayanya meredup. Itu titik lemahnya!', 'surprised'),
  ch(['Serang inti saat ia menyerang', 'f2a'], ['Minta Ara menahan dan Selene memancing', 'f2b']),
  label('f2a'),
  sfx('rumble'), shake(),
  n('Gyro berlari melewati bawah lengan raksasa itu. Satu hentakan, satu tebasan.'), ...hit(), flash(),
  go('f2end'),
  label('f2b'),
  sfx('shield'), a('Sekarang, Selene!', 'angry'),
  sfx('magic'), n('Perisai Ara menahan tinju itu. Selene meluncur dari sisi lain dan menancapkan pedangnya ke inti cahaya.'), ...hit(), flash(),
  label('f2end'),
  n('Inti biru itu retak. Golem itu berlutut dan hancur menjadi debu bercahaya.'), sfx('crack'), sfx('win'),
  hide('golem'),
  g('Kita... berhasil.', 'smile'),
  a('Kita bertiga. Kita selalu bertiga.', 'happy'),
  sl('Jangan sombong. Masih ada yang lebih besar di atas sana.', 'neutral'),
  chap('BAB 15', 'Jiwa yang Pertama', 'Puncak Gunung Hallow'),
  ...sc('gate', 'night', 'mystery'),
  show('gyro', 'neutral', 'left'), show('ara', 'neutral', 'center'), show('selene', 'neutral', 'right'),
  n('Puncak gunung bukan sebuah puncak. Di atas langit yang tidak berujung, sebuah cincin cahaya besar melayang, retak di banyak tempat.'),
  g('Itu Gerbang Jiwa...', 'surprised'),
  show('observer', 'neutral', 'center'),
  ob('Selamat datang. Kamu datang lebih cepat dari yang kuduga.'),
  sl('Sang Pengamat!', 'angry'),
  ob('Panggil aku Ren. Itu nama yang kupakai sebelum dunia ini mengambil semuanya.'),
  n('Ia melepas tudungnya. Seorang pria muda berambut hitam dengan mata yang jauh lebih tua dari wajahnya. Wajah yang terlihat seperti seseorang dari kota tempat Gyro berasal.'),
  g('Kamu... dari duniaku?', 'surprised'),
  ob('Aku jiwa yang pertama. Delapan puluh tahun lalu aku menutup gerbang ini. Tetapi menutup berarti menjadi penjaganya. Tidak bisa pergi, tidak bisa mati.'),
  ob('Aku menyaksikan delapan jiwa setelahku datang, menutup gerbang, dan lenyap. Satu per satu. Dan setiap kali, retakan muncul lagi.'),
  a('Delapan... itu artinya Gyro yang kesembilan.', 'worried'),
  ob('Benar. Dunia ini memakan jiwa-jiwa yang dipanggil, lalu memanggil yang baru. Aku lelah menyaksikannya.'),
  ob('Karena itu, kali ini aku akan menghancurkan gerbangnya. Semua jiwa akan pulang. Dunia ini... akan berakhir.'),
  sl('Itu pembunuhan massal!', 'angry'),
  ob('Itu belas kasihan.'),
  g('Ren... apa kamu pernah mencoba menutup gerbang itu bersama orang lain?', 'neutral'),
  ob('...Tidak. Aku selalu sendiri.'),
  g('Aku nggak mau jadi yang kesembilan. Dan aku nggak mau dunia ini hancur.', 'angry'),
  ob('Kamu terlalu naif, Hanaki Gyro.'),
  g('Mungkin. Tapi aku nggak sendirian.', 'smile'),
  n('Ren terdiam, lalu perlahan memudar menjadi cahaya.'),
  ob('Aku memberimu satu malam. Besok, di gerbang, kita selesaikan.'),

  /* ---------------- BAB 16 ---------------- */
  ...sc('ruins', 'night', 'sad'),
  show('gyro', 'neutral', 'left'), show('selene', 'sad', 'right'),
  n('Di puncak, mereka menemukan makam tak bernama berhiaskan liontin yang mirip milik Lian.'),
  sl('Dulu aku mengira aku bertarung agar Lian bisa pulang. Ternyata aku bertarung agar aku tidak perlu merasa sendiri.', 'sad'),
  g('Kamu tidak sendirian, Selene.', 'smile'),
  sl('...Aku tahu. Itu yang paling menakutkan.', 'sad'),
  chap('BAB 16', 'Malam Sebelum Gerbang', 'Pendakian terakhir'),
  ...sc('camp', 'night', 'sad'),
  show('gyro', 'sad', 'left'), show('ara', 'worried', 'right'), show('selene', 'neutral', 'center'),
  n('Mereka berkemah di bawah gerbang. Tidak ada yang bisa tidur. Gyro duduk sendirian di tepi tebing, membawa liontin Lian di tangannya.'),
  th('Kalau aku yang menutup gerbang itu, aku tidak akan kembali. Tapi kalau tidak, banyak orang akan mati.', 'sad'),
  n('Ia berdiri pelan, hendak berjalan menuju gerbang sebelum fajar.'),
  a('Janji kita, Gyro.', 'angry'),
  show('ara', 'angry', 'right'),
  g('Ara?! Kamu...', 'surprised'),
  a('Aku sudah menebak! Kamu itu buruk sekali kalau berbohong, ingat?!', 'angry'),
  sl('Kami berdua menunggumu dari tadi.', 'neutral'),
  ch(['Aku nggak mau kalian terluka. Biar aku saja.', 'c16a'], ['Aku takut. Tolong temani aku.', 'c16b']),
  label('c16a'),
  g('Aku nggak mau kalian terluka. Biar aku saja.', 'sad'),
  a('Teman nggak meninggalkan teman! Aku menyelamatkanmu bukan supaya kamu menyerahkan diri!', 'angry'),
  go('c16j'),
  label('c16b'),
  g('Aku takut. Tolong temani aku.', 'sad'),
  a('Dari tadi kek bilang begitu!', 'angry'),
  label('c16j'),
  sl('Tandamu punya tiga garis. Artinya beban itu bisa dibagi. Ren tidak pernah mencobanya.', 'neutral'),
  a('Kita akan menutup gerbang itu bersama. Kalau perlu menunggu, aku akan menunggu.', 'sad'),
  g('Menunggu... bisa bertahun-tahun, Ara.', 'sad'),
  a('Aku sudah terbiasa menunggu. Tapi kali ini, aku tahu siapa yang kutunggu.', 'smile'),
  n('Gyro tidak sanggup menjawab. Ia hanya mengangguk dengan mata berkaca-kaca. Selene meletakkan tangan di bahunya.'),
  sl('Besok kita bertarung bersama. Itu janjiku.', 'smile'),
  n('Di atas mereka, retakan di Gerbang Jiwa berkedip pelan, seperti jantung yang hampir berhenti.'),

  /* ---------------- BAB 17 ---------------- */
  ...sc('camp', 'night', 'hope'),
  show('gyro', 'smile', 'left'), show('ara', 'smile', 'center'), show('selene', 'neutral', 'right'),
  n('Malam terakhir sebelum Gerbang. Api unggun berderak lembut dan bintang-bintang terasa lebih dekat.'),
  a('Kalau semua ini selesai, aku mau membuka kedai sup. Namanya Kedai Gyro.', 'happy'),
  g('Kenapa namaku?', 'surprised'),
  a('Karena kamu yang mencuci piringnya.', 'happy'),
  sl('Aku akan jadi pelanggan tetap, selama supnya tidak seasin tadi.', 'smile'),
  n('Mereka tertawa, seolah besok hanyalah hari biasa. Di dalam dada masing-masing, ketakutan yang sama diam-diam dibagi bersama.'),
  /* ---- KONFLIK: Ara terluka ---- */
  ...sc('camp', 'night', 'sad'),
  show('gyro', 'sad', 'left'), show('ara', 'sad', 'center'), show('selene', 'worried', 'right'),
  n('Pendakian terakhir memakan harga. Ara memaksakan sihir perisai terlalu lama dan jatuh pingsan di tengah jalan.'), sfx('thud'),
  g('Ara! Ara, buka matamu!', 'surprised'), sfx('heartbeat'),
  sl('Napasnya lemah. Sihirnya menguras tenaga hidupnya.', 'sad'),
  g('Ini salahku. Kalau aku tidak membawa kalian...', 'sad'),
  a('Jangan... bicara begitu...', 'sad'),
  a('Aku yang memilih ikut. Aku mau ada di sisimu, sampai akhir.', 'smile'),
  n('Gyro menggenggam tangan Ara. Tanda tiga garis berpendar lembut, dan napas Ara perlahan teratur.'), sfx('heal'),
  th('Aku tidak akan membiarkan siapa pun mengambil mereka dariku. Apa pun harganya.', 'neutral'),
  chap('BAB 17', 'Gerbang Jiwa', 'Fajar terakhir'),
  ...sc('gate', 'night', 'battle'),
  show('gyro', 'neutral', 'left'), show('ara', 'neutral', 'center'), show('selene', 'neutral', 'right'),
  n('Fajar datang dengan cahaya yang menyakitkan. Di bawah cincin yang retak, ratusan Bayangan merayap keluar.'),
  show('shade', 'neutral', 'center'), sfx('roar'),
  sl('Aku akan menahan mereka. Fokus pada gerbang!', 'angry'),
  a('Aku akan melindungimu! Pergi, Gyro!', 'angry'),
  sfx('clash'), shake(),
  n('Selene menebas Bayangan satu demi satu, dengan gerakan paling indah yang pernah dilihat Gyro. Ara merapal perisai berlapis, cahaya ungunya menyapu serangan yang mengarah ke punggung mereka.'),
  hide('shade'),
  n('Gyro menaiki tangga cahaya, selangkah demi selangkah, menuju cincin besar itu.'),
  show('observer', 'neutral', 'center'),
  cg('gatefight'),
  ob('Aku sudah bilang. Kamu akan menyesal.'),
  g('Mungkin. Tapi aku yang memilih.', 'neutral'),
  ob('Menyerahlah! Mereka akan melupakanmu! Dunia selalu melupakan penjaga gerbangnya!', 'angry'),
  g('Ren... apa kamu pernah menulis harapan di sebuah lentera?', 'neutral'),
  n('Ren terdiam.'),
  ob('...Apa?'),
  g('Di desa tempatku tinggal ada festival. Orang-orang menuliskan harapan terdalamnya dan melepasnya ke langit. Harapan Ara adalah supaya ia nggak sendirian lagi.', 'smile'),
  g('Kamu bukan sendirian karena dunia memakanmu, Ren. Kamu sendirian karena kamu memilih menyendiri.', 'sad'),
  n('Cahaya dari tanda tiga garis di tangan Gyro memancar, menyentuh dada Ren. Untuk sesaat, kenangan-kenangan hangat dari Lissel mengalir ke dalam benak lelaki itu.'), sfx('chime'),
  ob('Hangat... sudah berapa lama aku tidak merasa...', 'sad'),
  cg(null),
  n('Ren menjatuhkan tangannya. Ia tidak lagi menyerang.'),
  ob('Ayo, lakukan. Biar aku bantu.'),

  /* ---------------- BAB 18 ---------------- */
  chap('BAB 18', 'Cahaya yang Menjaga', 'Harga sebuah kunci'),
  ...sc('gate', 'night', 'sad'),
  show('gyro', 'neutral', 'center'), show('observer', 'neutral', 'right'),
  n('Ren berdiri di samping Gyro di hadapan Gerbang yang retak. Ia memegang bahunya. Tiga garis tanda bersinar bersamaan.'),
  ob('Kunci akan menutup gerbang. Kamu akan menjadi penjaga baru. Tubuhmu akan memudar dan menjadi cahaya.'),
  ob('Tetapi aku akan menanggung separuh bebannya. Dan mungkin... mungkin karena kamu tidak sendirian... kamu masih bisa pulang. Suatu hari.'),
  g('Mungkin?', 'smile'),
  ob('Aku tidak pernah mencobanya bersama orang lain.', 'neutral'),
  g('Cukup. Itu sudah lebih baik dari tidak ada sama sekali.', 'smile'),
  show('ara', 'sad', 'left'), show('selene', 'sad', 'center'),
  a('Gyro! Apa yang terjadi?!', 'surprised'),
  g('Aku harus tinggal di gerbang untuk sementara. Cuma sementara.', 'smile'),
  a('Berapa lama?', 'sad'),
  g('Aku nggak tahu.', 'sad'),
  cg('farewell'),
  n('Cahaya mulai menyelimuti tubuh Gyro. Kakinya perlahan memudar menjadi butiran bintang.'), sfx('heal'),
  sl('Kembalikan liontin itu padaku. Hidup-hidup. Kamu sudah berjanji.', 'sad'),
  g('Aku akan mengembalikannya. Aku janji, Selene.', 'smile'),
  a('Gyro... jangan pergi...', 'sad'),
  g('Ara. Terima kasih sudah menemukanku di padang rumput itu.', 'smile'),
  a('Jangan bicara seperti perpisahan! Kamu masih harus mencuci piring besok!', 'sad'),
  g('Hehe... iya. Besok.', 'smile'),
  g('Tunggu aku di festival lentera. Tulis harapan yang sama. Aku akan membacanya dari atas sana.', 'smile'),
  a('Aku akan menunggu. Seribu tahun pun akan kutunggu. Jadi... pulanglah.', 'sad'),
  n('Cahaya putih meledak. Cincin besar itu menutup perlahan, retakan demi retakan lenyap seperti luka yang sembuh.'),
  flash(), sfx('chime'),
  cg(null),
  n('Tanda di tangan Ara dan Selene menghilang. Langit kembali biru. Gerbang itu tak lagi terlihat.'),
  a('...Gyro?', 'sad'),
  n('Tidak ada jawaban. Hanya angin dan tangisan Ara yang pecah tak tertahan. Selene memeluknya, menangis dalam diam untuk pertama kalinya sejak kecil.'),

  ...sc('gate', 'night', 'mystery'),
  show('gyro', 'neutral', 'left'), show('ara', 'worried', 'center'), show('selene', 'neutral', 'right'),
  n('Sebelum menghadapi Ren, Gyro meminta waktu sejenak. Ia mengeluarkan tiga lentera kecil dari tas dan membagikannya.'),
  g('Tulis sesuatu. Apa pun. Kita akan membacanya kalau ini sudah selesai.', 'smile'),
  a('Kamu bicara seolah kita tidak akan selesai bersama.', 'worried'),
  g('Aku hanya ingin punya sesuatu yang bisa kita tertawakan nanti.', 'smile'),
  n('Mereka menulis dalam diam, lalu menyimpan lentera itu di dalam jubah, dekat jantung masing-masing.'), sfx('chime'),
  /* ---------------- BAB 18b: RUANG DI ANTARA ---------------- */
  chap('BAB 18½', 'Ruang di Antara', 'Di dalam Gerbang'),
  ...sc('limbo', 'night', 'limbo'),
  show('gyro', 'sad', 'center'),
  n('Tidak ada atas, tidak ada bawah. Gyro mengambang di ruang tanpa waktu, ditemani ribuan serpihan cahaya yang berbisik pelan.'), sfx('wind'),
  th('Berapa lama aku di sini? Sehari? Seribu hari?', 'sad'),
  show('wisp', 'neutral', 'right'),
  np('Wisp', 'Kamu... hangat. Sudah lama tidak ada yang hangat di sini.'),
  g('Kamu siapa?', 'surprised'),
  np('Wisp', 'Aku jiwa kecil yang tersesat. Para penjaga sebelum kamu menitipkan kami di sini. Kami hanya ingin pulang.'),
  g('Aku juga.', 'sad'),
  n('Gyro menutup mata. Ia mengingat bau sup yang gosong, tawa Ara, dan roti bulat Kakek Bernard yang selalu terlalu keras.'), sfx('heartbeat'),
  th('Orang-orang itu... masih menunggu. Aku bisa merasakannya.', 'smile'),
  np('Wisp', 'Benang itu... ada di dadamu. Benang tipis berwarna ungu. Ikuti dia.'),
  n('Di dada Gyro, tanda tiga garis berdenyut selaras dengan sesuatu yang jauh, jauh sekali. Suara Ara, samar: pulanglah.'),
  cg('limbo'),
  g('Aku datang, Ara. Tunggu sedikit lagi.', 'smile'),
  n('Satu per satu serpihan cahaya ikut bergerak, menyusun jalan menuju bintang yang paling terang. Wisp kecil itu terbang di depannya, menuntun.'), sfx('chime'),
  cg(null),
  /* ---------------- BAB 19 ---------------- */
  chap('BAB 19', 'Satu Tahun Menunggu', 'Desa Lissel'),
  ...sc('cottage', 'day', 'sad'),
  show('ara', 'neutral', 'center'), show('shiro', 'neutral', 'left'),
  n('Musim berganti. Desa Lissel kembali damai. Tidak ada lagi retakan di langit.'),
  n('Tetapi di sebuah rumah kecil di pinggiran desa, ada satu tempat tidur tikar yang selalu dirapikan setiap pagi.'),
  a('Gyro, bangun... eh.', 'sad'),
  n('Ara tersenyum getir. Ia terbiasa berbicara pada ruang kosong.'),
  a('Hari ini aku sudah belajar memasak sup, tahu? Hampir nggak gosong. Kamu pasti kaget.', 'smile'),
  sh('Nyaa...', 'neutral'), sfx('meow'),
  ...sc('bakery', 'day', 'village'),
  show('ara', 'smile', 'right'),
  np('Kakek Bernard', 'Dua roti bulat. Seperti biasa. Satu untukmu...'),
  np('Kakek Bernard', '...dan satu lagi untuk temanmu yang sedang pergi jauh.'),
  a('Terima kasih, Kek.', 'smile'),
  n('Setiap minggu, Ara membeli dua roti. Roti kedua selalu ia taruh di teras rumah, hingga mengeras dan dimakan burung.'),
  ...sc('guild', 'day', 'sad'),
  show('selene', 'neutral', 'left'), show('ara', 'neutral', 'right'),
  np('Liana', 'Selene sekarang peringkat S. Tapi dia menolak semua misi di luar Lissel.'),
  sl('Aku punya janji untuk dijaga.', 'neutral'),
  a('Kamu masih membawa liontin itu?', 'smile'),
  sl('Tidak. Aku meninggalkannya di batu reruntuhan. Supaya dia tahu ke mana harus kembali.', 'smile'),
  n('Setiap sore, mereka berdua mengunjungi reruntuhan di hutan. Menunggu. Berbicara pada batu yang tak menjawab.'),
  ...sc('ruins', 'night', 'sad'),
  show('ara', 'sad', 'center'),
  a('Satu tahun lagi. Hari ini genap satu tahun, Gyro.', 'sad'),
  a('Kalau kamu dengar... aku nggak akan berhenti menunggu. Tapi tolong... cepatlah pulang.', 'sad'),
  n('Batu itu diam. Hanya satu simbol kecil yang berkedip pelan, seakan mendengar.'), sfx('chime'),

  /* ---------------- BAB 20 ---------------- */
  chap('BAB 20', 'Kesempatan Kedua', 'Festival Lentera'),
  ...sc('festival', 'night', 'emotional'),
  show('ara', 'smile', 'left'), show('selene', 'smile', 'right'),
  n('Malam festival lentera kembali tiba. Lissel bersinar seperti satu tahun yang lalu. Hanya satu hal yang berbeda.'),
  np('Liana', 'Kalian berdua tidak apa-apa?'),
  a('Aku baik-baik saja, Liana. Hari ini hari yang bagus.', 'smile'),
  sl('Ara berbohong. Tangannya gemetar.', 'neutral'),
  a('Selene!', 'angry'),
  n('Mereka menuliskan harapan pada lentera. Harapan yang sama persis dengan tahun lalu.'),
  a('Aku menulis... agar aku nggak sendirian lagi. Dan kali ini aku tambahkan: pulanglah, Gyro.', 'smile'),
  n('Lentera mereka naik ke langit, menyatu dengan ratusan cahaya lain.'), sfx('chime'),
  ...sc('meadow', 'night', 'hope'),
  show('ara', 'sad', 'center'),
  n('Ara berjalan sendirian ke padang rumput tempat ia menemukan Gyro dulu. Bintang-bintang bertaburan.'),
  a('Gyro... aku sudah bilang, aku akan menunggu.', 'sad'),
  n('Tiba-tiba, di langit, satu bintang jatuh perlahan. Bukan bintang jatuh, tetapi cahaya putih lembut yang turun, semakin dekat, semakin hangat.'), sfx('heal'),
  a('Itu...?', 'surprised'),
  n('Cahaya itu menyentuh rumput, membentuk siluet seorang pemuda berpakaian cokelat. Sebuah liontin perak tergenggam di tangannya.'),
  show('gyro', 'surprised', 'right'),
  g('...Ara?', 'surprised'),
  a('G... Gyro?', 'surprised'),
  cg('reunion'),
  g('Aku pulang. Maaf lama.', 'smile'),
  n('Ara berlari. Ia menabrak Gyro sampai keduanya jatuh ke rumput, menangis dan tertawa bersamaan.'),
  a('BODOH! BODOH! SATU TAHUN! KAMU BUTUH SATU TAHUN?!', 'happy'),
  g('Maaf... gerbangnya cukup ramai.', 'smile'),
  a('Aku masak sup tiap hari! Hampir nggak gosong!', 'happy'),
  g('Itu sudah kemajuan besar.', 'smile'),
  n('Di kejauhan, sebuah lentera terakhir melayang di atas kepala mereka. Di dalamnya tertulis dengan tinta yang sudah agak luntur: Terima kasih sudah menjadi temanku.'),
  cg(null),
  ...sc('village', 'day', 'hope'),
  show('gyro', 'smile', 'left'), show('ara', 'happy', 'right'), show('selene', 'smile', 'center'),
  n('Keesokan paginya, seluruh desa tahu. Kakek Bernard menangis sambil membentak. Liana menangis sambil tertawa. Selene menerima liontin Lian dan memeluk Gyro, sekali saja, sebentar saja.'),
  np('Kakek Bernard', 'Dasar anak bodoh! Roti bulatmu sudah keras tiga kali!'),
  g('Aku akan memakan semuanya.', 'smile'),
  sl('Selamat datang kembali, Gyro.', 'smile'),
  g('Aku pulang, Selene.', 'smile'),
  a('Dan sekarang kamu harus mencuci piring selama setahun penuh!', 'happy'),
  g('Aku baru sampai semalam...', 'sad'),
  a('Itu hukuman karena membuatku menunggu!', 'angry'),
  n('Semua tertawa. Matahari terbit di atas Desa Lissel, hangat dan lembut, seperti pagi pertama yang pernah dilihat Gyro.'),
  th('Dulu aku mengira kesempatan kedua berarti memulai semuanya dari awal.', 'smile'),
  th('Ternyata bukan. Kesempatan kedua berarti memilih untuk tinggal. Dan kali ini, aku memilih rumah.', 'smile'),
  n('Hanaki Gyro tidak lagi tersesat di tengah keramaian. Ia akhirnya menemukan tempat di mana seseorang selalu menunggunya pulang.'),
  ...sc('dawn', 'day', 'finale'),
  show('gyro', 'smile', 'center'),
  n('Beberapa bulan kemudian, di sebuah pagi yang biasa. Gyro terbangun lebih dulu dari Ara, untuk pertama kalinya.'),
  n('Di meja ada dua roti bulat, sup yang hampir tidak gosong, dan secarik kertas bertuliskan tangan Ara yang berantakan: Jangan pergi ke mana-mana. Aku ke guild sebentar.'),
  th('Dulu aku berjalan sendirian di kota yang ramai dan merasa tak terlihat.', 'sad'),
  th('Sekarang ada yang meninggalkan catatan hanya supaya aku tahu dia pasti kembali.', 'smile'),
  show('ara', 'happy', 'right'), show('selene', 'smile', 'left'),
  a('Aku pulang! Ayo, semua sudah menunggu di padang rumput!', 'happy'),
  sl('Kamu terlambat, Gyro. Aku sudah menunggu dua menit.', 'smile'),
  g('Dua menit itu bukan apa-apa. Aku pernah menunggu setahun.', 'smile'),
  a('Dan aku juga. Jadi kita impas.', 'smile'),
  cg('finale'),
  n('Mereka bertiga berjalan menyusuri padang rumput, bersama langit fajar yang merah muda. Jauh di atas, sebuah lentera tua tetap melayang, seperti seseorang yang tersenyum dari kejauhan.'), sfx('chime'),
  th('Terima kasih, Ren. Terima kasih, Ara. Terima kasih sudah menemukanku.', 'smile'),
  cg(null),
  fade('black', 2000),
  { t: 'end' }
];

const LABELS = {}; STORY.forEach((c, i) => { if (c.t === 'label') LABELS[c.n] = i; });


/* ============================== CG (ilustrasi adegan) ============================== */
const CG = {
  sunset:  { bg: 'meadow', tint: 'linear-gradient(180deg,rgba(255,130,50,.5),rgba(120,40,120,.4))', c: [['gyro', 'smile', 28, 118, 16], ['ara', 'smile', 72, 118, 16]] },
  lantern: { bg: 'festival', tint: 'radial-gradient(circle at 50% 28%,rgba(255,216,138,.4),rgba(10,16,48,.4))', c: [['ara', 'happy', 28, 118, 16], ['gyro', 'smile', 72, 118, 16]] },
  mark:    { bg: 'bedroom', tint: 'rgba(5,8,40,.6)', c: [['gyro', 'surprised', 50, 125, 16]], glyph: 1 },
  campfire: { bg: 'camp', tint: 'radial-gradient(circle at 50% 70%,rgba(255,170,60,.4),rgba(5,8,40,.4))', c: [['gyro', 'smile', 28, 118, 16], ['selene', 'smile', 72, 118, 16]] },
  gatefight: { bg: 'gate', tint: 'radial-gradient(circle at 50% 40%,rgba(160,220,255,.25),rgba(20,5,60,.35))', c: [['gyro', 'neutral', 24, 118, 16], ['observer', 'neutral', 74, 128, 16]] },
  farewell: { bg: 'gate', tint: 'radial-gradient(circle at 50% 40%,rgba(255,255,255,.5),rgba(255,200,230,.2))', c: [['ara', 'sad', 20, 108, 16], ['gyro', 'smile', 50, 118, 16], ['selene', 'sad', 82, 108, 16]] },
  reunion: { bg: 'meadow', tint: 'linear-gradient(180deg,rgba(255,200,140,.4),rgba(255,140,170,.25))', c: [['ara', 'happy', 30, 118, 16], ['gyro', 'smile', 70, 118, 16]] },
  limbo:   { bg: 'limbo', tint: 'radial-gradient(circle at 50% 55%,rgba(180,225,255,.3),rgba(5,3,30,.4))', c: [['gyro', 'sad', 36, 118, 16], ['wisp', 'neutral', 66, 90, 16]] },
  finale:  { bg: 'dawn', tint: 'linear-gradient(180deg,rgba(255,220,160,.35),rgba(255,150,180,.2))', c: [['ara', 'happy', 18, 112, 16], ['gyro', 'smile', 50, 118, 16], ['selene', 'smile', 82, 112, 16]] },
  reveal:  { bg: 'ruins', tint: 'radial-gradient(circle at 55% 40%,rgba(127,208,255,.25),rgba(5,8,40,.45))', c: [['gyro', 'surprised', 15, 90, 16], ['observer', 'neutral', 52, 128, 16], ['selene', 'surprised', 87, 90, 16]] }
};
function showCg(id) {
  const box = el.cg;
  if (!id || !CG[id]) { box.classList.remove('on'); return; }
  const d = CG[id];
  box.innerHTML = `<div class="cgb">${bgHTML(d.bg)}</div>` + d.c.map(([w, ex, x, h, b]) => `<div class="cgc" style="left:${x}%;height:min(${h}%,${Math.round(h * .78)}vw);bottom:${b}%">${spriteHTML(w, ex).html}</div>`).join('') +
    (d.glyph ? `<svg class="cgg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="none" stroke="#7fd0ff" stroke-width="2"/><path d="M50 22 V78 M22 50 H78 M30 30 L70 70 M70 30 L30 70" stroke="#7fd0ff" stroke-width="1.6"/></svg>` : '') + `<div class="cgt" style="background:${d.tint}"></div>`;
  d.c.forEach(([w, ex]) => unlock(`ch:${w}:${ex}`)); unlock('bg:' + d.bg);
  void box.offsetWidth; box.classList.add('on'); box.dataset.id = id;
}

/* ============================== ENGINE ============================ */
const el = {
  splash: $('#splash'), menu: $('#menu'), game: $('#game'), world: $('#world'), bgwrap: $('#bgwrap'), tone: $('#tone'), chars: $('#chars'),
  flash: $('#flash'), dlg: $('#dlg'), name: $('#nameplate'), text: $('#text'), next: $('#next'), choices: $('#choices'), black: $('#black'),
  cg: $('#cg'), card: $('#card'), toast: $('#toast'), tag: $('#chapterTag'), bSkip: $('#bSkip'), bAuto: $('#bAuto')
};
const NAME2ID = { Gyro: 'gyro', Ara: 'ara', Shiro: 'shiro', Selene: 'selene', 'Sang Pengamat': 'observer', Wisp: 'wisp', 'Serigala Bayangan': 'wolf', 'Golem Batu': 'golem' };
const E = {
  active: false, idx: 0, mode: 'none', typing: false, tt: null, lineTimer: null, skip: false, auto: false, hist: [], snap: null, chapter: '',
  state: { bg: null, tone: 'day', bgm: null, chars: {} }, timers: [], session: 0
};
let chars = {};

/* ---- helpers ---- */
function toast(msg) { el.toast.textContent = msg; el.toast.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.toast.classList.remove('on'), 1800); }
function overlayOpen() { return $$('.overlay.on').length > 0; }
function later(ms, fn) { const s = E.session; const id = setTimeout(() => { if (E.session === s) fn(); }, ms); E.timers.push(id); return id; }
function clearTimers() { E.timers.forEach(clearTimeout); E.timers = []; clearTimeout(E.lineTimer); clearInterval(E.tt); }
const gal = new Set(LS.get('asc_gal', []));
function unlock(k) { if (!gal.has(k)) { gal.add(k); LS.set('asc_gal', [...gal]); } }
function setFade(c, ms) { el.black.style.transition = `opacity ${ms}ms ease`; el.black.style.background = c === 'white' ? '#fff' : '#000'; el.black.style.opacity = c === 'clear' ? 0 : 1; }
function show1(s) { [el.splash, el.menu, el.game].forEach(x => x.classList.toggle('on', x === s)); }

/* ---- background layers ---- */
function putBg(wrap, id, ms) {
  const d = document.createElement('div'); d.className = 'bglayer'; d.style.transitionDuration = ms + 'ms'; d.innerHTML = bgHTML(id);
  const old = [...wrap.children]; wrap.appendChild(d); void d.offsetWidth; d.classList.add('on');
  setTimeout(() => old.forEach(o => o.remove()), ms + 100);
}
function setBg(id, ms = 1000, tone = 'day') {
  putBg(el.bgwrap, id, ms); E.state.bg = id; E.state.tone = tone; el.tone.className = tone === 'night' ? 'night' : '';
  fxMode(BG_FX[id]); unlock('bg:' + id);
}

/* ---- characters ---- */
const POS = { left: 22, center: 50, right: 78 };
function setExpr(who, expr) {
  const c = chars[who]; if (!c) return; c.expr = expr;
  const r = spriteHTML(who, expr); c.el.innerHTML = `<div class="spr-wrap">${r.html}</div>`; c.el.classList.toggle('custom', r.custom);
  if (E.state.chars[who]) E.state.chars[who].expr = expr; unlock(`ch:${who}:${expr}`);
}
function showChar(who, expr, pos) {
  let c = chars[who];
  if (!c) { c = chars[who] = { el: document.createElement('div'), expr, pos: pos || 'center' }; c.el.className = 'char' + (who === 'shiro' ? ' pet' : ''); c.el.style.left = POS[c.pos] + '%'; el.chars.appendChild(c.el); }
  c.pos = pos || c.pos; c.el.style.left = POS[c.pos] + '%';
  E.state.chars[who] = { expr: expr || c.expr, pos: c.pos };
  setExpr(who, expr || c.expr || 'neutral');
  requestAnimationFrame(() => requestAnimationFrame(() => c.el.classList.add('in')));
}
function hideChar(who) {
  const c = chars[who]; if (!c) return; c.el.classList.remove('in'); const node = c.el; setTimeout(() => node.remove(), 700); delete chars[who]; delete E.state.chars[who];
}
function clearChars() { if (el.cg) el.cg.classList.remove('on'); Object.keys(chars).forEach(w => { chars[w].el.remove(); }); chars = {}; E.state.chars = {}; el.chars.innerHTML = ''; }
function applyExprMap(map) { if (!map) return; Object.keys(map).forEach(w => { if (chars[w] && chars[w].expr !== map[w]) setExpr(w, map[w]); }); }
function setSpeaker(id) {
  const ids = Object.keys(chars);
  ids.forEach(w => { chars[w].el.classList.toggle('dim', !!id && ids.length > 1 && w !== id && w !== 'shiro'); chars[w].el.classList.remove('speak'); });
  if (id && chars[id]) { void chars[id].el.offsetWidth; chars[id].el.classList.add('speak'); }
}

/* ---- text ---- */
const cps = () => cfg.speed >= 10 ? 9999 : 10 + cfg.speed * 12;
function autoDelay() { return 500 + (6 - cfg.auto) * 350 + (E.cur ? E.cur.x.length : 20) * (18 + (5 - cfg.auto) * 10); }
function showLine(c) {
  E.mode = 'line'; el.choices.classList.remove('on');
  const id = c.who ? NAME2ID[c.who] : null;
  el.name.className = c.who ? 'on ' + id : ''; el.name.textContent = c.who ? (c.who === 'Gyro' ? 'Hanaki Gyro' : c.who === 'Ara' ? 'Ara Karana' : c.who) : '';
  el.text.className = c.think ? 'think' : (c.who ? '' : 'narr');
  const txt = c.think ? '“' + c.x + '”' : c.x;
  setSpeaker(id);
  snapshot();
  E.hist.push({ who: c.who, x: txt, think: c.think }); if (E.hist.length > 200) E.hist.shift();
  type(txt, !!c.who);
}
function type(text, tick) {
  clearInterval(E.tt); E.full = text; el.next.style.display = 'none'; E.typing = true; el.text.textContent = '';
  if (cfg.speed >= 10 || E.skip) { finishType(); return; }
  let pos = 0, last = performance.now(), lastI = 0;
  E.tt = setInterval(() => {
    const now = performance.now(); pos += (now - last) / 1000 * cps(); last = now; const i = Math.floor(pos);
    if (i >= text.length) { finishType(); return; }
    if (i !== lastI) { el.text.textContent = text.slice(0, i); if (tick && i % 3 === 0 && /\S/.test(text[i - 1] || '')) Snd.sfx('tick'); lastI = i; }
  }, 30);
}
function finishType() {
  clearInterval(E.tt); el.text.textContent = E.full; E.typing = false; el.next.style.display = 'block';
  clearTimeout(E.lineTimer);
  if (E.skip) E.lineTimer = setTimeout(() => { if (E.skip && E.mode === 'line' && !overlayOpen()) nextLine(); else if (E.skip && E.mode === 'line') finishType.retry(); }, 70);
  else if (E.auto) { const tick = () => { if (!E.auto || E.mode !== 'line') return; if (overlayOpen()) { E.lineTimer = setTimeout(tick, 400); return; } nextLine(); }; E.lineTimer = setTimeout(tick, autoDelay()); }
}
finishType.retry = () => { E.lineTimer = setTimeout(() => finishType(), 300); };
function advance() {
  if (E.mode !== 'line') return;
  if (E.typing) { finishType(); return; }
  Snd.sfx('next'); nextLine();
}
function nextLine() { clearTimeout(E.lineTimer); E.mode = 'none'; E.idx++; run(); }

/* ---- save ---- */
function snapshot() {
  E.snap = { idx: E.idx, state: JSON.parse(JSON.stringify(E.state)), hist: E.hist.slice(-80), chapter: E.chapter, ts: Date.now() };
  LS.set('asc_auto', E.snap);
}
function getSaves() { return [LS.get('asc_auto', null), LS.get('asc_save', null)].filter(Boolean).sort((x, y) => y.ts - x.ts); }
function refreshContinue() {
  const s = getSaves()[0]; $('#mCont').disabled = !s;
  $('#contInfo').textContent = s ? `${s.chapter || 'Tersimpan'} — ${new Date(s.ts).toLocaleString('id-ID')}` : '';
}
function loadSnap(s) {
  if (!s) return;
  clearTimers(); E.session++; E.active = true; E.skip = false; E.auto = false; updBtns();
  clearChars(); el.choices.classList.remove('on'); setFade('clear', 0); el.card.classList.remove('on');
  show1(el.game);
  const st = s.state; E.state = { bg: null, tone: 'day', bgm: null, chars: {} }; E.hist = s.hist || []; E.chapter = s.chapter || ''; el.tag.textContent = E.chapter;
  setBg(st.bg || 'meadow', 10, st.tone); E.state.bgm = st.bgm; Snd.playBgm(st.bgm);
  Object.keys(st.chars || {}).forEach(w => showChar(w, st.chars[w].expr, st.chars[w].pos));
  E.idx = s.idx; run();
}

/* ---- run loop ---- */
function run() {
  let guard = 0;
  while (E.active && guard++ < 800) {
    const c = STORY[E.idx]; if (!c) { toTitle(); return; }
    const r = exec(c);
    if (r === 'block') return;
    if (r === 'jump') continue;
    E.idx++;
  }
}
function timed(ms) { const f = E.skip ? .25 : 1; E.mode = 'timed'; later(ms * f, () => { E.idx++; run(); }); return 'block'; }
function exec(c) {
  switch (c.t) {
    case 'label': return;
    case 'goto': E.idx = LABELS[c.n]; return 'jump';
    case 'bg': setBg(c.id, c.ms, c.tone); return;
    case 'bgm': E.state.bgm = c.id; Snd.playBgm(c.id); return;
    case 'show': showChar(c.who, c.expr, c.pos); return;
    case 'hide': hideChar(c.who); return;
    case 'sfx': Snd.sfx(c.id); return;
    case 'cg': showCg(c.id); return;
    case 'shake': el.world.classList.remove('shake'); el.dlg.classList.remove('shake'); void el.world.offsetWidth; el.world.classList.add('shake'); el.dlg.classList.add('shake'); setTimeout(() => { el.world.classList.remove('shake'); el.dlg.classList.remove('shake'); }, 650); return;
    case 'flash': el.flash.classList.remove('go'); void el.flash.offsetWidth; el.flash.classList.add('go'); return;
    case 'fade': setFade(c.to, E.skip ? 200 : c.ms); return timed(E.skip ? 220 : c.ms);
    case 'wait': return timed(c.ms);
    case 'chapter': {
      E.chapter = `${c.num} — ${c.title}`; el.tag.textContent = '';
      setFade('black', 800); E.mode = 'timed';
      later(900, () => { $('.c-n', el.card).textContent = c.num; $('.c-t', el.card).textContent = c.title; $('.c-s', el.card).textContent = c.sub || ''; el.card.classList.add('on'); });
      later(E.skip ? 1800 : 4200, () => { el.card.classList.remove('on'); el.tag.textContent = E.chapter; });
      later(E.skip ? 2200 : 5200, () => { E.idx++; run(); });
      return 'block';
    }
    case 'say': E.cur = c; applyExprMap(c.ex); showLine(c); return 'block';
    case 'choice': {
      E.mode = 'choice'; E.skip = false; updBtns(); E.auto = false; updBtns(); snapshot();
      el.choices.innerHTML = ''; c.o.forEach(o => { const b = document.createElement('button'); b.className = 'choice'; b.textContent = o.x; b.onclick = ev => { ev.stopPropagation(); pick(o); }; el.choices.appendChild(b); });
      el.choices.classList.add('on'); el.next.style.display = 'none'; return 'block';
    }
    case 'end': endCard(); return 'block';
  }
}
function pick(o) {
  if (E.mode !== 'choice') return; Snd.sfx('choice'); el.choices.classList.remove('on');
  E.hist.push({ who: null, x: '▸ ' + o.x, pick: 1 }); E.mode = 'none'; E.idx = LABELS[o.j]; run();
}
function endCard() {
  E.mode = 'timed'; E.skip = false; updBtns(); setFade('clear', 1500); fxMode('petals');
  later(1800, () => { $('.c-n', el.card).textContent = 'TAMAT'; $('.c-t', el.card).textContent = 'A Second Chance'; $('.c-s', el.card).textContent = 'Terima kasih sudah menemani Gyro sampai akhir'; el.black.style.transition = 'opacity 1.5s'; el.black.style.opacity = .55; el.card.classList.add('on'); });
  later(9000, () => toTitle());
}

/* ---- navigation ---- */
function startNew() {
  Snd.sfx('click'); setFade('black', 700);
  setTimeout(() => {
    clearTimers(); E.session++; E.active = true; E.idx = 0; E.hist = []; E.skip = false; E.auto = false; E.chapter = ''; updBtns();
    clearChars(); el.choices.classList.remove('on'); el.card.classList.remove('on'); el.tag.textContent = '';
    E.state = { bg: null, tone: 'day', bgm: null, chars: {} };
    el.text.textContent = ''; el.name.className = ''; show1(el.game); Snd.playBgm(null); run();
  }, 750);
}
function toTitle() {
  clearTimers(); E.session++; E.active = false; E.mode = 'none'; E.skip = false; E.auto = false; updBtns();
  closeOv(); setFade('black', 700);
  setTimeout(() => {
    clearChars(); el.card.classList.remove('on'); el.choices.classList.remove('on'); show1(el.menu);
    putBg($('#menuBg'), 'title', 10); fxMode('sparkle'); Snd.playBgm('menu'); refreshContinue(); setFade('clear', 900);
  }, 750);
}

/* ---- overlays ---- */
function openOv(id) { $('#' + id).classList.add('on'); }
function closeOv() { $$('.overlay.on').forEach(o => o.classList.remove('on')); }
function updBtns() { el.bSkip.classList.toggle('act', E.skip); el.bAuto.classList.toggle('act', E.auto); }
function renderHist() {
  const l = $('#histList'); l.innerHTML = '';
  if (!E.hist.length) l.innerHTML = '<p class="hint">Belum ada dialog.</p>';
  E.hist.forEach(h => { const d = document.createElement('div'); d.className = 'h-item' + (h.pick ? ' choice-pick' : ''); d.innerHTML = `${h.who ? `<div class="h-n"></div>` : ''}<div class="h-t"></div>`; if (h.who) $('.h-n', d).textContent = h.who === 'Gyro' ? 'Hanaki Gyro' : h.who; $('.h-t', d).textContent = h.x; l.appendChild(d); });
  l.scrollTop = l.scrollHeight;
}
/* settings */
function syncSettings() {
  $('#sSpeed').value = cfg.speed; $('#oSpeed').textContent = cfg.speed >= 10 ? 'INSTAN' : cfg.speed;
  $('#sAuto').value = cfg.auto; $('#oAuto').textContent = cfg.auto;
  $('#sSize').value = cfg.size; $('#oSize').textContent = cfg.size + '%';
  $('#sBgm').value = Math.round(cfg.bgm * 100); $('#oBgm').textContent = Math.round(cfg.bgm * 100) + '%';
  $('#sSfx').value = Math.round(cfg.sfx * 100); $('#oSfx').textContent = Math.round(cfg.sfx * 100) + '%';
  $('#bMute').textContent = 'MUTE: ' + (cfg.mute ? 'ON' : 'OFF');
  document.documentElement.style.setProperty('--fs', cfg.size / 100);
  Snd.apply(); saveCfg();
}
function toggleFull() {
  const d = document, de = d.documentElement;
  if (!d.fullscreenElement && !d.webkitFullscreenElement) { const f = de.requestFullscreen || de.webkitRequestFullscreen; if (f) f.call(de).catch(() => toast('Fullscreen tidak didukung perangkat ini')); else toast('Fullscreen tidak didukung perangkat ini'); }
  else { (d.exitFullscreen || d.webkitExitFullscreen).call(d); }
}
/* gallery */
function renderGallery(tab) {
  const grid = $('#galGrid'); grid.innerHTML = ''; $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === tab));
  const items = [];
  if (tab === 'bg') BG_IDS.forEach(id => items.push({ key: 'bg:' + id, cap: BG_NAMES[id], kind: 'bg', id }));
  else Object.keys(CHAR_EXPR).forEach(w => CHAR_EXPR[w].forEach(e => items.push({ key: `ch:${w}:${e}`, cap: `${w[0].toUpperCase() + w.slice(1)} — ${e}`, kind: 'ch', w, e })));
  items.forEach(it => {
    const open = it.key === 'bg:title' || gal.has(it.key);
    const d = document.createElement('div'); d.className = 'g-item ' + it.kind + (open ? '' : ' locked');
    d.innerHTML = `<div class="thumb">${open ? (it.kind === 'bg' ? bgHTML(it.id) : spriteHTML(it.w, it.e).html) : '?'}</div><div class="cap">${open ? it.cap : '???'}</div>`;
    if (open) d.onclick = () => { Snd.sfx('click'); const lb = $('#lbArt'); lb.className = it.kind; lb.innerHTML = it.kind === 'bg' ? bgHTML(it.id) : spriteHTML(it.w, it.e).html; openOv('lightbox'); };
    grid.appendChild(d);
  });
}

/* ============================== BOOT / WIRING ===================== */
function bind() {
  const click = (sel, fn) => $(sel).addEventListener('click', ev => { ev.stopPropagation(); Snd.sfx('click'); fn(ev); });
  click('#mNew', () => startNew());
  click('#mCont', () => { const s = getSaves()[0]; if (s) { setFade('black', 600); setTimeout(() => { loadSnap(s); setFade('clear', 800); }, 650); } });
  click('#mSet', () => { syncSettings(); openOv('ovSettings'); });
  click('#mGal', () => { renderGallery('bg'); openOv('ovGallery'); });
  click('#bSkip', () => { E.skip = !E.skip; if (E.skip) { E.auto = false; if (E.mode === 'line') finishType(); } updBtns(); });
  click('#bAuto', () => { E.auto = !E.auto; if (E.auto) { E.skip = false; if (E.mode === 'line' && !E.typing) finishType(); } updBtns(); });
  click('#bHist', () => { renderHist(); openOv('ovHistory'); });
  click('#bMenu', () => openOv('ovMenu'));
  click('#bSet', () => { syncSettings(); openOv('ovSettings'); });
  click('#gResume', () => closeOv());
  click('#gSave', () => { if (E.snap) { LS.set('asc_save', Object.assign({}, E.snap, { ts: Date.now() })); toast('Permainan disimpan'); refreshContinue(); } });
  click('#gLoad', () => { const s = LS.get('asc_save', null); if (!s) { toast('Belum ada data simpanan'); return; } closeOv(); loadSnap(s); });
  click('#gSet', () => { closeOv(); syncSettings(); openOv('ovSettings'); });
  click('#gTitle', () => toTitle());
  $$('[data-close]').forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); Snd.sfx('click'); b.closest('.overlay').classList.remove('on'); }));
  $$('.tab').forEach(t => t.addEventListener('click', ev => { ev.stopPropagation(); Snd.sfx('click'); renderGallery(t.dataset.tab); }));
  $('#lightbox').addEventListener('click', () => $('#lightbox').classList.remove('on'));
  $$('.overlay').forEach(o => o.addEventListener('click', ev => { if (ev.target === o && o.id !== 'lightbox') o.classList.remove('on'); }));
  [['#sSpeed', 'speed', 1], ['#sAuto', 'auto', 1], ['#sSize', 'size', 1], ['#sBgm', 'bgm', .01], ['#sSfx', 'sfx', .01]].forEach(([s, k, m]) => $(s).addEventListener('input', ev => { cfg[k] = +ev.target.value * m; syncSettings(); }));
  $('#sSfx').addEventListener('change', () => Snd.sfx('chime'));
  click('#bMute', () => { cfg.mute = !cfg.mute; syncSettings(); });
  click('#bFull', () => toggleFull());
  el.game.addEventListener('click', ev => {
    if (ev.target.closest('#ctrls,#choices,.overlay')) return;
    if (overlayOpen()) return;
    if (E.skip) { E.skip = false; updBtns(); return; }
    if (E.auto) { E.auto = false; updBtns(); }
    advance();
  });
  document.addEventListener('keydown', ev => {
    if (!E.active || el.splash.classList.contains('on')) return;
    if (ev.key === 'Escape') { if (overlayOpen()) closeOv(); else openOv('ovMenu'); return; }
    if (overlayOpen()) return;
    if (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowRight') { ev.preventDefault(); advance(); }
    else if (ev.key === 'a' || ev.key === 'A') { E.auto = !E.auto; E.skip = false; updBtns(); if (E.auto && E.mode === 'line' && !E.typing) finishType(); }
    else if (ev.key === 's' || ev.key === 'S') { E.skip = !E.skip; E.auto = false; updBtns(); if (E.skip && E.mode === 'line') finishType(); }
    else if (ev.key === 'h' || ev.key === 'H') { renderHist(); openOv('ovHistory'); }
    else if (ev.key === 'Control') { E.skip = true; updBtns(); if (E.mode === 'line') finishType(); }
  });
  document.addEventListener('keyup', ev => { if (ev.key === 'Control' && E.skip) { E.skip = false; updBtns(); } });
  window.addEventListener('resize', fxResize);
}

/* rain thunder */
setInterval(() => {
  if (!E.active || E.state.bg !== 'rain' || overlayOpen()) return;
  if (Math.random() < .3) { exec({ t: 'flash' }); setTimeout(() => Snd.sfx('thunder'), 700); }
}, 9000);

async function boot() {
  fxResize(); fxMode('sparkle'); requestAnimationFrame(fxLoop);
  putBg($('#splashBg'), 'title', 10);
  bind(); syncSettings();
  await probeAll();
  $('#loadmsg').style.display = 'none';
  const b = $('#btnStart'); b.disabled = false;
  b.addEventListener('click', () => {
    Snd.init(); Snd.apply(); Snd.sfx('click');
    show1(el.menu); putBg($('#menuBg'), 'title', 10); fxMode('sparkle'); Snd.playBgm('menu'); refreshContinue();
  });
}
boot();
})();
