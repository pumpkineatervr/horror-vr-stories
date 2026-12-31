// The places of The Masque of the Red Death: a plague road, a walled abbey, and
// the seven coloured chambers. You pass through the suite empty, then crowded
// with maskers, then a third time behind the figure that came uninvited.
import * as THREE from 'three';
import { Kit, rng, lathe, canvasTex } from '../kit.js';
import { mergeGeometries } from '../../vendor/three/utils/BufferGeometryUtils.js';
import { sky, trees, mist } from './war-in-heaven.js';

const PI = Math.PI, HW = 4.4, SPRING = 3.3, RISE = 2.6, GOLD = '#d9a03a';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const now = () => performance.now() / 1000;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- shapes ------------------------------------------------------------------
// A pointed (Gothic) opening, h to the tip.
function lancet(w, h, x = 0, C = THREE.Shape) { const p = new C(), r = w / 2, sp = h - w * 0.866; p.moveTo(x - r, 0); p.lineTo(x + r, 0); p.lineTo(x + r, sp); p.absarc(x - r, sp, w, 0, PI / 3, false); p.absarc(x + r, sp, w, 2 * PI / 3, PI, false); p.closePath(); return p; }
const vaultAt = (u) => [-HW + 2 * HW * u, SPRING + RISE * (0.72 * (1 - (1 - Math.min(u, 1 - u) * 2) ** 2) + 0.28 * Math.min(u, 1 - u) * 2)];
function vault(k, z0, z1, m, c) { const p = [], n = 16; for (let i = 0; i < n; i++) { const [a, b] = vaultAt(i / n), [d, e] = vaultAt((i + 1) / n); p.push(a, b, z0, a, b, z1, d, e, z0, d, e, z0, a, b, z1, d, e, z1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); k.put(m, g, { c }); }
function rib(k, z, m, c, r = 0.09) { const pts = []; for (let i = 0; i <= 16; i++) { const [x, y] = vaultAt(i / 16); pts.push(V(x * 0.99, y - 0.04, z)); } k.put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 6), { c }); }
// Cloth hanging in folds against a wall; local +z faces the room.
function drape(k, x, z, w, h, ry, c, y = 0) { const n = Math.max(2, Math.round(w / 0.34)), g = new THREE.PlaneGeometry(w, h, n * 6, 3), p = g.attributes.position, off = k.r() * 6; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / w * n * 2 * PI + off, d = 0.5 - p.getY(i) / h; p.setZ(i, 0.12 + (Math.sin(a) * 0.075 + Math.sin(a * 0.37) * 0.04) * (0.55 + d * 0.7)); } g.computeVertexNormals(); k.put('cloth', g, { x, y: y + h / 2, z, ry, c }); }
function limb(k, m, a, b, r1, r2, c) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r1, d.length(), 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const q = a.clone().add(b).multiplyScalar(0.5); k.put(m, g, { x: q.x, y: q.y, z: q.z, c }); }
// Flat see-through pieces (glass, light on the floor, beams, shadows) gathered by
// look and drawn together, because a headset pays for every separate one twice.
function gather(k, key, look, geo, x, y, z, ry = 0) { const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z).premultiply(k.base)); const all = (k.flat ||= new Map()); if (!all.has(key)) all.set(key, [look, []]); all.get(key)[1].push(g); }
function flush(k) { for (const [look, list] of k.flat?.values() || []) { const m = k.mesh(mergeGeometries(list), look()); list.forEach((g) => g.dispose()); if (m.material.blending === THREE.AdditiveBlending) m.renderOrder = 3; } k.flat = null; }
const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), film = (map, color, opacity, add) => () => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2 });
const fade = (key, draw) => canvasTex('masque-' + key, 64, 128, draw);
const blot = () => fade('blot', (g) => { g.scale(1, 2); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.45, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const shaft = () => fade('shaft', (g) => { const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, 'rgba(255,255,255,.55)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 128); g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, 0, 64, 0); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.5, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, 64, 128); });
const shade = (k, x, z, w, d = w, ry = 0) => gather(k, 'shade', film(blot(), '#fff', 0.8), flat(w * 1.5, d * 1.5), x, 0.028, z, ry);

// A group that can move on its own, built with the same tools and cleared with its room.
function part(k, x, z, ry, fn) { const s = new Kit(k.r); fn(s); flush(s); s.finish(); s.group.position.set(x, 0, z); s.group.rotation.y = ry; k.group.add(s.group); k.own.push(s); for (const l of s.lights) { l.p.applyMatrix4(s.group.updateMatrix() || s.group.matrix); k.lights.push(l); } k.anims.push(...s.anims); return s.group; }
// Detailed models close by, and the simple shape in their place farther off.
function nearFar(k, close, far, d = 13) { const lod = new THREE.LOD(), a = new THREE.Group(); for (const m of close) { const g = m.parent; g.removeFromParent(); a.add(g); } lod.addLevel(a, 0); let b = new THREE.Object3D(); if (far) { const s = new Kit(k.r); s.base.copy(k.base); far(s); flush(s); s.finish(); k.own.push(s); b = s.group; } lod.addLevel(b, d, 0.05); k.group.add(lod); }
function guest(k, name, at, simple) { const m = k.model(name, at), look = (q) => masker(q, { ...at, ...simple }); if (m) { shade(k, at.x, at.z, 1.1); nearFar(k, [m], look); } else look(k); }
// Runs fn before each drawing of a group. Frames are not tied to the walk's own clock.
function live(group, fn) { let hook, last = 0; group.traverse((c) => { if (c.isMesh) hook ||= c; }); hook.frustumCulled = false; hook.onBeforeRender = (r, sc, cam) => { const t = now(), dt = Math.min(0.1, t - last); if (dt < 0.004) return; last = t; fn(t, dt, cam); }; }

// ---- glass, hue and fire -------------------------------------------------------
// Tracery and leaded panes, lit from the corridor behind by a brazier on a tripod.
const pane = (key, hot, mid, deep) => canvasTex('gothic-' + key, 256, 640, (g, w, h) => {
  const r = rng(11); g.fillStyle = deep; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) { g.fillStyle = r() < 0.55 ? mid : r() < 0.6 ? deep : hot; g.globalAlpha = r.r(0.35, 0.9); const o = y % 2 ? 22 : 0, X = x * 44 - o, Y = y * 40; g.beginPath(); g.moveTo(X + 22, Y - 20); g.lineTo(X + 44, Y + 20); g.lineTo(X + 22, Y + 60); g.lineTo(X, Y + 20); g.fill(); }
  g.globalAlpha = 1; const f = g.createRadialGradient(w / 2, 400, 8, w / 2, 400, 330); f.addColorStop(0, 'rgba(255,240,205,.95)'); f.addColorStop(0.12, hot); f.addColorStop(0.5, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#08070a'; g.lineWidth = 3.5; for (let i = -16; i < 16; i++) { g.beginPath(); g.moveTo(i * 44 + 22, -20); g.lineTo(i * 44 + 22 + 352, 620); g.stroke(); g.beginPath(); g.moveTo(i * 44 + 22 + 352, -20); g.lineTo(i * 44 + 22, 620); g.stroke(); }
  // The brazier and its three legs, seen through the glass.
  g.fillStyle = g.strokeStyle = 'rgba(8,5,6,.82)'; g.beginPath(); g.moveTo(84, 436); g.quadraticCurveTo(128, 486, 172, 436); g.fill(); g.lineWidth = 7; for (const x of [70, 128, 186]) { g.beginPath(); g.moveTo(128 + (x - 128) * 0.5, 446); g.lineTo(x, 640); g.stroke(); }
});
const HUES = {
  blue: { wall: '#2447b0', cloth: '#1a3a98', floor: '#26386e', vault: '#22357c', light: '#4f86ff', glass: ['#8fb8ff', '#2f63f0', '#0b1f78'] },
  purple: { wall: '#7c1f6c', cloth: '#6e1a68', floor: '#4c2150', vault: '#571d58', light: '#dc52e0', glass: ['#f3a2f2', '#b32cc0', '#470a55'] },
  green: { wall: '#1c7a48', cloth: '#12623a', floor: '#1f4a34', vault: '#184f35', light: '#3fe58a', glass: ['#a6f7c4', '#1fae62', '#06401f'] },
  orange: { wall: '#c2601c', cloth: '#a84c12', floor: '#6b3818', vault: '#7c3f18', light: '#ff9a30', glass: ['#ffd894', '#f07c14', '#702c04'] },
  white: { wall: '#d6d3cc', cloth: '#dad6cf', floor: '#aaa7a2', vault: '#bdbab6', light: '#fff1dc', glass: ['#ffffff', '#e2dccf', '#8e8a86'] },
  violet: { wall: '#7a55c4', cloth: '#6a46b4', floor: '#4a3c78', vault: '#503c92', light: '#b48aff', glass: ['#cdbdff', '#6a48ea', '#1f1066'] },
  black: { wall: '#0c0a0d', cloth: '#141015', floor: '#0f0c10', vault: '#0b090c', light: '#ff2212', glass: ['#ff7a5a', '#c80f0a', '#4a0203'] },
};
function window_(k, s, z, name, on = true) {
  const H = HUES[name], w = 1.35, h = 3.5, y = 0.75, ry = -s * PI / 2, g = new THREE.ShapeGeometry(lancet(w, h), 14), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
  gather(k, 'glass' + name + on, () => new THREE.MeshBasicMaterial({ map: pane(name, ...H.glass), color: on ? '#ffffff' : '#1c1416', toneMapped: false }), g, s * (HW - 0.03), y, z, ry);
  const f = lancet(w + 0.44, h + 0.34), c = name === 'white' ? '#efeae0' : name === 'black' ? '#1b171c' : GOLD, m = name === 'white' ? 'blocks' : 'metal'; f.holes.push(lancet(w, h, 0, THREE.Path)); k.slab(m, f, 0.3, { x: s * (HW - 0.08), y, z, ry, c });
  k.box(m, 0.14, h - 0.5, 0.07, s * (HW - 0.07), y + (h - 0.5) / 2, z, { c }); k.box(m, 0.42, 0.14, w + 0.6, s * (HW - 0.14), y - 0.06, z, { c });
  if (!on) return;
  gather(k, 'spill' + name, film(pane(name, ...H.glass), '#fff', 0.32, true), flat(1.5, 4.4), s * (HW - 2.4), 0.03, z, s * PI / 2);
  for (const a of [0, 0.5]) gather(k, 'beam' + name, film(shaft(), H.light, 0.2, true), new THREE.PlaneGeometry(1.2, 4.6).translate(0, -2.3, 0).rotateX(-0.95), s * (HW - 0.1), y + 2.9, z + a * 0.3, ry + a); k.anims.push([k.glow(s * (HW - 0.3), y + 1.25, z, H.light, 3, 0.42), 'flicker']); k.light(s * (HW - 1.1), 2, z, H.light, name === 'white' ? 9 : 13, 9.5, 0.12);
}
// One window of plain tinted glass, with the corridor and its brazier really behind it.
const leads = (c) => canvasTex('leads' + c, 256, 512, (g, w, h) => { g.globalAlpha = 0.34; g.fillStyle = c; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.strokeStyle = '#08070a'; g.lineWidth = 4; for (let i = -10; i < 14; i++) for (const q of [-1, 1]) { g.beginPath(); g.moveTo(i * 52, q > 0 ? 0 : h); g.lineTo(i * 52 + 290, q > 0 ? h : 0); g.stroke(); } });
function corridor(k, s, z, name) {
  const H = HUES[name], w = 1.5, h = 2.6, y = 0.45, ry = -s * PI / 2, black = name === 'black', wall = black ? 'cloth' : 'damask', c = black ? '#1b171c' : GOLD, W = 2.2, top = SPRING - y;
  const f = new THREE.Shape(); f.moveTo(-W / 2, -0.03); f.lineTo(W / 2, -0.03); f.lineTo(W / 2, top); f.lineTo(-W / 2, top); f.closePath(); f.holes.push(lancet(w, h, 0, THREE.Path)); k.slab(wall, f, 0.2, { x: s * (HW + 0.1), y, z, ry, c: H.wall }); k.box(wall, 0.2, y, W, s * (HW + 0.1), y / 2, z, { c: H.wall });
  const r = lancet(w + 0.4, h + 0.3); r.holes.push(lancet(w, h, 0, THREE.Path)); k.slab('metal', r, 0.34, { x: s * (HW - 0.04), y: y - 0.03, z, ry, c }); k.box('metal', 0.42, 0.14, w + 0.6, s * (HW - 0.12), y - 0.06, z, { c });
  const g = new THREE.ShapeGeometry(lancet(w, h), 14), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h); gather(k, 'leads' + name, () => new THREE.MeshBasicMaterial({ map: leads(H.light), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), g, s * (HW + 0.02), y, z, ry);
  k.box('flags', 2.4, 0.1, 4.6, s * (HW + 1.4), -0.05, z, { c: '#6a5a50' }); k.box('blocks', 0.2, 4, 4.6, s * (HW + 2.5), 2, z, { c: '#8a7466' }); k.box('blocks', 2.4, 0.2, 4.6, s * (HW + 1.4), 3.7, z, { c: '#4a3e38' }); for (const q of [-1, 1]) k.box('blocks', 2.4, 4, 0.2, s * (HW + 1.4), 2, z + q * 2.3, { c: '#6a5a50' });
  const x = s * (HW + 1.15); if (!k.model('masque-brazier', { x, z, ry })) { k.put('metal', lathe([[0, 0.75], [0.3, 0.85], [0.42, 1.08], [0.38, 1.08], [0, 0.95]], 18), { x, z, c: '#2a2422' }); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; limb(k, 'metal', V(x + Math.cos(a) * 0.42, 0, z + Math.sin(a) * 0.42), V(x + Math.cos(a) * 0.26, 0.9, z + Math.sin(a) * 0.26), 0.03, 0.03, '#2a2422'); } }
  for (let i = 0; i < 6; i++) { const e = k.glow(x + k.r.r(-0.16, 0.16), 1.2 + i * 0.07, z + k.r.r(-0.18, 0.18), i % 2 ? '#ffb040' : '#ff6a1c', 1, 0.75), b = 0.34 + (5 - i) * 0.07, q = k.r() * 9, y0 = e.position.y; k.anims.push([e, () => { const t = now() * 7 + q, n = 1 + Math.sin(t) * 0.16 + Math.sin(t * 2.3) * 0.12; e.scale.set(b * (2 - n), b * 2.1 * n, 1); e.position.y = y0 + (n - 1) * 0.22; }]); }
  k.glow(x, 1.4, z, '#ff7a2a', 2.6, 0.5); k.light(x, 1.9, z, '#ff9a4a', 9, 6, 0.25); gather(k, 'spill' + name, film(pane(name, ...H.glass), '#fff', 0.32, true), flat(1.5, 4.4), s * (HW - 2.4), 0.03, z, s * PI / 2); k.light(s * (HW - 1.1), 2, z, H.light, 13, 9.5, 0.2);
}
function pendantGold(k, x, z, y = 3.3) { k.cyl('metal', 0.012, 0.012, 5.6 - y, x, (5.6 + y) / 2, z, { c: GOLD, seg: 5 }); k.put('metal', lathe([[0, 0], [0.03, 0.05], [0.05, 0.12], [0.19, 0.26], [0.23, 0.4], [0.19, 0.54], [0.05, 0.66], [0.03, 0.74], [0, 0.78]], 12), { x, y: y - 0.7, z, c: GOLD }); k.put('metal', new THREE.TorusGeometry(0.34, 0.018, 6, 24), { x, y: y - 0.3, z, rx: PI / 2, c: '#f0c060' }); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.ball('metal', 0.035, x + Math.cos(a) * 0.34, y - 0.38, z + Math.sin(a) * 0.34, { c: '#f0c060', seg: 6 }); } }
function urn(k, x, z, s = 1) { k.put('metal', lathe([[0, 0], [0.2, 0], [0.2, 0.05], [0.07, 0.12], [0.06, 0.2], [0.24, 0.42], [0.27, 0.62], [0.15, 0.8], [0.13, 0.88], [0.2, 0.95], [0, 0.93]], 18), { x, z, s, c: GOLD }); for (const q of [-1, 1]) k.put('metal', new THREE.TorusGeometry(0.13, 0.02, 6, 12), { x: x + q * 0.27 * s, y: 0.66 * s, z, s, c: GOLD }); shade(k, x, z, 0.6 * s); }

// One coloured chamber between z0 and z1 (both negative, z1 further on).
function chamber(k, z0, z1, name, { dark = 1e9, bare = false, open = null } = {}) {
  const H = HUES[name], L = z0 - z1, mid = (z0 + z1) / 2, black = name === 'black', wall = black ? 'cloth' : 'damask';
  k.box(black ? 'cloth' : 'flags', HW * 2, 0.1, L, 0, -0.05, mid, { c: H.floor }); if (!black) k.box('carpet', 2.1, 0.02, L, 0, 0.012, mid, { c: H.cloth });
  vault(k, z0, z1, black ? 'cloth' : 'plaster', H.vault);
  const n = Math.max(1, Math.round(L / 5.4)), b = L / n, bay = open ? Math.max(0, Math.min(n - 1, Math.round((z0 - open.z) / b - 0.5))) : -1, gap = z0 - b * (bay + 0.5);
  for (const s of [-1, 1]) for (const [a, e] of open?.side === s ? [[z0, gap + 1.1], [gap - 1.1, z1]] : [[z0, z1]]) k.box(wall, 0.2, SPRING, a - e, s * (HW + 0.1), SPRING / 2, (a + e) / 2, { c: H.wall });
  const trim = black ? '#1d181e' : name === 'white' ? '#efeae0' : GOLD;
  for (let i = 0; i < n; i++) {
    const zc = z0 - b * (i + 0.5), wide = b > 2.4;
    for (const s of [-1, 1]) {
      if (i === bay && s === open.side) corridor(k, s, zc, name); else if (wide) window_(k, s, zc, name, -zc < dark); const w = (b - (wide ? 1.9 : 0)) / 2; if (w > 0.35) for (const q of [-1, 1]) drape(k, s * (HW - 0.02), zc + q * (b / 2 - w / 2), w, SPRING + 0.2, -s * PI / 2, H.cloth);
      if (!bare && wide && k.r() < 0.75) urn(k, s * (HW - 0.62), zc + b * 0.36, k.r.r(0.8, 1.1));
    }
    if (!wide) k.light(0, 3.5, zc, H.light, 15, 7, 0.12);
    rib(k, z0 - b * i - 0.05, black ? 'cloth' : name === 'white' ? 'plaster' : 'metal', trim, black ? 0.16 : 0.08);
    if (black) for (const q of [0.3, 0.6]) rib(k, z0 - b * (i + q), 'cloth', '#120e13', 0.2); else pendantGold(k, k.r() < 0.5 ? -2.1 : 2.1, zc + b * 0.2, k.r.r(3.4, 3.9));
  }
  for (const s of [-1, 1]) k.box(black ? 'cloth' : 'metal', 0.2, 0.12, L, s * (HW - 0.06), SPRING + 0.2, mid, { c: trim });
}
const suite = (name, o = {}) => (k, L, st) => { chamber(k, 0, -L, name, o.tripod ? { ...o, open: { side: -st[0].side, z: st[0].z - 3.5 } } : o); crowd(k, L, st, name, o.crowd || 0, o); o.extra?.(k, L, st); };
// Several chambers opening on each other through wide arches: [name, where it ends].
function enfilade(k, L, list) { let z = 0; list.forEach(([n, end], i) => { const e = -(end || L); chamber(k, z, e, n); if (i < list.length - 1) screen(k, e, n, list[i + 1][0], 4.6, 4.9); z = e; }); }
function screen(k, z, a, b, w, h) { for (const [n, d] of [[a, 0.12], [b, -0.12]]) { const H = HUES[n], s = new THREE.Shape(); s.moveTo(-6, 0); s.lineTo(6, 0); s.lineTo(6, 6.6); s.lineTo(-6, 6.6); s.closePath(); s.holes.push(lancet(w + 0.14, h + 0.12, 0, THREE.Path)); k.slab(n === 'black' ? 'cloth' : 'damask', s, 0.24, { y: -0.03, z: z + d, c: H.wall }); } const f = lancet(w + 0.3, h + 0.26); f.holes.push(lancet(w, h, 0, THREE.Path)); const dark = a === 'black' || b === 'black'; k.slab(dark ? 'cloth' : 'metal', f, 0.6, { y: -0.03, z, c: dark ? '#241d25' : GOLD }); }

// ---- the maskers -----------------------------------------------------------------
const tint = (c, hue, a) => '#' + new THREE.Color(c).lerp(new THREE.Color(hue), a).getHexString();
const GARB = ['#8a1f2a', '#c7a24a', '#2a3f7c', '#e0d6c0', '#3a6a50', '#5c2a70', '#24202a', '#b5622a'];
function masker(k, { x = 0, z = 0, ry = 0, s = 1, hue = '#888', kind = k.r.pick([0, 1, 2, 3, 4, 5, 6, 7]), gown = k.r() < 0.5, pose = 'stand', c } = {}) {
  const C = tint(c || k.r.pick(GARB), hue, 0.35), D = tint(k.r.pick(GARB), hue, 0.4), skin = tint('#e8dcc6', hue, 0.12), y = (v) => v * s; shade(k, x, z, 0.9);
  k.at(x, 0, z, ry, () => {
    k.put('flat', lathe(gown ? [[0, 0], [0.5, 0], [0.47, 0.22], [0.34, 0.65], [0.16, 1.02], [0.14, 1.08], [0.19, 1.28], [0.2, 1.38], [0.08, 1.48], [0.055, 1.6], [0, 1.6]] : [[0, 0], [0.3, 0], [0.27, 0.5], [0.2, 0.98], [0.24, 1.32], [0.21, 1.44], [0.08, 1.52], [0.055, 1.62], [0, 1.62]], 18), { s: [s, s, s * 0.84], c: C });
    k.put('metal', new THREE.TorusGeometry(gown ? 0.15 : 0.215, 0.022, 6, 18), { y: y(gown ? 1.05 : 0.98), rx: PI / 2, s: [s, s * 0.84, s], c: GOLD }); if (gown) k.put('metal', new THREE.TorusGeometry(0.485, 0.016, 6, 26), { y: y(0.13), rx: PI / 2, s: [s, s * 0.84, s], c: GOLD }); else k.put('flat', new THREE.CylinderGeometry(0.22, 0.4, 1.15, 16, 1, true, PI * 0.62, PI * 0.76), { y: y(0.86), z: -0.03, s, c: D });
    k.put('flat', new THREE.TorusGeometry(0.12, 0.05, 6, 16), { y: y(1.5), rx: PI / 2, s: [s, s, s * 0.6], c: skin });
    k.ball('flat', 0.115 * s, 0, y(1.7), 0, { c: D, s: [0.92, 1.2, 1] }); const mask = kind === 1 ? '#d8cdb2' : k.r() < 0.5 ? skin : '#e3b24c'; k.put('metal', new THREE.SphereGeometry(0.11, 14, 10), { y: y(1.7), z: 0.028 * s, s: [s * 0.86, s * 1.16, s], c: mask });
    for (const q of [-1, 1]) k.put('black', new THREE.SphereGeometry(0.024, 8, 6), { x: q * 0.04 * s, y: y(1.725), z: 0.122 * s, s: [1.35, 0.75, 0.6] }); if (kind !== 1) { k.cyl('metal', 0.006, 0.017, 0.06, 0, y(1.69), 0.137 * s, { rx: -0.3, c: mask, seg: 5 }); k.box('flat', 0.05 * s, 0.009, 0.012, 0, y(1.638), 0.118 * s, { c: '#5a1012' }); }
    const hd = [ // headdresses
      () => { for (const q of [-1, 1]) { const a = V(q * 0.07, y(1.8), 0), b = V(q * 0.2, y(1.95), 0), e = V(q * 0.17, y(2.2), 0.05); limb(k, 'metal', a, b, 0.034, 0.026, GOLD); limb(k, 'metal', b, e, 0.026, 0.004, GOLD); } },
      () => { k.cyl('flat', 0.004, 0.042, 0.34, 0, y(1.66), 0.25, { rx: PI / 2 + 0.22, c: '#d8cdb2', seg: 8 }); k.cyl('flat', 0.26, 0.26, 0.018, 0, y(1.83), 0, { c: '#15121a', seg: 20 }); k.cyl('flat', 0.1, 0.12, 0.17, 0, y(1.91), 0, { c: '#15121a' }); },
      () => { k.put('metal', new THREE.TorusGeometry(0.2, 0.014, 6, 26), { y: y(1.76), z: -0.05, c: GOLD }); for (let i = 0; i < 11; i++) { const a = -0.35 + i * (PI + 0.7) / 10; limb(k, 'metal', V(Math.cos(a) * 0.2, y(1.76) + Math.sin(a) * 0.2, -0.05), V(Math.cos(a) * (i % 2 ? 0.33 : 0.42), y(1.76) + Math.sin(a) * (i % 2 ? 0.33 : 0.42), -0.05), 0.017, 0.003, GOLD); } },
      () => { k.cyl('flat', 0.008, 0.115, 0.6, 0, y(2.05), -0.08, { rx: -0.25, c: D, seg: 12 }); k.put('metal', new THREE.TorusGeometry(0.115, 0.014, 6, 16), { y: y(1.8), z: -0.02, rx: PI / 2, c: GOLD }); },
      () => { for (const q of [-1, 1]) { const a = V(q * 0.05, y(1.82), 0), b = V(q * 0.24, y(2.06), -0.03), e = V(q * 0.26, y(2.36), 0.03); limb(k, 'flat', a, b, 0.022, 0.017, '#a88a62'); limb(k, 'flat', b, e, 0.017, 0.004, '#a88a62'); limb(k, 'flat', b, V(q * 0.4, y(2.2), 0.05), 0.014, 0.003, '#a88a62'); limb(k, 'flat', V(q * 0.15, y(1.94), 0), V(q * 0.12, y(2.16), 0.08), 0.013, 0.003, '#a88a62'); } },
      () => { for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.24, l = 0.5 - Math.abs(i - 3) * 0.05; k.put('flat', new THREE.SphereGeometry(0.05, 8, 8), { x: Math.sin(a) * l * 0.62, y: y(1.8) + Math.cos(a) * l * 0.62, z: -0.05, rz: -a, s: [0.8, l * 5.6, 0.25], c: i % 2 ? C : GOLD }); } },
      () => { k.put('metal', new THREE.TorusGeometry(0.21, 0.035, 8, 22, PI * 1.15), { y: y(2.06), rz: PI * 0.925, s: [1, 1, 0.5], c: '#f0e2b0' }); },
      () => { for (const [q, h] of [[-1, 0.12], [0, 0.28], [1, 0.12]]) { const a = V(q * 0.06, y(1.8), 0), b = V(q * 0.2, y(1.86) + h, -0.02), e = V(q * 0.33, y(1.72) + h, q ? 0.02 : 0.16); limb(k, 'flat', a, b, 0.065, 0.045, q ? C : D); limb(k, 'flat', b, e, 0.045, 0.01, q ? C : D); k.ball('metal', 0.03, e.x, e.y, e.z, { c: GOLD, seg: 8 }); } },
    ]; hd[kind]();
    const P = { stand: [[0.33, 1.12, 0.08], [0.2, 0.98, 0.3]], raise: [[0.42, 1.42, 0.08], [0.5, 1.8, 0.16]], dance: [[0.36, 1.3, 0.2], [0.26, 1.38, 0.46]], recoil: [[0.32, 1.22, 0.22], [0.16, 1.52, 0.36]], point: [[0.34, 1.36, 0.25], [0.3, 1.44, 0.62]] }[pose];
    for (const q of [-1, 1]) { const [e, h] = q < 0 && (pose === 'raise' || pose === 'point') ? [[0.33, 1.12, 0.08], [0.24, 0.96, 0.28]] : P, a = V(q * 0.2, y(1.38), 0), b = V(q * e[0], y(e[1]), e[2]), d = V(q * h[0], y(h[1]), h[2]); limb(k, 'flat', a, b, 0.062 * s, 0.05 * s, C); limb(k, 'flat', b, d, 0.052 * s, 0.075 * s, C); k.ball('flat', 0.04 * s, d.x, d.y, d.z, { c: skin, seg: 8 }); }
  });
}
// Couples turning together. The clock stops them all at once, and then they go on.
function waltz(k, x, z, hue, fine) {
  const pair = (q) => { masker(q, { z: -0.36, hue, gown: true, pose: 'dance' }); masker(q, { z: 0.36, ry: PI, hue, gown: false, pose: 'dance' }); };
  const g = part(k, x, z, k.r() * 6, (q) => { const a = fine && q.model('masque-moon', { z: -0.46 }), b = fine && q.model('masque-beaked', { z: 0.46, ry: PI }); if (a && b) { shade(q, 0, 0, 1.9); nearFar(q, [a, b], pair); } else { for (const m of [a, b]) m && m.parent.removeFromParent(); pair(q); } }); const a = g.rotation.y, dir = k.r() < 0.5 ? 1 : -1;
  k.anims.push([g, () => { if (calm.matches) return; const t = now(), c = Math.floor(t / 22), u = t - c * 22, e = Math.min(u, 16); g.rotation.y = a + dir * (c * 16 + e) * 0.85; g.position.y = u < 16 ? Math.abs(Math.sin(t * PI)) * 0.025 : 0; }]);
}
const clear = (st, x, z) => st.every((t) => !(Math.sign(x) === t.side && z - t.z > -1.3 && z - t.z < 3.4));
function crowd(k, L, st, name, n, { mode = 'revel' } = {}) {
  if (!n) return; const hue = HUES[name].light; for (let z = -1.6; z > -L + 1; z -= 1.35) for (const s of [-1, 1]) { const x = s * (mode === 'shrink' ? k.r.r(3.4, 3.8) : k.r.r(2.7, 3.7)), q = z + k.r.r(-0.35, 0.35); if (k.r() > n || !clear(st, x, q)) continue; masker(k, { x, z: q, ry: -s * PI / 2 + k.r.r(-0.7, 0.7) + (mode === 'shrink' ? s * 0.4 : 0), s: k.r.r(0.93, 1.07), hue, pose: mode === 'shrink' ? k.r.pick(['recoil', 'recoil', 'stand']) : k.r.pick(['stand', 'raise', 'stand', 'dance']) }); }
  if (mode === 'revel') for (const t of st) { waltz(k, -t.side * 2.05, t.z - 2.8, hue, true); waltz(k, t.side * 2.1, t.z - 4, hue); guest(k, t.i % 2 ? 'masque-moon' : 'masque-beaked', { x: -t.side * 1.3, z: t.z - 4.45, ry: t.side * 0.35 }, { hue, pose: 'raise' }); masker(k, { x: -t.side * 3, z: t.z - 1.9, ry: t.side * 0.7, hue, pose: 'stand' }); }
}

// ---- the figure -------------------------------------------------------------------
const linen = () => canvasTex('shroud', 512, 1024, (g, w, h) => {
  const r = rng(23), l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#a39c8e'); l.addColorStop(1, '#6b655b'); g.fillStyle = l; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(28,24,22,${r.r(0.05, 0.3)})`; g.lineWidth = r.r(1, 9); const x = r() * w; g.beginPath(); g.moveTo(x, r() * h * 0.4); g.bezierCurveTo(x + r.r(-20, 20), h * 0.4, x + r.r(-30, 30), h * 0.7, x + r.r(-40, 40), h); g.stroke(); }
  const spot = (x, y, s, a) => { g.fillStyle = `rgba(${r.r(96, 140) | 0},6,8,${a})`; g.beginPath(); g.ellipse(x, y, s, s * r.r(0.8, 1.7), 0, 0, 7); g.fill(); }; for (let i = 0; i < 46; i++) { const x = r() * w, y = r.r(0.02, 0.62) * h, s = r.r(6, 26); spot(x, y, s, 0.8); for (let j = 0; j < 7; j++) spot(x + r.r(-60, 60), y + r.r(-50, 60), r.r(1, 6), 0.85); if (r() < 0.6) { g.fillRect(x - 2, y, r.r(2, 6), r.r(40, 190)); } } for (let i = 0; i < 260; i++) spot(r() * w, r() * h, r.r(0.8, 3.4), 0.8);
});
const face = () => canvasTex('corpse', 256, 256, (g) => { const r = rng(4); g.fillStyle = '#b9b19c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${r.r(110, 160) | 0},4,6,${r.r(0.4, 0.9)})`; g.beginPath(); g.arc(r() * 256, r.r(40, 200), r() ** 3 * 7 + 0.7, 0, 7); g.fill(); } });
// Shroud, hood and mask. hollow leaves out the wearer, as the revellers found it.
function redDeath(k, { hollow = false, lean = 0, far = false } = {}) {
  // The model is heavy, so one that stands far off is left out until you come near.
  const made = !hollow && k.model('figure'); if (made) { shade(k, 0, 0, 1.2); if (!far) nearFar(k, [made]); return; }
  const g = lathe([[0.4, 0], [0.37, 0.3], [0.29, 0.9], [0.23, 1.3], [0.27, 1.62], [0.22, 1.74], [0.1, 1.84]], 64), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), f = 1 + (Math.sin(a * 11) * 0.075 + Math.sin(a * 5 + y * 1.5) * 0.06) * (1 - y / 2.1); p.setXYZ(i, x * f + lean * (y / 2) ** 2, y, z * f * 0.8); } g.computeVertexNormals();
  const cloth = () => new THREE.MeshStandardMaterial({ map: linen(), roughness: 1, side: THREE.DoubleSide, emissive: '#2a2220', emissiveIntensity: 0.5 }), L = lean * 0.9; k.mesh(g, cloth());
  const hood = new THREE.SphereGeometry(0.215, 28, 16, PI / 2 + 0.72, 2 * PI - 1.44); hood.scale(0.92, 1.22, 1.08); k.mesh(hood, cloth(), L, 1.93, -0.015); k.put('black', new THREE.SphereGeometry(0.17, 14, 10), { x: L, y: 1.93, z: -0.045, s: [0.9, 1.2, 0.8] });
  if (!hollow) {
    const m = new THREE.SphereGeometry(0.125, 26, 20), q = m.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i); if (z > 0) { const eye = Math.exp(-(((Math.abs(x) - 0.046) / 0.024) ** 2) - ((y - 0.02) / 0.026) ** 2), cheek = Math.exp(-(((Math.abs(x) - 0.066) / 0.026) ** 2) - ((y + 0.05) / 0.034) ** 2), brow = Math.exp(-(((y - 0.056) / 0.018) ** 2)); q.setXYZ(i, x * (y < -0.03 ? 0.86 : 1), y, z - eye * 0.036 - cheek * 0.022 + brow * 0.008); } } m.computeVertexNormals(); m.scale(0.86, 1.28, 0.95);
    k.mesh(m, new THREE.MeshStandardMaterial({ map: face(), roughness: 0.65, emissive: '#4a4238', emissiveIntensity: 0.55 }), L, 1.915, 0.075); for (const s of [-1, 1]) k.put('black', new THREE.SphereGeometry(0.023, 10, 8), { x: L + s * 0.04, y: 1.94, z: 0.158, s: [1.15, 0.95, 0.5] }); k.box('black', 0.055, 0.008, 0.02, L, 1.818, 0.158); k.put('black', new THREE.ConeGeometry(0.013, 0.03, 4), { x: L, y: 1.89, z: 0.188, s: [1, 1, 0.4] });
    for (const s of [-1, 1]) { const a = V(s * 0.24, 1.56, 0.02), b = V(s * 0.3, 1.2, 0.12), e = V(s * 0.07, 1.12, 0.3); const sleeve = (u, v, r1, r2) => { const d = v.clone().sub(u), c = new THREE.CylinderGeometry(r2, r1, d.length(), 12, 1, true); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const o = u.clone().add(v).multiplyScalar(0.5); k.mesh(c, cloth(), o.x, o.y, o.z); }; sleeve(a, b, 0.09, 0.075); sleeve(b, e, 0.07, 0.115); for (let i = 0; i < 4; i++) limb(k, 'flat', e, V(e.x - s * (0.05 - i * 0.012), 1.05 - i * 0.012, 0.36 + i * 0.012), 0.013, 0.006, '#c2b79c'); }
  }
  shade(k, 0, 0, 1.1);
}
// It keeps the same measured distance ahead, however fast you follow.
function procession(k, L) {
  const g = part(k, 0, -9, PI, (q) => redDeath(q, { far: true })); let z = -9; const p = V(0, 0, 0);
  live(g, (t, dt, cam) => { p.setFromMatrixPosition(cam.matrixWorld); k.group.worldToLocal(p); const want = Math.min(-7.5, p.z - 7.2); z += Math.max(-dt * 3.4, Math.min(dt * 3.4, want - z)); if (Math.abs(want - z) > 9) z = want; g.position.set(Math.sin(z * 1.1) * 0.035, 0, z); g.scale.setScalar(z < -L - 3 ? 1e-4 : 1); });
}
function fallen(k, x, z, ry, hue, c) { shade(k, x, z, 1.6, 1.3, ry); k.at(x, 0, z, ry, () => { const C = tint(c || k.r.pick(GARB), hue, 0.2); k.put('flat', lathe([[0, 0], [0.34, 0], [0.3, 0.45], [0.19, 0.95], [0.22, 1.25], [0.08, 1.46], [0, 1.48]], 14), { y: 0.13, z: 0.6, rx: -PI / 2, s: [1, 1, 0.42], c: C }); k.ball('flat', 0.12, 0.05, 0.11, -1.0, { c: '#2a2024' }); k.put('metal', new THREE.SphereGeometry(0.1, 12, 8), { x: 0.34, y: 0.05, z: -1.1, s: [0.85, 0.4, 1.1], c: '#e3b24c' }); limb(k, 'flat', V(0.18, 0.12, -0.6), V(0.5, 0.05, -0.85), 0.055, 0.045, C); limb(k, 'flat', V(0.5, 0.05, -0.85), V(0.56, 0.04, -1.2), 0.045, 0.05, C); limb(k, 'flat', V(-0.18, 0.12, -0.6), V(-0.52, 0.05, -0.5), 0.055, 0.045, C); }); }
function prince(k, x, z, ry) { if (k.model('prince', { x, z, ry })) shade(k, x, z, 1); else masker(k, { x, z, ry, s: 1.06, hue: '#c9a040', kind: 2, gown: false, pose: 'point', c: '#7a1420' }); k.light(x * 0.8, 2.6, z + 1.2, '#ffd9a0', 9, 6); }

// ---- the clock ---------------------------------------------------------------------
const dial = (h, m) => canvasTex(`dial${h}-${m}`, 512, 512, (g) => {
  g.translate(256, 256); const f = g.createRadialGradient(0, 0, 20, 0, 0, 250); f.addColorStop(0, '#d9bd7c'); f.addColorStop(1, '#8a6224'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 250, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#140c08'; g.lineWidth = 5; for (const r of [240, 172]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.font = '54px "Goudy Bookletter 1911", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  'XII I II III IIII V VI VII VIII IX X XI'.split(' ').forEach((s, i) => { g.save(); g.rotate(i * PI / 6); g.translate(0, -206); g.fillText(s, 0, 0); g.restore(); }); const hand = (a, l, w) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-w, 26); g.lineTo(0, -l); g.lineTo(w, 26); g.fill(); g.restore(); }; hand((h + m / 60) * PI / 6, 120, 12); hand(m * PI / 30, 186, 8); g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill();
});
function ebony(k, x, z, ry, { h = 11, m = 0, stopped = false } = {}) {
  const c = '#1d1719'; k.shade(x, z, 2, 1.4, ry, 1); k.at(x, 0, z, ry, () => {
    const made = k.model('clock', { s: 1.12 }); if (made) { made.getObjectByName('hour_hand').rotation.z = -(h + m / 60) * PI / 6; made.getObjectByName('minute_hand').rotation.z = -m * PI / 30; const pen = made.getObjectByName('pendulum'); if (!stopped) k.anims.push([pen, (o) => { o.rotation.z = Math.sin(now() * PI / 2) * 0.045; }]); k.light(0, 3.1, 1.9, '#ffb48a', stopped ? 6 : 9, 6.5); return; }
    k.box('grain', 1.6, 0.5, 0.8, 0, 0.25, 0, { c }); k.box('metal', 1.62, 0.05, 0.82, 0, 0.52, 0, { c: '#6d5022' }); for (const s of [-1, 1]) { k.box('grain', 0.22, 2.2, 0.62, s * 0.52, 1.62, 0, { c }); k.cyl('grain', 0.06, 0.06, 2.1, s * 0.68, 1.6, 0.3, { c: '#2a2022' }); for (const y of [0.6, 2.6]) k.cyl('metal', 0.085, 0.085, 0.08, s * 0.68, y, 0.3, { c: GOLD }); } k.box('black', 0.9, 2.2, 0.04, 0, 1.62, -0.26); k.box('grain', 1.26, 0.2, 0.62, 0, 0.63, 0, { c });
    k.box('grain', 1.6, 1.45, 0.78, 0, 3.42, 0, { c }); k.box('metal', 1.68, 0.06, 0.84, 0, 2.7, 0, { c: '#6d5022' }); k.box('grain', 1.76, 0.12, 0.88, 0, 4.18, 0, { c }); const f = lancet(1.5, 1.35); k.slab('grain', f, 0.5, { y: 4.2, c }); for (const s of [-1, 1]) k.put('grain', new THREE.ConeGeometry(0.12, 0.8, 6), { x: s * 0.76, y: 4.62, c }); k.put('metal', new THREE.TorusGeometry(0.62, 0.05, 8, 40), { y: 3.42, z: 0.4, c: GOLD });
    k.mesh(new THREE.CircleGeometry(0.61, 40), new THREE.MeshBasicMaterial({ map: dial(h, m), color: stopped ? '#8a7466' : '#e0cdb4', toneMapped: false }), 0, 3.42, 0.4); k.light(0, 3, 1.5, '#ff7a4a', stopped ? 4 : 8, 6);
    const pen = new Kit(k.r); pen.box('metal', 0.035, 1.5, 0.02, 0, -0.75, 0, { c: GOLD }); pen.cyl('metal', 0.2, 0.2, 0.05, 0, -1.5, 0, { rx: PI / 2, c: '#e8b850', seg: 24 }); pen.finish(); const w = k.world(0, 2.62, 0.02); pen.group.position.copy(w); pen.group.rotation.y = ry; pen.group.rotation.order = 'YXZ'; k.group.add(pen.group); k.own.push(pen); if (!stopped) live(pen.group, (t) => { pen.group.rotation.z = Math.sin(t * PI / 2) * 0.15; });
  });
}

// ---- out of doors ------------------------------------------------------------------
const dusk = () => sky('plague', '#0d0508', '#3a0f10', '#a8371c', { moon: 0, stars: 0, cloud: 0.95, tint: '58,16,16' });
function battlement(k, x0, x1, y, z, c, d = 0.7) { for (let x = x0 + 0.4; x < x1; x += 1.15) k.box('blocks', 0.62, 0.6, d, x, y + 0.3, z, { c }); }
function tower(k, x, z, r, h, c) { k.cyl('blocks', r, r * 1.06, h, x, h / 2, z, { c, seg: 20 }); k.cyl('blocks', r * 1.18, r, 0.6, x, h, z, { c, seg: 20 }); for (let i = 0; i < 10; i++) { const a = i * PI / 5; k.box('blocks', 0.55, 0.7, 0.3, x + Math.sin(a) * r * 1.05, h + 0.6, z + Math.cos(a) * r * 1.05, { ry: a, c }); } for (const y of [h * 0.45, h * 0.72]) { k.at(x, y, z + r * 1.02, 0, () => { k.put('lit', new THREE.ShapeGeometry(lancet(0.34, 1.1)), { c: '#ff9a3c' }); k.glow(0, 0.5, 0.2, '#ff8a30', 1.8, 0.5); }); } }
function wallWithDoor(k, W, H, w, h, c, z = 0, d = 0.7) { const s = new THREE.Shape(); s.moveTo(-W, 0); s.lineTo(W, 0); s.lineTo(W, H); s.lineTo(-W, H); s.closePath(); s.holes.push(lancet(w, h, 0, THREE.Path)); k.slab('blocks', s, d, { y: -0.03, z, c }); const f = lancet(w + 0.6, h + 0.5); f.holes.push(lancet(w, h, 0, THREE.Path)); k.slab('blocks', f, d + 0.3, { y: -0.03, z, c: '#8a7f78' }); }
function cottage(k, s, z) { k.at(s * 7.2, 0, z, -s * PI / 2 + k.r.r(-0.12, 0.12), () => { k.box('plaster', 5, 2.7, 4, 0, 1.35, -2, { c: '#6e6258' }); for (const x of [-2.4, -0.8, 0.9, 2.4]) k.box('grain', 0.16, 2.7, 0.1, x, 1.35, 0.03, { c: '#2a1c14' }); k.box('grain', 5, 0.16, 0.1, 0, 2.6, 0.03, { c: '#2a1c14' }); for (const q of [-1, 1]) k.box('leaf', 5.6, 0.18, 3.3, 0, 3.6, -2 + q * 1.25, { rx: q * 0.72, c: '#4a3a2a' }); k.box('grain', 1, 2, 0.1, 0.05, 1, 0.06, { c: '#3a281c' }); for (const a of [-0.75, 0.75]) k.box('lit', 0.13, 1.05, 0.02, 0.05, 1.25, 0.125, { rz: a, c: '#8e120c' }); k.box('grain', 0.8, 0.8, 0.1, -1.6, 1.5, 0.06, { c: '#33241a' }); for (const q of [-0.22, 0.22]) k.box('grain', 1.05, 0.13, 0.06, -1.6, 1.5 + q, 0.13, { rz: q * 0.6, c: '#5a4432' }); }); }
function shrouded(k, x, z, ry) { shade(k, x, z, 0.8, 1.8, ry); k.at(x, 0, z, ry, () => { k.put('cloth', new THREE.CapsuleGeometry(0.2, 1.2, 4, 10), { y: 0.17, rx: PI / 2, s: [1, 1, 0.8], c: '#a39a8a' }); for (const q of [-0.4, 0, 0.42]) k.put('cloth', new THREE.TorusGeometry(0.2, 0.018, 5, 14), { y: 0.17, z: q, s: [1, 0.8, 1], c: '#5a4a38' }); }); }
function furnace(k, x, z, ry) { k.shade(x, z, 2, 2, 0, 1); k.at(x, 0, z, ry, () => { k.cyl('brick', 0.62, 0.85, 1.7, 0, 0.85, 0, { c: '#5a3a30' }); k.cyl('brick', 0.3, 0.5, 0.8, 0, 2.05, 0, { c: '#4a3028' }); k.put('lit', new THREE.ShapeGeometry(lancet(0.6, 0.75)), { y: 0.3, z: 0.87, rx: -0.13, c: '#ff8a2a' }); k.anims.push([k.glow(0, 0.7, 1.0, '#ff6a1c', 2.6, 0.8), 'flicker']); k.light(0, 1, 1.8, '#ff7a2a', 20, 12, 0.3); k.box('metal', 0.5, 0.34, 0.26, 1.3, 0.72, 0.6, { c: '#2a2a2e' }); k.box('grain', 0.4, 0.55, 0.4, 1.3, 0.27, 0.6, { c: '#3a281c' }); limb(k, 'grain', V(1.75, 0, 0.95), V(1.5, 0.98, 0.7), 0.022, 0.022, '#6a4a30'); k.box('metal', 0.34, 0.17, 0.17, 1.49, 1.02, 0.69, { rz: 0.2, c: '#3c3c42' }); for (let i = 0; i < 4; i++) k.cyl('metal', 0.03, 0.03, 0.9, -1 - i * 0.09, 0.05, 0.8, { rx: PI / 2, ry: i * 0.1, c: '#3a3634', seg: 7 }); }); }
function road(k, L) { k.box('ground', 60, 0.1, L, 0, -0.09, -L / 2, { c: '#4a342c' }); k.box('ground', 3.4, 0.1, L, 0, -0.045, -L / 2, { c: '#7a5a4a' }); k.light(-5, 7, -L / 2, '#ff7a4a', 40, 28); mist(k, L, '#8a3a2a', 0.18); }

// ---- zones ---------------------------------------------------------------------------
const revel = { waltz: 0.55, fire: 0.25, clock: 0.12 }, hush = { clock: 0.35, dread: 0.5, fire: 0.15 }, walked = { clock: 0.3, dread: 0.65 };
const room = (name, amb, k, sound, o, fog) => ({ hw: HW, fog: [fog, 0.034], amb: [amb, '#151018', k], sound, build: suite(name, o) });
const Z = {
  land: { out: 1, fog: ['#2a0d0c', 0.03], amb: ['#b0604c', '#1c100e', 1], sky: dusk, sound: { wind: 0.7, bell: 0.35, dread: 0.3 },
    build(k, L, st) { road(k, L); for (let z = -4; z > -L + 3; z -= 8.4) for (const s of [-1, 1]) cottage(k, s, z - (s > 0 ? 3.4 : 0)); trees(k, [[-5, -9, 0.9], [5.4, -2, 1.1], [5, -16, 0.9], [-5.2, -20, 1.1], [4.8, -27, 1], [-9, -30, 1.4]]); for (const t of st) { shrouded(k, -t.side * 2.5, t.z + 0.4, 0.3); shrouded(k, -t.side * 3.3, t.z - 0.5, -0.2); k.light(-t.side * 2, 2.6, t.z + 1, '#ff9a6a', 8, 8); } for (const [x, h] of [[-10, 18], [10.5, 22]]) tower(k, x, -L - 30, 2.4, h, '#2a2022'); } },
  court: { out: 1, fog: ['#1e0b0b', 0.026], amb: ['#a8685a', '#1a1012', 0.95], sky: dusk, sound: { fire: 0.8, wind: 0.4, clock: 0.08 },
    build(k, L, st) { k.box('flags', 40, 0.1, L, 0, -0.05, -L / 2, { c: '#6a5c56' }); for (const s of [-1, 1]) { k.box('blocks', 0.9, 6, L, s * 9.4, 3, -L / 2, { c: '#5a4c4a' }); for (let z = -0.8; z > -L; z -= 1.3) k.box('blocks', 0.9, 0.7, 0.7, s * 9.4, 6.35, z, { c: '#5a4c4a' }); } for (const t of st) furnace(k, -t.side * 3.2, t.z - 4.4, t.side * 0.35); k.light(0, 7, -L * 0.7, '#ff8a5a', 26, 20); mist(k, L, '#7a3426', 0.1); } },
  hall: { hw: HW, fog: ['#140a07', 0.035], amb: ['#b48258', '#1e120c', 0.85], sound: { fire: 0.6, waltz: 0.12 },
    build(k, L, st) {
      k.box('flags', HW * 2, 0.1, L, 0, -0.05, -L / 2, { c: '#7a6a5c' }); k.box('carpet', 2.1, 0.02, L, 0, 0.012, -L / 2, { c: '#7a1f1c' }); for (const s of [-1, 1]) k.box('blocks', 0.2, SPRING, L, s * (HW + 0.1), SPRING / 2, -L / 2, { c: '#8a7a6a' }); vault(k, 0, -L, 'blocks', '#6e6056'); for (let z = 0; z > -L; z -= 4) { rib(k, z - 0.05, 'blocks', '#9a8a78', 0.13); for (const s of [-1, 1]) { k.cyl('blocks', 0.2, 0.24, SPRING, s * (HW - 0.12), SPRING / 2, z - 0.05, { c: '#9a8a78' }); drape(k, s * (HW - 0.02), z - 2, 1.7, 2.6, -s * PI / 2, k.r.pick(['#7a1c20', '#2a3a72', '#6a5220']), 0.65); } }
      for (const t of st) { const o = -t.side; for (let i = 0; i < 5; i++) { const x = o * (3.7 - (i % 2) * 0.1), z = t.z + 1.6 - i * 1.02; k.put('grain', lathe([[0, 0], [0.33, 0], [0.42, 0.5], [0.33, 1], [0, 1]], 16), { x, z, c: '#6a4426' }); for (const y of [0.14, 0.5, 0.86]) k.put('metal', new THREE.TorusGeometry(y === 0.5 ? 0.42 : 0.365, 0.02, 5, 20), { x, y, z, rx: PI / 2, c: '#3a3634' }); if (i % 2) k.put('grain', lathe([[0, 0], [0.33, 0], [0.42, 0.5], [0.33, 1], [0, 1]], 16), { x, y: 1, z: z + 0.5, c: '#5c3a20' }); } for (let i = 0; i < 4; i++) k.put('cloth', new THREE.SphereGeometry(0.34, 10, 8), { x: o * 2.75, y: 0.24, z: t.z - 0.2 - i * 0.62, s: [0.9, 0.8, 0.8], c: '#a08a64', v: 0.3 }); k.light(o * 2.4, 2.8, t.z + 1, '#ffb060', 13, 10, 0.15); k.light(t.side * 2.5, 2.8, t.z - 5, '#ffa050', 10, 9, 0.15); }
      k.edges(HW, L, 40);
    } },
  blue: room('blue', '#6d92f0', 0.8, { fire: 0.4, wind: 0.08 }, { tripod: true }, '#060a1c'),
  purple: room('purple', '#d080d8', 0.72, { fire: 0.4, wind: 0.08 }, { tripod: true }, '#14061a'),
  vista: { hw: HW, fog: ['#0b0a0c', 0.022], amb: ['#c8c0b8', '#1a1618', 0.75], sound: { fire: 0.4, dread: 0.12, clock: 0.1 }, build: (k, L) => enfilade(k, L, [['green', 8.4], ['orange', 12.3], ['white', 20.3], ['violet']]) },
  black: { hw: HW, fog: ['#080204', 0.036], amb: ['#8a4640', '#120608', 0.62], sound: { fire: 0.3, dread: 0.45, clock: 0.8 }, build: suite('black', { bare: true, tripod: true, extra(k, L, st) { ebony(k, -st[1].side * 2.7, st[1].z - 4.4, st[1].side * 0.5, { h: 10, m: 59 }); } }) },
  blueRevel: room('blue', '#7d9ef4', 0.95, revel, { crowd: 0.75, bare: true }, '#070c22'),
  purpleRevel: room('purple', '#dc90e2', 0.9, revel, { crowd: 0.8, bare: true }, '#18081e'),
  greenRevel: room('green', '#7fe0a8', 0.85, revel, { crowd: 0.8, bare: true }, '#04140c'),
  orangeRevel: room('orange', '#ffb878', 0.85, revel, { crowd: 0.85, bare: true }, '#1a0a03'),
  whiteRevel: room('white', '#efe9e0', 0.7, { clock: 0.7, bell: 0.7, dread: 0.15 }, { crowd: 0.85, bare: true }, '#1c1a1a'),
  violetRevel: room('violet', '#a596ff', 0.95, hush, { crowd: 0.8, bare: true, mode: 'stand', extra(k, L, st) { part(k, -st[0].side * 1.45, st[0].z - 3.4, st[0].side * 0.35, (q) => redDeath(q)); } }, '#0a0720'),
  blueHush: room('blue', '#7d9ef4', 0.85, hush, { crowd: 0.6, bare: true, mode: 'shrink', extra(k, L, st) {
    const [, a, b, c] = st; if (a) { part(k, -a.side * 1.4, a.z - 2.1, a.side * 0.4, (q) => redDeath(q)); k.light(-a.side * 0.7, 2.4, a.z - 0.4, '#dfe6ff', 8, 6); }
    if (b) { prince(k, -b.side * 1.35, b.z - 2.4, b.side * 0.35); for (const [x, z] of [[2.2, -3.1], [2.9, -2.2], [1.6, -3.9]]) masker(k, { x: -b.side * x, z: b.z + z, ry: b.side * 0.4, hue: '#dfe6ff', c: '#8a86a0', pose: 'recoil' }); }
    if (c) { prince(k, -c.side * 2.5, c.z - 3.6, -c.side * -0.9); part(k, -c.side * 1.35, c.z - 2.9, -c.side * 0.5, (q) => redDeath(q)); }
  } }, '#060a1c'),
  passage: { hw: HW, fog: ['#0a080b', 0.024], amb: ['#bcb0b4', '#1a1418', 0.72], sound: walked, build(k, L, st) { enfilade(k, L, [['purple', 8.2], ['green', 10.4], ['orange', 12.6], ['white', 20.2], ['violet']]); crowd(k, L, st, 'white', 0.5, { mode: 'shrink' }); prince(k, -st[1].side * 1.25, st[1].z - 2.7, PI + st[1].side * 0.25); procession(k, L); } },
  blackEnd: { hw: HW, fog: ['#070203', 0.042], amb: ['#7c3c38', '#0e0506', 0.55], sound: { dread: 0.7, clock: 0.5 }, build: suite('black', { bare: true, dark: 14, extra(k, L, st) {
    const [a, b] = st, o = -a.side; ebony(k, o * 2.9, a.z - 5.2, -o * 0.5, { h: 12, m: 4 }); part(k, o * 1.6, a.z - 3.9, -o * 0.35, (q) => redDeath(q, { hollow: true, lean: o * 0.12 })); guest(k, 'masque-beaked', { x: o * 2.6, z: a.z - 3.4, ry: -o * 1.9 }, { hue: '#7a2018', pose: 'point' }); guest(k, 'masque-moon', { x: o * 1.05, z: a.z - 4.9, ry: o * 0.6 }, { hue: '#7a2018', pose: 'dance' });
    fallen(k, o * 1.95, a.z - 1.7, -o * 1.1, '#c9a040', '#17555c'); k.at(o * 1.05, 0.02, a.z - 0.7, 0.7, () => { k.box('silver', 0.3, 0.008, 0.036, 0.08, 0.012, 0, { c: '#f2f0ea' }); k.box('metal', 0.02, 0.02, 0.13, -0.08, 0.014, 0, { c: GOLD }); k.cyl('metal', 0.013, 0.013, 0.12, -0.15, 0.014, 0, { rz: PI / 2, c: GOLD, seg: 8 }); }); k.glow(o * 1.05, 0.08, a.z - 0.7, '#ffd9c0', 0.5, 0.4); k.light(o * 1.4, 2.2, a.z - 0.6, '#ff8a6a', 9, 6);
    if (b) { const q = -b.side; [[1.7, -1.5, 0.9], [2.8, -0.4, 2], [1.8, -4, -0.7], [-2.6, -3.4, 1.4], [3.2, -4, 0.2]].forEach(([x, z, r]) => fallen(k, q * x, b.z + z, r, '#7a2018')); k.light(q * 2, 2.6, b.z - 1.4, '#a83226', 4, 7, 0.4); }
  } }) },
};
const PLAN = { 'the-red-death': 'land', 'prince-prospero': 'land', 'gates-of-iron': 'court', 'security-within': 'hall', 'imperial-suite': 'blue', 'stained-glass': 'purple', 'four-chambers': 'vista', 'black-velvet': 'vista', 'blood-tinted-panes': 'black', 'clock-of-ebony': 'black', 'the-chimes': 'black', 'magnificent-revel': 'blueRevel', grotesque: 'purpleRevel', 'multitude-of-dreams': 'greenRevel', 'the-night-wanes': 'orangeRevel', midnight: 'whiteRevel', 'a-masked-figure': 'violetRevel', 'no-jest': 'blueHush', 'the-stranger': 'blueHush', 'who-dares': 'blueHush', 'nameless-awe': 'blueHush', 'solemn-and-measured': 'passage', 'the-pursuit': 'passage', untenanted: 'blackEnd', dominion: 'blackEnd' };
// The colour a place shows at its near and far doors.
const HUE = { hall: ['stone', 'stone'], vista: ['green', 'violet'], passage: ['purple', 'violet'], black: ['black', 'black'], blackEnd: ['black', 'black'], end: ['black', 'black'] };
const hueAt = (n, far) => (HUE[n] ? HUE[n][far] : n.replace(/Revel|Hush/, ''));

for (const z of Object.values(Z)) { const build = z.build; z.build = (k, L, st) => { build(k, L, st); flush(k); }; }

export default {
  zones: Z,
  models: { clock: 'stories/masque-of-the-red-death/models/ebony-clock.glb', figure: 'stories/masque-of-the-red-death/models/masked-figure.glb', prince: 'stories/masque-of-the-red-death/models/prince-prospero.glb', 'masque-moon': 'stories/masque-of-the-red-death/models/reveller-moon.glb', 'masque-beaked': 'stories/masque-of-the-red-death/models/reveller-beaked.glb', 'masque-brazier': 'stories/masque-of-the-red-death/models/tripod-brazier.glb' },
  pick: (board, prev) => PLAN[board.id] || prev || 'black',
  door(k, from, to) {
    if (!from) { k.box('blocks', 30, 5.4, 0.5, 0, 2.7, 0.7, { c: '#4a3c38' }); return; }
    if (to === 'court') { // the lofty wall and its gates of iron
      const c = '#5e504e'; wallWithDoor(k, 26, 6.4, 3.6, 4.6, c, 0, 1); battlement(k, -26, 26, 6.4, 0, c, 1); for (const s of [-1, 1]) { tower(k, s * 4.6, 0.2, 1.5, 9, c); k.at(s * 1.8, 0, -0.55, s * -1.25, () => { for (let i = 0; i < 7; i++) { k.cyl('metal', 0.028, 0.028, 3.4 + i * 0.1, -s * (0.1 + i * 0.25), 1.7 + i * 0.05, 0, { c: '#2c2a2e', seg: 6 }); k.put('metal', new THREE.ConeGeometry(0.055, 0.2, 5), { x: -s * (0.1 + i * 0.25), y: 3.5 + i * 0.1, c: '#2c2a2e' }); } for (const y of [0.4, 1.7, 3]) k.box('metal', 1.7, 0.09, 0.05, -s * 0.85, y, 0, { c: '#2c2a2e' }); }); } return;
    }
    if (to === 'hall') { // the front of the abbey
      const c = '#64565a'; wallWithDoor(k, 11, 9, 2.8, 3.9, c); battlement(k, -11, 11, 9, 0, c); for (const s of [-1, 1]) { tower(k, s * 6.6, 0.6, 1.7, 13, c); for (const [x, y, w, h] of [[3.4, 1.6, 0.9, 2.6], [3.4, 5.2, 0.9, 2.4], [1.2, 5.4, 0.8, 2.6]]) k.at(s * x, y, 0.37, 0, () => { k.put('lit', new THREE.ShapeGeometry(lancet(w, h)), { c: k.r.pick(['#d8761e', '#4a6ad0', '#a83a9a', '#c8a040']) }); const f = lancet(w + 0.24, h + 0.2); f.holes.push(lancet(w, h, 0, THREE.Path)); k.slab('blocks', f, 0.2, { c: '#8a7c7c' }); k.box('blocks', 0.06, h * 0.85, 0.06, 0, h * 0.42, 0.03, { c: '#8a7c7c' }); }); } k.light(0, 3.4, 2.4, '#ffb060', 14, 10, 0.1); return;
    }
    const a = hueAt(from, 1), b = hueAt(to, 0); if (a === 'stone') { wallWithDoor(k, 6, 6.6, 2.8, 3.9, '#8a7a6a', 0.14, 0.26); screen(k, -0.14, b, b, 2.8, 3.9); } else screen(k, 0, a, b, 2.8, 3.9);
    // Folding curtains drawn back on either hand.
    for (const s of [-1, 1]) drape(k, s * 1.62, -0.36, 0.7, 3.5, PI, HUES[b].cloth);
  },
  // The fires are out. The clock has stopped, and it is still there.
  finale: { hw: HW, length: 17, fog: ['#040102', 0.05], amb: ['#6a2a28', '#080304', 0.42], sound: { dread: 0.8, wind: 0.3 }, build(k, L) { chamber(k, 0, -L, 'black', { dark: 0, bare: true }); k.box('cloth', HW * 2, 6.4, 0.2, 0, 3.2, -L + 0.1, { c: '#0c0a0d' }); drape(k, 0, -L + 0.25, HW * 2, 5, 0, '#1c1216'); ebony(k, 0, -L + 1.1, 0, { h: 12, m: 7, stopped: true }); k.at(0, 0, 0, 0, () => part(k, 0, -L + 2.3, 0, (q) => redDeath(q, { far: true }))); k.light(0, 2.7, -L + 4, '#ff3a26', 12, 8, 0.08); [[-2.3, -4, 0.4], [2.5, -6, 2.2], [-2.7, -8.5, 1.2], [2.2, -10.5, -0.5], [-2, -12, 2.6]].forEach(([x, z, r]) => fallen(k, x, z, r, '#7a2018')); k.light(0, 3, -5, '#a02a20', 6, 9); flush(k); } },
  beacon: '#b01a10',
};
