// Workshop Wars troops: every model is built here in code (no downloaded assets).
// Toon-shaded, outlined, chibi proportions. Each troop = build() -> { root, pose(kind, p) }.
// bakeTroops() films each troop in 4 facings x walk / attack / die into sprite strips for the 2D game.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const FR = 160, FEET = 0.84, DIRS = 4;
export const COUNTS = { walk: 8, attack: 6, die: 8 };

// ---------- materials ----------
const GRAD = (() => { const d = new Uint8Array([70, 150, 215, 255]); const t = new THREE.DataTexture(d, 4, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const matCache = {};
const T = (c, o = {}) => { const k = c + JSON.stringify(o); return matCache[k] ||= new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD, ...o }); };
const GLOW = c => matCache['g' + c] ||= new THREE.MeshBasicMaterial({ color: c });
const OUTLINE = new THREE.ShaderMaterial({
  uniforms: { w: { value: 0.022 } }, side: THREE.BackSide,
  vertexShader: 'uniform float w; void main(){ vec3 n = normalize(normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 vn = normalize(normalMatrix * n); p.xyz += vn * w; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'void main(){ gl_FragColor = vec4(0.13, 0.08, 0.16, 1.0); }',
});

// ---------- geometry helpers ----------
const G = {
  sph: (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h),
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 8, 18),
  cyl: (rt, rb, h, s = 24) => new THREE.CylinderGeometry(rt, rb, h, s),
  cone: (r, h, s = 24) => new THREE.ConeGeometry(r, h, s),
  tor: (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 12, 32, arc),
  box: (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, r),
  rock: r => new THREE.DodecahedronGeometry(r, 0),
};
function P(parent, geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
  if (o.r) m.rotation.set(...o.r);
  if (o.outline !== false && !(mat instanceof THREE.MeshBasicMaterial && o.outline !== true)) { const ol = new THREE.Mesh(geo, OUTLINE); m.add(ol); }
  parent.add(m); return m;
}
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// big expressive cartoon eyes + mouth
function face(head, r, o = {}) {
  const eyeY = o.eyeY ?? 0.08, sp = o.spread ?? 0.36, z = r * 0.86;
  for (const s of [-1, 1]) {
    const eye = P(head, G.sph(r * 0.2), T(o.sclera || '#ffffff'), s * r * sp, r * eyeY, z, { s: [1, o.squint ? 0.7 : 1.15, 0.55] });
    P(eye, G.sph(r * 0.11), T(o.iris || '#1b1b2a'), 0, -0.01, r * 0.13, { outline: false });
    P(eye, G.sph(r * 0.04), GLOW('#ffffff'), r * 0.04, r * 0.05, r * 0.2);
    if (o.brows) P(head, G.box(r * 0.36, r * 0.07, r * 0.08, 0.02), T(o.browColor || '#2a1a14'), s * r * sp, r * (eyeY + 0.3), z + r * 0.06, { r: [0, 0, s * (o.angry ? -0.45 : 0.15)] });
  }
  if (o.cheeks) for (const s of [-1, 1]) P(head, G.sph(r * 0.11), T('#ff8fa3'), s * r * 0.55, -r * 0.18, r * 0.78, { s: [1, 0.6, 0.4], outline: false });
  const my = -r * (o.mouthY ?? 0.32);
  if (o.mouth === 'grin') P(head, G.tor(r * 0.28, r * 0.05, Math.PI), T('#3b1020'), 0, my + r * 0.12, r * 0.88, { r: [0, 0, Math.PI] });
  else if (o.mouth === 'teeth') { P(head, G.box(r * 0.5, r * 0.18, r * 0.1, 0.03), T('#3b1020'), 0, my, r * 0.9); for (const s of [-1, 1]) P(head, G.cone(r * 0.06, r * 0.18), T('#fffbe8'), s * r * 0.16, my + r * 0.12, r * 0.95, { r: [Math.PI, 0, 0] }); }
  else if (o.mouth === 'tusks') { P(head, G.box(r * 0.55, r * 0.12, r * 0.1, 0.03), T('#3b1020'), 0, my, r * 0.9); for (const s of [-1, 1]) P(head, G.cone(r * 0.07, r * 0.28), T('#fffbe8'), s * r * 0.2, my + r * 0.12, r * 0.95); }
  else if (o.mouth !== 'none') P(head, G.tor(r * 0.16, r * 0.04, Math.PI), T('#3b1020'), 0, my + r * 0.06, r * 0.9, { r: [0, 0, Math.PI] });
}

// ---------- body plans ----------
// chibi biped: big head, short limbs; limbs pivot at joints so poses swing them
function biped(o) {
  const root = new THREE.Group(), body = grp(root), k = o.k || 1;
  const hipY = 0.55 * k, legs = [], arms = [];
  for (const s of [-1, 1]) {
    const leg = grp(root, s * 0.16 * k, hipY, 0);
    P(leg, G.cap(0.11 * k, 0.24 * k), T(o.legs || o.body), 0, -0.2 * k, 0);
    P(leg, G.box(0.22 * k, 0.12 * k, 0.3 * k, 0.05), T(o.boots || '#2a2230'), 0, -0.48 * k, 0.05 * k);
    legs.push(leg);
  }
  const torso = P(body, o.torsoGeo?.(k) || G.cap(0.33 * k * (o.fat || 1), 0.28 * k), T(o.body), 0, 0.88 * k, 0, { s: [1, 1, o.flat ? 0.55 : 0.85] });
  for (const s of [-1, 1]) {
    const arm = grp(body, s * (0.4 * k * (o.fat || 1)), 1.08 * k, 0);
    P(arm, G.cap(0.09 * k * (o.armK || 1), 0.26 * k), T(o.arms || o.body), 0, -0.2 * k, 0);
    P(arm, G.sph(0.11 * k * (o.armK || 1)), T(o.hands || o.skin || '#f4c8a6'), 0, -0.42 * k, 0);
    arms.push(arm);
  }
  const head = grp(body, 0, 1.45 * k + (o.headUp || 0), 0), hr = (o.headR || 0.5) * k;
  P(head, o.headGeo?.(hr) || G.sph(hr), T(o.skin || '#f4c8a6'), 0, 0, 0, { s: o.headS });
  face(head, hr, o.face || {});
  const parts = { root, body, head, hr, legs, arms, torso, k };
  o.extra?.(parts);
  return { root, pose: (kind, p) => poseBiped(parts, kind, p, o) };
}
const ease = t => t * t * (3 - 2 * t);
function poseBiped(q, kind, p, o) {
  const ph = p * Math.PI * 2, [lL, lR] = q.legs, [aL, aR] = q.arms;
  q.root.rotation.set(0, 0, 0); q.root.position.set(0, 0, 0); q.body.rotation.set(0, 0, 0); q.body.position.set(0, 0, 0); q.head.rotation.set(0, 0, 0);
  for (const l of q.legs) l.rotation.set(0, 0, 0); for (const a of q.arms) a.rotation.set(0, 0, 0);
  aL.rotation.z = -0.15; aR.rotation.z = 0.15;
  if (kind === 'walk') {
    const s = Math.sin(ph), sw = o.heavy ? 0.45 : 0.75;
    lL.rotation.x = s * sw; lR.rotation.x = -s * sw; aL.rotation.x = -s * 0.7; aR.rotation.x = s * 0.7;
    q.body.position.y = Math.abs(Math.cos(ph)) * 0.07 * q.k; q.body.rotation.z = s * 0.06; q.body.rotation.x = 0.08; q.head.rotation.z = -s * 0.05;
    if (o.weaponUp) aR.rotation.x = -0.9 + s * 0.2;
  } else if (kind === 'attack') {
    const wind = p < 0.45 ? ease(p / 0.45) : 0, hit = p >= 0.45 ? Math.max(0, 1 - (p - 0.45) / 0.55) : 0;
    const swing = p < 0.45 ? -2.5 * wind : -2.5 + 3.4 * ease(Math.min(1, (p - 0.45) / 0.15));
    if (o.archer) { aL.rotation.x = -1.5; aR.rotation.x = -1.5 + (p < 0.6 ? 0.6 * ease(p / 0.6) : 0); aR.rotation.y = -0.4; q.body.rotation.y = 0.25; q.body.rotation.x = -0.05; }
    else { aR.rotation.x = swing; if (o.twoHand) aL.rotation.x = swing; else aL.rotation.x = 0.4; q.body.rotation.x = p < 0.45 ? -0.18 * wind : 0.3 * hit; q.body.rotation.y = p < 0.45 ? 0.3 * wind : -0.2 * hit; }
    lL.rotation.x = 0.35; lR.rotation.x = -0.3;
  } else if (kind === 'die') {
    const e = ease(Math.min(1, p * 1.3));
    q.root.rotation.x = -Math.PI / 2 * e; q.root.position.y = Math.sin(e * Math.PI) * 0.15 * q.k + 0.12 * e * q.k; q.root.position.z = -0.4 * e * q.k;
    aL.rotation.z = -0.15 - 1.2 * e; aR.rotation.z = 0.15 + 1.2 * e; lL.rotation.x = 0.3 * e; lR.rotation.x = -0.2 * e; q.head.rotation.x = -0.3 * e;
  }
}

// four-legged animal
function quad(o) {
  const root = new THREE.Group(), body = grp(root, 0, 0.75, 0);
  P(body, G.cap(0.32, 0.6), T(o.coat), 0, 0, 0, { r: [Math.PI / 2, 0, 0], s: [1, 1, 0.95] });
  if (o.belly) P(body, G.cap(0.24, 0.5), T(o.belly), 0, -0.1, 0.02, { r: [Math.PI / 2, 0, 0] });
  const legs = [];
  for (const [x, z] of [[-0.18, 0.36], [0.18, 0.36], [-0.18, -0.36], [0.18, -0.36]]) {
    const l = grp(root, x, 0.62, z); P(l, G.cap(0.09, 0.32), T(o.legs || o.coat), 0, -0.25, 0); P(l, G.sph(0.1), T(o.hoof || '#2a2230'), 0, -0.5, 0.02, { s: [1, 0.7, 1.2] }); legs.push(l);
  }
  const neck = grp(body, 0, 0.2, 0.45); neck.rotation.x = -0.5;
  P(neck, G.cap(0.15, 0.25), T(o.coat), 0, 0.18, 0);
  const head = grp(neck, 0, 0.42, 0.05); head.rotation.x = 0.5;
  P(head, G.sph(0.3), T(o.coat), 0, 0, 0, { s: [1, 0.95, 1] });
  P(head, G.cap(0.15, 0.22), T(o.snout || o.coat), 0, -0.08, 0.28, { r: [Math.PI / 2, 0, 0] });
  P(head, G.sph(o.noseR || 0.07), o.noseGlow ? GLOW(o.nose) : T(o.nose || '#2a2230'), 0, -0.04, 0.5, { outline: !!o.noseGlow || undefined });
  face(head, 0.3, { spread: 0.5, eyeY: 0.22, mouth: 'none', ...(o.face || {}) });
  const tail = grp(body, 0, 0.12, -0.55); P(tail, o.tailGeo || G.cap(0.08, 0.3), T(o.tail || o.coat), 0, 0, -0.15, { r: [-1.0, 0, 0] });
  const parts = { root, body, head, neck, legs, tail };
  o.extra?.(parts);
  return { root, pose: (kind, p) => {
    root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); body.position.y = 0.75; body.rotation.set(0, 0, 0); neck.rotation.x = -0.5; head.rotation.x = 0.5;
    legs.forEach(l => l.rotation.set(0, 0, 0));
    const ph = p * Math.PI * 2;
    if (kind === 'walk') { legs.forEach((l, i) => (l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI) + (i > 1 ? 0.6 : 0)) * 0.7)); body.position.y = 0.75 + Math.abs(Math.cos(ph)) * 0.08; body.rotation.x = Math.sin(ph) * 0.06; tail.rotation.x = Math.sin(ph * 2) * 0.3; }
    else if (kind === 'attack') { const w = p < 0.45 ? ease(p / 0.45) : 0, h = p >= 0.45 ? Math.max(0, 1 - (p - 0.45) / 0.5) : 0; body.rotation.x = -0.35 * w + 0.3 * h; neck.rotation.x = -0.5 - 0.4 * w + 0.7 * h; legs[0].rotation.x = legs[1].rotation.x = -0.8 * w + 0.3 * h; root.position.z = 0.25 * h; }
    else if (kind === 'die') { const e = ease(Math.min(1, p * 1.3)); root.rotation.z = Math.PI / 2 * e; root.position.y = 0.3 * e; root.position.x = 0.4 * e; legs.forEach((l, i) => (l.rotation.x = (i % 2 ? 0.4 : -0.4) * e)); neck.rotation.x = -0.5 + 0.6 * e; }
  } };
}

// ---------- accessories ----------
function santaHat(head, r, color = '#e5243b', tilt = 0.35, pom = '#ffffff') {
  const h = grp(head, 0, r * 0.55, 0); h.rotation.z = -tilt;
  P(h, G.tor(r * 0.82, r * 0.16), T('#ffffff'), 0, 0, 0, { r: [Math.PI / 2, 0, 0] });
  P(h, G.cone(r * 0.82, r * 1.5), T(color), 0, r * 0.74, 0);
  P(h, G.sph(r * 0.2), T(pom), 0, r * 1.52, 0); return h;
}
function bow(hand, k = 1) {
  const b = grp(hand, 0, -0.42 * k, 0.05); b.rotation.y = Math.PI / 2;
  P(b, G.tor(0.32 * k, 0.03 * k, Math.PI), T('#8a5a2b'), 0, 0, 0, { r: [0, 0, -Math.PI / 2] });
  P(b, G.cyl(0.008, 0.008, 0.64 * k, 6), T('#f3efe6'), 0, 0, 0, { outline: false });
}
const sword = (arm, k = 1) => { const s = grp(arm, 0, -0.42 * k, 0.05); s.rotation.x = Math.PI / 2; P(s, G.box(0.05 * k, 0.62 * k, 0.12 * k, 0.02), T('#e8eef6'), 0, 0.38 * k, 0); P(s, G.box(0.24 * k, 0.05 * k, 0.08 * k, 0.02), T('#f5c542'), 0, 0.06 * k, 0); return s; };
const club = (arm, k = 1) => { const c = grp(arm, 0, -0.42 * k, 0.05); c.rotation.x = Math.PI / 2.3; P(c, G.cyl(0.05 * k, 0.07 * k, 0.6 * k, 10), T('#7a4a26'), 0, 0.3 * k, 0); P(c, G.sph(0.16 * k, 14, 10), T('#8b5a30'), 0, 0.62 * k, 0, { s: [1, 1.2, 1] }); for (let i = 0; i < 4; i++) P(c, G.cone(0.04 * k, 0.12 * k, 8), T('#d9d4c7'), Math.cos(i * 1.6) * 0.14 * k, 0.62 * k + (i % 2) * 0.08 * k, Math.sin(i * 1.6) * 0.14 * k, { r: [0, 0, Math.cos(i * 1.6) * -1.4] }); };
const pitchfork = (arm, k = 1) => { const f = grp(arm, 0, -0.42 * k, 0.05); f.rotation.x = Math.PI / 2.2; P(f, G.cyl(0.025 * k, 0.025 * k, 0.9 * k, 8), T('#3a2a2a'), 0, 0.3 * k, 0); for (const x of [-0.08, 0, 0.08]) P(f, G.cone(0.03 * k, 0.16 * k, 8), T('#c9ced8'), x * k, 0.82 * k, 0); P(f, G.box(0.2 * k, 0.03 * k, 0.04 * k, 0.01), T('#c9ced8'), 0, 0.74 * k, 0); };

// ---------- the 12 troops ----------
const B = {
  nutcracker: () => biped({ body: '#e5243b', legs: '#f4f6fb', arms: '#e5243b', hands: '#ffffff', skin: '#f6d2b5', boots: '#1d1d26', headR: 0.46,
    face: { cheeks: 1, mouth: 'teeth', mouthY: 0.38, brows: 1, browColor: '#3a2a20' },
    extra: q => {
      const { head, hr, body, arms, k } = q;
      P(head, G.cyl(hr * 0.78, hr * 0.84, hr * 1.4, 26), T('#1d1d26'), 0, hr * 1.05, 0);
      P(head, G.cyl(hr * 0.86, hr * 0.86, hr * 0.18, 26), T('#f5c542'), 0, hr * 0.42, 0);
      P(head, G.sph(hr * 0.17), T('#f5c542'), 0, hr * 1.05, hr * 0.8);
      P(head, G.sph(hr * 0.22), T('#ffffff'), 0, hr * 1.95, 0, { s: [1, 1.6, 1] });
      P(head, G.box(hr * 0.9, hr * 0.16, hr * 0.14, 0.04), T('#f4f6fb'), 0, -hr * 0.12, hr * 0.92); // mustache
      for (let i = 0; i < 3; i++) P(body, G.sph(0.035 * k), T('#f5c542'), 0, (1.02 - i * 0.12) * k, 0.29 * k);
      P(body, G.cyl(0.36 * k, 0.36 * k, 0.07 * k), T('#1d1d26'), 0, 0.68 * k, 0, { s: [1, 1, 0.85] });
      for (const s of [-1, 1]) P(body, G.box(0.16 * k, 0.05 * k, 0.16 * k, 0.02), T('#f5c542'), s * 0.36 * k, 1.13 * k, 0);
      sword(arms[1], k);
    } }),
  elfarchers: () => biped({ body: '#2fbf55', legs: '#e5243b', arms: '#2fbf55', boots: '#6b3f1c', skin: '#f6d2b5', headR: 0.5, archer: 1,
    face: { cheeks: 1, mouth: 'smile', iris: '#2a6b3a' },
    extra: q => {
      const { head, hr, body, arms, k } = q;
      santaHat(head, hr, '#2fbf55', 0.55, '#e5243b');
      for (const s of [-1, 1]) P(head, G.cone(hr * 0.16, hr * 0.7), T('#f6d2b5'), s * hr * 1.02, hr * 0.12, -hr * 0.05, { r: [0, 0, -s * 1.15] });
      P(body, G.cyl(0.35 * k, 0.35 * k, 0.08 * k), T('#6b3f1c'), 0, 0.72 * k, 0, { s: [1, 1, 0.85] });
      P(body, G.box(0.1 * k, 0.08 * k, 0.04 * k, 0.01), T('#f5c542'), 0, 0.72 * k, 0.3 * k);
      P(body, G.tor(0.26 * k, 0.06 * k), T('#e5243b'), 0, 1.2 * k, 0, { r: [Math.PI / 2, 0, 0] });
      bow(arms[0], k);
    } }),
  snowgiant: () => {
    const root = new THREE.Group(), body = grp(root), S = T('#f7fbff');
    const base = P(body, G.sph(0.62), S, 0, 0.6, 0), mid = P(body, G.sph(0.46), S, 0, 1.38, 0);
    const head = grp(body, 0, 2.0, 0); P(head, G.sph(0.36), S);
    face(head, 0.36, { mouth: 'grin', iris: '#1b1b2a', brows: 1, angry: 0, browColor: '#1b1b2a' });
    P(head, G.cone(0.07, 0.42), T('#ff8a1f'), 0, 0, 0.5, { r: [Math.PI / 2, 0, 0] });
    santaHat(head, 0.36, '#e5243b', 0.3);
    P(body, G.tor(0.36, 0.1), T('#e5243b'), 0, 1.75, 0, { r: [Math.PI / 2, 0, 0] });
    const tailS = grp(body, 0.2, 1.7, 0.3); P(tailS, G.box(0.16, 0.4, 0.06, 0.02), T('#e5243b'), 0, -0.2, 0, { r: [0.2, 0, 0.2] });
    for (let i = 0; i < 3; i++) P(body, G.sph(0.06), T('#2a2a33'), 0, 1.55 - i * 0.2, 0.44 - Math.abs(i - 1) * 0.02);
    const arms = [-1, 1].map(s => { const a = grp(body, s * 0.42, 1.5, 0); P(a, G.cyl(0.04, 0.06, 0.8, 7), T('#7a4a26'), 0, -0.35, 0, { r: [0, 0, 0] }); for (const t of [-1, 1]) P(a, G.cyl(0.025, 0.03, 0.25, 6), T('#7a4a26'), t * 0.08, -0.68, 0, { r: [0, 0, t * 0.6] }); a.rotation.z = s * 1.0; return a; });
    void base; void mid;
    return { root, pose: (kind, p) => {
      const ph = p * Math.PI * 2; root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); body.position.set(0, 0, 0); body.scale.set(1, 1, 1); body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
      arms[0].rotation.set(0, 0, -1.0); arms[1].rotation.set(0, 0, 1.0);
      if (kind === 'walk') { const h = Math.abs(Math.sin(ph)); body.position.y = h * 0.22; body.scale.set(1 + (1 - h) * 0.06, 1 - (1 - h) * 0.06, 1 + (1 - h) * 0.06); body.rotation.z = Math.cos(ph) * 0.08; arms[0].rotation.x = Math.sin(ph) * 0.5; arms[1].rotation.x = -Math.sin(ph) * 0.5; head.rotation.z = Math.cos(ph) * 0.08; }
      else if (kind === 'attack') { const w = p < 0.45 ? ease(p / 0.45) : 0, hh = p >= 0.45 ? Math.max(0, 1 - (p - 0.45) / 0.5) : 0; for (const a of arms) a.rotation.x = -2.6 * w + 1.0 * hh * (p >= 0.45 ? 1 : 0) - (p >= 0.45 ? 0 : 0); body.rotation.x = -0.15 * w + 0.3 * hh; body.scale.y = 1 - 0.12 * hh; body.scale.x = body.scale.z = 1 + 0.08 * hh; }
      else if (kind === 'die') { const e = ease(Math.min(1, p * 1.2)); root.rotation.x = -Math.PI / 2.2 * e; root.position.y = 0.3 * e; body.scale.y = 1 - 0.25 * e; head.position.set(0.5 * e, 2.0 - 0.6 * e, 0.3 * e); head.rotation.z = 2 * e; }
      else head.position.set(0, 2.0, 0);
      if (kind !== 'die') head.position.set(0, 2.0, 0);
    } };
  },
  reindeer: () => quad({ coat: '#a8693a', belly: '#e9c79c', snout: '#e9c79c', nose: '#ff2a2a', noseGlow: 1, noseR: 0.09, tail: '#ffffff', tailGeo: G.sph(0.1), face: { cheeks: 1 },
    extra: q => {
      for (const s of [-1, 1]) { const a = grp(q.head, s * 0.14, 0.26, -0.05); a.rotation.z = -s * 0.35;
        P(a, G.cyl(0.03, 0.04, 0.45, 7), T('#f0d7a8'), 0, 0.2, 0);
        for (let i = 0; i < 3; i++) P(a, G.cyl(0.02, 0.03, 0.22, 6), T('#f0d7a8'), s * 0.07, 0.15 + i * 0.12, 0, { r: [0, 0, -s * 1.0] });
        P(q.head, G.cone(0.08, 0.2), T('#a8693a'), s * 0.26, 0.15, -0.08, { r: [0, 0, -s * 1.3] }); }
      P(q.body, G.box(0.5, 0.1, 0.45, 0.04), T('#e5243b'), 0, 0.3, 0);
      P(q.neck, G.tor(0.17, 0.04), T('#f5c542'), 0, 0.05, 0, { r: [Math.PI / 2, 0, 0] });
      P(q.neck, G.sph(0.06), T('#f5c542'), 0, -0.05, 0.17);
    } }),
  cookiegang: () => biped({ body: '#c9803d', legs: '#c9803d', arms: '#c9803d', hands: '#c9803d', skin: '#c9803d', boots: '#c9803d', flat: 1, headR: 0.5,
    face: { cheeks: 1, mouth: 'smile', iris: '#2a1a14' },
    extra: q => {
      const { head, hr, body, arms, legs, k } = q;
      head.scale.z = 0.7;
      P(head, G.tor(hr * 0.75, 0.018, Math.PI * 2), T('#ffffff'), 0, 0, hr * 0.36, { s: [1, 1, 0.2], outline: false });
      const gum = ['#e5243b', '#2fbf55', '#ffffff'];
      for (let i = 0; i < 3; i++) P(body, G.sph(0.06 * k), T(gum[i]), 0, (1.05 - i * 0.15) * k, 0.18 * k, { s: [1, 0.8, 0.6] });
      for (const l of [...arms, ...legs]) P(l, G.tor(0.1 * k, 0.015, Math.PI), T('#ffffff'), 0, l === arms[0] || l === arms[1] ? -0.36 * k : -0.42 * k, 0.04 * k, { r: [Math.PI / 2, 0, 0], outline: false });
      P(body, G.tor(0.12 * k, 0.03 * k), T('#e5243b'), 0, 1.18 * k, 0.05, { r: [Math.PI / 2, 0, 0] });
    } }),
  penguin: () => {
    const root = new THREE.Group(), body = grp(root);
    P(body, G.sph(0.55), T('#232a3d'), 0, 0.75, 0, { s: [1, 1.25, 0.95] });
    P(body, G.sph(0.44), T('#f7fbff'), 0, 0.7, 0.16, { s: [1, 1.2, 0.85] });
    const head = grp(body, 0, 1.42, 0); P(head, G.sph(0.4), T('#232a3d'));
    P(head, G.sph(0.3), T('#f7fbff'), 0, -0.05, 0.16, { s: [1, 0.85, 0.8], outline: false });
    face(head, 0.4, { mouth: 'none', cheeks: 1, eyeY: 0.12 });
    P(head, G.cone(0.1, 0.24), T('#ffa21f'), 0, -0.08, 0.42, { r: [Math.PI / 2, 0, 0] });
    P(head, G.sph(0.34), T('#e5243b'), 0, 0.14, 0, { s: [1.05, 0.7, 1.05] }); // beanie
    P(head, G.tor(0.34, 0.07), T('#ffffff'), 0, 0.12, 0, { r: [Math.PI / 2, 0, 0] });
    P(head, G.sph(0.11), T('#ffffff'), 0, 0.42, 0);
    P(body, G.tor(0.36, 0.09), T('#2fbf55'), 0, 1.15, 0, { r: [Math.PI / 2, 0, 0] });
    const flips = [-1, 1].map(s => { const f = grp(body, s * 0.5, 1.05, 0); P(f, G.sph(0.17), T('#232a3d'), 0, -0.28, 0, { s: [0.4, 1.4, 0.8] }); return f; });
    const ball = P(flips[1], G.sph(0.14), T('#ffffff'), 0.02, -0.55, 0.08);
    const feet = [-1, 1].map(s => P(root, G.sph(0.14), T('#ffa21f'), s * 0.2, 0.06, 0.15, { s: [1, 0.4, 1.4] }));
    return { root, pose: (kind, p) => {
      const ph = p * Math.PI * 2; root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.position.y = 0;
      flips[0].rotation.set(0, 0, -0.25); flips[1].rotation.set(0, 0, 0.25); ball.visible = true; feet[0].position.z = feet[1].position.z = 0.15;
      if (kind === 'walk') { body.rotation.z = Math.sin(ph) * 0.14; body.position.y = Math.abs(Math.sin(ph)) * 0.05; feet[0].position.z = 0.15 + Math.sin(ph) * 0.1; feet[1].position.z = 0.15 - Math.sin(ph) * 0.1; flips[0].rotation.z = -0.25 - Math.abs(Math.sin(ph)) * 0.3; flips[1].rotation.z = 0.25 + Math.abs(Math.sin(ph)) * 0.3; }
      else if (kind === 'attack') { const w = p < 0.5 ? ease(p / 0.5) : 0, h = p >= 0.5 ? Math.max(0, 1 - (p - 0.5) / 0.4) : 0; flips[1].rotation.x = -2.4 * w + 1.2 * h; body.rotation.x = -0.15 * w + 0.2 * h; ball.visible = p < 0.55; }
      else if (kind === 'die') { const e = ease(Math.min(1, p * 1.3)); root.rotation.x = Math.PI / 2 * e; root.position.y = 0.4 * e; root.position.z = 0.3 * e; flips[0].rotation.z = -0.25 - 1.2 * e; flips[1].rotation.z = 0.25 + 1.2 * e; }
    } };
  },
  troll: () => biped({ body: '#6b8f3a', skin: '#7fbf4a', arms: '#7fbf4a', hands: '#7fbf4a', legs: '#5b4636', boots: '#3a2a20', fat: 1.35, armK: 1.5, k: 1.05, headR: 0.44, headUp: -0.05, heavy: 1,
    face: { brows: 1, angry: 1, mouth: 'tusks', iris: '#c0392b', sclera: '#fff6c4', squint: 1, spread: 0.4 },
    extra: q => {
      const { head, hr, body, arms, k } = q;
      P(head, G.sph(hr * 0.24), T('#6aa83c'), 0, -hr * 0.02, hr * 0.98, { s: [1, 1.2, 1] });
      for (const s of [-1, 1]) P(head, G.sph(hr * 0.22), T('#7fbf4a'), s * hr * 0.95, hr * 0.1, 0, { s: [0.5, 1, 0.8] });
      P(head, G.sph(hr * 0.3), T('#3a2a20'), 0, hr * 0.85, -hr * 0.1, { s: [1.3, 0.5, 1.1] });
      P(body, G.box(0.72 * k, 0.26 * k, 0.56 * k, 0.06), T('#8a6a3a'), 0, 0.62 * k, 0);
      P(body, G.cyl(0.46 * k, 0.46 * k, 0.07 * k), T('#3a2a20'), 0, 0.76 * k, 0, { s: [1, 1, 0.85] });
      club(arms[1], k);
    } }),
  goblins: () => biped({ body: '#6d3fb3', skin: '#9bd65a', arms: '#9bd65a', hands: '#9bd65a', legs: '#4a3a2a', boots: '#2a2230', headR: 0.52, k: 0.92, archer: 1,
    face: { brows: 1, angry: 1, mouth: 'grin', iris: '#d4a017', sclera: '#fffbe0', spread: 0.38 },
    extra: q => {
      const { head, hr, arms } = q;
      for (const s of [-1, 1]) P(head, G.cone(hr * 0.22, hr * 1.0), T('#9bd65a'), s * hr * 1.15, hr * 0.2, -hr * 0.1, { r: [0, 0, -s * 1.35] });
      P(head, G.cone(hr * 0.12, hr * 0.4), T('#86c24a'), 0, -hr * 0.05, hr * 1.05, { r: [Math.PI / 2.4, 0, 0] });
      const hood = P(head, G.sph(hr * 1.05, 24, 16, ), T('#6d3fb3'), 0, hr * 0.18, -hr * 0.12, { s: [1, 0.85, 1] }); hood.material = T('#6d3fb3');
      hood.geometry = new THREE.SphereGeometry(hr * 1.05, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55); hood.children[0].geometry = hood.geometry;
      bow(arms[0], q.k);
    } }),
  golem: () => {
    const root = new THREE.Group(), body = grp(root), C = T('#3c3c48', { flatShading: true }), C2 = T('#4b4b5a', { flatShading: true }), LAVA = GLOW('#ff8a1f');
    P(body, G.rock(0.55), C, 0, 1.05, 0, { s: [1.2, 1, 0.95] });
    for (const [x, y, z] of [[0.15, 1.2, 0.5], [-0.25, 0.95, 0.5], [0.3, 0.85, 0.45]]) P(body, G.box(0.08, 0.3, 0.04, 0.01), LAVA, x, y, z, { r: [0, 0, Math.random() - 0.5], outline: false });
    const head = grp(body, 0, 1.75, 0.05); P(head, G.rock(0.33), C2, 0, 0, 0, { s: [1.1, 0.9, 1] });
    for (const s of [-1, 1]) P(head, G.box(0.12, 0.07, 0.05, 0.02), LAVA, s * 0.13, 0.03, 0.29, { r: [0, 0, s * -0.3], outline: false });
    P(head, G.box(0.22, 0.05, 0.05, 0.02), LAVA, 0, -0.14, 0.29, { outline: false });
    const legs = [-1, 1].map(s => { const l = grp(root, s * 0.3, 0.62, 0); P(l, G.rock(0.26), C2, 0, -0.32, 0, { s: [1, 1.2, 1] }); return l; });
    const arms = [-1, 1].map(s => { const a = grp(body, s * 0.72, 1.3, 0); P(a, G.rock(0.22), C2, 0, -0.2, 0); P(a, G.rock(0.3), C, 0, -0.62, 0.05, { s: [1.1, 1, 1] }); return a; });
    P(body, G.sph(0.12, 10, 8), T('#f7fbff'), 0.35, 1.55, 0.2, { s: [1.6, 0.5, 1.2] }); // snow on shoulder
    return { root, pose: (kind, p) => {
      const ph = p * Math.PI * 2; root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); body.position.y = 0; body.rotation.set(0, 0, 0); arms.forEach(a => a.rotation.set(0, 0, 0)); legs.forEach(l => l.rotation.set(0, 0, 0));
      if (kind === 'walk') { const s = Math.sin(ph); legs[0].rotation.x = s * 0.45; legs[1].rotation.x = -s * 0.45; arms[0].rotation.x = -s * 0.5; arms[1].rotation.x = s * 0.5; body.position.y = Math.abs(Math.cos(ph)) * 0.06; body.rotation.z = s * 0.08; }
      else if (kind === 'attack') { const w = p < 0.45 ? ease(p / 0.45) : 0, h = p >= 0.45 ? Math.max(0, 1 - (p - 0.45) / 0.5) : 0; arms.forEach(a => (a.rotation.x = -2.8 * w + (p >= 0.45 ? -2.8 + 3.6 * ease(Math.min(1, (p - 0.45) / 0.15)) : 0) * (p >= 0.45 ? 1 : 0))); body.rotation.x = -0.2 * w + 0.35 * h; }
      else if (kind === 'die') { const e = ease(Math.min(1, p * 1.2)); root.rotation.x = -Math.PI / 2 * e; root.position.y = 0.25 * e; arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * 1.3 * e)); }
    } };
  },
  wolf: () => quad({ coat: '#d9ecff', belly: '#ffffff', snout: '#ffffff', nose: '#2a2230', legs: '#c4dcf3', tail: '#d9ecff', face: { brows: 1, angry: 1, iris: '#3aa0ff', sclera: '#fffbe0', browColor: '#5a7aa0' },
    extra: q => {
      for (const s of [-1, 1]) P(q.head, G.cone(0.1, 0.26), T('#c4dcf3'), s * 0.17, 0.3, -0.05, { r: [0, 0, -s * 0.25] });
      P(q.head, G.box(0.18, 0.05, 0.06, 0.02), T('#ffffff'), 0, -0.2, 0.36);
      for (const s of [-1, 1]) P(q.head, G.cone(0.025, 0.08, 6), T('#ffffff'), s * 0.06, -0.24, 0.4, { r: [Math.PI, 0, 0] });
      for (let i = 0; i < 5; i++) P(q.body, G.cone(0.06, 0.16, 6), T('#a8cff5'), 0, 0.3, 0.3 - i * 0.15, { r: [-0.4, 0, 0] });
      q.tail.children[0].scale.set(1.5, 1.3, 1.5);
    } }),
  imps: () => biped({ body: '#d6263a', skin: '#ff4d5e', arms: '#ff4d5e', hands: '#ff4d5e', legs: '#b81d2f', boots: '#2a1a1f', headR: 0.52, k: 0.85, twoHand: 0,
    face: { brows: 1, angry: 1, mouth: 'teeth', iris: '#ffd23f', sclera: '#fff6c4', browColor: '#5a0a14' },
    extra: q => {
      const { head, hr, body, arms, k } = q;
      for (const s of [-1, 1]) { const h = P(head, G.cone(hr * 0.16, hr * 0.6), T('#2a1a1f'), s * hr * 0.5, hr * 0.85, 0, { r: [0, 0, -s * 0.4] }); void h; }
      for (const s of [-1, 1]) { const w = grp(body, s * 0.25 * k, 1.05 * k, -0.25 * k); w.rotation.set(0.3, s * -0.6, s * 0.5); P(w, G.cone(0.22 * k, 0.45 * k, 3), T('#7a1020'), s * 0.15 * k, 0.1 * k, 0, { r: [0, 0, -s * 1.2], s: [1, 1, 0.2] }); }
      const tail = grp(body, 0, 0.7 * k, -0.3 * k); tail.rotation.x = -0.8; P(tail, G.cyl(0.025, 0.035, 0.5 * k, 8), T('#d6263a'), 0, -0.22 * k, 0); P(tail, G.cone(0.08 * k, 0.16 * k, 3), T('#2a1a1f'), 0, -0.5 * k, 0, { r: [Math.PI, 0, 0] });
      pitchfork(arms[1], k);
    } }),
  bat: () => {
    const root = new THREE.Group(), body = grp(root, 0, 0.9, 0);
    P(body, G.sph(0.32), T('#5b3b8c'), 0, 0, 0, { s: [1, 1.1, 0.9] });
    const head = grp(body, 0, 0.36, 0.05); P(head, G.sph(0.3), T('#6d4aa3'));
    face(head, 0.3, { brows: 1, angry: 1, mouth: 'teeth', iris: '#ff3b3b', sclera: '#fff6c4', browColor: '#2a1440' });
    for (const s of [-1, 1]) P(head, G.cone(0.1, 0.3), T('#6d4aa3'), s * 0.18, 0.3, 0, { r: [0, 0, -s * 0.3] });
    const wings = [-1, 1].map(s => {
      const w = grp(body, s * 0.25, 0.1, -0.05);
      const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(0.9, 0.25); shape.lineTo(0.75, -0.05); shape.lineTo(0.55, 0.05); shape.lineTo(0.4, -0.15); shape.lineTo(0.2, -0.02); shape.lineTo(0, -0.2);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false });
      P(w, geo, T('#3d2463', { side: THREE.DoubleSide }), 0, 0, 0, { s: [s, 1, 1] });
      return w;
    });
    const bomb = grp(body, 0, -0.45, 0.05); P(bomb, G.sph(0.2), T('#22222c')); P(bomb, G.cyl(0.02, 0.02, 0.12, 6), T('#c9a46a'), 0, 0.22, 0); P(bomb, G.sph(0.05), GLOW('#ffcf3f'), 0, 0.3, 0);
    for (const s of [-1, 1]) P(body, G.cyl(0.02, 0.02, 0.3, 6), T('#3d2463'), s * 0.1, -0.3, 0.05, { r: [0, 0, s * 0.3] });
    return { root, pose: (kind, p) => {
      const ph = p * Math.PI * 2; root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); body.position.set(0, 0.9, 0); body.rotation.set(0, 0, 0); bomb.visible = true;
      const flap = Math.sin(ph * (kind === 'walk' ? 2 : 1));
      wings[0].rotation.set(0, 0, 0.5 + flap * 0.7); wings[1].rotation.set(0, 0, -0.5 - flap * 0.7);
      if (kind === 'walk') body.position.y = 0.9 + Math.sin(ph * 2 + 1) * 0.08;
      else if (kind === 'attack') { const w = p < 0.5 ? ease(p / 0.5) : 1; body.rotation.x = 0.4 * w; body.position.y = 0.9 - 0.25 * w; bomb.visible = p < 0.55; }
      else if (kind === 'die') { const e = ease(Math.min(1, p * 1.2)); body.position.y = 0.9 - 0.6 * e; root.rotation.z = 1.4 * e; wings[0].rotation.z = 0.2; wings[1].rotation.z = -0.2; }
    } };
  },
};
export const TROOP_IDS = Object.keys(B);
const HEIGHT = { nutcracker: 1.9, elfarchers: 1.75, snowgiant: 2.1, reindeer: 1.85, cookiegang: 1.4, penguin: 1.3, troll: 2.0, goblins: 1.6, golem: 2.1, wolf: 1.7, imps: 1.45, bat: 1.45 };

// build a troop scaled to its standard height, feet on the ground, centered
export function buildTroop(id) {
  const t = B[id](); t.pose('walk', 0);
  const holder = new THREE.Group(); holder.add(t.root);
  t.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(t.root), h = box.max.y - box.min.y, w = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
  const s = Math.min(HEIGHT[id] / h, 2.3 / w); holder.scale.setScalar(s);
  holder.userData.offset = new THREE.Vector3(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  t.root.position.add(holder.userData.offset);
  const base = t.root.position.clone();
  const pose = (kind, p) => { t.pose(kind, p); t.root.position.add(base); };
  pose('walk', 0);
  return { obj: holder, pose };
}

export function makeLights(scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9d6ee', 1.9));
  const key = new THREE.DirectionalLight('#fff4e4', 2.4); key.position.set(3, 7, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#d8e6ff', 0.9); rim.position.set(-4, 3, -5); scene.add(rim);
}

export async function bakeTroops(out, onTroop) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(FR, FR); renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); makeLights(scene);
  const V = 1.25, cam = new THREE.OrthographicCamera(-V, V, V, -V, 0.1, 50), pitch = 0.62;
  cam.position.set(0, Math.sin(pitch) * 10, Math.cos(pitch) * 10); cam.lookAt(0, 0, 0);
  const off = (FEET - 0.5) * 2 * V; cam.top = V + off; cam.bottom = -V + off; cam.updateProjectionMatrix();
  for (const id of TROOP_IDS) {
    const { obj, pose } = buildTroop(id), turn = new THREE.Group(); turn.add(obj); scene.add(turn);
    const res = {};
    for (const kind of ['walk', 'attack', 'die']) {
      const n = COUNTS[kind]; res[kind] = [];
      for (let d = 0; d < DIRS; d++) {
        turn.rotation.y = [0, Math.PI / 2, Math.PI, -Math.PI / 2][d];
        const strip = document.createElement('canvas'); strip.width = FR * n; strip.height = FR; const sc = strip.getContext('2d');
        for (let f = 0; f < n; f++) { pose(kind, kind === 'die' ? f / (n - 1) : f / n); renderer.render(scene, cam); sc.drawImage(renderer.domElement, f * FR, 0); }
        res[kind].push(strip);
      }
    }
    turn.rotation.y = 0.35; pose('walk', 0); renderer.render(scene, cam);
    const portrait = document.createElement('canvas'); portrait.width = portrait.height = FR; portrait.getContext('2d').drawImage(renderer.domElement, 0, 0); res.portrait = portrait;
    out[id] = res; onTroop?.(id, res);
    scene.remove(turn);
    await new Promise(r => requestAnimationFrame(r));
  }
  renderer.dispose();
}

// ---------- buildings (also built in code) ----------
const TEAMC = { blue: { main: '#3b8cff', dark: '#1d4fb0', wall: '#c98a52', wall2: '#a86a38', glow: '#ffd666' }, red: { main: '#ff4d5e', dark: '#a3192b', wall: '#6b6388', wall2: '#4f4868', glow: '#d58cff' } };
function princessTower(side) {
  const C = TEAMC[side], g = new THREE.Group(), stone = T('#c9d3e6'), stone2 = T('#a9b5cc');
  P(g, G.cyl(0.84, 0.95, 1.5, 28), stone, 0, 0.75, 0);
  for (const y of [0.35, 0.75]) P(g, G.tor(0.9 - y * 0.06, 0.035), stone2, 0, y, 0, { r: [Math.PI / 2, 0, 0], outline: false });
  P(g, G.cyl(0.93, 0.93, 0.2, 28), T(C.main), 0, 1.18, 0);
  P(g, G.cyl(1.05, 0.95, 0.24, 28), stone, 0, 1.4, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; const m = P(g, G.box(0.3, 0.32, 0.24, 0.05), stone, Math.cos(a) * 0.93, 1.66, Math.sin(a) * 0.93, { r: [0, -a, 0] }); P(m, G.box(0.32, 0.08, 0.27, 0.04), T('#ffffff'), 0, 0.18, 0, { outline: false }); }
  P(g, G.box(0.42, 0.62, 0.2, 0.08), T('#7a4a26'), 0, 0.33, 0.86);
  P(g, G.sph(0.05), T('#f5c542'), 0.1, 0.32, 0.97, { outline: false });
  for (const a of [0.9, 2.3]) P(g, G.box(0.18, 0.26, 0.08, 0.04), GLOW(C.glow), Math.cos(a) * 0.9, 0.85, Math.sin(a) * 0.9, { r: [0, -a + Math.PI / 2, 0], outline: true });
  const pole = grp(g, 0.62, 1.55, -0.45); P(pole, G.cyl(0.03, 0.03, 1.2, 8), T('#6b4a2a'), 0, 0.6, 0);
  P(pole, G.box(0.55, 0.34, 0.03, 0.02), T(C.main), 0.29, 1.02, 0); P(pole, G.sph(0.06), T('#f5c542'), 0, 1.22, 0);
  for (let i = 0; i < 6; i++) { const a = i * 1.1; P(g, G.sph(0.22, 14, 10), T('#ffffff'), Math.cos(a) * 0.95, 0.05, Math.sin(a) * 0.95, { s: [1.4, 0.5, 1.1], outline: false }); }
  return g;
}
function kingHouse(side) {
  const C = TEAMC[side], g = new THREE.Group();
  P(g, G.box(2.9, 0.16, 1.4, 0.05), T('#aab4c8'), 0, 0.08, 0);
  const tri = new THREE.Shape(); tri.moveTo(-0.68, 0); tri.lineTo(0, 0.6); tri.lineTo(0.68, 0); tri.lineTo(-0.68, 0);
  const roofGeo = new THREE.ExtrudeGeometry(tri, { depth: 1.4, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  const snowTri = new THREE.Shape(); snowTri.moveTo(-0.3, 0.36); snowTri.lineTo(0, 0.64); snowTri.lineTo(0.3, 0.36); snowTri.lineTo(-0.3, 0.36);
  const snowGeo = new THREE.ExtrudeGeometry(snowTri, { depth: 1.46, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 2 });
  for (const s of [-1, 1]) {
    const h = grp(g, s * 0.7, 0.16, 0);
    P(h, G.box(1.25, 0.95, 1.1, 0.05), T(C.wall), 0, 0.48, 0);
    for (let k = 1; k < 4; k++) P(h, G.box(1.26, 0.03, 1.11, 0.01), T(C.wall2), 0, k * 0.24, 0, { outline: false });
    P(h, roofGeo, T(C.main), -0.7, 0.92, 0, { r: [0, Math.PI / 2, 0] });
    P(h, snowGeo, T('#ffffff'), -0.73, 0.93, 0, { r: [0, Math.PI / 2, 0] });
    P(h, G.box(0.3, 0.5, 0.06, 0.06), T(side === 'blue' ? '#5a3216' : '#1d1529'), s * -0.2, 0.25, 0.56);
    P(h, G.box(0.3, 0.28, 0.06, 0.04), GLOW(C.glow), s * 0.28, 0.55, 0.56, { outline: true });
    const ch = P(h, G.box(0.2, 0.5, 0.2, 0.03), T(side === 'blue' ? '#8d4a2c' : '#4b435f'), s * 0.32, 1.3, -0.1);
    P(ch, G.box(0.24, 0.07, 0.24, 0.03), T('#ffffff'), 0, 0.27, 0, { outline: false });
  }
  P(g, G.tor(0.16, 0.05), T('#f5c542'), 0, 0.85, 0.62); // crown ring between the houses
  for (let i = 0; i < 3; i++) P(g, G.cone(0.05, 0.14, 6), T('#f5c542'), -0.1 + i * 0.1, 1.02, 0.62);
  return g;
}
function cannonModel(candy) {
  const g = new THREE.Group(), base = grp(g), carriage = grp(g, 0, 0.18, 0), barrel = grp(carriage, 0, 0.3, 0);
  P(base, G.cyl(0.5, 0.56, 0.18, 24), T(candy ? '#f3dcb5' : '#4a4458'), 0, 0.09, 0);
  if (candy) for (let i = 0; i < 6; i++) P(base, G.sph(0.06), T(['#e5243b', '#2fbf55', '#3b8cff'][i % 3]), Math.cos(i) * 0.4, 0.19, Math.sin(i) * 0.4, { outline: false });
  for (const z of [-0.3, 0.3]) P(carriage, G.cyl(0.2, 0.2, 0.08, 16), T(candy ? '#e5243b' : '#2b2b36'), -0.05, 0.2, z, { r: [Math.PI / 2, 0, 0] });
  P(carriage, G.box(0.45, 0.16, 0.5, 0.04), T(candy ? '#ffffff' : '#3a3442'), -0.05, 0.18, 0);
  P(barrel, G.cyl(0.15, 0.2, 0.85, 20), T(candy ? '#ffffff' : '#2b2b36'), 0.32, 0, 0, { r: [0, 0, Math.PI / 2] });
  P(barrel, G.sph(0.21), T(candy ? '#ffffff' : '#2b2b36'), -0.08, 0, 0);
  if (candy) for (let i = 0; i < 4; i++) P(barrel, G.tor(0.17 - i * 0.008, 0.035), T('#e5243b'), 0.05 + i * 0.18, 0, 0, { r: [0, Math.PI / 2, 0], outline: false });
  P(barrel, G.tor(0.15, 0.045), candy ? T('#ff7ab8') : GLOW('#ff8a1f'), 0.75, 0, 0, { r: [0, Math.PI / 2, 0], outline: !candy || undefined });
  return { g, carriage, barrel };
}


// ---------- scenery props ----------
function pine(o = {}) {
  const g = new THREE.Group(), h = o.h || 2.2, n = o.layers || 4, wide = o.wide || 0.9;
  P(g, G.cyl(0.12, 0.16, 0.45, 10), T('#7a4a26'), 0, 0.22, 0);
  const green = T(o.green || '#2f8a4e'), green2 = T(o.green2 || '#3fa45f'), snow = T('#ffffff');
  for (let i = 0; i < n; i++) {
    const k = i / n, r = wide * (1 - k * 0.72), lh = h / n * 1.25, y = 0.35 + k * h * 0.92;
    P(g, G.cone(r, lh, 14), i % 2 ? green2 : green, 0, y + lh / 2, 0, { r: [0, i * 0.4, 0] });
    if (o.snow !== false) P(g, G.cone(r * 0.62, lh * 0.5, 14), snow, 0, y + lh * 0.78, 0, { r: [0, i * 0.4, 0], outline: false });
  }
  const top = 0.35 + h * 0.92 + h / n * 0.9;
  if (o.xmas) {
    const cols = ['#ff4d5e', '#ffd34d', '#3b8cff', '#d58cff', '#ff9f3a'];
    for (let i = 0; i < 14; i++) { const k = (i % 7) / 7, a = i * 2.3, r = wide * (1 - k * 0.72) * 0.78, y = 0.5 + k * h * 0.92; P(g, G.sph(0.08, 10, 8), GLOW(cols[i % 5]), Math.cos(a) * r, y, Math.sin(a) * r, { outline: false }); }
    const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 0.09 : 0.22; i ? st.lineTo(Math.cos(a) * rr, -Math.sin(a) * rr) : st.moveTo(Math.cos(a) * rr, -Math.sin(a) * rr); }
    P(g, new THREE.ExtrudeGeometry(st, { depth: 0.06, bevelEnabled: false }), GLOW('#ffd34d'), 0, top + 0.05, -0.03);
  }
  P(g, G.sph(0.55, 14, 10), snow, 0, 0.04, 0, { s: [1.6 * wide, 0.28, 1.4 * wide], outline: false });
  return g;
}
function snowRock() { const g = new THREE.Group(); P(g, G.rock(0.42), T('#8d97ad'), 0, 0.28, 0, { s: [1.3, 0.85, 1] }); P(g, G.rock(0.26), T('#7a849b'), 0.45, 0.16, 0.15); P(g, G.sph(0.4, 14, 10), T('#ffffff'), 0, 0.55, 0, { s: [1.25, 0.38, 0.95], outline: false }); return g; }
function present(c1, c2) { const g = new THREE.Group(); P(g, G.box(0.55, 0.45, 0.55, 0.04), T(c1), 0, 0.23, 0); P(g, G.box(0.12, 0.47, 0.57, 0.02), T(c2), 0, 0.23, 0, { outline: false }); P(g, G.box(0.57, 0.47, 0.12, 0.02), T(c2), 0, 0.23, 0, { outline: false }); for (const s of [-1, 1]) P(g, G.tor(0.09, 0.035), T(c2), s * 0.08, 0.52, 0, { r: [0, Math.PI / 2, s * 0.5] }); return g; }
function candyCane() {
  const g = new THREE.Group(), red = T('#e5243b'), wht = T('#ffffff');
  for (let i = 0; i < 7; i++) P(g, G.cyl(0.07, 0.07, 0.2, 10), i % 2 ? red : wht, 0, 0.1 + i * 0.2, 0);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 10, 18, Math.PI), red); arc.position.set(0.2, 1.42, 0); g.add(arc);
  const end = P(g, G.cyl(0.07, 0.07, 0.18, 10), wht, 0.4, 1.33, 0);
  return g;
}
function lamp() { const g = new THREE.Group(); P(g, G.cyl(0.05, 0.07, 1.4, 8), T('#2b2b36'), 0, 0.7, 0); P(g, G.box(0.26, 0.3, 0.26, 0.04), GLOW('#ffd666'), 0, 1.5, 0); P(g, G.cone(0.22, 0.18, 4), T('#2b2b36'), 0, 1.74, 0, { r: [0, Math.PI / 4, 0] }); P(g, G.sph(0.12), T('#ffffff'), 0, 1.84, 0, { s: [1.3, 0.5, 1.3], outline: false }); P(g, G.cyl(0.18, 0.2, 0.08, 10), T('#2b2b36'), 0, 0.04, 0); return g; }
function miniSnowman() { const g = new THREE.Group(), w = T('#ffffff'); P(g, G.sph(0.34), w, 0, 0.3, 0); P(g, G.sph(0.24), w, 0, 0.78, 0); P(g, G.cone(0.05, 0.22, 8), T('#ff8a1f'), 0, 0.8, 0.28, { r: [Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) P(g, G.sph(0.035), T('#1b1b25'), s * 0.08, 0.86, 0.21, { outline: false }); P(g, G.cyl(0.2, 0.2, 0.06, 14), T('#1b1b25'), 0, 0.99, 0); P(g, G.cyl(0.13, 0.13, 0.26, 14), T('#1b1b25'), 0, 1.13, 0); P(g, G.tor(0.2, 0.05), T('#e5243b'), 0, 0.58, 0, { r: [Math.PI / 2, 0, 0] }); return g; }
export const PROP_LIST = [
  ['pine1', () => pine({ h: 2.3, layers: 4 })], ['pine2', () => pine({ h: 2.8, layers: 5, wide: 0.8, green: '#25784a', green2: '#33935a' })],
  ['pine3', () => pine({ h: 1.7, layers: 3, wide: 0.95, green: '#3a9a5a', green2: '#4bb36b' })], ['xmas', () => pine({ h: 2.4, layers: 4, xmas: true, snow: false, green: '#2a8a4a', green2: '#36a055' })],
  ['rock', snowRock], ['giftR', () => present('#e5243b', '#ffd34d')], ['giftB', () => present('#3b8cff', '#ffffff')], ['giftG', () => present('#2fbf55', '#e5243b')],
  ['cane', candyCane], ['lamp', lamp], ['snowman', miniSnowman],
];

export const AIMS = 16;
export async function bakeBuildings(out) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); makeLights(scene);
  const pitch = 0.62;
  const shot = (obj, V, feet, px, marks = []) => {
    renderer.setSize(px, px);
    const cam = new THREE.OrthographicCamera(-V, V, V, -V, 0.1, 50); cam.position.set(0, Math.sin(pitch) * 10, Math.cos(pitch) * 10); cam.lookAt(0, 0, 0);
    const off = (feet - 0.5) * 2 * V; cam.top = V + off; cam.bottom = -V + off; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    scene.add(obj); renderer.render(scene, cam); scene.remove(obj);
    const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(renderer.domElement, 0, 0);
    c.marks = marks.map(v => { const p = new THREE.Vector3(...v).project(cam); return [(p.x + 1) / 2, (1 - p.y) / 2]; });
    return c;
  };
  for (const side of ['blue', 'red']) {
    out['princess_' + side] = shot(princessTower(side), 1.45, 0.8, 220, [[0, 1.75, 0]]);
    out['king_' + side] = shot(kingHouse(side), 1.75, 0.76, 300, [[-0.7, 1.7, 0.1], [0.7, 1.7, 0.1]]);
    await new Promise(r => requestAnimationFrame(r));
  }
  for (const kind of ['candy', 'coal']) {
    const m = cannonModel(kind === 'candy'), frames = [];
    for (let i = 0; i < AIMS; i++) {
      const a = i / AIMS * Math.PI * 2; m.carriage.rotation.y = -a;
      m.barrel.position.x = 0; const idle = shot(m.g, 0.95, 0.74, 140);
      m.barrel.position.x = -0.14; const fire = shot(m.g, 0.95, 0.74, 140);
      frames.push([idle, fire]);
    }
    out['cannon_' + kind] = frames;
    await new Promise(r => requestAnimationFrame(r));
  }
  out.props = {};
  for (const [k, f] of PROP_LIST) { out.props[k] = shot(f(), 1.7, 0.9, 200); }
  renderer.dispose();
}
