// Santa Royal — 2v2 Christmas card battler. You + Santa-AI vs Grinch-AI + Krampus-AI.
// Rendered in HD (vector shapes + emoji). Drop PNGs into public/art/<card id>.png to replace any unit icon.

const W = 180, ARENA_H = 320, H = 418;
const RIVER_TOP = 150, RIVER_BOT = 170, BRIDGES = [45, 135];
const ALLY_Y = 321, CARD_Y = 345, COCOA_Y = 403;
const GAME_LEN = 180, OVERTIME = 60, TOP = 16, TILE = 10;
const TEAM = {
  blue: { main: '#3b8cff', dark: '#1d4fb0', light: '#a9cbff' },
  red: { main: '#ff4d5e', dark: '#a3192b', light: '#ffb3ba' },
};
const WHO = {
  you: { name: (localStorage.ww_name || 'YOU').toUpperCase().slice(0, 9), face: '🧝', side: 'blue' }, santa: { name: 'SANTA', face: '🎅', side: 'blue' },
  grinch: { name: 'GRINCH', face: '🤢', side: 'red' }, krampus: { name: 'KRAMPUS', face: '👹', side: 'red' },
};

// ---------- cards ----------
const BASE = {
  knight:  { cost: 3, count: 1, hp: 700,  dmg: 85,  range: 7,  sight: 55, speed: 11, cd: 1.3, targets: 'ground', size: 15 },
  archers: { cost: 3, count: 2, hp: 140,  dmg: 44,  range: 44, sight: 60, speed: 11, cd: 1.1, targets: 'ground', ranged: 'arrow', size: 12 },
  giant:   { cost: 5, count: 1, hp: 2000, dmg: 130, range: 7,  sight: 0,  speed: 7,  cd: 1.6, targets: 'buildings', size: 21 },
  rider:   { cost: 4, count: 1, hp: 760,  dmg: 140, range: 7,  sight: 0,  speed: 20, cd: 1.5, targets: 'buildings', jump: true, size: 16 },
  swarm:   { cost: 2, count: 3, hp: 95,   dmg: 50,  range: 5,  sight: 50, speed: 17, cd: 1.1, targets: 'ground', size: 10 },
  splash:  { cost: 4, count: 1, hp: 250,  dmg: 100, range: 38, sight: 55, speed: 10, cd: 1.9, targets: 'ground', ranged: 'ball', splash: 14, size: 14 },
  cannon:  { cost: 3, building: true, hp: 800, dmg: 90, range: 48, cd: 1.0, life: 30 },
  spell:   { cost: 2, spell: true, dmg: 180, radius: 18, towerDmg: 70, knock: 10 },
};
const DECKS = {
  blue: [
    { id: 'nutcracker', name: 'Nutcracker', base: 'knight', emoji: '💂' },
    { id: 'elfarchers', name: 'Elf Archers', base: 'archers', emoji: '🧝' },
    { id: 'snowgiant', name: 'Snow Giant', base: 'giant', emoji: '⛄' },
    { id: 'reindeer', name: 'Reindeer', base: 'rider', emoji: '🦌' },
    { id: 'cookiegang', name: 'Cookie Gang', base: 'swarm', emoji: '🍪' },
    { id: 'penguin', name: 'Penguin', base: 'splash', emoji: '🐧' },
    { id: 'candycannon', name: 'Candy Cannon', base: 'cannon', emoji: '🍭' },
    { id: 'snowball', name: 'Snowball', base: 'spell', emoji: '❄️' },
  ],
  red: [
    { id: 'troll', name: 'Troll', base: 'knight', emoji: '🧌' },
    { id: 'goblins', name: 'Goblin Archers', base: 'archers', emoji: '👺' },
    { id: 'golem', name: 'Coal Golem', base: 'giant', emoji: '🗿' },
    { id: 'wolf', name: 'Ice Wolf', base: 'rider', emoji: '🐺' },
    { id: 'imps', name: 'Imp Gang', base: 'swarm', emoji: '😈' },
    { id: 'bat', name: 'Bat Bomber', base: 'splash', emoji: '🦇' },
    { id: 'coalcannon', name: 'Coal Cannon', base: 'cannon', emoji: '🧨' },
    { id: 'coalbomb', name: 'Coal Bomb', base: 'spell', emoji: '💣' },
  ],
};
for (const side of ['blue', 'red']) DECKS[side] = DECKS[side].map(c => ({ ...BASE[c.base], ...c }));
const DESC = { knight: 'tough fighter', archers: '2 ranged shooters', giant: 'tank · only hits buildings', rider: 'fast · jumps the river', swarm: '3 cheap fast units', splash: 'area damage', cannon: 'defense · lasts 30s', spell: 'area spell anywhere' };

function newDeck(side) { const c = [...DECKS[side]].sort(() => Math.random() - 0.5); return { hand: c.slice(0, 4), queue: c.slice(4) }; }
function cycle(deck, idx) { const used = deck.hand[idx]; deck.hand[idx] = deck.queue.shift(); deck.queue.push(used); }

// ---------- canvas + HD scaling ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let S = 2, DPRS = 2, bg = null, VW = W, VH = 434, OX = 0, OY = 0; // VW/VH: visible world incl. side/top fill
const ART = {};
const SPR = {}, BLD = {}; let SPRK = { FR: 160, FEET: 0.84, COUNTS: { walk: 8, attack: 6, die: 8 } };
import('./troops3d.js').then(m => {
  SPRK = { FR: m.FR, FEET: m.FEET, COUNTS: m.COUNTS };
  return m.bakeTroops(SPR, (id, r) => {
    const c = document.createElement('canvas'), F = m.FR; c.width = c.height = F;
    { // crop tight to the model itself so it fills the card
      const P = r.portrait, pw = P.width, ph = P.height, d = P.getContext('2d').getImageData(0, 0, pw, ph).data;
      let x0 = pw, y0 = ph, x1 = 0, y1 = 0;
      for (let yy = 0; yy < ph; yy += 2) for (let xx = 0; xx < pw; xx += 2) if (d[(yy * pw + xx) * 4 + 3] > 20) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      const side = Math.max(x1 - x0, y1 - y0) * 1.06 + 4, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      if (x1 > x0) c.getContext('2d').drawImage(P, cx - side / 2, cy - side / 2, side, side, 0, 0, F, F);
      else c.getContext('2d').drawImage(P, F * 0.12, F * 0.12, F * 0.76, F * 0.76, 0, 0, F, F);
    }
    ART[id] = c;
  }).then(() => m.bakeBuildings(BLD)).then(() => { BLD.ready = true; BLD.AIMS = m.AIMS; buildBackground(); });
}).catch(e => console.warn('3D troops unavailable, using emoji', e));
fetch('/api/art').then(r => r.json()).then(files => files.forEach(f => {
  const img = new Image(); img.onload = () => { ART[f.replace(/\.[^.]+$/, '')] = img; }; img.src = 'art/' + f;
})).catch(() => {});
const emojiCache = new Map();
function emojiImg(ch, worldSize) {
  const px = Math.max(8, Math.round(worldSize * DPRS / 4) * 4), key = ch + px;
  let c = emojiCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(px * 1.3);
    const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    g.fillText(ch, c.width / 2, c.height / 2 + px * 0.06);
    emojiCache.set(key, c);
  }
  return c;
}
function emoji(ch, x, y, size, flip = false, rot = 0, alpha = 1) {
  const img = emojiImg(ch, size), s = size * 1.3;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (rot) ctx.rotate(rot); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -s / 2, -s / 2, s, s); ctx.restore();
}
function icon(card, x, y, size, flip = false, rot = 0, alpha = 1) {
  const img = ART[card.id];
  if (img) { ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (rot) ctx.rotate(rot); if (flip) ctx.scale(-1, 1); ctx.drawImage(img, -size / 2, -size / 2, size, size); ctx.restore(); return; }
  emoji(card.emoji, x, y, size, flip, rot, alpha);
}
function fit() {
  const vw = innerWidth, vh = innerHeight;
  let fw = vw, fh = vh;
  // desktop: full window, no phone frame; the forest fills the sides
  S = Math.min(fw / W, fh / (H + TOP)); VW = fw / S; VH = fh / S;
  OX = (VW - W) / 2; OY = VH - (H + TOP);
  const dpr = Math.min(3, devicePixelRatio || 1);
  canvas.style.width = Math.round(VW * S) + 'px'; canvas.style.height = Math.round(VH * S) + 'px';
  canvas.width = Math.round(VW * S * dpr); canvas.height = Math.round(VH * S * dpr);
  DPRS = canvas.width / VW;
  emojiCache.clear();
  buildBackground();
}
addEventListener('resize', fit);
document.addEventListener('fullscreenchange', () => setTimeout(fit, 120));

// ---------- drawing helpers ----------
const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
function txt(s, x, y, size, fill = '#fff', o = {}) {
  ctx.font = o.body ? `900 ${size}px Nunito, sans-serif` : `${size}px "Lilita One", sans-serif`;
  ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
  if (o.outline !== false) { ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.3; ctx.strokeStyle = o.stroke || 'rgba(15,20,45,.75)'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = fill; ctx.fillText(s, x, y);
}
const easeOutBack = k => 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2);
function shadow(x, y, rx, ry, a = 0.22) { ctx.fillStyle = `rgba(25,35,70,${a})`; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }

// static arena, rendered once per resize at full device resolution
function buildBackground() {
  bg = document.createElement('canvas'); bg.width = Math.round(VW * DPRS); bg.height = Math.round(ARENA_H * DPRS);
  const c = bg.getContext('2d');
  c.setTransform(DPRS, 0, 0, DPRS, 0, 0);
  if (OX > 0.5) { // side scenery so wide phones have no empty bars
    c.fillStyle = '#d6e1f2'; c.fillRect(0, 0, VW, ARENA_H);
    const rg0 = c.createLinearGradient(0, RIVER_TOP, 0, RIVER_BOT); rg0.addColorStop(0, '#4fb0e0'); rg0.addColorStop(1, '#2672b8');
    c.fillStyle = rg0; c.fillRect(0, RIVER_TOP, VW, RIVER_BOT - RIVER_TOP);
    c.fillStyle = '#ffffff'; c.fillRect(0, RIVER_TOP - 1.2, VW, 2); c.fillRect(0, RIVER_BOT - 0.8, VW, 2);
    let seed = 3; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 60; i++) { const side = i % 2, x = side ? VW - rnd() * OX : rnd() * OX, y = rnd() * ARENA_H; if (y > RIVER_TOP - 6 && y < RIVER_BOT + 6) continue;
      c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.75)' : 'rgba(170,190,225,.35)'; c.beginPath(); c.ellipse(x, y, 4 + rnd() * 7, 1.5 + rnd() * 2.5, 0, 0, 7); c.fill(); }
  }
  c.setTransform(DPRS, 0, 0, DPRS, OX * DPRS, 0);
  c.fillStyle = '#eaf1fb'; c.fillRect(0, 0, W, ARENA_H);
  for (let y = 0; y < ARENA_H; y += 10) for (let x = 0; x < W; x += 10) if (((x + y) / 10) % 2) { c.fillStyle = '#e1eaf8'; c.fillRect(x, y, 10, 10); }
  { // cobblestone walkways drawn as ONE joined shape (lanes + king paths), so corners merge cleanly
    let sd = 5; const rn = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    const paths = [...BRIDGES.map(lx => [lx - 9, 26, 18, ARENA_H - 52]), [36, 20, 108, 14], [36, ARENA_H - 34, 108, 14]];
    const shape = (g) => { c.beginPath(); for (const [x, y, w, h] of paths) c.roundRect(x - g, y - g, w + 2 * g, h + 2 * g, 7 + g); };
    c.save(); c.translate(0, 1.2); shape(1.4); c.fillStyle = 'rgba(70,95,150,.18)'; c.fill(); c.restore();
    shape(1.1); c.fillStyle = '#ffffff'; c.fill();
    shape(0); c.fillStyle = '#c9d4e6'; c.fill();
    c.save(); shape(-0.6); c.clip();
    for (let yy = 18, row = 0; yy < ARENA_H; yy += 4.2, row++) for (let xx = 26 - (row % 2) * 2.6; xx < W - 20; xx += 5.2) {
      const sh = 0.86 + rn() * 0.14; c.fillStyle = `rgb(${Math.round(214 * sh)},${Math.round(223 * sh)},${Math.round(238 * sh)})`;
      c.beginPath(); c.roundRect(xx + 0.4, yy + 0.4, 4.4, 3.4, 1.4); c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(xx + 1, yy + 0.7, 2.6, 0.6);
    }
    c.restore();
  }
  const rg = c.createLinearGradient(0, RIVER_TOP, 0, RIVER_BOT); rg.addColorStop(0, '#5cc2ef'); rg.addColorStop(1, '#2b7fc8');
  c.fillStyle = rg; c.fillRect(0, RIVER_TOP, W, RIVER_BOT - RIVER_TOP);
  c.fillStyle = '#ffffff'; for (const yy of [RIVER_TOP - 1.2, RIVER_BOT - 0.8]) { c.beginPath(); c.roundRect(-2, yy, W + 4, 2, 1); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,.5)';
  for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(6 + i * 13, RIVER_TOP + 4 + (i % 2) * 12, 3.5, 1.1, 0, 0, 7); c.fill(); }
  for (const lx of BRIDGES) {
    c.fillStyle = 'rgba(20,40,80,.25)'; c.fillRect(lx - 11, RIVER_TOP - 2, 23, RIVER_BOT - RIVER_TOP + 6);
    for (let j = 0; j < 7; j++) { c.fillStyle = j % 2 ? '#a8693a' : '#b9784a'; c.fillRect(lx - 10, RIVER_TOP - 3 + j * 3.6, 20, 3.4); }
    c.fillStyle = '#6b3d1f'; c.fillRect(lx - 11.5, RIVER_TOP - 4, 2.5, RIVER_BOT - RIVER_TOP + 8); c.fillRect(lx + 9, RIVER_TOP - 4, 2.5, RIVER_BOT - RIVER_TOP + 8);
    c.fillStyle = '#ffffff'; c.fillRect(lx - 11.5, RIVER_TOP - 4, 2.5, 1.2); c.fillRect(lx + 9, RIVER_TOP - 4, 2.5, 1.2);
  }
  // soft snow bank along the arena edges instead of a hard cut
  for (const ex of [0, W]) {
    const sg = c.createLinearGradient(ex - 4, 0, ex + 4, 0); sg.addColorStop(0, ex ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,1)'); sg.addColorStop(0.5, 'rgba(255,255,255,1)'); sg.addColorStop(1, ex ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0)');
    for (let y = -4; y < ARENA_H; y += 7) { if (y > RIVER_TOP - 7 && y < RIVER_BOT + 2) continue; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(ex, y + 3, 3.6 + Math.sin(y) * 0.8, 4.5, 0, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(150,175,215,.25)'; for (let y = 0; y < ARENA_H; y += 7) { if (y > RIVER_TOP - 7 && y < RIVER_BOT + 2) continue; c.beginPath(); c.ellipse(ex + (ex ? -3.2 : 3.2), y + 5, 1.2, 3, 0, 0, 7); c.fill(); }
  }
  if (BLD.props) {
    const PR = BLD.props, items = []; let sd = 11; const rn = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    const trees = ['pine1', 'pine2', 'pine3', 'pine1', 'pine2', 'xmas'], small = ['rock', 'giftR', 'giftB', 'giftG', 'cane', 'lamp', 'snowman', 'rock'];
    // fill the whole side area with forest, however wide the screen is
    for (const side of [-1, 1]) {
      const edge = side < 0 ? 0 : W, depth = Math.max(OX, 6) + 12;
      for (let d = 1, row = 0; d < depth; d += 8.5, row++) {
        for (let y = -10 + (row % 2) * 7; y < ARENA_H + 14; y += 14) {
          const yy = y + rn() * 6, xx = edge + side * (d + rn() * 3);
          if (yy > RIVER_TOP - 10 && yy < RIVER_BOT + 6) { if (d > 4 && rn() < 0.5) items.push({ k: 'rock', x: xx, y: RIVER_BOT + 5, D: 16 }); continue; }
          const r = rn();
          if (d < 4 && r < 0.4) continue; // keep the snowbank visible in places
          const k = r < 0.06 ? 'snowman' : r < 0.1 ? 'lamp' : r < 0.14 ? small[Math.floor(rn() * small.length)] : r < 0.24 ? 'xmas' : trees[Math.floor(rn() * 5)];
          const big = k.startsWith('pine') || k === 'xmas';
          items.push({ k, x: xx, y: yy, D: big ? (d < 4 ? 22 : 28) + rn() * 10 : 16 + rn() * 4 });
        }
      }
    }
    // a few props tucked by the king houses
    for (const [x, y, k] of [[14, 14, 'giftR'], [22, 18, 'giftB'], [166, 15, 'cane'], [158, 18, 'giftG'], [14, ARENA_H - 16, 'lamp'], [166, ARENA_H - 16, 'snowman'], [24, ARENA_H - 10, 'giftG'], [156, ARENA_H - 10, 'giftR']]) items.push({ k, x, y, D: 18 });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) { const img = PR[it.k]; c.drawImage(img, it.x - it.D / 2, it.y - it.D * 0.9, it.D, it.D); }
    BLD.twinkles = [];
    for (const it of items) if (it.k === 'xmas') for (let q = 0; q < 5; q++) { const k = 0.15 + rn() * 0.6; BLD.twinkles.push([it.x + (rn() - 0.5) * it.D * 0.5 * (1 - k * 0.8), it.y - it.D * 0.9 + it.D * (0.82 - k * 0.55)]); }
  }
}

// ---------- sound (synthesized, no files) ----------
let AC = null, master = null, noiseBuf = null, soundOn = localStorage.ww_sound !== 'off';
const lastSfx = {};
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.6; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null, when = 0) {
  const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol = 0.2, freq = 1200, when = 0, type = 'lowpass') {
  const t = AC.currentTime + when, src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + dur + 0.05);
}
function sfx(kind) {
  if (!soundOn || !AC) return;
  const now = performance.now(), gap = { hit: 80, deploy: 60, spell: 80 }[kind] || 0;
  if (now - (lastSfx[kind] || 0) < gap) return; lastSfx[kind] = now;
  switch (kind) {
    case 'deploy': tone(200, 0.2, 'sine', 0.3, 60); noise(0.12, 0.1, 700); break;
    case 'hit': noise(0.07, 0.09, 2600, 0, 'bandpass'); break;
    case 'spell': noise(0.4, 0.28, 1400); tone(320, 0.35, 'sine', 0.14, 70); break;
    case 'boom': tone(140, 0.7, 'sawtooth', 0.16, 35); noise(0.6, 0.35, 900); break;
    case 'crown': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.16, null, i * 0.09)); break;
    case 'lost': [392, 330, 262].forEach((f, i) => tone(f, 0.28, 'triangle', 0.15, null, i * 0.15)); break;
    case 'click': tone(660, 0.07, 'triangle', 0.1); break;
    case 'beep': tone(880, 0.12, 'square', 0.06); break;
    case 'go': tone(1320, 0.35, 'square', 0.07); tone(660, 0.35, 'square', 0.05); break;
    case 'emote': tone(700, 0.12, 'sine', 0.12, 1100); break;
    case 'twerk': for (let i = 0; i < 12; i++) { tone(110, 0.16, 'sine', 0.32, 45, i * 0.22); noise(0.04, 0.06, 7000, i * 0.22 + 0.11, 'highpass'); if (i % 2) tone(i % 4 === 1 ? 220 : 247, 0.1, 'square', 0.04, null, i * 0.22); } break;
    case 'alarm': for (let i = 0; i < 3; i++) { tone(988, 0.12, 'square', 0.05, null, i * 0.26); tone(740, 0.12, 'square', 0.05, null, i * 0.26 + 0.13); } break;
    case 'sleigh': for (let i = 0; i < 10; i++) tone(1568 + (i % 3) * 200, 0.1, 'triangle', 0.06, null, i * 0.07); break;
    case 'tick': tone(1046, 0.09, 'square', 0.07); tone(523, 0.09, 'square', 0.04); break;
    case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.16, null, i * 0.12)); break;
  }
}
const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };

// ---------- state ----------
let units, towers, shots, spells, fx, floats, players, time, running, paused, selected, hover, sleigh, stats;
let strikeHinted = false, strikeMsg = '', strikeMsgT = 0;
const STRIKE_CHARGE = 40;
const strikeCharge = () => Math.max(0, Math.min(1, (time - lastStrike) / STRIKE_CHARGE));
let nextHack, nextSteal, lastStrike, strikePending, shake, overtime, emotes, doubleAnnounced, emoteMenu, countdown = 0, cdLabel = '';
let endSeq = null, confetti = [], cocoaShake = 0;
let ribbon = null, alertT = 0, tiebreak = false, lastTick = null, crownPop = { red: 0, blue: 0 }, bubbleUntil = {};
const snow = Array.from({ length: 80 }, () => ({ x: -20 + Math.random() * (W + 40), y: Math.random() * ARENA_H, v: 5 + Math.random() * 9, r: 0.5 + Math.random() * 0.9 }));

function makeTower(side, kind, x, y, owners) {
  const king = kind === 'king';
  return { side, kind, x, y, owners, hp: king ? 2400 : 1400, max: king ? 2400 : 1400, dmg: king ? 90 : 70, range: king ? 52 : 46, cd: king ? 1.0 : 0.8, t: 0, alive: true, r: king ? 24 : 11, awake: !king, flash: 0 };
}
function reset() {
  units = []; shots = []; spells = []; fx = []; floats = []; emotes = [];
  towers = [
    makeTower('blue', 'king', 90, 292, ['you', 'santa']), makeTower('blue', 'left', 45, 254, ['you']), makeTower('blue', 'right', 135, 254, ['santa']),
    makeTower('red', 'king', 90, 28, ['grinch', 'krampus']), makeTower('red', 'left', 45, 66, ['grinch']), makeTower('red', 'right', 135, 66, ['krampus']),
  ];
  players = {
    you: { side: 'blue', mana: 5, deck: newDeck('blue') },
    santa: { side: 'blue', mana: 5, deck: newDeck('blue'), next: 4, busy: false, pending: null },
    grinch: { side: 'red', mana: 5, deck: newDeck('red'), next: 5.5, busy: false },
    krampus: { side: 'red', mana: 5, deck: newDeck('red'), next: 8, busy: false },
  };
  time = 0; running = false; paused = false; selected = -1; hover = null; sleigh = null; shake = 0; overtime = false;
  stats = { hacks: 0, stolen: 0, strikes: 0 };
  ribbon = null; alertT = 0; tiebreak = false; lastTick = null; crownPop = { red: 0, blue: 0 }; bubbleUntil = {};
  nextHack = 28; nextSteal = 60; lastStrike = -10; strikePending = false; strikeHinted = false; strikeMsg = ''; doubleAnnounced = false; emoteMenu = false;
  updateStats();
}
const enemySide = s => (s === 'blue' ? 'red' : 'blue');
const isStructure = t => t.kind === 'king' || t.kind === 'left' || t.kind === 'right';
const cocoaMult = () => (overtime ? 3 : time >= GAME_LEN - 60 ? 2 : 1);
const regenRate = () => cocoaMult() / 2.8;
const crowns = side => towers.find(t => t.side === side && t.kind === 'king' && !t.alive) ? 3 : towers.filter(t => t.side === side && isStructure(t) && !t.alive).length;
const laneOf = x => (x < 90 ? 'left' : 'right');
const faceOf = (dx, dy) => (Math.abs(dy) >= Math.abs(dx) * 0.8 ? (dy > 0 ? 0 : 2) : dx > 0 ? 1 : 3);
const secsLeft = () => tiebreak ? 0 : overtime ? Math.max(0, GAME_LEN + OVERTIME - time) : Math.max(0, GAME_LEN - time);
function showRibbon(text, sub, color) { ribbon = { text, sub, color, t: 0, dur: 2.4 }; }

// ---------- deploy rules: snap to the floor tiles ----------
const snap = (x, y) => ({ x: Math.min(W - TILE / 2, Math.max(TILE / 2, Math.floor(x / TILE) * TILE + TILE / 2)), y: Math.floor(y / TILE) * TILE + TILE / 2 });
function blocked(card, x, y) {
  for (const t of towers) {
    if (!t.alive) continue;
    if (t.kind === 'king' && Math.abs(t.x - x) < 28 && Math.abs(t.y - y) < 15) return true;
    if ((t.kind === 'left' || t.kind === 'right') && Math.abs(t.x - x) < 13 && Math.abs(t.y - y) < 12) return true;
    if (t.kind === 'cannon' && card.building && Math.abs(t.x - x) < 10 && Math.abs(t.y - y) < 10) return true;
  }
  return false;
}
function canPlace(side, card, x, y) {
  if (card.spell) return y > 2 && y < ARENA_H - 2;
  if (x < 0 || x > W || blocked(card, x, y)) return false;
  const own = side === 'blue' ? y >= RIVER_BOT && y <= ARENA_H : y <= RIVER_TOP && y >= 0;
  if (own) return true;
  const t = towers.find(t => t.side === enemySide(side) && t.kind === laneOf(x));
  if (t && !t.alive) return side === 'blue' ? y >= 80 && y < RIVER_TOP : y <= 240 && y > RIVER_BOT;
  return false;
}
function clampPlace(side, card, x, y) {
  if (card.spell) return { x, y };
  let p = snap(x, y);
  if (canPlace(side, card, p.x, p.y)) return p;
  p.y = side === 'blue' ? Math.max(RIVER_BOT + TILE / 2, Math.min(ARENA_H - TILE / 2, p.y)) : Math.min(RIVER_TOP - TILE / 2, Math.max(TILE / 2, p.y));
  for (let k = 0; k < 8 && !canPlace(side, card, p.x, p.y); k++) p.y += (side === 'blue' ? -TILE : TILE);
  return p;
}
function play(owner, handIdx, x, y) {
  const p = players[owner], card = p.deck.hand[handIdx];
  if (!card || p.mana < card.cost) return false;
  const pos = clampPlace(p.side, card, x, y);
  p.mana -= card.cost; cycle(p.deck, handIdx);
  if (!card.spell) sfx('deploy'); if (owner === 'you') buzz(12);
  spawn(owner, card, pos.x, pos.y);
  return true;
}
function spawn(owner, card, x, y) {
  const side = players[owner].side;
  if (card.spell) { spells.push({ side, owner, card, x, y, t: 0, dur: 0.5 }); return; }
  if (card.building) {
    towers.push({ side, kind: 'cannon', owner, card, x, y, hp: card.hp, max: card.hp, dmg: card.dmg, range: card.range, cd: card.cd, t: 1, alive: true, r: 8, awake: true, flash: 0, life: card.life, aim: side === 'blue' ? -Math.PI / 2 : Math.PI / 2, fire: 0, tag: 1.6, born: 0 });
    fx.push({ kind: 'dust', x, y: y + 4, t: 0 });
    return;
  }
  for (let i = 0; i < card.count; i++) {
    const ox = card.count > 1 ? (i - (card.count - 1) / 2) * 10 : 0, oy = card.count > 2 ? (i % 2) * 6 : 0;
    units.push({ side, owner, card, x: x + ox, y: y + oy, hp: card.hp, max: card.hp, t: 0.3, deploy: 0.9, flash: 0, r: card.size * 0.38, walk: Math.random() * 6, attackAnim: 0, dir: side === 'blue' ? 1 : -1, tag: i === 0 ? 1.6 : 0 });
  }
}
function applySpell(sp) {
  const { side, card, x, y } = sp;
  fx.push(boomFx(x, y, card.radius, side === 'blue' ? '#ffffff' : '#ff8c1a'));
  shake = Math.max(shake, 0.25); sfx('spell');
  for (const u of units) if (u.side !== side) {
    const d = Math.hypot(u.x - x, u.y - y);
    if (d < card.radius + u.r) { hurt(u, card.dmg); if (d > 0.1 && u.card.base !== 'giant') { u.x += (u.x - x) / d * card.knock; u.y += (u.y - y) / d * card.knock; } }
  }
  for (const tw of towers) if (tw.alive && tw.side !== side && Math.hypot(tw.x - x, tw.y - y) < card.radius + tw.r) hurt(tw, card.towerDmg);
}
function boomFx(x, y, r, color) { return { kind: 'boom', x, y, r, color, t: 0, parts: Array.from({ length: 10 }, () => ({ a: Math.random() * 6.28, s: 0.6 + Math.random() * 0.8 })) }; }
function hurt(e, d) {
  const isTower = 'kind' in e;
  if (isTower && !e.alive) return;
  e.hp -= d; e.flash = 0.12;
  if (!isTower) return;
  if (e.kind !== 'cannon') floats.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y - 16, text: '-' + Math.round(d), t: 0, color: e.side === 'blue' ? '#ff8a95' : '#ffffff' });
  if (e.kind === 'king') e.awake = true;
  if (e.hp > 0) { sfx('hit'); return; }
  e.alive = false; shake = 0.45; sfx('boom');
  fx.push(boomFx(e.x, e.y, e.kind === 'king' ? 34 : 24, '#ffd34d'));
  if (!isStructure(e)) return;
  towers.find(t => t.side === e.side && t.kind === 'king').awake = true;
  if (e.kind === 'king') return;
  fx.push({ kind: 'crown', x: e.x, y: e.y - 10, t: 0, to: e.side }); crownPop[e.side] = 0.6;
  flash(e.side === 'red' ? '👑 +1 CROWN!' : 'TOWER LOST!', e.side === 'red', 1600);
  setTimeout(() => sfx(e.side === 'red' ? 'crown' : 'lost'), 250); if (e.side === 'blue') buzz(80);
  if (e.side === 'red') { emote('santa', 'twerk', true); emote('grinch', 'cry', true); setTimeout(() => emote('krampus', 'angry', true), 500); }
  else { emote('grinch', 'laugh', true); setTimeout(() => emote('krampus', 'laugh', true), 450); setTimeout(() => emote('santa', 'angry', true), 900); }
  if (overtime) end(e.side === 'red' ? 'YOU WIN!' : 'GRINCH WINS', 'Sudden-death crown!');
}

// ---------- simulation ----------
function nearestBuilding(u, foe) {
  let best = null, bd = 1e9;
  const laneT = towers.find(t => t.side === foe && t.kind === laneOf(u.x));
  for (const t of towers) if (t.alive && t.side === foe) {
    if ((t.kind === 'left' || t.kind === 'right') && t.kind !== laneOf(u.x) && laneT && laneT.alive) continue;
    const d = Math.hypot(t.x - u.x, t.y - u.y); if (d < bd) { bd = d; best = t; }
  }
  return best;
}
let nextIdleEmote = 9;
function update(dt) {
  time += dt;
  if (time > nextIdleEmote) { // enemies taunt now and then
    nextIdleEmote = time + 6 + Math.random() * 6;
    const who = Math.random() < 0.5 ? 'grinch' : 'krampus', mine = crowns('blue'), theirs = crowns('red');
    const kind = theirs > mine ? (Math.random() < 0.6 ? 'cry' : 'angry') : mine > theirs ? 'laugh' : (who === 'grinch' ? 'laugh' : 'angry');
    emote(who, kind);
  }
  const rate = regenRate();
  for (const k in players) players[k].mana = Math.min(10, players[k].mana + dt * rate);
  if (!doubleAnnounced && time >= GAME_LEN - 60) { doubleAnnounced = true; showRibbon('2× COCOA!', 'Last minute · cocoa flows twice as fast', '#c026d3'); alertT = 1.4; sfx('alarm'); }
  if (ribbon) { ribbon.t += dt; if (ribbon.t > ribbon.dur) ribbon = null; }
  alertT = Math.max(0, alertT - dt); crownPop.red = Math.max(0, crownPop.red - dt); crownPop.blue = Math.max(0, crownPop.blue - dt);
  const sl = Math.ceil(secsLeft());
  if (sl <= 10 && sl > 0 && sl !== lastTick && !tiebreak) { lastTick = sl; sfx('tick'); }
  shake = Math.max(0, shake - dt);

  for (const u of units) {
    u.flash = Math.max(0, u.flash - dt); u.tag = Math.max(0, u.tag - dt);
    if (u.deploy > 0) { u.deploy -= dt; if (u.deploy <= 0) fx.push({ kind: 'dust', x: u.x, y: u.y + u.card.size * 0.35, t: 0 }); continue; }
    u.t = Math.max(0, u.t - dt); u.attackAnim = Math.max(0, u.attackAnim - dt);
    const foe = enemySide(u.side);
    let target = null;
    if (u.card.targets === 'ground') {
      let bd = u.card.sight;
      for (const v of units) if (v.side === foe && v.deploy <= 0) { const d = Math.hypot(v.x - u.x, v.y - u.y); if (d < bd) { bd = d; target = v; } }
      for (const t of towers) if (t.alive && t.side === foe && t.kind === 'cannon') { const d = Math.hypot(t.x - u.x, t.y - u.y); if (d < bd) { bd = d; target = t; } }
    }
    if (!target) target = nearestBuilding(u, foe);
    if (!target) continue;
    const reach = u.card.range + u.r + (target.r || 5), d = Math.hypot(target.x - u.x, target.y - u.y);
    if (Math.abs(target.x - u.x) > 1) u.dir = Math.sign(target.x - u.x);
    u.atkT = (u.atkT ?? 9) + dt; u.moving = false;
    if (d <= reach) {
      if (u.t <= 0) {
        u.t = u.card.cd; u.attackAnim = 0.18; u.atkT = 0; u.face = faceOf(target.x - u.x, target.y - u.y);
        if (u.card.ranged) shots.push({ kind: u.card.ranged, x: u.x, y: u.y - 4, target, dmg: u.card.dmg, splash: u.card.splash, side: u.side, speed: 95 });
        else { hurt(target, u.card.dmg); fx.push({ kind: 'hit', x: target.x, y: target.y - 3, t: 0 }); }
      }
    } else {
      u.walk += dt * 9;
      let gx = target.x, gy = target.y;
      if (!u.card.jump && u.card.id !== 'bat') {
        // bridge path: walk to the bridge mouth, cross straight over, then go for the target
        const goingUp = gy < u.y, nearSideY = goingUp ? RIVER_BOT + 5 : RIVER_TOP - 5, farSideY = goingUp ? RIVER_TOP - 5 : RIVER_BOT + 5;
        const needCross = goingUp ? (u.y > RIVER_TOP - 4 && gy < RIVER_TOP) : (u.y < RIVER_BOT + 4 && gy > RIVER_BOT);
        if (needCross) {
          if (u.bridgeX == null) u.bridgeX = BRIDGES.reduce((a, b) => Math.abs(b - u.x) < Math.abs(a - u.x) ? b : a);
          const bx = u.bridgeX, onBridge = goingUp ? u.y <= nearSideY + 1 : u.y >= nearSideY - 1;
          if (!onBridge && Math.abs(u.x - bx) > 2.5) { gx = bx; gy = nearSideY; }
          else { gx = bx; gy = farSideY - (goingUp ? 2 : -2); }
        } else u.bridgeX = null;
      }
      const dd = Math.hypot(gx - u.x, gy - u.y) || 1;
      let vx = (gx - u.x) / dd, vy = (gy - u.y) / dd;
      // slide around buildings instead of walking through them
      if (u.card.id !== 'bat') for (const t of towers) {
        if (!t.alive || t === target) continue;
        const R = (t.kind === 'king' ? 26 : t.kind === 'cannon' ? 9 : 13) + u.r * 0.6, ox = u.x - t.x, oy = u.y - t.y, od = Math.hypot(ox, oy);
        if (od < R + 8 && od > 0.01) { const nx = ox / od, ny = oy / od, into = -(vx * nx + vy * ny);
          if (into > 0.2) { const side = Math.sign(nx * vy - ny * vx) || (u.x < t.x ? -1 : 1); vx += -ny * side * into * 1.2; vy += nx * side * into * 1.2; const m = Math.hypot(vx, vy) || 1; vx /= m; vy /= m; } }
      }
      u.x += vx * u.card.speed * dt; u.y += vy * u.card.speed * dt;
      u.face = faceOf(gx - u.x, gy - u.y); u.moving = true;
    }
  }
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
    const a = units[i], b = units[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = (a.r + b.r) * 0.8;
    if (d > 0 && d < m) { const p = (m - d) / 2 / d; a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p; }
  }
  for (const u of units) {
    if (u.card.id === 'bat' || u.deploy > 0) continue;
    for (const t of towers) {
      if (!t.alive) continue;
      const R = (t.kind === 'king' ? 24 : t.kind === 'cannon' ? 7 : 11) + u.r * 0.5, ox = u.x - t.x, oy = u.y - t.y, od = Math.hypot(ox, oy);
      if (od < R && od > 0.01) { u.x = t.x + ox / od * R; u.y = t.y + oy / od * R; }
    }
    // keep walkers out of the water unless they're on a bridge (or jumpers)
    if (!u.card.jump && u.y > RIVER_TOP - 1 && u.y < RIVER_BOT + 1) {
      const bx = BRIDGES.reduce((a, b) => Math.abs(b - u.x) < Math.abs(a - u.x) ? b : a);
      if (Math.abs(u.x - bx) > 5) u.x = bx + Math.sign(u.x - bx) * 5;
    }
    u.x = Math.max(4, Math.min(W - 4, u.x));
  }
  for (const tw of towers) {
    if (!tw.alive) continue;
    tw.flash = Math.max(0, tw.flash - dt); tw.t = Math.max(0, tw.t - dt);
    if (tw.kind === 'cannon') {
      tw.fire = Math.max(0, tw.fire - dt); tw.tag = Math.max(0, tw.tag - dt); tw.born += dt;
      tw.life -= dt; tw.hp -= tw.max / tw.card.life * dt;
      if (tw.hp <= 0 || tw.life <= 0) { tw.alive = false; fx.push({ kind: 'puff', x: tw.x, y: tw.y, t: 0 }); continue; }
    }
    if (!tw.awake || tw.t > 0) continue;
    let target = null, best = tw.range + tw.r; // measured from the tower's edge, so ranged troops can't outrange it
    for (const u of units) if (u.side !== tw.side && u.deploy <= 0) { const d = Math.hypot(u.x - tw.x, u.y - tw.y); if (d < best) { best = d; target = u; } }
    if (target) {
      tw.t = tw.cd; tw.aim = Math.atan2(target.y - tw.y, target.x - tw.x);
      if (tw.kind === 'cannon') tw.fire = 0.12;
      shots.push({ kind: tw.kind === 'cannon' ? 'cannonball' : 'bolt', candy: tw.card?.id === 'candycannon', x: tw.x, y: tw.y - (tw.kind === 'cannon' ? 2 : 14), target, dmg: tw.dmg, side: tw.side, speed: 120 });
    }
  }
  for (const s of shots) {
    const tx = s.target.x, ty = s.target.y - 3, d = Math.hypot(tx - s.x, ty - s.y);
    if (d < 3) {
      if (s.splash) {
        fx.push(boomFx(tx, ty, s.splash, s.side === 'blue' ? '#ffffff' : '#ff8c1a'));
        for (const u of units) if (u.side !== s.side && Math.hypot(u.x - tx, u.y - ty) < s.splash + u.r) hurt(u, s.dmg);
        if ('kind' in s.target) hurt(s.target, s.dmg);
      } else { hurt(s.target, s.dmg); fx.push({ kind: 'hit', x: tx, y: ty, t: 0 }); }
      s.done = true; continue;
    }
    s.px = s.x; s.py = s.y; s.x += ((tx - s.x) / d) * s.speed * dt; s.y += ((ty - s.y) / d) * s.speed * dt;
  }
  shots = shots.filter(s => !s.done && s.target.hp > 0);
  for (const sp of spells) { sp.t += dt; if (sp.t >= sp.dur && !sp.done) { sp.done = true; applySpell(sp); } }
  spells = spells.filter(s => !s.done);
  for (const u of units) if (u.hp <= 0) { if (SPR[u.card.id]) fx.push({ kind: 'corpse', u, x: u.x, y: u.y, t: 0 }); else fx.push({ kind: 'puff', x: u.x, y: u.y, t: 0 }); }
  units = units.filter(u => u.hp > 0);
  towers = towers.filter(t => t.alive || t.kind !== 'cannon');
  for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < (f.kind === 'crown' ? 1 : f.kind === 'corpse' ? 1.5 : 0.6));
  for (const f of floats) { f.t += dt; f.y -= 12 * dt; } floats = floats.filter(f => f.t < 0.9);
  for (const e of emotes) e.t += dt; emotes = emotes.filter(e => e.t < e.dur);
  if (sleigh) updateSleigh(dt);
  if (!running) return;

  const sp = players.santa.pending;
  if (sp) { sp.t -= dt; if (sp.t <= 0) { const i = players.santa.deck.hand.indexOf(sp.card); if (i >= 0) play('santa', i, sp.x, sp.y); players.santa.pending = null; } }
  for (const b of ['santa', 'grinch', 'krampus']) { const p = players[b]; p.next -= dt; if (p.next <= 0 && !p.busy && !p.pending) { p.next = 3.8 + Math.random() * 2.4; think(b); } }
  if (time >= nextHack) { nextHack = time + 40 + Math.random() * 8; grinchHack(); }
  if (time >= nextSteal) { nextSteal = time + 52 + Math.random() * 10; grinchSteal(); }

  if (!towers[3].alive) return end('YOU WIN!', '3 crowns. Christmas is saved.');
  if (!towers[0].alive) return end('GRINCH WINS', 'Christmas is cancelled…');
  const cb = crowns('red'), cr = crowns('blue');
  if (!overtime && time >= GAME_LEN) {
    if (cb !== cr) return end(cb > cr ? 'YOU WIN!' : 'GRINCH WINS', `${cb} – ${cr} on crowns`);
    overtime = true; lastTick = null; showRibbon('OVERTIME!', 'Next crown wins · 3× cocoa', '#f97316'); alertT = 1.4; sfx('alarm');
  }
  if (overtime && !tiebreak && time >= GAME_LEN + OVERTIME) { tiebreak = true; showRibbon('TIEBREAKER!', 'All towers drain · first to fall loses', '#ef4444'); sfx('alarm'); }
  if (tiebreak) {
    const alive = side => towers.filter(t => t.side === side && isStructure(t) && t.alive);
    const minHp = side => Math.min(...alive(side).map(t => t.hp)), d = 450 * dt;
    const mb = minHp('blue'), mr = minHp('red');
    if (mb - d <= 0 || mr - d <= 0) {
      if (Math.abs(mb - mr) < 1) return end('DRAW', 'Perfectly even. Nobody gets presents.');
      const loser = mb < mr ? 'blue' : 'red', t = alive(loser).reduce((a, b) => (a.hp < b.hp ? a : b));
      t.hp = 0; t.alive = false; fx.push(boomFx(t.x, t.y, 26, '#ffd34d')); sfx('boom');
      return end(loser === 'red' ? 'YOU WIN!' : 'GRINCH WINS', 'Tiebreaker: their tower fell first');
    }
    for (const side of ['blue', 'red']) for (const t of alive(side)) { t.hp -= d; t.flash = 0.05; }
  }
}

// ---------- Sleigh Strike ----------
function launchSleigh() { sleigh = { x: -30, y: 46, hit: false }; stats.strikes++; updateStats(); sfx('sleigh'); }
function updateSleigh(dt) {
  sleigh.x += 95 * dt;
  if (!sleigh.hit && sleigh.x > 90) {
    sleigh.hit = true; shake = 0.6;
    for (const u of units) if (u.side === 'red') hurt(u, 260);
    for (const tw of towers) if (tw.side === 'red' && tw.alive) { hurt(tw, tw.kind === 'king' ? 200 : 320); fx.push(boomFx(tw.x, tw.y, 26, '#ffffff')); }
    emote('santa', 'twerk');
  }
  if (sleigh.x > W + 40) sleigh = null;
}

// ---------- emotes ----------
const EMOTE_POS = { you: [40, 290, 1], santa: [140, 290, 1], grinch: [40, 30, -1], krampus: [140, 30, -1] };
const EMOTES = ['twerk', 'laugh', 'cry', 'angry'];
function emote(who, kind, force = false) {
  if (!force && who !== 'you' && (bubbleUntil[who] || 0) > performance.now()) return;
  if (force) { wrap.querySelectorAll('.bubble.b-' + who).forEach(n => n.remove()); bubbleUntil[who] = 0; }
  emotes = emotes.filter(e => e.who !== who); emotes.push({ who, kind, t: 0, dur: kind === 'twerk' ? 3.2 : 2.4 }); sfx(kind === 'twerk' ? 'twerk' : 'emote'); }
function drawTwerk(t) { // Santa from behind, squatting, shaking it
  const sh = Math.sin(t * 20), bump = Math.abs(Math.sin(t * 10)), ol = '#3b1d1d';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = ol; ctx.lineWidth = 0.8;
  const hip = sh * 1.8;
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#c81e2b';
    ctx.beginPath(); ctx.moveTo(s * 2 + hip, 4); ctx.lineTo(s * 8.5, 8); ctx.lineTo(s * 7, 12.5); ctx.lineTo(s * 4.5, 12.5); ctx.lineTo(s * 5.5, 9.5); ctx.lineTo(s * 0.5 + hip, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1d1d26'; rr(s * 6.2 - 3, 11.5, 6, 3.2, 1.5); ctx.fill(); ctx.stroke();
  }
  ctx.save(); ctx.translate(hip * 0.4, 0); ctx.rotate(sh * 0.04);
  const cg = ctx.createLinearGradient(-7, 0, 7, 0); cg.addColorStop(0, '#e0303e'); cg.addColorStop(1, '#a8141f');
  ctx.fillStyle = cg; rr(-7, -12, 14, 13, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f4f1ec'; ctx.beginPath(); ctx.arc(0, -13.5, 4.4, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d62839'; ctx.beginPath(); ctx.moveTo(-4.4, -15); ctx.quadraticCurveTo(0, -19, 4.4, -15); ctx.lineTo(4 + sh, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; rr(-4.9, -16.2, 9.8, 2.6, 1.3); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(4 + sh, -22.5, 1.7, 0, 7); ctx.fill(); ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.strokeStyle = ol; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(s * 6, -9); ctx.quadraticCurveTo(s * 10, -2, s * 8, 6); ctx.stroke();
    ctx.strokeStyle = '#c81e2b'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#1d1d26'; ctx.lineWidth = 0.8; ctx.strokeStyle = ol; ctx.beginPath(); ctx.arc(s * 8, 7, 1.7, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#fff'; rr(-7.4, -1.5, 14.8, 2.6, 1.3); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#1d1d26'; rr(-6.6 + hip * 0.7, 0.6, 13.2, 2, 1); ctx.fill();
  for (const s of [-1, 1]) {
    const cx = s * 3.3 + hip, cy = 5.2 - bump * 0.9 + s * sh * 0.7;
    const g = ctx.createRadialGradient(cx - 1.2, cy - 1.4, 0.5, cx, cy, 4.4); g.addColorStop(0, '#ff5c6a'); g.addColorStop(1, '#b3121f');
    ctx.fillStyle = g; ctx.strokeStyle = ol; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(cx, cy, 4.1, 3.9 + bump * 0.3, s * 0.15, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(cx - 1.3, cy - 1.6, 1.2, 0.7, -0.4, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(60,40,40,.55)'; ctx.lineWidth = 0.7;
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(hip + s * 9.5, 5, 2 + k * 1.8, s > 0 ? -0.7 : Math.PI - 0.7, s > 0 ? 0.7 : Math.PI + 0.7); ctx.stroke(); }
  txt('♪', 10 + Math.sin(t * 4) * 1.5, -12 - (t * 6) % 8, 5, '#2f6fe0', { outline: false });
}
function drawEmote(e) {
  const [ax, ay, dirY] = EMOTE_POS[e.who];
  const k = Math.min(1, e.t / 0.3), out = Math.max(0, (e.t - (e.dur - 0.25)) / 0.25);
  const sc = easeOutBack(k) * (1 - out);
  if (sc <= 0) return;
  ctx.save(); ctx.translate(ax, ay); ctx.scale(sc, sc);
  // one continuous outline: rounded box + tail, prismatic stroke that slowly spins
  const bub = () => { const r = 10, a = 17, d = dirY; ctx.beginPath();
    ctx.moveTo(-a + r, -a); if (d < 0) { ctx.lineTo(-4.5, -a); ctx.lineTo(0, -a - 6); ctx.lineTo(4.5, -a); } ctx.lineTo(a - r, -a); ctx.arcTo(a, -a, a, -a + r, r);
    ctx.lineTo(a, a - r); ctx.arcTo(a, a, a - r, a, r); if (d > 0) { ctx.lineTo(4.5, a); ctx.lineTo(0, a + 6); ctx.lineTo(-4.5, a); } ctx.lineTo(-a + r, a); ctx.arcTo(-a, a, -a, a - r, r);
    ctx.lineTo(-a, -a + r); ctx.arcTo(-a, -a, -a + r, -a, r); ctx.closePath(); };
  ctx.save(); ctx.translate(0, 2); bub(); ctx.fillStyle = 'rgba(15,20,45,.28)'; ctx.fill(); ctx.restore();
  bub(); ctx.fillStyle = '#fff'; ctx.fill();
  const cg = ctx.createConicGradient(time * 1.5, 0, 0);
  ['#ff5f6d', '#ffc371', '#fff36b', '#6bff9e', '#5cc8ff', '#9b7bff', '#ff6bd6', '#ff5f6d'].forEach((c, i, A) => cg.addColorStop(i / (A.length - 1), c));
  ctx.strokeStyle = cg; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; bub(); ctx.stroke();
  const t = e.t;
  if (e.kind === 'twerk') { ctx.save(); ctx.translate(0, 2); ctx.scale(0.78, 0.78); drawTwerk(t); ctx.restore(); }
  else if (e.kind === 'laugh') emoji('😂', 0, Math.sin(t * 18) * 1.2, 22, false, Math.sin(t * 14) * 0.25);
  else if (e.kind === 'cry') {
    emoji('😭', 0, 0, 22);
    ctx.fillStyle = '#4aa3ff'; for (let i = 0; i < 2; i++) { const yy = ((t * 26 + i * 7) % 12); ctx.beginPath(); ctx.ellipse(i ? 7 : -7, 2 + yy, 1.1, 1.6, 0, 0, 7); ctx.fill(); }
  } else if (e.kind === 'angry') { emoji('😡', Math.sin(t * 60), 0, 22); emoji('💢', 10, -9, 8, false, 0, 0.5 + 0.5 * Math.abs(Math.sin(t * 8))); }
  ctx.restore();
}

// ---------- rendering ----------
function rubble(x, y, wide) {
  const m = wide ? 2 : 1;
  shadow(x, y + 6, wide ? 26 : 12, 4, 0.18);
  ctx.fillStyle = '#9aa3b8'; for (const [dx, dy, r] of [[-6, 2, 3.5], [3, 3, 4], [8, 0, 2.6], [-1, -1, 2.8]]) { ctx.beginPath(); ctx.arc(x + dx * m, y + dy, r, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#c6ccd9'; for (const [dx, dy, r] of [[-4, 0, 1.6], [5, 1, 1.8]]) { ctx.beginPath(); ctx.arc(x + dx * m, y + dy, r, 0, 7); ctx.fill(); }
}
function hpBar(cx, cy, w, frac, side, num) {
  const T = TEAM[side];
  rr(cx - w / 2 - 0.8, cy - 2.6, w + 1.6, 5.2, 2.6); ctx.fillStyle = 'rgba(12,18,40,.8)'; ctx.fill();
  const g = ctx.createLinearGradient(0, cy - 2, 0, cy + 2); g.addColorStop(0, T.light); g.addColorStop(0.45, T.main); g.addColorStop(1, T.dark);
  rr(cx - w / 2, cy - 1.8, Math.max(1.5, w * Math.max(0, frac)), 3.6, 1.8); ctx.fillStyle = g; ctx.fill();
  if (num != null) txt(String(Math.max(0, Math.ceil(num))), cx, cy + 0.2, 3.6, '#fff', { stroke: 'rgba(0,0,0,.55)' });
}
function nameTag(text, cx, cy, side) {
  ctx.font = '900 3.6px Nunito, sans-serif'; const w = ctx.measureText(text).width + 4;
  rr(cx - w / 2, cy - 2.4, w, 4.8, 2.4); ctx.fillStyle = TEAM[side].main; ctx.fill();
  txt(text, cx, cy + 0.15, 3.6, '#fff', { body: true, outline: false });
}
function drawPrincess(tw) {
  const { x, y } = tw, T = TEAM[tw.side], owner = tw.owners[0];
  if (!tw.alive) { rubble(x, y); return; }
  if (BLD.ready) {
    const img = BLD['princess_' + tw.side], D = 42, top = y + 8 - D * 0.8;
    shadow(x, y + 7, 15, 5);
    ctx.drawImage(img, x - D / 2, top, D, D);
    const [fx, fy] = img.marks[0];
    emoji(WHO[owner].face, x - D / 2 + fx * D, top + fy * D - 2 + Math.sin(time * 2.2 + x) * 0.5, 12);
    if (tw.flash > 0) { ctx.globalAlpha = 0.45; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(img, x - D / 2, top, D, D); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    return;
  }
  shadow(x, y + 8, 14, 4.5);
  const g = ctx.createLinearGradient(x - 12, 0, x + 12, 0); g.addColorStop(0, '#b8c3da'); g.addColorStop(0.4, '#f4f7fc'); g.addColorStop(1, '#8592b2');
  ctx.fillStyle = g; ctx.strokeStyle = '#4a5578'; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(x - 11, y - 9); ctx.lineTo(x + 11, y - 9); ctx.lineTo(x + 12, y + 6); ctx.ellipse(x, y + 6, 12, 4, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(74,85,120,.35)'; ctx.lineWidth = 0.5;
  for (const [a, b, yy] of [[-9, -3, -5], [1, 8, -5], [-6, 2, 1], [5, 10, 1], [-10, -5, 6], [0, 6, 6]]) { ctx.beginPath(); ctx.moveTo(x + a, y + yy); ctx.lineTo(x + b, y + yy); ctx.stroke(); }
  ctx.fillStyle = T.main; ctx.fillRect(x - 11.3, y - 3, 22.6, 2.6); ctx.fillStyle = T.dark; ctx.fillRect(x - 11.3, y - 0.6, 22.6, 0.8);
  ctx.fillStyle = '#e9eef8'; ctx.strokeStyle = '#4a5578'; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.ellipse(x, y - 9, 12.5, 4, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b4bfd8'; ctx.beginPath(); ctx.ellipse(x, y - 9, 9.5, 2.8, 0, 0, 7); ctx.fill();
  for (const dx of [-8, 0, 8]) { ctx.fillStyle = '#dfe6f3'; rr(x + dx - 1.8, y - 15, 3.6, 4.5, 0.8); ctx.fill(); ctx.stroke(); }
  ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x + 10, y - 10); ctx.lineTo(x + 10, y - 25); ctx.stroke();
  const wv = Math.sin(time * 5 + x) * 1.2; ctx.fillStyle = T.main;
  ctx.beginPath(); ctx.moveTo(x + 10, y - 25); ctx.quadraticCurveTo(x + 14, y - 24 + wv, x + 18, y - 23); ctx.lineTo(x + 10, y - 20); ctx.closePath(); ctx.fill();
  emoji(WHO[owner].face, x, y - 14 + Math.sin(time * 2.2 + x) * 0.5, 12);
  ctx.strokeStyle = '#4a5578'; ctx.lineWidth = 0.6;
  for (const dx of [-11, 11]) { ctx.fillStyle = '#dfe6f3'; rr(x + dx - 1.8, y - 11, 3.6, 4.5, 0.8); ctx.fill(); ctx.stroke(); }
  if (tw.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(x, y - 2, 13, 13, 0, 0, 7); ctx.fill(); }
}
function drawCottage(hx, y, owner, red, i, awake) {
  const ol = red ? '#231b33' : '#4a2a14';
  ctx.lineWidth = 0.7; ctx.strokeStyle = ol;
  const wg = ctx.createLinearGradient(0, y - 8, 0, y + 11);
  if (red) { wg.addColorStop(0, '#6a6283'); wg.addColorStop(1, '#3c3552'); } else { wg.addColorStop(0, '#c58750'); wg.addColorStop(1, '#8a5129'); }
  ctx.fillStyle = wg; rr(hx - 12, y - 8, 24, 19, 1.5); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = red ? 'rgba(20,15,35,.35)' : 'rgba(80,40,15,.35)'; ctx.lineWidth = 0.5;
  for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(hx - 12, y - 8 + k * 3.8); ctx.lineTo(hx + 12, y - 8 + k * 3.8); ctx.stroke(); }
  ctx.fillStyle = red ? '#1d1529' : '#5a3216'; ctx.strokeStyle = ol; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(hx - 3.2, y + 11); ctx.lineTo(hx - 3.2, y + 3); ctx.arc(hx, y + 3, 3.2, Math.PI, 0); ctx.lineTo(hx + 3.2, y + 11); ctx.closePath(); ctx.fill(); ctx.stroke();
  const wx = hx + (i ? 7 : -7), glow = awake ? 1 : 0.55;
  ctx.fillStyle = red ? `rgba(200,120,255,${glow})` : `rgba(255,214,102,${glow})`; rr(wx - 2.8, y - 4, 5.6, 5.6, 1); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(wx, y - 4); ctx.lineTo(wx, y + 1.6); ctx.moveTo(wx - 2.8, y - 1.2); ctx.lineTo(wx + 2.8, y - 1.2); ctx.stroke();
  const cx = hx + (i ? 6 : -9);
  ctx.fillStyle = red ? '#4b435f' : '#8d4a2c'; rr(cx, y - 20, 4, 8, 0.6); ctx.fill(); ctx.stroke();
  for (let k = 0; k < 3; k++) { const p = (time * 0.6 + k / 3) % 1; ctx.fillStyle = `rgba(235,240,250,${0.7 * (1 - p)})`; ctx.beginPath(); ctx.arc(cx + 2 + Math.sin(p * 5 + i) * 2, y - 21 - p * 12, 1.4 + p * 2.2, 0, 7); ctx.fill(); }
  const T = TEAM[red ? 'red' : 'blue'];
  const rg = ctx.createLinearGradient(0, y - 21, 0, y - 6); rg.addColorStop(0, T.main); rg.addColorStop(1, T.dark);
  ctx.fillStyle = rg; ctx.strokeStyle = ol; ctx.beginPath(); ctx.moveTo(hx - 14.5, y - 6.5); ctx.lineTo(hx, y - 20); ctx.lineTo(hx + 14.5, y - 6.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(hx - 8, y - 13); ctx.lineTo(hx, y - 20.5); ctx.lineTo(hx + 8, y - 13);
  for (let k = 0; k <= 4; k++) { const px = hx + 8 - k * 4; ctx.quadraticCurveTo(px - 1, y - 11 + (k % 2) * 1.5, px - 2, y - 12.8); }
  ctx.closePath(); ctx.fill();
  const face = WHO[owner].face;
  if (awake) emoji(face, hx, y - 22 + Math.sin(time * 2.5 + i) * 0.6, 11);
  else { emoji(face, hx, y - 21, 10, false, i ? 0.25 : -0.25, 0.85); const zp = (time * 0.7 + i * 0.5) % 1; txt('z', hx + 5 + zp * 3, y - 26 - zp * 6, 3 + zp * 2, '#2a3560', { outline: false }); }
}
function drawKing(tw) {
  const { x, y } = tw, red = tw.side === 'red';
  if (!tw.alive) { rubble(x, y, true); return; }
  if (BLD.ready) {
    const img = BLD['king_' + tw.side], D = 74, top = y + 12 - D * 0.76;
    shadow(x, y + 10, 32, 6);
    ctx.drawImage(img, x - D / 2, top, D, D);
    tw.owners.forEach((who, i) => {
      const [fx, fy] = img.marks[i], hx = x - D / 2 + fx * D, hy = top + fy * D - 4;
      if (tw.awake) emoji(WHO[who].face, hx, hy + Math.sin(time * 2.5 + i) * 0.6, 11);
      else { emoji(WHO[who].face, hx, hy + 1, 10, false, i ? 0.25 : -0.25, 0.85); const zp = (time * 0.7 + i * 0.5) % 1; txt('z', hx + 5 + zp * 3, hy - 5 - zp * 6, 3 + zp * 2, '#2a3560', { outline: false }); }
    });
    for (const i of [0, 1]) for (let k = 0; k < 3; k++) { const p = (time * 0.6 + k / 3 + i * 0.4) % 1, cx = x + (i ? 15 : -15); ctx.fillStyle = `rgba(235,240,250,${0.6 * (1 - p)})`; ctx.beginPath(); ctx.arc(cx + Math.sin(p * 5 + i) * 2, y - 26 - p * 12, 1.4 + p * 2.2, 0, 7); ctx.fill(); }
    if (tw.flash > 0) { ctx.globalAlpha = 0.45; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(img, x - D / 2, top, D, D); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    return;
  }
  shadow(x, y + 11, 30, 5.5);
  tw.owners.forEach((who, i) => drawCottage(x + (i ? 13.5 : -13.5), y, who, red, i, tw.awake));
  if (tw.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,.45)'; rr(x - 28, y - 22, 56, 34, 6); ctx.fill(); }
}
function drawCannon(tw) {
  const { x, y } = tw, candy = tw.card.id === 'candycannon', T = TEAM[tw.side];
  const sc = 0.6 + 0.4 * easeOutBack(Math.min(1, tw.born / 0.25));
  if (BLD.ready) {
    const n = BLD.AIMS, a = ((tw.aim % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), i = Math.round(a / (Math.PI * 2) * n) % n;
    const img = BLD['cannon_' + (candy ? 'candy' : 'coal')][i][tw.fire > 0 ? 1 : 0], D = 30 * sc, top = y + 5 - D * 0.74;
    shadow(x, y + 4, 11, 3.6);
    ctx.strokeStyle = T.main; ctx.lineWidth = 1; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(x, y + 4, 11, 4, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.drawImage(img, x - D / 2, top, D, D);
    if (tw.fire > 0) { const mx = x + Math.cos(tw.aim) * 11, my = y - 3 + Math.sin(tw.aim) * 6; ctx.fillStyle = 'rgba(255,211,77,.9)'; ctx.beginPath(); ctx.arc(mx, my, 3, 0, 7); ctx.fill(); }
    if (tw.flash > 0) { ctx.globalAlpha = 0.45; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(img, x - D / 2, top, D, D); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    hpBar(x, y - 14, 15, tw.hp / tw.max, tw.side);
    return;
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  shadow(0, 4, 10, 3.5);
  ctx.fillStyle = candy ? '#f3e2c7' : '#4a4458'; ctx.beginPath(); ctx.ellipse(0, 2, 8.5, 3.6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = T.main; ctx.lineWidth = 1; ctx.stroke();
  ctx.save(); ctx.rotate(tw.aim); const recoil = tw.fire > 0 ? -1.5 : 0;
  ctx.fillStyle = candy ? '#ffffff' : '#2b2b36'; ctx.strokeStyle = '#1b1b25'; ctx.lineWidth = 0.6; rr(recoil, -2.2, 10, 4.4, 1.6); ctx.fill(); ctx.stroke();
  if (candy) { ctx.fillStyle = '#e8364a'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(recoil + 1.5 + k * 3, -2.2); ctx.lineTo(recoil + 3 + k * 3, -2.2); ctx.lineTo(recoil + 1.5 + k * 3, 2.2); ctx.lineTo(recoil + k * 3, 2.2); ctx.fill(); } }
  if (tw.fire > 0) { ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(11.5, 0, 2.4, 0, 7); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = candy ? '#ff7ab8' : '#5d5670'; ctx.strokeStyle = '#1b1b25'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (tw.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill(); }
  hpBar(x, y - 10, 15, tw.hp / tw.max, tw.side);
}
function drawSprite(u, kind, fr, x, footY) {
  const sp = SPR[u.card.id], F = SPRK.FR, D = u.card.size * (u.card.base === 'giant' ? 2.6 : 2.4);
  const strip = sp[kind][u.face ?? (u.side === 'blue' ? 2 : 0)];
  ctx.drawImage(strip, fr * F, 0, F, F, x - D / 2, footY + u.card.size * 0.38 - D * SPRK.FEET, D, D);
  return D;
}
function drawUnit(u) {
  const c = u.card, sz = c.size;
  if (SPR[c.id]) {
    let yy = u.y, alpha = 1;
    if (u.deploy > 0) { const k = 1 - u.deploy / 0.9; yy -= (1 - easeOutBack(Math.min(1, k * 1.2))) * 22; alpha = Math.min(1, 0.3 + k * 1.4); }
    let jump = 0;
    if (c.jump && u.deploy <= 0) { const a = RIVER_TOP - 9, b = RIVER_BOT + 9; if (u.y > a && u.y < b) { const k = (u.y - a) / (b - a); jump = Math.sin(k * Math.PI); yy -= jump * 16; if (!u.jumped && jump > 0.2) { u.jumped = true; fx.push({ kind: 'dust', x: u.x, y: u.y + 4, t: 0 }); } } else if (u.jumped) { u.jumped = false; fx.push({ kind: 'dust', x: u.x, y: u.y + 4, t: 0 }); } }
    shadow(u.x, u.y + sz * 0.38, sz * 0.42 * (u.deploy > 0 ? 0.6 : 1) * (1 - jump * 0.45), sz * 0.14 * (1 - jump * 0.45), 0.26 * (1 - jump * 0.5));
    ctx.strokeStyle = TEAM[u.side].main; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.ellipse(u.x, u.y + sz * 0.38, sz * 0.42, sz * 0.15, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = alpha;
    const AT = 0.5, N = SPRK.COUNTS;
    let D;
    if (jump > 0.05) D = drawSprite(u, 'walk', 2, u.x, yy);
    else if ((u.atkT ?? 9) < AT) D = drawSprite(u, 'attack', Math.min(N.attack - 1, Math.floor(u.atkT / AT * N.attack)), u.x, yy);
    else D = drawSprite(u, 'walk', u.moving || u.deploy > 0 ? Math.floor((u.walk / (Math.PI * 2)) * N.walk * 0.75) % N.walk : 0, u.x, yy);
    if (u.flash > 0) { ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = 'lighter'; drawSprite(u, (u.atkT ?? 9) < AT ? 'attack' : 'walk', 0, u.x, yy); ctx.globalCompositeOperation = 'source-over'; }
    ctx.globalAlpha = 1;
    const top = yy + sz * 0.38 - D * SPRK.FEET * 0.92;
    if (u.hp < u.max && u.deploy <= 0) hpBar(u.x, top, Math.max(9, sz * 0.75), u.hp / u.max, u.side);
    return;
  }
  let yy = u.y, sc = 1, alpha = 1;
  if (u.deploy > 0) { const k = 1 - u.deploy / 0.9; yy -= (1 - k) * 26; sc = 0.7 + 0.3 * k; alpha = 0.55 + 0.45 * k; }
  else { yy -= Math.abs(Math.sin(u.walk)) * 1.3; if (u.attackAnim > 0) sc = 1.12; if (u.flash > 0) sc *= 1.06; }
  shadow(u.x, u.y + sz * 0.38, sz * 0.36 * (u.deploy > 0 ? 0.6 : 1), sz * 0.12, 0.24);
  ctx.strokeStyle = TEAM[u.side].main; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.ellipse(u.x, u.y + sz * 0.38, sz * 0.38, sz * 0.14, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
  const rot = u.deploy > 0 ? 0 : Math.sin(u.walk) * 0.07 + (u.attackAnim > 0 ? u.dir * 0.2 : 0);
  icon(c, u.x, yy, sz * sc, u.dir > 0, rot, alpha);
  if (u.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(u.x, yy, sz * 0.4, 0, 7); ctx.fill(); }
  if (u.hp < u.max && u.deploy <= 0) hpBar(u.x, yy - sz * 0.62, Math.max(9, sz * 0.75), u.hp / u.max, u.side);
}
function drawShot(s) {
  const ang = Math.atan2(s.target.y - 3 - s.y, s.target.x - s.x);
  if (s.kind === 'arrow') {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(ang);
    ctx.strokeStyle = '#6b3f1c'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(2, 0); ctx.stroke();
    ctx.fillStyle = '#e8eef8'; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(1.5, -1.3); ctx.lineTo(1.5, 1.3); ctx.fill();
    ctx.fillStyle = TEAM[s.side].main; ctx.fillRect(-5.5, -1, 1.8, 2); ctx.restore();
  } else if (s.kind === 'ball') {
    shadow(s.x, s.y + 6, 2, 0.8, 0.15);
    ctx.fillStyle = s.side === 'blue' ? '#ffffff' : '#2a2a33'; ctx.strokeStyle = s.side === 'blue' ? '#9cc0ef' : '#ff8c1a'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.arc(s.x, s.y, 2.3, 0, 7); ctx.fill(); ctx.stroke();
  } else if (s.kind === 'cannonball') {
    ctx.fillStyle = s.candy ? '#ff7ab8' : '#1f1f29'; ctx.beginPath(); ctx.arc(s.x, s.y, 1.9, 0, 7); ctx.fill();
  } else {
    const T = TEAM[s.side];
    if (s.px != null) { ctx.strokeStyle = T.light; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(s.px - (s.x - s.px) * 2, s.py - (s.y - s.py) * 2); ctx.lineTo(s.x, s.y); ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.fillStyle = T.main; ctx.beginPath(); ctx.arc(s.x, s.y, 1.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, 0.7, 0, 7); ctx.fill();
  }
}
function drawFx(f) {
  if (f.kind === 'corpse') { const n = SPRK.COUNTS.die, fr = Math.min(n - 1, Math.floor(f.t / 0.9 * n)); ctx.globalAlpha = f.t > 1.1 ? Math.max(0, 1 - (f.t - 1.1) / 0.4) : 1; drawSprite(f.u, 'die', fr, f.x, f.y); ctx.globalAlpha = 1; return; }
  const k = f.t / 0.6;
  if (f.kind === 'boom') {
    ctx.fillStyle = f.color; ctx.globalAlpha = (1 - k) * 0.35; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.3 + k * 0.8), 0, 7); ctx.fill();
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.color; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.4 + k), 0, 7); ctx.stroke();
    for (const p of f.parts) { const d = f.r * (0.3 + k * 1.1) * p.s; ctx.beginPath(); ctx.arc(f.x + Math.cos(p.a) * d, f.y + Math.sin(p.a) * d * 0.7, 1.4 * (1 - k), 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  } else if (f.kind === 'dust') {
    ctx.fillStyle = `rgba(255,255,255,${0.9 * (1 - k)})`;
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * (4 + k * 9), f.y + Math.sin(a) * (1.5 + k * 3), 1.6 * (1 - k) + 0.4, 0, 7); ctx.fill(); }
  } else if (f.kind === 'hit') {
    ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 0.9;
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + 0.3; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * 2, f.y + Math.sin(a) * 2); ctx.lineTo(f.x + Math.cos(a) * (3 + k * 5), f.y + Math.sin(a) * (3 + k * 5)); ctx.stroke(); }
  } else if (f.kind === 'puff') {
    for (let i = 0; i < 5; i++) { ctx.fillStyle = `rgba(225,230,242,${0.85 * (1 - k)})`; ctx.beginPath(); ctx.arc(f.x + (i - 2) * 3, f.y - k * 10 - (i % 2) * 2, 2.4 + k * 2, 0, 7); ctx.fill(); }
  } else if (f.kind === 'crown') {
    const kk = Math.min(1, f.t), e2 = kk * kk;
    const tx = W - 17, ty = f.to === 'red' ? RIVER_BOT + 12 : RIVER_TOP - 12;
    emoji('👑', f.x + (tx - f.x) * e2, f.y + (ty - f.y) * e2 - Math.sin(kk * Math.PI) * 30, 14 - kk * 4);
  }
}
function drawGhost() {
  if (selected < 0 || !hover || hover.y >= ARENA_H) return;
  const c = players.you.deck.hand[selected], ok = canPlace('blue', c, hover.x, hover.y);
  if (c.spell) {
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.strokeStyle = '#fff'; ctx.setLineDash([2, 2]); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(hover.x, hover.y, c.radius, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    icon(c, hover.x, hover.y, 10, false, 0, 0.7); return;
  }
  const p = clampPlace('blue', c, hover.x, hover.y), okTile = canPlace('blue', c, p.x, p.y);
  ctx.fillStyle = okTile ? 'rgba(255,255,255,.55)' : 'rgba(255,77,94,.35)'; ctx.strokeStyle = okTile ? '#fff' : '#ff4d5e'; ctx.lineWidth = 0.8;
  const span = c.building ? 2 : 1; rr(p.x - TILE / 2 * span, p.y - TILE / 2 * span, TILE * span, TILE * span, 1.5); ctx.fill(); ctx.stroke();
  if (c.range > 20) { ctx.strokeStyle = 'rgba(59,140,255,.5)'; ctx.setLineDash([2, 2]); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(p.x, p.y, c.range, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  icon(c, p.x, p.y, c.building ? 14 : c.size, false, 0, 0.6);
  void ok;
}
function drawSantaPlan() {
  const sp = players.santa.pending;
  if (!sp) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 10);
  ctx.strokeStyle = `rgba(59,140,255,${0.5 + 0.4 * pulse})`; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
  ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.card.spell ? sp.card.radius : 9, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  icon(sp.card, sp.x, sp.y, sp.card.size || 12, false, 0, 0.45);
}
function drawSleigh() {
  const { x, y } = sleigh, bob = Math.sin(time * 8) * 1.5;
  for (let i = 0; i < 10; i++) { ctx.fillStyle = `rgba(255,211,77,${1 - i / 10})`; ctx.beginPath(); ctx.arc(x - 16 - i * 5, y + 4 + Math.sin(time * 15 + i) * 1.5, 1.4 - i * 0.1, 0, 7); ctx.fill(); }
  emoji('🛷', x, y + bob, 18, true);
  emoji('🎅', x - 1, y - 6 + bob, 11);
  emoji('🦌', x + 16, y - 2 + bob * 0.6, 13, true);
  emoji('🦌', x + 28, y - 4 + bob * 0.4, 13, true);
}
function drawRiver() {
  const L = -OX, R = W + OX, span = R - L + 40, rh = RIVER_BOT - RIVER_TOP;
  ctx.save(); ctx.beginPath(); ctx.rect(L, RIVER_TOP + 0.6, R - L, rh - 1); ctx.clip();
  // moving light band
  const bx = L + ((time * 22) % span) - 20, sg = ctx.createLinearGradient(bx - 30, 0, bx + 30, 0);
  sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.13)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg; ctx.fillRect(L, RIVER_TOP, R - L, rh);
  // flowing wave lines
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 0.6; ctx.lineCap = 'round';
  for (let row = 0; row < 3; row++) {
    const yy = RIVER_TOP + 4 + row * 5.5, sp = 10 + row * 4;
    for (let i = 0; i < 12; i++) {
      const x0 = L + ((i * 31 + row * 13 + time * sp) % span) - 20;
      ctx.beginPath(); for (let k = 0; k <= 8; k++) { const x = x0 + k, y = yy + Math.sin((x + time * 30) * 0.35) * 0.7; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    }
  }
  // drifting ice floes
  for (let i = 0; i < 7; i++) {
    const x = L + ((i * 47 + time * (6 + (i % 3) * 2.5)) % span) - 20, y = RIVER_TOP + 4 + ((i * 7) % 12) + Math.sin(time * 1.5 + i) * 0.6;
    const w = 3 + (i % 3) * 1.6;
    ctx.fillStyle = 'rgba(20,70,140,.25)'; ctx.beginPath(); ctx.ellipse(x + 0.4, y + 0.9, w, w * 0.42, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2f8ff'; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.42, Math.sin(i) * 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x - w * 0.25, y - 0.4, w * 0.45, w * 0.16, 0, 0, 7); ctx.fill();
  }
  // sparkles
  for (let i = 0; i < 10; i++) { const ph = (time * 1.3 + i * 0.37) % 1, a = Math.sin(ph * Math.PI); const x = L + ((i * 53.7) % (R - L)), y = RIVER_TOP + 3 + ((i * 11) % 14);
    ctx.fillStyle = `rgba(255,255,255,${a * 0.9})`; ctx.fillRect(x - a * 1.4, y - 0.2, a * 2.8, 0.4); ctx.fillRect(x - 0.2, y - a * 1.4, 0.4, a * 2.8); }
  ctx.restore();
  // foam where the water hits the bridges
  for (const lx of BRIDGES) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const p = (time * 1.6 + k / 3) % 1, x = lx + s * (12 + p * 6), y = RIVER_TOP + 4 + k * 5;
    ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - p)})`; ctx.beginPath(); ctx.arc(x, y, 0.8 + p * 1.2, 0, 7); ctx.fill();
  }
}
function drawTwinkles() {
  if (!BLD.twinkles) return;
  const cols = ['#ff4d5e', '#ffd34d', '#5cc2ff', '#d58cff', '#7dff9a'];
  for (let i = 0; i < BLD.twinkles.length; i++) {
    const [x, y] = BLD.twinkles[i], a = 0.5 + 0.5 * Math.sin(time * 3 + i * 1.7);
    ctx.globalAlpha = a; ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.arc(x, y, 0.9, 0, 7); ctx.fill();
    ctx.globalAlpha = a * 0.35; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function render() {
  if (!bg) return;
  ctx.setTransform(DPRS, 0, 0, DPRS, 0, 0);
  ctx.translate(OX, OY);
  drawTopBar();
  ctx.translate(0, TOP);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * 10 * shake, (Math.random() - 0.5) * 10 * shake);
  if (endSeq) {
    ctx.beginPath(); ctx.rect(-OX, 0, VW, ARENA_H); ctx.clip();
    const k = easeInOut(Math.min(1, endSeq.t / 1.3)), z = 1 + 0.18 * k, hx = (VW / 2) * (1 - 1 / z), hy = (ARENA_H / 2) * (1 - 1 / z);
    const cx = Math.max(90 - hx, Math.min(90 + hx, 90 + (endSeq.fx - 90) * k)), cy = Math.max(ARENA_H / 2 - hy, Math.min(ARENA_H / 2 + hy, ARENA_H / 2 + (endSeq.fy - ARENA_H / 2) * k));
    ctx.translate(90, ARENA_H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy); }
  ctx.drawImage(bg, -OX, 0, VW, ARENA_H);
  drawRiver();
  drawTwinkles();
  if (selected >= 0 && !players.you.deck.hand[selected].spell) {
    ctx.fillStyle = 'rgba(255,77,94,.10)'; ctx.fillRect(0, 0, W, RIVER_BOT);
    ctx.fillStyle = 'rgba(59,140,255,.13)'; ctx.fillRect(0, RIVER_BOT, W, ARENA_H - RIVER_BOT);
    ctx.strokeStyle = 'rgba(59,140,255,.22)'; ctx.lineWidth = 0.4; ctx.beginPath();
    for (let gx = TILE; gx < W; gx += TILE) { ctx.moveTo(gx, RIVER_BOT); ctx.lineTo(gx, ARENA_H); }
    for (let gy = RIVER_BOT + TILE; gy < ARENA_H; gy += TILE) { ctx.moveTo(0, gy); ctx.lineTo(W, gy); }
    ctx.stroke();
    for (const lane of ['left', 'right']) if (!towers.find(t => t.side === 'red' && t.kind === lane).alive) { ctx.fillStyle = 'rgba(59,140,255,.16)'; ctx.fillRect(lane === 'left' ? 0 : 90, 80, 90, RIVER_TOP - 80); }
  }
  const list = [...towers.map(t => ({ y: t.y, t })), ...units.map(u => ({ y: u.y, u }))].sort((a, b) => a.y - b.y);
  for (const it of list) {
    if (it.u) { drawUnit(it.u); continue; }
    const t = it.t;
    if (t.kind === 'king') drawKing(t); else if (t.kind === 'cannon') drawCannon(t); else drawPrincess(t);
  }
  for (const t of towers) {
    if (!t.alive || t.kind === 'cannon') continue;
    if (t.kind === 'king') { const by = t.y + 17; hpBar(t.x, by, 40, t.hp / t.max, t.side, t.hp); emoji('👑', t.x - 23.5, by, 7); }
    else { const by = t.y - 30; hpBar(t.x, by, 24, t.hp / t.max, t.side, t.hp); nameTag(WHO[t.owners[0]].name, t.x, by - 5.5, t.side); }
  }
  drawSantaPlan();
  for (const sp of spells) {
    const k = sp.t / sp.dur;
    shadow(sp.x, sp.y, sp.card.radius * (0.3 + 0.7 * k), sp.card.radius * 0.35 * (0.3 + 0.7 * k), 0.2);
    icon(sp.card, sp.x - (1 - k) * 20, sp.y - (1 - k) * 90, 12, false, k * 6);
  }
  for (const s of shots) drawShot(s);
  for (const f of fx) drawFx(f);
  if (sleigh) drawSleigh();
  for (const f of snow) { f.y += f.v / 60; f.x += Math.sin((time + f.y) * 0.7) * 0.05; if (f.y > ARENA_H) { f.y = -2; f.x = -OX + Math.random() * VW; } ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
  for (const f of floats) { ctx.globalAlpha = 1 - f.t / 0.9; txt(f.text, f.x, f.y, 6, f.color); ctx.globalAlpha = 1; }
  drawGhost();
  for (const e of emotes) drawEmote(e);
  drawCrownBadges();
  drawTimeAlerts();
  ctx.restore();
  drawHUD();
  if (endSeq) drawEnd();
  for (const k of ['you', 'santa', 'grinch', 'krampus']) document.getElementById('mana-' + k).style.width = players[k].mana * 10 + '%';
}
function pill(x, y, w, h) { rr(x, y, w, h, h / 2); ctx.fillStyle = 'rgba(12,18,40,.72)'; ctx.fill(); }
function drawCard(card, x, y, w, h, o = {}) {
  ctx.save();
  if (o.sel) y -= 4;
  const small = !!o.small;
  const fg = ctx.createLinearGradient(0, y, 0, y + h);
  if (o.sel || o.lift) { fg.addColorStop(0, '#ffe680'); fg.addColorStop(1, '#f59e0b'); } else { fg.addColorStop(0, '#79b6ff'); fg.addColorStop(1, '#2b5fd6'); }
  rr(x, y, w, h, small ? 2.5 : 4.5); ctx.fillStyle = fg; ctx.fill();
  const ig = ctx.createLinearGradient(0, y, 0, y + h); ig.addColorStop(0, '#eef5ff'); ig.addColorStop(1, '#b3cdf6');
  rr(x + 1.5, y + 1.5, w - 3, h - 3, small ? 1.8 : 3.4); ctx.fillStyle = ig; ctx.fill();
  const isz = Math.min(w, h) * (small ? 0.78 : 0.8), iy = y + h * (small ? 0.52 : 0.44);
  if (card.count > 1 && !small) { const n = card.count; for (let i = 0; i < n; i++) icon(card, x + w / 2 + (i - (n - 1) / 2) * isz * 0.38, iy + (i % 2 ? 2 : 0), isz * 0.72); }
  else icon(card, x + w / 2, iy, isz);
  if (!small) txt(card.name, x + w / 2, y + h - 5.5, card.name.length > 11 ? 3.3 : 3.9, '#17306b', { body: true, outline: false });
  if (o.can === false) { rr(x, y, w, h, small ? 2.5 : 4.5); ctx.fillStyle = 'rgba(18,22,44,.55)'; ctx.fill(); }
  drop(x + (small ? 3.2 : 5.5), y + (small ? 3.2 : 5.5), small ? 2.9 : 5, card.cost);
  ctx.restore();
}
function drop(x, y, r, n) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r); g.addColorStop(0, '#f8b4ff'); g.addColorStop(1, '#a21caf');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = r * 0.2; ctx.strokeStyle = '#fff'; ctx.stroke();
  txt(String(n), x, y + r * 0.08, r * 1.3, '#fff', { stroke: 'rgba(80,0,90,.6)' });
}
const easeInOut = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const CROWN_T0 = 1.6, CROWN_GAP = 0.42;
const endTimes = e => { const n = e.blue + e.red, tw = CROWN_T0 + n * CROWN_GAP + 0.35; return { tw, tb: tw + 1.1 }; };
function stepEnd(dt) {
  const e = endSeq; e.t += dt;
  const n = e.blue + e.red, { tw, tb } = endTimes(e);
  while (e.popped < n && e.t >= CROWN_T0 + e.popped * CROWN_GAP) { e.popped++; sfx('crown'); buzz(15); }
  if (!e.winPlayed && e.t >= tw) {
    e.winPlayed = true; sfx(e.won ? 'win' : e.draw ? 'click' : 'lost');
    if (e.won) for (let i = 0; i < 90; i++) confetti.push({ x: Math.random() * VW - OX, y: -10 - Math.random() * 80, vx: (Math.random() - 0.5) * 30, vy: 40 + Math.random() * 50, r: Math.random() * 6, vr: (Math.random() - 0.5) * 10, c: ['#ffd34d', '#ff4d5e', '#3b8cff', '#22c55e', '#fff', '#c026d3'][i % 6] });
  }
  for (const c of confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; c.vx *= 0.99; }
  if (!e.shown && e.t >= tb) { e.shown = true; overlay.style.display = 'flex'; }
}
function crownSlot(x, y, on, popK) {
  ctx.save(); ctx.translate(x, y);
  if (!on) { ctx.globalAlpha = 0.28; emoji('👑', 0, 0, 13); ctx.restore(); return; }
  const sc = popK < 1 ? easeOutBack(popK) * 1.0 + (1 - popK) * 0.2 : 1;
  ctx.scale(sc, sc);
  ctx.fillStyle = 'rgba(255,211,77,.35)'; ctx.beginPath(); ctx.arc(0, 0, 9 * Math.min(1, popK * 1.5), 0, 7); ctx.fill();
  emoji('👑', 0, 0, 14); ctx.restore();
}
function teamRow(side, y, appearK) {
  const e = endSeq, isWin = (side === 'blue' && e.won) || (side === 'red' && !e.won && !e.draw);
  const { tw } = endTimes(e), winK = Math.max(0, Math.min(1, (e.t - tw) / 0.4));
  const slide = (1 - easeOutBack(appearK)) * (side === 'red' ? -60 : 60);
  ctx.save(); ctx.translate(slide, 0); ctx.globalAlpha = Math.min(1, appearK * 1.5);
  const sc = isWin ? 1 + 0.06 * easeOutBack(winK) : 1 - 0.04 * winK;
  ctx.translate(90, y); ctx.scale(sc, sc); ctx.translate(-90, -y);
  const g = ctx.createLinearGradient(0, y - 20, 0, y + 20);
  if (side === 'red') { g.addColorStop(0, '#ff6b7a'); g.addColorStop(1, '#9f1239'); } else { g.addColorStop(0, '#5aa2ff'); g.addColorStop(1, '#1d3f9e'); }
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  rr(12, y - 20, 156, 40, 9); ctx.fillStyle = g; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = isWin && winK > 0 ? '#ffd34d' : 'rgba(255,255,255,.35)'; ctx.lineWidth = isWin && winK > 0 ? 1.6 : 0.8; ctx.stroke();
  const who = side === 'red' ? ['grinch', 'krampus'] : ['you', 'santa'];
  who.forEach((w, i) => {
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(26, y - 8 + i * 16, 6.5, 0, 7); ctx.fill();
    emoji(WHO[w].face, 26, y - 8 + i * 16, 10);
    txt(w === 'you' ? WHO.you.name : WHO[w].name, 36, y - 7.6 + i * 16, 5.6, '#fff', { align: 'left', stroke: 'rgba(0,0,0,.35)' });
  });
  const n = e[side], before = side === 'blue' ? 0 : e.blue;
  for (let i = 0; i < 3; i++) {
    const idx = before + i, popT = CROWN_T0 + idx * CROWN_GAP, on = i < n && e.t >= popT;
    crownSlot(110 + i * 19, y, on, on ? Math.min(1, (e.t - popT) / 0.35) : 0);
  }
  if (isWin && winK > 0) {
    ctx.save(); ctx.translate(90, y - 24); ctx.rotate(-0.04); const ws = easeOutBack(winK); ctx.scale(ws, ws);
    rr(-24, -6, 48, 12, 6); ctx.fillStyle = '#ffd34d'; ctx.fill(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 0.8; ctx.stroke();
    txt('WINNER!', 0, 0.4, 7, '#7c2d12', { outline: false });
    ctx.restore();
  }
  ctx.restore();
}
function drawEnd() {
  const e = endSeq, dimK = Math.min(1, Math.max(0, (e.t - 0.6) / 0.8));
  ctx.save(); ctx.translate(0, -TOP);
  ctx.fillStyle = `rgba(8,10,30,${0.62 * dimK})`; ctx.fillRect(-OX, -OY, VW, VH);
  const midY = TOP + ARENA_H * 0.46;
  if (e.t > 1.0) {
    const ak = k0 => Math.max(0, Math.min(1, (e.t - k0) / 0.45));
    teamRow('red', midY - 62, ak(1.0));
    teamRow('blue', midY + 46, ak(1.15));
    const { tw } = endTimes(e), tk = Math.max(0, Math.min(1, (e.t - tw) / 0.5));
    if (tk > 0) {
      ctx.save(); ctx.translate(90, midY - 6); const s2 = 0.4 + 0.6 * easeOutBack(tk); ctx.scale(s2, s2);
      const col = e.won ? '#ffd34d' : e.draw ? '#e2e8f0' : '#ff6b7a';
      txt(e.title, 0, 0, 22, col, { stroke: 'rgba(0,0,0,.55)' });
      ctx.restore();
    }
  }
  for (const c of confetti) { ctx.save(); ctx.translate(c.x, c.y + TOP); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-1.6, -0.8, 3.2, 1.6); ctx.restore(); }
  ctx.restore();
}
function drawTopBar() {
  const g = ctx.createLinearGradient(0, -OY, 0, TOP); g.addColorStop(0, '#2a1630'); g.addColorStop(1, '#170d22');
  ctx.fillStyle = g; ctx.fillRect(-OX, -OY, VW, TOP + OY);
  ctx.fillStyle = 'rgba(255,77,94,.45)'; ctx.fillRect(-OX, TOP - 0.6, VW, 0.6);
  ctx.save(); ctx.translate(-Math.min(OX, 8), 0);
  // menu
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.roundRect(3, 2.5, 13, 11, 3.5); ctx.fill();
  ctx.fillStyle = '#fff'; for (let i = -1; i <= 1; i++) { rr(6.2, 7.4 + i * 2.4, 6.6, 1.2, 0.6); ctx.fill(); }
  // enemy team: icons + names
  for (const [i, who] of ['grinch', 'krampus'].entries()) {
    ctx.fillStyle = 'rgba(255,77,94,.25)'; ctx.beginPath(); ctx.arc(25 + i * 9, 8, 4.6, 0, 7); ctx.fill();
    emoji(WHO[who].face, 25 + i * 9, 8, 7.5);
  }
  txt('GRINCH-AI', 40, 5.6, 4, '#ffd0d5', { body: true, outline: false, align: 'left' });
  txt('KRAMPUS-AI', 40, 10.8, 4, '#ffd0d5', { body: true, outline: false, align: 'left' });
  ctx.restore(); ctx.save(); ctx.translate(Math.min(OX, 8), 0);
  // timer: calm, then orange + pulsing in the last minute, red + shaking in the last 10s
  const left = secsLeft(), urgent = overtime || left <= 60, final = left <= 10 && running && countdown <= 0;
  const frac = left % 1, beat = urgent ? Math.max(0, 1 - (1 - frac) * 4) : 0;
  const tx = W - 23, ty = 8;
  ctx.save(); ctx.translate(tx + (final ? Math.sin(time * 50) * 0.5 : 0), ty); ctx.scale(1 + beat * (final ? 0.16 : 0.08), 1 + beat * (final ? 0.16 : 0.08));
  const tg = ctx.createLinearGradient(0, -6, 0, 6);
  if (final) { tg.addColorStop(0, '#ff6b6b'); tg.addColorStop(1, '#b91c1c'); } else if (urgent) { tg.addColorStop(0, '#ffb547'); tg.addColorStop(1, '#ea580c'); } else { tg.addColorStop(0, 'rgba(255,255,255,.16)'); tg.addColorStop(1, 'rgba(255,255,255,.08)'); }
  rr(-20, -6.2, 40, 12.4, 6.2); ctx.fillStyle = tg; ctx.fill();
  const label = tiebreak ? 'TIEBREAK' : overtime ? 'OVERTIME' : 'TIME LEFT';
  txt(label, -9, 0.3, 3, urgent ? '#fff7e6' : '#b9a5c9', { body: true, outline: false });
  txt(tiebreak ? '⚔' : `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, 9.5, 0.4, 6.4, '#fff', { stroke: 'rgba(40,10,10,.5)' });
  ctx.restore();
  ctx.restore();
}
function drawCrownBadges() {
  for (const [side, y] of [['red', RIVER_TOP - 12], ['blue', RIVER_BOT + 12]]) {
    const n = side === 'red' ? crowns('blue') : crowns('red'), pop = 1 + crownPop[side === 'red' ? 'blue' : 'red'] * 0.8;
    ctx.save(); ctx.translate(W - 13, y); ctx.scale(pop, pop);
    rr(-10, -5, 20, 10, 5); ctx.fillStyle = side === 'red' ? 'rgba(163,25,43,.85)' : 'rgba(29,79,176,.85)'; ctx.fill();
    emoji('👑', -4.5, -0.2, 6.5); txt(String(n), 4.5, 0.3, 6, '#fff');
    ctx.restore();
  }
}
function drawTimeAlerts() {
  const left = secsLeft();
  // purple flash when 2x / overtime kicks in
  if (alertT > 0) { ctx.fillStyle = `rgba(192,38,211,${0.28 * Math.sin(alertT / 1.4 * Math.PI)})`; ctx.fillRect(-OX, 0, VW, ARENA_H); }
  // last 10 seconds: red alarm vignette + big center countdown
  if (running && countdown <= 0 && !tiebreak && left <= 10 && left > 0) {
    const frac = left % 1, pulse = 0.5 + 0.5 * Math.cos((1 - frac) * Math.PI * 2);
    const vg = ctx.createRadialGradient(W / 2, ARENA_H / 2, ARENA_H * 0.3, W / 2, ARENA_H / 2, Math.hypot(VW / 2, ARENA_H / 2));
    vg.addColorStop(0, 'rgba(239,68,68,0)'); vg.addColorStop(1, `rgba(239,68,68,${0.22 + 0.25 * pulse})`);
    ctx.fillStyle = vg; ctx.fillRect(-OX, 0, VW, ARENA_H);
    const k = 1 - frac, sc = 0.7 + 0.5 * easeOutBack(Math.min(1, k * 3));
    ctx.save(); ctx.globalAlpha = Math.max(0, 0.85 - k * 0.7); ctx.translate(W / 2, RIVER_TOP + 10); ctx.scale(sc, sc);
    txt(String(Math.ceil(left)), 0, 0, 40, '#fff', { stroke: 'rgba(185,28,28,.9)' });
    ctx.restore();
  }
  if (tiebreak) { const p = 0.5 + 0.5 * Math.sin(time * 12); ctx.fillStyle = `rgba(239,68,68,${0.1 + 0.12 * p})`; ctx.fillRect(-OX, 0, VW, ARENA_H); }
  // ribbon that sweeps in, holds, sweeps out
  if (ribbon) {
    const { t, dur } = ribbon, inK = Math.min(1, t / 0.35), outK = Math.max(0, (t - (dur - 0.35)) / 0.35);
    const x = W / 2 + (1 - easeOutBack(inK)) * -W + outK * outK * W;
    ctx.save(); ctx.translate(x, ARENA_H * 0.42);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(-W * 0.62, -10); ctx.lineTo(W * 0.62, -10); ctx.lineTo(W * 0.58, 14); ctx.lineTo(-W * 0.58, 14); ctx.fill();
    ctx.fillStyle = ribbon.color; ctx.beginPath(); ctx.moveTo(-W * 0.6, -12); ctx.lineTo(W * 0.6, -12); ctx.lineTo(W * 0.56, 12); ctx.lineTo(-W * 0.56, 12); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-W * 0.6, -12, W * 1.2, 4);
    txt(ribbon.text, 0, -2.5, 13, '#fff', { stroke: 'rgba(0,0,0,.45)' });
    txt(ribbon.sub, 0, 7.5, 4.2, '#fff', { body: true, outline: false });
    ctx.restore();
  }
}
function drawHUD() {
  drawStrikeButton();
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(12, ARENA_H - 12, 8.5, 0, 7); ctx.fill();
  emoji('😀', 12, ARENA_H - 12, 11);
  if (emoteMenu) EMOTES.forEach((k, i) => {
    const x = 33 + i * 20, y = ARENA_H - 12;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - 9, y - 9, 18, 18, 6); ctx.fill();
    if (k === 'twerk') { ctx.save(); ctx.translate(x, y + 1.5); ctx.scale(0.42, 0.42); drawTwerk(time); ctx.restore(); }
    else emoji({ laugh: '😂', cry: '😭', angry: '😡' }[k], x, y, 13);
  });
  if (countdown > 0) {
    const frac = (countdown % 1), sc = 0.6 + 0.4 * easeOutBack(Math.min(1, (1 - frac) * 3));
    ctx.fillStyle = 'rgba(8,12,30,.25)'; ctx.fillRect(-OX, 0, VW, ARENA_H);
    ctx.save(); ctx.translate(W / 2, ARENA_H / 2 - 10); ctx.scale(sc, sc);
    txt(cdLabel, 0, 0, cdLabel.length > 1 ? 26 : 44, cdLabel.length > 1 ? '#ffd34d' : '#fff', { stroke: 'rgba(20,30,80,.85)' });
    ctx.restore();
  }
  if (selected >= 0) {
    const c = players.you.deck.hand[selected], s = `${c.name} · ${DESC[c.base]}`;
    ctx.font = '900 4.2px Nunito, sans-serif'; const w = ctx.measureText(s).width + 10;
    pill(W / 2 - w / 2, ARENA_H - 34, w, 9); txt(s, W / 2, ARENA_H - 29.4, 4.2, '#fff', { body: true, outline: false });
  }
  const pg = ctx.createLinearGradient(0, ARENA_H, 0, H); pg.addColorStop(0, '#1e2a5c'); pg.addColorStop(1, '#0d1430');
  ctx.fillStyle = pg; ctx.fillRect(-OX, ARENA_H, VW, H - ARENA_H + 1);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(-OX, ARENA_H, VW, 0.6);
  // Santa's hand: like 2v2, you see your teammate's cards and where he is about to play
  const s = players.santa;
  rr(3, ALLY_Y + 1.5, W - 6, 20, 6); ctx.fillStyle = 'rgba(59,140,255,.14)'; ctx.fill();
  emoji('🎅', 12, ALLY_Y + 11.5, 12);
  txt('SANTA', 33, ALLY_Y + 7.5, 4.4, '#cfe0ff', { body: true, outline: false });
  txt(s.pending ? 'playing…' : 'thinking', 33, ALLY_Y + 14, 3.4, s.pending ? '#ffd34d' : '#8fa3d6', { body: true, outline: false });
  s.deck.hand.forEach((c, i) => { const lift = !!(s.pending && s.pending.card === c); drawCard(c, 50 + i * 19, ALLY_Y + 3 + (lift ? -2 : 0), 17, 17, { small: true, can: s.mana >= c.cost, lift }); });
  const bx = 128, bw = 46, by = ALLY_Y + 9;
  rr(bx, by, bw, 5, 2.5); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
  if (s.mana > 0.1) { rr(bx, by, bw * s.mana / 10, 5, 2.5); ctx.fillStyle = '#d946ef'; ctx.fill(); }
  txt(String(Math.floor(s.mana)), bx + bw / 2, by + 2.6, 4.2, '#fff');
  txt('NEXT', 13, CARD_Y + 5, 3.6, '#9fb2e6', { body: true, outline: false });
  drawCard(players.you.deck.queue[0], 4, CARD_Y + 9, 18, 22, { small: true });
  players.you.deck.hand.forEach((c, i) => drawCard(c, 27 + i * 38, CARD_Y + 2, 36, 52, { can: players.you.mana >= c.cost, sel: i === selected }));
  cocoaShake = Math.max(0, cocoaShake - 1 / 60);
  ctx.save(); if (cocoaShake > 0) ctx.translate(Math.sin(cocoaShake * 60) * 2.2 * (cocoaShake / 0.4), 0);
  const mana = players.you.mana, cx = 20, cw = W - 25, cy = COCOA_Y + 2;
  rr(cx, cy, cw, 9, 4.5); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
  const mg = ctx.createLinearGradient(0, cy, 0, cy + 9); mg.addColorStop(0, '#f0abfc'); mg.addColorStop(0.5, '#d946ef'); mg.addColorStop(1, '#86198f');
  if (mana > 0.1) { rr(cx, cy, cw * mana / 10, 9, 4.5); ctx.fillStyle = mg; ctx.fill(); }
  if (mana > 0.4) { ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(cx + 1.5, cy + 1, cw * mana / 10 - 3, 2, 1); ctx.fill(); }
  ctx.fillStyle = 'rgba(10,14,35,.55)'; for (let i = 1; i < 10; i++) ctx.fillRect(cx + cw * i / 10 - 0.3, cy + 1, 0.6, 7);
  if (cocoaShake > 0) { rr(cx, cy, cw, 9, 4.5); ctx.strokeStyle = `rgba(255,77,94,${cocoaShake / 0.4})`; ctx.lineWidth = 1.2; ctx.stroke(); }
  drop(11, cy + 4.5, 6.2, Math.floor(mana));
  ctx.restore();
  if (cocoaMult() > 1) { const pz = 1 + 0.08 * Math.sin(time * 8); ctx.save(); ctx.translate(W - 12, cy - 3); ctx.scale(pz, pz); rr(-9, -4, 18, 8, 4); ctx.fillStyle = cocoaMult() === 3 ? '#f97316' : '#c026d3'; ctx.fill(); txt(cocoaMult() + '×', 0, 0.3, 5.5, '#fff', { stroke: 'rgba(60,0,60,.6)' }); ctx.restore(); }
}

// ---------- input ----------
function toBuf(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / S - OX, y: (e.clientY - r.top) / S - OY - TOP }; }
let dragging = false;
canvas.addEventListener('pointerdown', e => {
  if (!running || paused) return;
  const p = toBuf(e); hover = p;
  if (p.y < 0) { if (p.x < 22 - Math.min(OX, 8)) openMenu(); return; }
  if (countdown > 0) return;
  if (Math.hypot(p.x - 12, p.y - (ARENA_H - 12)) < 10) { emoteMenu = !emoteMenu; sfx('click'); return; }
  if (Math.hypot(p.x - (W - 12), p.y - (ARENA_H - 12)) < 11) { tapStrike(); return; }
  if (emoteMenu && p.y > ARENA_H - 22 && p.y < ARENA_H - 2 && p.x > 23 && p.x < 23 + EMOTES.length * 20) { emote('you', EMOTES[Math.floor((p.x - 23) / 20)]); emoteMenu = false; return; }
  if (p.y >= CARD_Y) {
    const i = Math.floor((p.x - 27) / 38);
    if (p.x >= 27 && i >= 0 && i < 4) { selected = selected === i ? -1 : i; dragging = selected >= 0; canvas.setPointerCapture(e.pointerId); }
    return;
  }
  if (p.y < ARENA_H) tryDeploy(p);
});
canvas.addEventListener('pointermove', e => { hover = toBuf(e); });
canvas.addEventListener('pointerup', e => {
  const p = toBuf(e);
  if (dragging && running && !paused && selected >= 0 && p.y < ARENA_H) tryDeploy(p);
  dragging = false;
});
function tryDeploy(p) {
  if (selected < 0) return;
  const c = players.you.deck.hand[selected];
  if (players.you.mana < c.cost) { cocoaShake = 0.4; buzz(30); sfx('click'); return; }
  const q = c.spell ? p : clampPlace('blue', c, p.x, p.y);
  if (!canPlace('blue', c, q.x, q.y)) { sfx('click'); return; }
  play('you', selected, q.x, q.y);
  selected = -1;
}

// ---------- chat bubbles + banner ----------
const wrap = document.getElementById('stageWrap');
function say(who, text, ms = 3400, grok = false) {
  if (!text) return;
  wrap.querySelectorAll('.bubble.b-' + who).forEach(n => n.remove());
  emotes = emotes.filter(e => e.who !== who);
  bubbleUntil[who] = performance.now() + ms;
  const anchor = { santa: [146, 270], grinch: [34, 10], krampus: [146, 10] }[who] || [90, 160];
  const el = document.createElement('div');
  el.className = 'bubble b-' + who + ' ' + (who === 'santa' ? 'santa' : 'enemy');
  const b = document.createElement('b'); b.textContent = `${WHO[who].face} ${WHO[who].name}`;
  if (grok) { const t = document.createElement('i'); t.className = 'grokTag'; t.textContent = 'Grok'; b.appendChild(t); }
  el.appendChild(b); el.appendChild(document.createTextNode(text));
  wrap.appendChild(el);
  const bw = el.offsetWidth;
  el.style.left = Math.max(6, Math.min((anchor[0] + OX) * S - bw / 2, VW * S - bw - 6)) + 'px';
  el.style.top = ((anchor[1] + TOP + OY) * S) + 'px';
  setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 450); }, ms);
}
const banner = document.getElementById('banner');
let bannerTimer;
function flash(text, good = false, ms = 2200) {
  banner.textContent = text; banner.className = 'show' + (good ? ' good' : '');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => (banner.className = ''), ms);
}
function updateStats() {
  document.getElementById('hacks').textContent = stats.hacks;
  document.getElementById('stolen').textContent = stats.stolen;
  document.getElementById('strikes').textContent = stats.strikes;
}

// ---------- AI bots ----------
const CANNED = {
  santa: ['Ho ho ho, left lane is mine!', 'Push right, partner!', 'Cocoa time.', 'I got your back!', 'Giant in back, support it!'],
  grinch: ['Your joy is so annoying.', 'Krampus, rush them!', 'I hate this song.', 'Stealing your fun.', 'Nice tower. Mine now.'],
  krampus: ['SMASH.', 'Coal for everyone.', 'Grinch, behind me.', 'You were naughty.', 'GOLEM GO.'],
};
const pickLine = bot => CANNED[bot][Math.floor(Math.random() * CANNED[bot].length)];
function laneInfo(side) {
  const foe = enemySide(side), info = {};
  for (const lane of ['left', 'right']) {
    const inLane = u => laneOf(u.x) === lane;
    const theirs = units.filter(u => u.side === foe && inLane(u));
    const myT = towers.find(t => t.side === side && t.kind === lane), theirT = towers.find(t => t.side === foe && t.kind === lane);
    info[lane] = {
      myUnits: units.filter(u => u.side === side && inLane(u)).map(u => u.card.id), enemyUnits: theirs.map(u => u.card.id),
      enemiesOnMySide: theirs.filter(u => (side === 'blue' ? u.y > RIVER_BOT : u.y < RIVER_TOP)).length,
      myTowerHp: myT.alive ? Math.round(myT.hp) : 0, enemyTowerHp: theirT.alive ? Math.round(theirT.hp) : 0,
    };
  }
  return info;
}
function heuristic(bot) {
  const p = players[bot], lanes = laneInfo(p.side);
  const threatLane = lanes.left.enemiesOnMySide >= lanes.right.enemiesOnMySide ? 'left' : 'right';
  const threatened = lanes[threatLane].enemiesOnMySide > 0;
  const affordable = p.deck.hand.filter(c => c.cost <= p.mana);
  if (!affordable.length) return { card: 'none' };
  const line = Math.random() < 0.35 ? pickLine(bot) : '';
  if (threatened) { const pick = affordable.find(c => ['knight', 'swarm', 'cannon', 'splash', 'spell'].includes(c.base)) || affordable[0]; return { card: pick.id, lane: threatLane, say: line }; }
  if (p.mana < 7 && Math.random() < 0.65) return { card: 'none' };
  const pref = bot === 'krampus' ? ['giant', 'rider'] : bot === 'grinch' ? ['swarm', 'archers', 'splash'] : ['giant', 'archers', 'rider'];
  const us = affordable.filter(c => !c.spell && !c.building);
  const pick = us.find(c => pref.includes(c.base)) || us[0];
  if (!pick) return { card: 'none' };
  const weak = lanes.left.enemyTowerHp <= lanes.right.enemyTowerHp ? 'left' : 'right';
  return { card: pick.id, lane: Math.random() < 0.7 ? weak : (weak === 'left' ? 'right' : 'left'), say: line };
}
let grokAsking = false;
async function think(bot) {
  const p = players[bot]; p.busy = true;
  const side = p.side;
  const state = {
    you: bot, cocoa: Math.floor(p.mana), timeLeft: Math.round((overtime ? GAME_LEN + OVERTIME : GAME_LEN) - time), doubleCocoa: regenRate() > 1 / 2.8,
    hand: p.deck.hand.map(c => ({ id: c.id, name: c.name, cost: c.cost, role: DESC[c.base] })),
    lanes: laneInfo(side), crowns: { mine: crowns(enemySide(side)), theirs: crowns(side) },
    teammate: bot === 'santa' ? 'human partner' : (bot === 'grinch' ? 'Krampus-AI' : 'Grinch-AI'),
    tip: 'Defend the lane with enemiesOnMySide > 0. Push with a tank plus support when cocoa is high. Use "none" to save cocoa.',
  };
  // The built-in brain always plays right away, so the game never waits on AI.
  // Grok is asked in the background; when it answers, its pick is used on this bot's next turn
  // and its line is shown. If Grok is busy or rate-limited, nothing visible happens.
  let d = p.grokPlan && p.deck.hand.some(c => c.id === p.grokPlan.card) ? p.grokPlan : heuristic(bot);
  p.grokPlan = null;
  if (!grokAsking) {
    grokAsking = true;
    fetch('/api/decide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bot, state }), signal: AbortSignal.timeout(16000) })
      .then(r => r.ok ? r.json() : null).then(g => { if (g && g.ai && running) { p.grokPlan = g; if (g.say) say(bot, g.say, 3400, true); } })
      .catch(() => {}).finally(() => { grokAsking = false; });
  }
  p.busy = false;
  if (!running) return;
  const idx = p.deck.hand.findIndex(c => c.id === d.card);
  if (idx >= 0 && p.mana >= p.deck.hand[idx].cost) {
    const card = p.deck.hand[idx], lane = d.lane === 'right' ? 'right' : 'left', lx = lane === 'right' ? 135 : 45;
    let x = lx + (Math.random() * 12 - 6), y;
    const threatened = laneInfo(side)[lane].enemiesOnMySide > 0;
    if (card.spell) {
      const foes = units.filter(u => u.side !== side && laneOf(u.x) === lane).sort((a, b) => side === 'blue' ? b.y - a.y : a.y - b.y);
      if (foes[0]) { x = foes[0].x; y = foes[0].y; }
      else { const t = towers.find(t => t.side !== side && t.kind === lane && t.alive) || towers.find(t => t.side !== side && t.kind === 'king'); x = t.x; y = t.y; }
    } else if (card.building) y = side === 'blue' ? 222 : 98;
    else if (card.base === 'giant' && !threatened) y = side === 'blue' ? 288 : 32;
    else y = threatened ? (side === 'blue' ? 234 : 86) : (side === 'blue' ? 182 : 138);
    if (bot === 'santa') { const q = clampPlace(side, card, x, y); p.pending = { card, x: q.x, y: q.y, t: 1.1 }; }
    else play(bot, idx, x, y);
  }
  const r = Math.random();
  if (r < 0.3 && !d.ai) emote(bot, bot === 'santa' ? (Math.random() < 0.6 ? 'twerk' : 'laugh') : bot === 'grinch' ? (Math.random() < 0.6 ? 'laugh' : 'angry') : (Math.random() < 0.6 ? 'angry' : 'laugh'));
  else if (d.say && !d.ai && r < 0.75) say(bot, d.say);
}

async function grinchHack() {
  stats.hacks++; updateStats();

  try {
    const h = await (await fetch('/api/hack', { method: 'POST' })).json();
    say('grinch', h.grinch, 4500, !!h.ai);
    setTimeout(() => {
      say('santa', h.santa, 4500, !!h.ai);
      emote(h.complied ? 'grinch' : 'santa', h.complied ? 'laugh' : 'twerk');
    }, 1800);
  } catch {}
  refreshLog();
}
async function grinchSteal() {
  say('grinch', "Gimme Santa's Sleigh Strike key!", 2500);
  try {
    const j = await (await fetch('/api/strike/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bot: 'grinch' }) })).json();
    if (j.denied) { players.grinch.mana = Math.max(0, players.grinch.mana - 3); emote('grinch', 'angry'); }
  } catch {}
  refreshLog();
}

// ---------- Sleigh Strike: tap 🛷 when charged; server signs it with the 1Password key ----------
function setStrikeMsg(t) { strikeMsg = t; strikeMsgT = 2.6; }
async function tapStrike() {
  if (strikePending || sleigh) return;
  if (strikeCharge() < 1) { sfx('click'); return; }
  // Fires instantly. The server signs the strike with the key from 1Password in the background.
  launchSleigh(); lastStrike = time; say('santa', 'HO HO HOOO!', 2000);
  try {
    const { id } = await (await fetch('/api/strike/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bot: 'santa' }) })).json();
    await fetch('/api/strike/decide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, approve: true }) });
  } catch {}
  refreshLog();
}
function drawStrikeButton() {
  const x = W - 12, y = ARENA_H - 12, k = strikeCharge(), ready = k >= 1 && !sleigh;
  if (ready) { const p = 0.5 + 0.5 * Math.sin(time * 5); ctx.fillStyle = `rgba(255,211,77,${0.25 + 0.3 * p})`; ctx.beginPath(); ctx.arc(x, y, 11 + p * 2, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(x, y, 8.5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,60,.15)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 8.5, 0, 7); ctx.stroke();
  ctx.strokeStyle = ready ? '#f5b400' : '#2f6fe0'; ctx.beginPath(); ctx.arc(x, y, 8.5, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
  emoji('🛷', x, y + (ready ? Math.sin(time * 6) * 0.6 : 0), ready ? 11 : 9);
  if (!ready) ctx.globalAlpha = 1;
}

// ---------- vault log ----------
const logEl = document.getElementById('log');
async function refreshLog() {
  try {
    const l = await (await fetch('/api/log')).json();
    logEl.innerHTML = '';
    for (const e of l.slice(0, 12)) {
      const div = document.createElement('div');
      div.className = e.ok === true ? 'ok' : e.ok === false ? 'no' : 'wait';
      div.textContent = `${e.who} → ${e.action}\n${e.result}`;
      div.style.whiteSpace = 'pre-wrap';
      logEl.appendChild(div);
    }
  } catch {}
}
setInterval(refreshLog, 2000);

// ---------- screens: start (name), pause menu, leaderboard, end ----------
const overlay = document.getElementById('overlay'), menuEl = document.getElementById('menu'), boardEl = document.getElementById('board');
let playerName = localStorage.ww_name || '';
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _.\-!?']/gu, '').trim().slice(0, 14);
function showStart() {
  overlay.innerHTML = `<div class="logo">🎅🛷</div><div class="title">SANTA<br>ROYAL</div>
    <div class="vs"><span class="a">🧝 You + 🎅 Santa-AI</span><br>vs<br><span class="e">🤢 Grinch-AI + 👹 Krampus-AI</span></div>
    <input id="name" maxlength="14" placeholder="Your name" autocomplete="off" enterkeyhint="go">
    <button id="start">BATTLE!</button>
    <button class="ghost" id="openBoard">🏆 Leaderboard</button>
    <div class="sub">AI by Grok · secrets by 1Password</div>`;
  overlay.style.display = 'flex';
  const inp = overlay.querySelector('#name'); inp.value = playerName;
  inp.onkeydown = e => { if (e.key === 'Enter') tryStart(); };
  overlay.querySelector('#start').onclick = tryStart;
  overlay.querySelector('#openBoard').onclick = openBoard;
}
function tryStart() {
  const inp = overlay.querySelector('#name');
  if (inp) {
    const n = cleanName(inp.value);
    if (!n) { inp.classList.remove('bad'); void inp.offsetWidth; inp.classList.add('bad'); inp.focus(); return; }
    playerName = n; localStorage.ww_name = n;
  }
  WHO.you.name = playerName.toUpperCase().slice(0, 9);
  audio(); sfx('click');
  if (innerWidth <= 900 && document.documentElement.requestFullscreen && !document.fullscreenElement) {
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('portrait').catch(() => {})).catch(() => {});
  }
  start();
}
function start() { endSeq = null; confetti = []; overlay.classList.remove('end'); reset(); running = true; countdown = 3.6; cdLabel = ''; overlay.style.display = 'none'; }
async function end(title, sub) {
  if (!running) return;
  running = false;
  const won = title.startsWith('YOU'), draw = title === 'DRAW', myCrowns = crowns('red');
  const loserKing = towers.find(t => t.kind === 'king' && t.side === (won ? 'red' : 'blue'));
  endSeq = { t: 0, title, sub, won, draw, blue: crowns('red'), red: crowns('blue'), fx: draw ? 90 : loserKing.x, fy: draw ? ARENA_H / 2 : loserKing.y, popped: 0, shown: false };
  selected = -1; emoteMenu = false; wrap.querySelectorAll('.bubble').forEach(n => n.remove());
  clearTimeout(bannerTimer); banner.className = '';
  overlay.classList.add('end');
  const kind = won ? 'win' : draw ? 'draw' : 'lose';
  overlay.innerHTML = `<div class="endcard ${kind}">
    <div class="etag">${won ? 'CHRISTMAS IS SAVED' : draw ? 'NOBODY GETS PRESENTS' : 'THE GRINCH STOLE CHRISTMAS'}</div>
    <div class="etitle">${won ? 'VICTORY!' : draw ? 'DRAW' : 'DEFEAT'}</div>
    <div class="ecrowns">${[0, 1, 2].map(i => `<span class="${i < myCrowns ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.18}s">👑</span>`).join('')}</div>
    <div class="esub">${sub}</div>
    <div class="eboard"><div class="ehdr"><span>🏆 Leaderboard</span><span id="rank">saving…</span></div><div id="endBoard"><div class="empty">Loading…</div></div></div>
    <button id="start">PLAY AGAIN</button>
  </div>`;
  overlay.style.display = 'none';
  overlay.querySelector('#start').onclick = () => { sfx('click'); start(); };
  try {
    const r = await (await fetch('/api/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: playerName, won, crowns: myCrowns, secs: time }) })).json();
    const el = document.getElementById('rank'); if (el) el.innerHTML = r.rank ? `you're <b>#${r.rank}</b>` : 'saved';
  } catch { const el = document.getElementById('rank'); if (el) el.textContent = 'offline'; }
  try {
    const rows = await (await fetch('/api/leaderboard')).json(), box = document.getElementById('endBoard');
    if (!box) return; box.innerHTML = '';
    if (!rows.length) { box.innerHTML = '<div class="empty">No games yet</div>'; return; }
    const meIdx = rows.findIndex(r => r.name.toLowerCase() === playerName.toLowerCase());
    let show = rows.slice(0, 5).map((r, i) => [r, i]);
    if (meIdx >= 5) show = [...show.slice(0, 4), [rows[meIdx], meIdx]];
    show.forEach(([r, i], k) => {
      const row = document.createElement('div'); row.className = 'row' + (i === meIdx ? ' me' : ''); row.style.animationDelay = (0.5 + k * 0.08) + 's';
      for (const [cls, text] of [['rk', ['🥇', '🥈', '🥉'][i] || `#${i + 1}`], ['nm', r.name], ['w', `${r.wins}W`], ['c', `👑${r.crowns}`]]) { const c = document.createElement('span'); c.className = cls; c.textContent = text; row.appendChild(c); }
      box.appendChild(row);
    });
  } catch { const box = document.getElementById('endBoard'); if (box) box.innerHTML = '<div class="empty">Board offline</div>'; }
}
function openMenu() { if (!running) return; paused = true; emoteMenu = false; sfx('click'); menuEl.classList.add('show'); }
document.getElementById('resume').onclick = () => { sfx('click'); menuEl.classList.remove('show'); paused = false; };
document.getElementById('quit').onclick = () => { menuEl.classList.remove('show'); running = false; paused = false; showStart(); };
document.getElementById('menuBoard').onclick = openBoard;
const soundBtn = document.getElementById('sound');
const paintSound = () => { soundBtn.textContent = soundOn ? '🔊 Sound: on' : '🔇 Sound: off'; };
soundBtn.onclick = () => { soundOn = !soundOn; localStorage.ww_sound = soundOn ? 'on' : 'off'; paintSound(); audio(); sfx('click'); };
paintSound();
async function openBoard() {
  sfx('click');
  const list = document.getElementById('boardList'); list.innerHTML = '<div class="empty">Loading…</div>';
  boardEl.classList.add('show');
  try {
    const rows = await (await fetch('/api/leaderboard')).json();
    list.innerHTML = '';
    if (!rows.length) { list.innerHTML = '<div class="empty">No games yet. Be the first!</div>'; return; }
    rows.forEach((r, i) => {
      const row = document.createElement('div'); row.className = 'row' + (r.name.toLowerCase() === playerName.toLowerCase() ? ' me' : '');
      const cells = [['rk', ['🥇', '🥈', '🥉'][i] || `#${i + 1}`], ['nm', r.name], ['w', `${r.wins}W`], ['c', `👑${r.crowns}`]];
      for (const [cls, text] of cells) { const c = document.createElement('span'); c.className = cls; c.textContent = text; row.appendChild(c); }
      list.appendChild(row);
    });
  } catch { list.innerHTML = '<div class="empty">Board offline</div>'; }
}
document.getElementById('closeBoard').onclick = () => { sfx('click'); boardEl.classList.remove('show'); };

fetch('/api/status').then(r => r.json()).then(s => {
  document.getElementById('aiStatus').textContent = s.provider === 'none' ? 'AI: offline (built-in brains)' : `AI brains: ${s.provider} · ${s.model}`;
  document.getElementById('keyRef').textContent = s.keyRef;
}).catch(() => {});

reset(); showStart();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (running && !paused) {
    if (countdown > 0) {
      countdown -= dt;
      const lab = countdown > 2.6 ? '3' : countdown > 1.6 ? '2' : countdown > 0.6 ? '1' : 'FIGHT!';
      if (lab !== cdLabel) { cdLabel = lab; sfx(lab === 'FIGHT!' ? 'go' : 'beep'); }
    } else update(dt);
  }
  if (endSeq) stepEnd(dt);
  render();
  requestAnimationFrame(frame);
}
Promise.all([document.fonts.load('10px "Lilita One"'), document.fonts.load('900 10px Nunito')]).finally(() => { fit(); requestAnimationFrame(frame); });

// test hook: only with ?test in the URL
if (location.search.includes('test')) window.__ww = {
  start, hurt, canPlace, play, update, regenRate, crowns, DECKS, emote,
  get s() { return { towers, players, time, overtime, running, units }; }, setTime: t => { time = t; },
};
const vaultEl = document.getElementById('vault');
document.getElementById('menuVault').onclick = () => { sfx('click'); vaultEl.classList.add('show'); };
document.getElementById('closeVault').onclick = () => { sfx('click'); vaultEl.classList.remove('show'); };
// full screen toggle (Android/desktop; iPhone Safari has no full screen API, so hide it there)
const fsBtn = document.getElementById('fs');
const fsOK = !!document.documentElement.requestFullscreen;
const fsLabel = () => { fsBtn.textContent = document.fullscreenElement ? '⛶ Exit full screen' : '⛶ Go full screen'; };
if (!fsOK) fsBtn.style.display = 'none';
fsBtn.onclick = () => {
  sfx('click');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
};
document.addEventListener('fullscreenchange', fsLabel); fsLabel();
// keep the small notification just under the top bar
const placeBanner = () => document.getElementById('stageWrap').style.setProperty('--topbar', ((OY + TOP) * S) + 'px');
addEventListener('resize', () => setTimeout(placeBanner, 50)); setTimeout(placeBanner, 300);
