// Building blocks shared by every world: procedural textures, materials, and a
// geometry collector that merges everything of one material into one draw call.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/three/utils/BufferGeometryUtils.js';

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (lo, hi) => lo + f() * (hi - lo);
  f.pick = (a) => a[Math.floor(f() * a.length)];
  return f;
}
export const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// ---- tileable noise ------------------------------------------------------
const lat = (() => { const r = rng(7), a = new Float32Array(65536); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
const L = (x, y, p, q) => lat[((((x % p) + p) % p) + (((y % q) + q) % q) * 251) & 65535];
function noise(x, y, p, q = p) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = L(i, j, p, q), b = L(i + 1, j, p, q), c = L(i, j + 1, p, q), d = L(i + 1, j + 1, p, q);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(u, v, p, oct = 4, q = p) { let s = 0, a = 0.5, n = 0; for (let o = 0; o < oct; o++) { s += a * noise(u * p, v * q, p, q); n += a; p *= 2; q *= 2; a /= 2; } return s / n; }

// Each painter returns [brightness, height] for u,v in 0..1.
const PAINT = {
  plaster: (u, v) => { const n = fbm(u, v, 4, 5); return [0.72 + n * 0.4, n * 1.2]; },
  cloth: (u, v) => { const n = fbm(u, v, 6, 3); return [0.6 + n * 0.45 + ((u * 64 | 0) + (v * 64 | 0)) % 2 * 0.06, n + ((u * 64 | 0) % 2) * 0.15]; },
  grain: (u, v) => { const n = fbm(u + fbm(u, v, 3, 2) * 0.05, v, 24, 3, 2); return [0.5 + n * 0.6, n * 0.8]; },
  planks: (u, v) => { const k = Math.floor(u * 6), f = u * 6 - k; const n = fbm((u + k * 0.37) % 1, (v + k * 0.21) % 1, 36, 3, 2); const gap = Math.min(f, 1 - f) < 0.025 ? 0 : 1; return [(0.45 + n * 0.45 + L(k, 3, 99, 99) * 0.25) * (0.25 + gap * 0.75), gap * 2 + n * 0.6]; },
  flags: (u, v) => { const row = Math.floor(v * 4), o = row % 2 * 0.5; const x = u * 3 + o, k = Math.floor(x), f = x - k, g = v * 4 - row; const e = Math.min(f * 1.33, (1 - f) * 1.33, g, 1 - g); const n = fbm(u, v, 8, 4); const m = Math.min(1, e / 0.028); return [(0.5 + n * 0.4 + L(k % 3, row + 9, 99, 99) * 0.25) * (0.3 + m * 0.7), m * 2.5 + n * 1.4]; },
  blocks: (u, v) => { const row = Math.floor(v * 6), o = row % 2 * 0.5; const x = u * 3 + o, k = Math.floor(x), f = x - k, g = v * 6 - row; const e = Math.min(f * 2, (1 - f) * 2, g, 1 - g); const n = fbm(u, v, 8, 5); const m = Math.min(1, e / 0.045); return [(0.6 + n * 0.42 + L(k % 3, row + 40, 99, 99) * 0.14) * (0.8 + m * 0.2), m * 0.9 + n * 2]; },
  brick: (u, v) => { const row = Math.floor(v * 14), o = row % 2 * 0.5; const x = u * 5 + o, k = Math.floor(x), f = x - k, g = v * 14 - row; const e = Math.min(f * 2.6, (1 - f) * 2.6, g, 1 - g); const n = fbm(u, v, 10, 4); const m = Math.min(1, e / 0.1); return [(0.55 + n * 0.3 + L(k % 5, row + 70, 99, 99) * 0.35) * (0.45 + m * 0.55), m * 2 + n * 1.2]; },
  ground: (u, v) => { const n = fbm(u, v, 6, 6), m = noise(u * 90, v * 90, 90); return [0.45 + n * 0.55 + (m > 0.72 ? 0.2 : 0), n * 3 + m]; },
  leaf: (u, v) => { const n = fbm(u, v, 14, 4), m = noise(u * 60, v * 60, 60); return [0.25 + n * 0.5 + m * 0.35, m * 3 + n * 2]; },
  damask: (u, v) => { const x = (u * 4) % 1, y = (v * 3 + (Math.floor(u * 4) % 2) * 0.5) % 1; const a = Math.abs(x - 0.5) * 2, b = Math.abs(y - 0.5) * 2; const d = a + b * 0.8 + 0.16 * Math.cos(a * 14) * Math.cos(b * 11); const s = d < 0.72 && d > 0.55 || d < 0.36 ? 1 : 0; const n = fbm(u, v, 5, 4); return [0.55 + n * 0.3 + s * 0.22, s * 0.6 + n * 0.5]; },
  carpet: (u, v) => { const a = Math.abs(u - 0.5) * 2; const b = Math.abs(((v * 3) % 1) - 0.5) * 2; const s = (a > 0.8 && a < 0.88) || (a < 0.7 && Math.abs(a / 0.7 + b - 1) < 0.12) ? 1 : 0; const n = noise(u * 128, v * 128, 128); return [0.5 + n * 0.25 + s * 0.35, n]; },
};
// name: [painter, size, normal strength, metres per repeat, roughness]
const DEF = {
  plaster: ['plaster', 256, 1.2, 3, 0.95], cloth: ['cloth', 256, 1.2, 1.1, 1], grain: ['grain', 256, 1, 1.3, 0.62], planks: ['planks', 512, 1.6, 1.8, 0.7],
  flags: ['flags', 512, 2, 2.6, 0.85], blocks: ['blocks', 512, 2, 2.6, 0.92], brick: ['brick', 512, 2, 1.7, 0.95], ground: ['ground', 512, 1.6, 3.2, 1],
  leaf: ['leaf', 256, 3, 1.6, 1], damask: ['damask', 256, 0.6, 2.6, 0.8], carpet: ['carpet', 256, 0.5, 1.9, 1],
};
const mats = {}, texs = {};
function paint(name) {
  const [p, n, str] = DEF[name], f = PAINT[p], h = new Float32Array(n * n), c = new Uint8Array(n * n * 4), nm = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [b, e] = f((x + 0.5) / n, (y + 0.5) / n), i = y * n + x; h[i] = e; c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = Math.min(255, b * 235); c[i * 4 + 3] = 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; const dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * str, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * str; const l = 1 / Math.hypot(dx, dy, 1); nm.set([(-dx * l * 0.5 + 0.5) * 255, (-dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255, 255], i * 4); }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return [mk(c, true), mk(nm, false)];
}
export function mat(name) {
  if (mats[name]) return mats[name];
  let m;
  if (DEF[name]) { const [map, normalMap] = paint(name); m = new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, roughness: DEF[name][4] }); m.userData.rep = DEF[name][3]; }
  else if (name === 'metal') m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.55 });
  else if (name === 'silver') m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.45, emissive: '#6b6656', emissiveIntensity: 0.55 });
  else if (name === 'glass') m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, transparent: true, opacity: 0.62, depthWrite: false });
  else if (name === 'lit') m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  else if (name === 'black') m = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 1 });
  else m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }); // 'flat'
  return (mats[name] = m);
}
export function canvasTex(key, w, h, draw, srgb = true) {
  if (texs[key]) return texs[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (texs[key] = t);
}
const radial = (stops) => (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); stops.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, w, h); };
export const glowTex = () => canvasTex('glow', 128, 128, radial([[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,255,255,.5)'], [0.4, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]));
const shadowTex = () => canvasTex('shadow', 64, 64, radial([[0, 'rgba(0,0,0,.85)'], [0.45, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']]));
const edgeTex = () => canvasTex('edge', 4, 64, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(0,0,0,.7)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
const beamTex = () => canvasTex('beam', 64, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,.55)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, 0, w, 0); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.5, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, w, h); });

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// ---- 3D models -------------------------------------------------------------
// A world lists its files as models: { name: 'stories/<slug>/models/file.glb' }. They load while the
// story opens; k.model(name, place) then sets down a copy, or returns null if the file isn't there.
const models = new Map(); let mine = new Set(); // only the open story's names are used
export async function loadModels(list = {}) {
  mine = new Set(Object.keys(list));
  const todo = Object.entries(list).filter(([n]) => !models.has(n)); if (!todo.length) return;
  const { GLTFLoader } = await import('../vendor/three/loaders/GLTFLoader.js'), loader = new GLTFLoader();
  await Promise.all(todo.map(([n, url]) => loader.loadAsync(url).then((g) => models.set(n, g.scene), (e) => console.warn('model', url, e.message))));
}

export class Kit {
  constructor(random) { this.group = new THREE.Group(); this.parts = new Map(); this.lights = []; this.anims = []; this.r = random; this.base = new THREE.Matrix4(); this.own = []; }
  // Everything placed inside fn is moved together.
  at(x, y, z, ry, fn) { const old = this.base.clone(); this.base.multiply(M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(0, ry, 0)), S.set(1, 1, 1))); fn(this); this.base.copy(old); }
  put(name, geo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, c = '#fff', v = 0 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), Array.isArray(s) ? S.set(...s) : S.set(s, s, s)).premultiply(this.base);
    g.applyMatrix4(M); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    const p = g.attributes.position, n = g.attributes.normal, N = p.count, uv = new Float32Array(N * 2), col = new Float32Array(N * 3), rep = mat(name).userData.rep || 1;
    C.set(c); if (v) C.multiplyScalar(1 + (this.r() - 0.5) * v);
    for (let i = 0; i < N; i++) {
      const X = Math.abs(n.getX(i)), Y = Math.abs(n.getY(i)), Z = Math.abs(n.getZ(i));
      const a = Y > X && Y > Z ? p.getX(i) : X > Z ? p.getZ(i) : p.getX(i), b = Y > X && Y > Z ? p.getZ(i) : p.getY(i);
      uv[i * 2] = a / rep; uv[i * 2 + 1] = b / rep; col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!this.parts.has(name)) this.parts.set(name, []); this.parts.get(name).push(g); return this;
  }
  box(m, w, h, d, x, y, z, o = {}) { return this.put(m, new THREE.BoxGeometry(w, h, d), { x, y, z, ...o }); }
  cyl(m, r1, r2, h, x, y, z, o = {}) { return this.put(m, new THREE.CylinderGeometry(r1, r2, h, o.seg || 14, 1, o.open || false), { x, y, z, ...o }); }
  ball(m, r, x, y, z, o = {}) { return this.put(m, new THREE.SphereGeometry(r, o.seg || 14, 10), { x, y, z, ...o }); }
  // A wall-like shape with a hole, pushed out to a thickness.
  slab(m, shape, d, o) { const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -d / 2); return this.put(m, g, o); }
  mesh(geo, material, x = 0, y = 0, z = 0, ry = 0) { const m = new THREE.Mesh(geo, material); m.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(0, ry, 0)), S.set(1, 1, 1)).premultiply(this.base)); this.group.add(m); this.own.push(geo, material); return m; }
  has(name) { return mine.has(name) && models.has(name); }
  // Returns the copy, so a caller can move its named parts. Copies share geometry and textures, so they aren't disposed here.
  model(name, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) { if (!this.has(name)) return null; const src = models.get(name); const m = src.clone(true), g = new THREE.Group(); g.add(m); g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), S.set(s, s, s)).premultiply(this.base)); this.group.add(g); return m; }
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.base); }
  light(x, y, z, color, power = 6, dist = 9, flicker = 0) { const p = this.world(x, y, z); this.lights.push({ p, color: new THREE.Color(color), power, dist, flicker }); return this; }
  glow(x, y, z, color, size = 1, opacity = 0.7, fog = true) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, opacity, fog, transparent: true, toneMapped: false })); s.position.copy(this.world(x, y, z)); s.scale.setScalar(size); this.group.add(s); this.own.push(s.material); return s; }
  decal(tex, w, d, x, z, { ry = 0, color = '#fff', opacity = 1, add = false, y = 0.012, fog = true } = {}) { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, fog }); return this.mesh(g, m, x, y, z, ry); }
  shade(x, z, w, d, ry = 0, opacity = 0.8) { return this.decal(shadowTex(), w * 1.5, d * 1.5, x, z, { ry, opacity }); }
  // Dark gradients where walls meet floor and ceiling.
  edges(hw, L, h) { for (const s of [-1, 1]) for (const [y, w, rot] of [[0.014, 1, 0], [h - 0.01, 1, 1]]) { const g = new THREE.PlaneGeometry(L, w); g.rotateX(rot ? Math.PI / 2 : -Math.PI / 2); if (rot) g.rotateY(Math.PI); const m = this.mesh(g, new THREE.MeshBasicMaterial({ map: edgeTex(), transparent: true, depthWrite: false }), s * (hw - w / 2), y, -L / 2, s * -Math.PI / 2); m.renderOrder = 1; } }
  beam(x, y, z, w, len, color, opacity, tilt, ry = 0) { const g = new THREE.PlaneGeometry(w, len); g.translate(0, -len / 2, 0); g.rotateX(tilt); for (const a of [0, 0.5]) { const m = this.mesh(g.clone(), new THREE.MeshBasicMaterial({ map: beamTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), x + a * 0.3, y, z, ry + a); m.renderOrder = 3; } }
  finish() {
    for (const [name, list] of this.parts) { const g = mergeGeometries(list); list.forEach((x) => x.dispose()); const m = new THREE.Mesh(g, mat(name)); this.group.add(m); this.own.push(g); if (name === 'glass') m.renderOrder = 2; }
    this.parts.clear(); return this;
  }
  dispose() { this.own.forEach((o) => o.dispose()); this.group.removeFromParent(); }
}
export const rect = (x0, y0, x1, y1) => { const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath(); return s; };
// Round-headed (Norman) opening. rise 0 gives a square head.
export function arch(cx, w, h, round = true, y0 = 0) { const p = new THREE.Path(), r = w / 2; p.moveTo(cx - r, y0); p.lineTo(cx + r, y0); if (round) { p.lineTo(cx + r, h - r); p.absarc(cx, h - r, r, 0, Math.PI, false); } else { p.lineTo(cx + r, h); p.lineTo(cx - r, h); } p.closePath(); return p; }
