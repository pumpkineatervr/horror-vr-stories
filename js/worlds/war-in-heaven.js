// The places of War in Heaven: a publisher's office, London at dusk, firelit
// rooms, a Norman country church, lanes, a chemist's shop and a black rite.
import * as THREE from 'three';
import { mat, rect, arch, lathe, canvasTex, fbm, rng } from '../kit.js';
import { chalice, candle, figure } from '../props.js';

const PI = Math.PI;
const box = (k, ...a) => k.box(...a);
// ---- shared shells ---------------------------------------------------------
function room(k, L, { hw, h, floor, fc, wall, wc, dado, dc, ceil = '#6b6459' }) {
  k.box(floor, hw * 2, 0.1, L, 0, -0.05, -L / 2, { c: fc }); k.box('plaster', hw * 2, 0.1, L, 0, h + 0.05, -L / 2, { c: ceil });
  for (const s of [-1, 1]) {
    k.box(wall, 0.2, h, L, s * (hw + 0.1), h / 2, -L / 2, { c: wc });
    if (dado) { k.box('grain', 0.05, dado, L, s * (hw - 0.02), dado / 2, -L / 2, { c: dc }); k.box('grain', 0.09, 0.07, L, s * (hw - 0.03), dado, -L / 2, { c: dc }); k.box('grain', 0.08, 0.2, L, s * (hw - 0.04), 0.1, -L / 2, { c: dc }); for (let z = -0.5; z > -L; z -= 0.8) { k.box('grain', 0.075, dado - 0.3, 0.09, s * (hw - 0.025), dado / 2 + 0.05, z, { c: dc, v: 0.2 }); } }
    k.box('plaster', 0.16, 0.16, L, s * (hw - 0.06), h - 0.08, -L / 2, { c: ceil });
  }
  k.edges(hw, L, h);
}
const moonPane = (day) => canvasTex('pane' + day, 128, 192, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); (day ? ['#e8e2cb', '#b3ac95'] : ['#6f8496', '#26323e']).forEach((c, i) => l.addColorStop(i, c)); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = day ? 'rgba(80,80,74,.35)' : 'rgba(8,12,18,.75)'; for (let i = 0; i < 7; i++) { const x = i * 20 - 4, t = 70 + ((i * 53) % 50); g.fillRect(x, t, 19, h); g.fillRect(x + 4, t - 14, 5, 16); } });
function sash(k, s, hw, z, day) {
  k.mesh(new THREE.PlaneGeometry(1.1, 1.7), new THREE.MeshBasicMaterial({ map: moonPane(day), color: day ? '#fff' : '#9ab' }), s * (hw - 0.012), 1.85, z, -s * PI / 2);
  for (const d of [-0.6, 0.6]) k.box('grain', 0.12, 1.9, 0.12, s * (hw - 0.02), 1.85, z + d, { c: '#8f8877' }); for (const y of [0.95, 1.85, 2.75]) k.box('grain', y === 0.95 ? 0.22 : 0.09, 0.08, 1.3, s * (hw - 0.03), y, z, { c: '#8f8877' }); k.box('grain', 0.05, 1.7, 0.03, s * (hw - 0.03), 1.85, z, { c: '#8f8877' });
  k.light(s * (hw - 0.9), 1.9, z, day ? '#e8dfc0' : '#7f9bb5', day ? 5 : 4, 7); k.beam(s * (hw - 0.05), 2.6, z, 1.1, 3.4, day ? '#e6dcb8' : '#6c89a6', day ? 0.2 : 0.14, 0.95, -s * PI / 2);
}
function pendant(k, z, h, c = '#ffd9a0', p = 7) { k.cyl('metal', 0.008, 0.008, 0.7, 0, h - 0.35, z, { c: '#222', seg: 6 }); k.put('metal', new THREE.CylinderGeometry(0.05, 0.2, 0.14, 16, 1, true), { y: h - 0.72, z, c: '#2c3a34' }); k.ball('lit', 0.075, 0, h - 0.8, z, { c }); k.glow(0, h - 0.8, z, c, 1.5, 0.55); k.light(0, h - 1.05, z, c, p, 8); }
function shelves(k, s, hw, z, w, h = 2.5) {
  const x = s * (hw - 0.16); k.box('grain', 0.3, h, 0.05, x, h / 2, z - w / 2, { c: '#3d2617' }); k.box('grain', 0.3, h, 0.05, x, h / 2, z + w / 2, { c: '#3d2617' }); k.box('black', 0.02, h, w, s * (hw - 0.02), h / 2, z); k.box('grain', 0.36, 0.08, w + 0.14, x, h, z, { c: '#3d2617' });
  for (let y = 0.12; y < h - 0.2; y += 0.38) { k.box('grain', 0.3, 0.03, w, x, y, z, { c: '#4a2e1c' }); let q = z - w / 2 + 0.05; while (q < z + w / 2 - 0.08) { const t = k.r.r(0.022, 0.06), bh = k.r.r(0.2, 0.31); if (k.r() > 0.07) k.box('flat', 0.19, bh, t * 0.94, x + s * 0.02, y + 0.015 + bh / 2, q + t / 2, { rx: k.r() < 0.05 ? 0.14 : 0, c: k.r.pick(['#4a1f1a', '#22323d', '#2e3a26', '#54422a', '#6e5b3a', '#2c2226', '#7a6c50', '#38201a']) }); q += t; } }
}
function picture(k, s, hw, z, y = 1.95) { const w = k.r.r(0.5, 0.8), h = k.r.r(0.7, 1); k.box('metal', 0.05, h, w, s * (hw - 0.02), y, z, { c: '#6d5526' }); k.box('flat', 0.06, h - 0.13, w - 0.13, s * (hw - 0.025), y, z, { c: '#17120e' }); k.at(s * (hw - 0.058), y - h * 0.36, z, -s * PI / 2, () => { k.put('flat', new THREE.CircleGeometry(0.2, 18, 0, PI), { c: '#2a2019', s: [1, 1.3, 1] }); k.put('flat', new THREE.CircleGeometry(0.095, 18), { y: h * 0.42, z: 0.002, s: [0.9, 1.2, 1], c: '#5f4b38' }); }); }

export const sky = (key, top, mid, low, { moon = 1, stars = 1, cloud = 0.5, tint = '40,48,62' } = {}) => canvasTex('sky' + key, 1024, 512, (g, w, h) => {
  const l = g.createLinearGradient(0, 0, 0, h * 0.56); l.addColorStop(0, top); l.addColorStop(0.65, mid); l.addColorStop(1, low); g.fillStyle = l; g.fillRect(0, 0, w, h); const r = rng(5);
  if (stars) for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(230,235,255,${r() * 0.7})`; g.fillRect(r() * w, r() * h * 0.42, r() < 0.1 ? 1.8 : 1, 1); }
  if (moon) { const x = w * 0.75 + 74, y = h * 0.33, m = g.createRadialGradient(x, y, 6, x, y, 120); m.addColorStop(0, 'rgba(236,230,205,.9)'); m.addColorStop(0.08, 'rgba(220,214,190,.35)'); m.addColorStop(1, 'rgba(200,200,190,0)'); g.fillStyle = m; g.fillRect(x - 120, y - 120, 240, 240); g.fillStyle = '#f0ead2'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
  const im = document.createElement('canvas'); im.width = 256; im.height = 128; const q = im.getContext('2d'), d = q.createImageData(256, 128); const [R, G, B] = tint.split(',').map(Number); for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const n = fbm(x / 256, y / 128 * 1.6, 5, 5); const a = Math.max(0, n - 0.46) * 4 * cloud * Math.max(0, 1 - Math.abs(y / 128 - 0.36) * 3.2); d.data.set([R + n * 60, G + n * 60, B + n * 60, Math.min(235, a * 255)], (y * 256 + x) * 4); } q.putImageData(d, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
});

let treeGeo = [];
export function trees(k, spots) {
  if (!treeGeo.length) for (let n = 0; n < 3; n++) { const r = rng(40 + n), out = []; const up = new THREE.Vector3(0, 1, 0); const grow = (p, d, len, rad, dep) => { const e = p.clone().addScaledVector(d, len); const g = new THREE.CylinderGeometry(rad * 0.66, rad, len, dep > 3 ? 7 : 4, 1, true); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)); g.translate(p.x, p.y, p.z); out.push(g); if (!dep) return; const m = dep > 3 ? 2 : 2 + (r() < 0.45 ? 1 : 0); for (let i = 0; i < m; i++) grow(e, d.clone().add(new THREE.Vector3(r.r(-1, 1), r.r(-0.25, 0.7), r.r(-1, 1)).multiplyScalar(0.72)).normalize(), len * r.r(0.62, 0.86), rad * 0.62, dep - 1); }; grow(new THREE.Vector3(), new THREE.Vector3(r.r(-0.1, 0.1), 1, r.r(-0.1, 0.1)).normalize(), 1.9, 0.2, 5); treeGeo.push(out); }
  for (const [x, z, s = 1] of spots) { const g = k.r.pick(treeGeo), ry = k.r() * 6; k.at(x, -0.1, z, ry, () => g.forEach((q) => k.put('grain', q, { s, c: '#3a342e' }))); k.shade(x, z, 1.4 * s, 1.4 * s); }
}
export const mist = (k, L, c, o = 0.16) => { for (let i = 0; i < L / 3; i++) { const s = k.glow(k.r.r(-9, 9), k.r.r(0.2, 0.9), -k.r() * L, c, k.r.r(5, 9), o * 0.5); s.scale.y *= 0.28; k.anims.push([s, 'drift']); } };
function gaslight(k, x, z) { k.cyl('metal', 0.035, 0.06, 2.9, x, 1.45, z, { c: '#1b1e1d', seg: 10 }); k.cyl('metal', 0.1, 0.13, 0.3, x, 0.15, z, { c: '#1b1e1d' }); k.cyl('lit', 0.14, 0.09, 0.32, x, 3.08, z, { c: '#ffd890', seg: 6 }); k.cyl('metal', 0.02, 0.19, 0.16, x, 3.32, z, { c: '#1b1e1d', seg: 6 }); k.glow(x, 3.08, z, '#ffb55a', 3, 0.7); k.light(x * 0.8, 2.8, z, '#ffb35a', 13, 11); }

const stained = (i) => canvasTex('stained' + i, 256, 512, (g, w, h) => {
  const r = rng(i * 17 + 3), pal = [['#20457a', '#8c1f2b', '#b8892c', '#2d5e48'], ['#5a2150', '#1f4f7d', '#a5431f', '#c49b3a'], ['#8a1c26', '#24427a', '#3c6d4a', '#c98f2f']][i % 3]; g.fillStyle = '#07070a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = r.pick(pal); g.globalAlpha = r.r(0.45, 0.95); g.beginPath(); const j = () => r.r(0, 7); g.moveTo(x + j(), y + j()); g.lineTo(x + 30 - j(), y + j()); g.lineTo(x + 30 - j(), y + 30 - j()); g.lineTo(x + j(), y + 30 - j()); g.fill(); } g.globalAlpha = 1;
  g.strokeStyle = '#07070a'; g.lineWidth = 6; const sh = (c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); g.stroke(); };
  sh('#d8b04a', () => g.arc(128, 150, 48, 0, 7)); sh(pal[1], () => { g.moveTo(128, 178); g.bezierCurveTo(70, 200, 66, 330, 58, 470); g.lineTo(198, 470); g.bezierCurveTo(190, 330, 186, 200, 128, 178); }); sh('#cfa986', () => g.ellipse(128, 154, 23, 29, 0, 0, 7)); sh(pal[0], () => { g.moveTo(104, 232); g.lineTo(152, 232); g.lineTo(166, 470); g.lineTo(90, 470); }); sh('#e8dfb8', () => { g.moveTo(106, 250); g.quadraticCurveTo(128, 312, 150, 250); g.moveTo(121, 285); g.lineTo(135, 285); g.lineTo(144, 322); g.lineTo(112, 322); });
});
function church(k, L, stops, { dawn = 0 } = {}) {
  const hw = 5.6, h = 6.2, wash = dawn ? '#cfc3a6' : '#a9a698', lit = dawn ? '#ffdf9a' : '#a8c0d6';
  k.box('flags', hw * 2, 0.1, L, 0, -0.05, -L / 2, { c: '#8f8b80' }); for (const s of [-1, 1]) k.box('plaster', 0.4, h, L, s * (hw + 0.2), h / 2, -L / 2, { c: wash });
  for (const s of [-1, 1]) k.box('planks', 7.2, 0.1, L, s * 2.95, h + 1.35, -L / 2, { rz: -s * 0.5, c: '#3b2a1c' });
  const bay = 4, n = Math.max(1, Math.round(L / bay)), b = L / n;
  for (let i = 0; i < n; i++) { const z = -b * i; for (const s of [-1, 1]) {
    const wall = rect(0, 0, b, h - 0.3); wall.holes.push(arch(b / 2, b - 0.95, 3.9)); k.slab('plaster', wall, 0.55, { x: s * 3.55, z, ry: PI / 2, c: wash });
    k.cyl('blocks', 0.36, 0.36, 2.5, s * 3.55, 1.25, z, { c: wash }); k.cyl('blocks', 0.52, 0.37, 0.3, s * 3.55, 2.6, z, { c: wash }); k.cyl('blocks', 0.46, 0.52, 0.24, s * 3.55, 0.12, z, { c: wash });
    const sh = new THREE.Shape(); { const w = 0.95, t = 2.1; sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, t - w / 2); sh.absarc(0, t - w / 2, w / 2, 0, PI, false); sh.closePath(); }
    const g = new THREE.ShapeGeometry(sh, 12), p = g.attributes.position, u = g.attributes.uv; for (let q = 0; q < p.count; q++) u.setXY(q, p.getX(q) / 0.95 + 0.5, p.getY(q) / 2.1); k.mesh(g, new THREE.MeshBasicMaterial({ map: stained(i + (s > 0 ? 1 : 0)), color: dawn ? '#ffffff' : '#a9bfd8', toneMapped: false }), s * (hw - 0.012), 1.7, z - b / 2, -s * PI / 2);
    k.put('blocks', new THREE.TorusGeometry(0.55, 0.09, 6, 18, PI), { x: s * (hw - 0.02), y: 3.32, z: z - b / 2, ry: PI / 2, c: wash }); if (s < 0 || dawn) { k.beam(s * (hw - 0.1), 3.6, z - b / 2, 1.1, 5.4, lit, dawn ? 0.3 : 0.15, 0.95, -s * PI / 2); k.light(s * 4.3, 2.6, z - b / 2, lit, dawn ? 11 : 6, 8); }
  } k.box('grain', hw * 2, 0.22, 0.2, 0, h - 0.2, z, { c: '#33241a' }); k.box('grain', 0.18, 2.2, 0.18, 0, h + 0.9, z, { c: '#33241a' }); }
  for (let z = -2.4; z > -L + 1.6; z -= 0.95) for (const s of [-1, 1]) { if (stops.some((t) => z - t.z < 2.4 && z - t.z > (t.side === s ? -2.3 : -5.4))) continue; const x = s * 2.2; k.box('grain', 1.7, 0.05, 0.36, x, 0.45, z, { c: '#4a301d' }); k.box('grain', 1.7, 0.5, 0.05, x, 0.72, z + 0.2, { c: '#53361f', rx: 0.1 }); for (const e of [-0.87, 0.87]) k.box('grain', 0.06, 0.98, 0.46, x + e, 0.49, z + 0.04, { c: '#3f2817' }); k.shade(x, z, 1.8, 0.5, 0, 0.6); }
  for (const s of stops) for (const q of [-1, 1]) { k.cyl('metal', 0.018, 0.024, 1.2, q * 1.12, 0.6, s.z + 3, { c: '#8a7340', seg: 8 }); k.cyl('metal', 0.1, 0.14, 0.05, q * 1.12, 0.025, s.z + 3, { c: '#8a7340' }); k.cyl('metal', 0.06, 0.02, 0.05, q * 1.12, 1.19, s.z + 3, { c: '#8a7340' }); candle(k, q * 1.12, 1.2, s.z + 3, 0.28); if (q > 0) k.light(0, 1.9, s.z + 3, '#ffab58', 7, 8, 0.12); }
  k.edges(hw, L, 40);
}

function lane(k, L, stops, { day }) {
  k.box('ground', 60, 0.1, L, 0, -0.09, -L / 2, { c: day ? '#6d8145' : '#36402c' }); k.box('ground', 3.2, 0.1, L, 0, -0.045, -L / 2, { c: '#7a6c56' }); for (const s of [-1, 1]) { for (let z = -1.5; z > -L + 1.2; z -= 1.15) { const w = k.r.r(1.3, 1.9), h = k.r.r(1.1, 1.8); const g = new THREE.IcosahedronGeometry(0.85, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), f = 0.85 + fbm(Math.abs(a) + 0.3, Math.abs(b + c) + 0.2, 7, 2) * 0.42; p.setXYZ(i, a * f, b * f, c * f); } g.computeVertexNormals(); k.put('leaf', g, { x: s * k.r.r(4.7, 5.2), y: h * 0.42, z, ry: k.r() * 6, s: [w * 0.8, h * 0.85, 1.05], c: day ? '#7d9448' : '#4c5a34', v: 0.4 }); } for (let z = -0.3; z > -L; z -= 0.42) k.box('blocks', 0.34, k.r.r(0.42, 0.62), 0.44, s * 3.85, 0.22, z, { ry: k.r.r(-0.1, 0.1), c: '#77756a', v: 0.3 }); }
      const t = []; for (let z = -2.5; z > -L; z -= 4.6) for (const s of [-1, 1]) t.push([s * k.r.r(5.8, 8.5), z + k.r.r(-1, 1), k.r.r(0.9, 1.35)]); trees(k, t); if (!day) for (const s of stops) { const x = -s.side * 1.75, z = s.z + 2.9; k.box('grain', 0.09, 2.1, 0.09, x, 1.05, z, { c: '#33281d' }); k.box('grain', 0.5, 0.06, 0.06, x + s.side * 0.2, 2.05, z, { c: '#33281d' }); k.cyl('lit', 0.06, 0.06, 0.16, x + s.side * 0.4, 1.82, z, { c: '#ffce7d', seg: 8 }); k.cyl('metal', 0.02, 0.09, 0.08, x + s.side * 0.4, 1.94, z, { c: '#1d1c19', seg: 8 }); k.glow(x + s.side * 0.4, 1.82, z, '#ffad55', 1.8, 0.7); k.light(x + s.side * 0.5, 1.9, z, '#ffb05c', 12, 9, 0.06); } k.light(4, 7, -L / 2, day ? '#ffe2ac' : '#9db4c8', day ? 60 : 34, 26); mist(k, L, day ? '#ffe9c4' : '#8796a0', day ? 0.12 : 0.2);
}
// Loose slabs crossing empty space, with slow far-off things turning in it.
function voidPath(k, L, stops, { gold, dance }) {
  for (let z = -0.6; z > -L; z -= 1.15) for (const x of [-0.75, 0.75]) k.box('flags', 1.36, 0.16, 1.06, x + k.r.r(-0.05, 0.05), -0.08, z, { ry: k.r.r(-0.04, 0.04), c: gold ? '#ffe2a0' : '#6a6873', v: 0.3 });
  for (const t of stops) for (const s of [-1, 1]) k.box('flags', 2.1, 0.16, 4.6, s * 2.5, -0.1, t.z, { c: gold ? '#ffd98a' : '#4f4d58' });
  for (let i = 0; i < 34; i++) k.box('blocks', k.r.r(0.2, 1.4), k.r.r(0.1, 0.8), k.r.r(0.2, 1.2), (k.r() < 0.5 ? -1 : 1) * k.r.r(4.5, 13), k.r.r(-5, 6), -k.r() * L, { rx: k.r() * 3, ry: k.r() * 3, c: gold ? '#e8b860' : '#33313c' });
  if (gold) {
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const z = -L * (0.2 + i * 0.16), w = k.mesh(new THREE.TorusGeometry(2.2 + i * 0.9, 0.05 + i * 0.012, 6, 60), new THREE.MeshBasicMaterial({ color: i % 2 ? '#fff0bd' : '#ffb63d', fog: false, transparent: true, opacity: 0.7 }), s * (6 + i), 2.5, z, s * 0.7); k.anims.push([w, 'spin']); k.glow(s * (6 + i), 2.5, z, '#ffc65a', 7, 0.5, false); }
    for (let z = -3; z > -L; z -= 5) k.light(0, 4, z, '#ffdf94', 26, 14);
  } else for (const t of stops) { k.light(0, 2.6, t.z + 2.5, '#8fa3c4', 9, 9); for (let i = 0; i < 3; i++) k.beam([-9, 0, 9][i], 9, t.z - 4, 1.4, 13, '#8ea8dd', 0.2, 0.25 + i * 0.1, i * 0.6); }
  if (dance) { const ring = new THREE.Group(), fig = new THREE.CapsuleGeometry(0.28, 1.2, 4, 8), m = new THREE.MeshBasicMaterial({ color: '#4a1a16', fog: false }); for (let i = 0; i < 22; i++) { const f = new THREE.Mesh(fig, m), a = i * PI * 2 / 22; f.position.set(Math.cos(a) * 9, Math.sin(i * 2.4) * 0.5, Math.sin(a) * 9); f.rotation.z = Math.sin(i * 1.7) * 0.4; ring.add(f); } ring.scale.setScalar(0.8); ring.position.set(-26, -3, -L * 0.55); k.group.add(ring); k.own.push(fig, m); k.anims.push([ring, 'turn']); k.glow(-26, -3, -L * 0.55, '#a5281a', 24, 0.35, false); }
}
// A page of close print overrun by handwriting. The marks are strokes, not words.
const scripture = (n) => canvasTex('leafpage' + n, 512, 768, (g, w, h) => {
  const r = rng(n * 31 + 9); g.fillStyle = '#c9b88f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(80,52,20,${r() * 0.06})`; g.beginPath(); g.arc(r() * w, r() * h, r() * 60, 0, 7); g.fill(); }
  g.fillStyle = '#4a3f30'; for (const x of [96, 268]) for (let y = 90; y < 690; y += 13) { let q = x; while (q < x + 140) { const ww = r.r(8, 30); g.fillRect(q, y, Math.min(ww, x + 148 - q), 5); q += ww + 5; } }
  g.strokeStyle = '#120b08'; for (let i = 0; i < 95; i++) { g.lineWidth = r.r(1, 2.6); g.beginPath(); let x = r() < 0.5 ? r.r(4, 60) : r.r(420, 470); const y = r.r(20, 740); if (r() < 0.25) x = r.r(80, 380); g.moveTo(x, y); for (let j = 0; j < 9; j++) { x += r.r(3, 9); g.lineTo(x, y + r.r(-7, 7)); } g.stroke(); }
  for (let i = 0; i < 12; i++) { g.lineWidth = 4; const x = r.pick([92, 264]), y = r.r(100, 650); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 150, y + r.r(-24, 24)); g.stroke(); }
});
// ---- zones -------------------------------------------------------------------
const Z = {
  office: { re: /office|publish|corridor|passage|printing|police|station|inspector|telephone|bank|museum|library|british/, fog: ['#0f0f0b', 0.055], amb: ['#a9a184', '#1c1710', 0.62], hw: 3.7, sound: { tick: 0.35, street: 0.6, drone: 0.12, phone: 0 },
    build(k, L, stops) { room(k, L, { hw: 3.7, h: 3.5, floor: 'planks', fc: '#6e4d31', wall: 'plaster', wc: '#5c6350', dado: 1.15, dc: '#4d3120', ceil: '#867e6b' }); k.box('carpet', 1.9, 0.02, L, 0, 0.012, -L / 2, { c: '#6b3028' }); let i = 0; for (let z = -1.9; z > -L + 1.2; z -= 2.1, i++) for (const s of [-1, 1]) { const near = stops.find((t) => Math.abs(t.z - z) < 1.7 && t.side !== s); if ((i + (s > 0 ? 1 : 0)) % 3 === 1) { if (!near) sash(k, s, 3.7, z, 1); else picture(k, s, 3.7, z); } else if (!near) shelves(k, s, 3.7, z, 1.7); else picture(k, s, 3.7, z); } for (let z = -3; z > -L; z -= 5) pendant(k, z, 3.5); } },
  street: { re: /street|suburb|tooting|pavement|\broad\b(?!.*copse)|city|london(?! publisher)|station yard|tram/, out: 1, fog: ['#0c121b', 0.05], amb: ['#5d7694', '#15161c', 1], sky: () => sky('street', '#05070d', '#13202f', '#2c3b4c', { moon: 0, cloud: 0.9 }), sound: { street: 0.5, wind: 0.35, dread: 0.18 },
    build(k, L, stops) { k.box('blocks', 6.4, 0.1, L, 0, -0.05, -L / 2, { c: '#3d4147' }); for (const s of [-1, 1]) { k.box('flags', 1.6, 0.22, L, s * 4, 0.02, -L / 2, { c: '#5d6166' }); }
      for (let z = -2.6; z > -L + 1; z -= 5.4) for (const s of [-1, 1]) { const lift = k.r.r(0.05, 0.9), tilt = k.r.r(-0.05, 0.05), warm = stops.some((t) => t.side !== s && Math.abs(t.z - z) < 2.8); k.at(s * 7.4, lift, z, -s * PI / 2, () => { const f = rect(-2.2, 0, 2.2, 5.4); for (const [x, y] of [[-1.2, 0.9], [-1.2, 3.2], [1.2, 3.2]]) f.holes.push((() => { const p = new THREE.Path(); p.moveTo(x - 0.55, y); p.lineTo(x + 0.55, y); p.lineTo(x + 0.55, y + 1.4); p.lineTo(x - 0.55, y + 1.4); p.closePath(); return p; })()); f.holes.push(arch(1.2, 0.95, 2.2)); k.slab('brick', f, 0.35, { rz: tilt, c: '#6b4a40' }); k.box('brick', 4.4, 5.4, 4, 0, 2.7, -2.4, { rz: tilt, c: '#241c1b' }); k.put('grain', new THREE.CylinderGeometry(0.1, 3.3, 1.7, 4, 1), { y: 6.2, z: -2, ry: PI / 4, s: [1, 1, 0.9], c: '#1b1d22' }); k.box('brick', 0.6, 1.4, 0.6, 1.4, 6.9, -2, { c: '#4a332c' }); k.box('grain', 0.9, 2.1, 0.08, 1.2, 1.05, -0.1, { c: '#1d3027' }); [[-1.2, 0.9], [-1.2, 3.2], [1.2, 3.2]].forEach(([x, y], j) => { const on = warm && j === 0; k.box(on ? 'lit' : 'flat', 1.1, 1.4, 0.04, x, y + 0.7, -0.12, { c: on ? '#ffb347' : '#0c1016' }); k.box('grain', 0.05, 1.4, 0.06, x, y + 0.7, -0.07, { c: '#c4baa4' }); k.box('grain', 1.1, 0.05, 0.06, x, y + 0.7, -0.07, { c: '#c4baa4' }); if (on) { k.glow(x, y + 0.7, 0.3, '#ff9d35', 4, 0.6); k.light(x, y + 0.7, 1.5, '#ffa040', 14, 9); } }); }); }
      for (let z = -4; z > -L; z -= 9) gaslight(k, (Math.round(z) % 2 ? 1 : -1) * 3.5, z + 1.6); mist(k, L, '#5a7088', 0.2); } },
  parlour: { re: /sitting-room|sitting room|parlour|kitchen|drawing-room|drawing room|\bflat\b|study|bedroom|nursery|lounge|dining|cully|\bhouse\b|mansion|rectory|\bhall\b/, fog: ['#140807', 0.055], amb: ['#a5644a', '#22100e', 0.8], sound: { fire: 0.6, tick: 0.3, drone: 0.2 },
    build(k, L, stops) { room(k, L, { hw: 3.7, h: 3.3, floor: 'planks', fc: '#5a3822', wall: 'damask', wc: '#7c2a26', dado: 0.9, dc: '#38200f', ceil: '#5d4c3f' }); k.box('carpet', 2.6, 0.02, L - 0.6, 0, 0.012, -L / 2, { c: '#4a2220' }); let i = 0; for (let z = -2; z > -L + 1.2; z -= 2.4, i++) for (const s of [-1, 1]) { if (stops.some((t) => t.side !== s && Math.abs(t.z - z) < 1.8)) continue; if ((i + (s > 0 ? 1 : 0)) % 3 === 0) { sash(k, s, 3.7, z, 0); for (const d of [-0.72, 0.72]) for (let q = 0; q < 4; q++) k.cyl('cloth', 0.05, 0.07, 2.7, s * 3.55, 1.5, z + d + (q - 1.5) * 0.09, { c: '#3e1013', v: 0.4, seg: 8 }); } else picture(k, s, 3.7, z); } for (let z = -2.4; z > -L; z -= 6) for (const s of [-1, 1]) { k.cyl('metal', 0.02, 0.04, 0.16, s * 3.55, 1.62, z, { c: '#8a7038' }); candle(k, s * 3.55, 1.7, z, 0.16); k.light(s * 3.1, 1.95, z, '#ff9a4c', 5, 6, 0.12); } for (const t of stops) k.light(-t.side * 2.2, 2.3, t.z - 1.5, '#ffb070', 8, 9); } },
  study: { re: /study|library|great hall|\bhall\b|staircase/, fog: ['#0f0b08', 0.05], amb: ['#a98a62', '#1c140c', 0.85], sound: { tick: 0.45, wind: 0.2, drone: 0.25 },
    build(k, L, stops) {
      room(k, L, { hw: 3.7, h: 3.9, floor: 'planks', fc: '#4a2f1c', wall: 'grain', wc: '#4a2f1d', dado: 2.4, dc: '#4f321e', ceil: '#40352a' }); k.box('carpet', 2.2, 0.02, L - 0.6, 0, 0.012, -L / 2, { c: '#243a34' }); let i = 0;
      for (let z = -2; z > -L + 1.2; z -= 2.3, i++) for (const s of [-1, 1]) { if (stops.some((t) => t.side !== s && Math.abs(t.z - z) < 1.7)) continue; if ((i + (s > 0 ? 1 : 0)) % 3 === 0) shelves(k, s, 3.64, z, 1.9, 2.9); else picture(k, s, 3.64, z, 2.1); }
      for (let z = -3; z > -L; z -= 5) pendant(k, z, 3.9, '#ffcf8c', 8); } },
  church: { re: /church|nave|sacristy|altar|chapel|aisle|porch|vestry|\bmass\b/, fog: ['#10151b', 0.026], amb: ['#a3b1c2', '#38332a', 1.15], tallRoom: 1, sound: { held: 0.16, bell: 0.4, wind: 0.1, bird: 0.2 }, build: (k, L, stops) => church(k, L, stops) },
  lane: { re: /lane|copse|wood\b|woods|forest|country|garden|graveyard|churchyard|field|hill|moor|village|terrace|lawn/, out: 1, fog: ['#0e1512', 0.042], amb: ['#7b90a0', '#1a1c14', 0.95], sky: () => sky('lane', '#070b12', '#1c2a35', '#48535a', {}), sound: { wind: 0.7, bird: 0.12, bell: 0.15 },
    build: (k, L, stops) => lane(k, L, stops, {}) },
  laneDay: { re: /\bdrive\b|glade|meadow|sunrise/, out: 1, fog: ['#b9b08d', 0.02], amb: ['#ffeecb', '#5d5a38', 2], sky: () => sky('day', '#5c86a8', '#a9bfc0', '#eadbb0', { moon: 0, stars: 0, cloud: 0.7, tint: '196,190,176' }), sound: { bird: 0.8, wind: 0.25 }, build: (k, L, stops) => lane(k, L, stops, { day: 1 }) },
  churchDay: { re: /church.{0,60}(morning|whole|ordinary)/, tallRoom: 1, fog: ['#6b5a38', 0.022], amb: ['#ffe9bf', '#5c4a2c', 1.5], sound: { bird: 0.5, held: 0.3, bell: 0.3 }, build: (k, L, stops) => church(k, L, stops, { dawn: 1 }) },
  void: { re: /starless|\bvoid\b|black space|no room at all|between two worlds|universe/, out: 1, fog: ['#05060b', 0.03], amb: ['#6f7f9c', '#140f1a', 0.9], sky: () => sky('void', '#020206', '#0a0a18', '#120c18', { moon: 0, cloud: 0.45, tint: '34,22,58' }), sound: { dread: 0.7, wind: 0.4 }, build: (k, L, stops) => voidPath(k, L, stops, { dance: 1 }) },
  gold: { re: /sphere of gold|bursts open/, out: 1, fog: ['#8a5a17', 0.02], amb: ['#fff0c0', '#a86a1c', 2.4], sky: () => sky('gold', '#6d3a08', '#d8932a', '#ffe7a8', { moon: 0, stars: 0, cloud: 0.8, tint: '190,130,40' }), sound: { held: 1, bell: 0.6 }, build: (k, L, stops) => voidPath(k, L, stops, { gold: 1 }) },
  silver: { re: /curved silver|railway station|inside the cup/, out: 1, fog: ['#7f8890', 0.014], amb: ['#f2f0e6', '#6c7078', 1.9], sky: () => sky('day', '#5c86a8', '#a9bfc0', '#eadbb0', { moon: 0, stars: 0, cloud: 0.7, tint: '196,190,176' }), sound: { held: 0.35, wind: 0.4, bird: 0.2 },
    build(k, L, stops) {
      k.box('flags', 7, 0.3, L, 0, -0.15, -L / 2, { c: '#9a978e' });
      for (const s of [-1, 1]) { k.box('flat', 0.12, 0.02, L, s * 3.2, 0.012, -L / 2, { c: '#e5e0cf' }); const N = 26; const g = new THREE.PlaneGeometry(L, 1, 1, N), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5, a = t * PI * 0.42; p.setXYZ(i, s * (3.3 + Math.sin(a) * 9), 12 - Math.cos(a) * 12 - 0.1, p.getX(i)); } g.computeVertexNormals(); k.mesh(g, new THREE.MeshStandardMaterial({ color: '#c8ccd0', roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide }), 0, 0, -L / 2); }
      for (const t of stops) {
        k.at(-t.side * 2.5, 0, t.z + 4, t.side * PI / 2, () => { k.box('grain', 1.7, 0.06, 0.45, 0, 0.46, 0, { c: '#5a4a30' }); k.box('grain', 1.7, 0.4, 0.05, 0, 0.78, -0.22, { c: '#5a4a30' }); for (const x of [-0.7, 0.7]) k.box('metal', 0.06, 0.46, 0.42, x, 0.23, 0, { c: '#23302a' }); });
        k.at(-t.side * 2.9, 0, t.z - 0.6, t.side * 0.9, () => { for (const x of [-0.8, 0.8]) k.box('grain', 0.08, 2.4, 0.08, x, 1.2, 0, { c: '#e2dcc8' }); k.box('grain', 1.8, 0.45, 0.06, 0, 2.2, 0, { c: '#e2dcc8' }); k.mesh(new THREE.PlaneGeometry(1.6, 0.36), new THREE.MeshBasicMaterial({ map: canvasTex('fardles', 512, 116, (g) => { g.fillStyle = '#1d2f28'; g.fillRect(0, 0, 512, 116); g.fillStyle = '#efe8d2'; g.font = '76px "Goudy Bookletter 1911", Georgia, serif'; g.textAlign = 'center'; g.fillText('FARDLES', 256, 84); }) }), 0, 2.2, 0.04); }); k.light(0, 5, t.z, '#fff4dc', 40, 16);
      } } },
  bible: { re: /pages|scripture|bible/, tallRoom: 1, fog: ['#1c1408', 0.05], amb: ['#c9a866', '#2a1c0c', 0.95], sound: { dread: 0.4, tick: 0.3 },
    build(k, L, stops) {
      k.box('planks', 9, 0.1, L, 0, -0.05, -L / 2, { c: '#3d2c1a' }); k.box('black', 9, 0.1, L, 0, 5.4, -L / 2); let i = 0;
      for (let z = -1.9; z > -L + 1; z -= 3.6, i++) for (const s of [-1, 1]) k.mesh(new THREE.PlaneGeometry(3.5, 5.25), new THREE.MeshStandardMaterial({ map: scripture((i + (s > 0 ? 2 : 0)) % 4), roughness: 1 }), s * 3.75, 2.62, z, -s * PI / 2 + k.r.r(-0.05, 0.05)); for (const s of [-1, 1]) k.box('black', 0.1, 5.4, L, s * 4.1, 2.7, -L / 2);
      for (const t of stops) { k.glow(-t.side * 2.9, 2.5, t.z + 3, '#ffb84d', 2, 0.6); k.light(-t.side * 2.6, 2.4, t.z + 3, '#ffbe5e', 13, 10); k.light(t.side * 2.4, 2.8, t.z - 3, '#ffbe5e', 10, 9); } k.edges(3.75, L, 40); } },
  shop: { re: /shop|chemist|store|counter|pharmac|dealer|finchley/, fog: ['#0b100b', 0.06], amb: ['#7d8a62', '#17150e', 0.85], sound: { tick: 0.4, drip: 0.6, dread: 0.25 },
    build(k, L, stops) { room(k, L, { hw: 3.5, h: 3, floor: 'planks', fc: '#43341f', wall: 'plaster', wc: '#4e513a', dado: 0.9, dc: '#2f2114', ceil: '#3f3b2e' }); const B = [[[0, 0], [0.06, 0], [0.064, 0.13], [0.022, 0.18], [0.022, 0.23], [0.034, 0.24]], [[0, 0], [0.07, 0], [0.074, 0.17], [0.05, 0.19], [0.056, 0.21], [0, 0.24]], [[0, 0], [0.045, 0], [0.047, 0.2], [0.016, 0.24], [0.016, 0.29], [0.024, 0.3]]].map((p) => lathe(p, 9)); for (const s of [-1, 1]) for (let y = 1; y < 2.6; y += 0.42) { k.box('grain', 0.26, 0.03, L, s * 3.36, y, -L / 2, { c: '#3a2817' }); for (let z = -0.4; z > -L + 0.2; z -= k.r.r(0.14, 0.3)) k.put(k.r() < 0.3 ? 'flat' : 'glass', k.r.pick(B), { x: s * k.r.r(3.3, 3.4), y: y + 0.015, z, s: k.r.r(0.8, 1.15), c: k.r.pick(['#3f7a5a', '#7a4a1e', '#5a6f86', '#8a8a6a', '#6a2a22', '#b9b39c']) }); } for (let z = -3; z > -L; z -= 5) pendant(k, z, 3, '#d9e08a', 7); for (const t of stops) { k.box('grain', 0.6, 0.9, 2.6, -t.side * 2.75, 0.45, t.z + 3.3, { c: '#3d2816' }); k.box('grain', 0.72, 0.05, 2.7, -t.side * 2.75, 0.92, t.z + 3.3, { c: '#55391f' }); } } },
  rite: { re: /ritual|rite|black mass|circle|void|darkness|cellar|sabbath|abyss|nothing|vision|dream|upper room|secret room/, fog: ['#050304', 0.075], amb: ['#6a3a38', '#0d0708', 0.7], sound: { dread: 0.75, wind: 0.2, drip: 0.4 },
    build(k, L, stops) { k.box('flags', 30, 0.1, L, 0, -0.05, -L / 2, { c: '#3f3a3b' }); k.box('black', 30, 0.1, L, 0, 7, -L / 2); for (const s of [-1, 1]) k.box('black', 0.1, 7, L, s * 12, 3.5, -L / 2); for (let z = -1; z > -L; z -= 3) for (const s of [-1, 1]) { k.cyl('blocks', 0.42, 0.5, 7, s * 4.3, 3.5, z, { c: '#4a4243', seg: 9 }); k.shade(s * 4.3, z, 1.4, 1.4); if (k.r() < 0.55) { figure(k, { x: s * k.r.r(5.4, 7), z: z - 1.5, ry: -s * PI / 2, c: '#060506' }); } } for (const t of stops) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) candle(k, s * 1.5, 0, t.z + 4.2 - i * 1.0, k.r.r(0.12, 0.34), '#15100f'); for (const t of stops) k.light(0, 1.2, t.z + 2.6, '#ff5a2a', 10, 9, 0.25); mist(k, L, '#6b2b22', 0.13); } },
};
function headstone(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, PI, false); s.closePath(); return s; }
const FACE = { study: ['grain', '#4a2f1d'], laneDay: ['blocks', '#a9a696'], churchDay: ['blocks', '#cfc3a6'], void: ['black', '#111'], gold: ['blocks', '#e8c37a'], silver: ['metal', '#c8ccd0'], bible: ['plaster', '#6a5636'], office: ['plaster', '#737a62'], parlour: ['damask', '#7c2a26'], shop: ['plaster', '#4e513a'], church: ['blocks', '#a9a698'], rite: ['blocks', '#3a3334'], street: ['brick', '#6b4a40'], lane: ['blocks', '#77756a'], end: ['blocks', '#a9a696'] };

const TALL = ['church', 'churchDay', 'rite', 'bible'];
// Where each board of this book happens. Boards that are not listed (new or
// renamed ones) are placed from the words of their scene.
const PLAN = {
  'the-corpse': 'office', 'the-cord': 'office', 'poisonous-universe': 'street', 'i-want-the-graal': 'parlour', 'page-218': 'office', 'the-chalice': 'church', 'broken-door': 'lane', 'the-chemists-shop': 'shop', 'the-ointment': 'parlour', 'the-sabbath': 'void',
  'fair-sweet-destiny': 'study', 'adrian-adrian': 'rite', 'sewer-for-the-stars': 'lane', 'it-is-the-cup': 'study', 'flight-of-the-graal': 'lane', 'neither-is-this-thou': 'study', pray: 'rite', 'possession-and-destruction': 'shop', 'the-man-in-grey': 'laneDay', barbara: 'parlour', judas: 'parlour', 'the-edge': 'study', 'the-ant': 'silver', 'the-gate': 'lane', 'a-deeper-night': 'lane',
  'the-bible': 'bible', 'the-last-plan': 'shop', 'the-way-of-death': 'shop', dust: 'shop', 'the-missing-house': 'street', 'the-summons': 'shop', desolation: 'void', 'the-marriage': 'void', trumpets: 'gold', 'i-am-john': 'shop', annihilation: 'laneDay', 'camp-of-the-children': 'churchDay', 'let-us-make-man': 'void', 'the-end': 'churchDay',
};

export default {
  models: Object.fromEntries(['graal', 'young-man-in-grey', 'norman-altar', 'gallery-masks', 'touring-car'].map((n) => [n, `stories/war-in-heaven/models/${n}.glb`])),
  zones: Z,
  // The place named first in the board's setting wins; the rest of the scene breaks ties.
  pick(board, prev) {
    if (PLAN[board.id]) return PLAN[board.id];
    const s = (board.scene?.setting || '').toLowerCase(); let best = null, at = 1e9;
    for (const [n, z] of Object.entries(Z)) { const m = s.search(z.re); if (m >= 0 && m < at) { at = m; best = n; } }
    return best || prev || 'rite';
  },
  // The wall and doorway between two places: a thin wall faced for each side.
  door(k, from, to) {
    const big = (n) => n && (Z[n]?.out || n === 'end' || TALL.includes(n)), out = (n) => n && (Z[n]?.out || n === 'end'); const high = from === null || big(from) || big(to), W = high ? 6.3 : 4, H = high ? 6.3 : 3.7, round = TALL.includes(to) || TALL.includes(from);
    for (const [side, z] of [[from, 0.13], [to, -0.13]]) {
      if (!side) continue; const s = new THREE.Shape(); s.moveTo(-W, 0); s.lineTo(W, 0); s.lineTo(W, H); if (high) s.lineTo(0, H + 3.4); s.lineTo(-W, H); s.closePath(); s.holes.push(arch(0, 2.5, round ? 3.15 : 2.7, round));
      // Out of doors the wall takes the look of the building you are about to enter.
      const f = out(side) ? FACE[side === from ? (out(to) ? from : to) : (out(from) || !from ? to : from)] : FACE[side], face = out(side) && f[0] !== 'blocks' ? ['brick', /Day|silver/.test(side) ? '#b9917c' : '#6a5148'] : f; k.slab(face[0], s, 0.26, { z, c: face[1] });
      if (out(side)) { const d = z > 0 ? 1 : -1; for (const [x, y] of [[-3.7, 1.7], [3.7, 1.7], [-3.7, 4.6], [3.7, 4.6], [0, 5.4]]) { const lit = (x + y * 3 | 0) % 2 === 0; k.box('grain', 1.2, 1.7, 0.1, x, y, z + d * 0.13, { c: '#2b241d' }); for (const a of [-0.26, 0.26]) for (const b of [-0.38, 0.38]) k.box(lit ? 'lit' : 'metal', 0.46, 0.68, 0.1, x + a, y + b, z + d * 0.15, { c: lit ? '#8a5a22' : '#1a222b' }); } for (const e of [-1, 1]) k.box('grain', 7.4, 0.22, 0.7, e * W / 2, H + 1.72, z + d * 0.2, { rz: -e * Math.atan2(3.4, W), c: '#1b1816' }); k.cyl('lit', 0.09, 0.06, 0.2, 1.75, 2.5, z + d * 0.35, { c: '#ffd890', seg: 6 }); k.glow(1.75, 2.5, z + d * 0.4, '#ffb55a', 1.8, 0.6); k.light(1.75, 2.5, z + d * 1.1, '#ffb35a', 8, 8); }
    }
    const trim = round ? ['blocks', '#8f8878'] : ['grain', '#3a2415'], w = 1.33; for (const s of [-1, 1]) k.box(trim[0], 0.18, round ? 1.9 : 2.7, 0.66, s * w, round ? 0.95 : 1.35, 0, { c: trim[1] }); if (round) k.put(trim[0], new THREE.TorusGeometry(w + 0.03, 0.17, 8, 26, PI), { y: 1.9, s: [1, 1, 2], c: trim[1] }); else k.box(trim[0], 2.84, 0.18, 0.66, 0, 2.76, 0, { c: trim[1] });
  },
  // The last door opens on the churchyard and the way out.
  finale: { ...Z.laneDay, length: 18, build(k, L) { lane(k, L, [], { day: 1 }); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.at(s * k.r.r(2.1, 3.3), -0.05, -2 - i * 1.6, k.r.r(-0.3, 0.3), () => k.slab('blocks', headstone(0.5, k.r.r(0.6, 1.05)), 0.1, { rz: k.r.r(-0.12, 0.12), c: '#a6a696' })); k.glow(0, 2.2, -L + 1, '#fff2cc', 14, 0.9, false); } },
  beacon: '#ffe3a8',
};
