// A storyboard: a large sheet on an iron stand. Every word is its own quad, so
// the ink can appear, be followed by the narrator, and drift off into the scene.
import * as THREE from 'three';

const INK = new THREE.Color('#1d1712'), RED = new THREE.Color('#8f1710'), PALE = new THREE.Color('#e9dcc0');
const BODY = '"Sorts Mill Goudy"', HEAD = '"Goudy Bookletter 1911"';

export function pageSize(portrait) { return portrait ? { w: 1.42, h: 2.2, px: 1024 } : { w: 2.4, h: 1.86, px: 1792 }; }

// The typeface has no straight quotes, so show proper opening and closing ones.
const curl = (s) => s.replace(/(^|[(\u2014-])"/g, '$1\u201c').replace(/"/g, '\u201d').replace(/(^|[(\u201c\u2014])'/g, '$1\u2018').replace(/'/g, '\u2019');

// Words of a board with a flag for those inside a verbatim quotation.
export function tokens(board) {
  const t = board.text, q = new Uint8Array(t.length);
  for (const v of board.verbatim || []) { let i = v ? t.indexOf(v) : -1; while (i >= 0) { q.fill(1, i, i + v.length); i = t.indexOf(v, i + v.length); } }
  const out = []; let para = 0;
  for (const m of t.matchAll(/\n\s*\n|\S+/g)) { if (!m[0].trim()) { para++; continue; } let n = 0; for (let k = 0; k < m[0].length; k++) n += q[m.index + k]; out.push({ s: curl(m[0]), red: n * 2 > m[0].length, para }); }
  return out;
}

function layout(g, words, W, H, fs, top) {
  const mx = W * 0.085, lh = fs * 1.36, out = []; let x = mx, y = top + fs, para = words[0]?.para, page = 0, first = true;
  const nl = (gap) => { x = mx; y += lh * gap; };
  const sp = fs * 0.26;
  for (const w of words) {
    g.font = `${w.red ? 'italic ' : ''}${fs}px ${BODY}, Georgia, serif`;
    if (w.para !== para) { nl(1.42); para = w.para; }
    const ww = g.measureText(w.s).width; if (x + ww > W - mx && x > mx) nl(1);
    if (y > H * 0.93) { page++; y = H * 0.085 + fs; x = mx; }
    out.push({ ...w, x, y, w: ww, page }); x += ww + sp; first = false;
  }
  return { out, pages: page + 1, end: y, fs };
}

let paper;
function paperTex() {
  if (paper) return paper;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#d9ccaf'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '90,66,34' : '255,248,226'},${Math.random() * 0.05})`; const s = Math.random() * 26; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, s, s * Math.random(), Math.random() * 3, 0, 7); g.fill(); }
  const v = g.createRadialGradient(256, 236, 150, 256, 256, 370); v.addColorStop(0, 'rgba(70,44,16,0)'); v.addColorStop(1, 'rgba(58,34,10,.62)'); g.fillStyle = v; g.fillRect(0, 0, 512, 512);
  paper = new THREE.CanvasTexture(c); paper.colorSpace = THREE.SRGBColorSpace; return paper;
}

export class Page {
  constructor(board, portrait, aniso) {
    this.board = board; this.size = pageSize(portrait); this.aniso = aniso; this.group = new THREE.Group(); this.words = tokens(board);
    const { w, h } = this.size, iron = new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.55, metalness: 0.5 });
    this.sheetMat = new THREE.MeshBasicMaterial({ map: paperTex(), toneMapped: false, fog: true });
    const sheet = new THREE.PlaneGeometry(w, h, 12, 8), p = sheet.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w * 2, y = p.getY(i) / h * 2; p.setZ(i, -0.012 - 0.05 * Math.max(0, Math.abs(x) - 0.75) * Math.max(0, -y)); }
    const back = new THREE.Mesh(sheet.clone(), new THREE.MeshStandardMaterial({ color: '#6d6250', side: THREE.BackSide, roughness: 1 })); back.position.z = -0.004;
    this.group.add(new THREE.Mesh(sheet, this.sheetMat), back);
    const bar = (a, b, c, x, y, z, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), iron); m.position.set(x, y, z); m.rotation.z = rz; this.group.add(m); };
    const foot = -1.6; for (const s of [-1, 1]) { bar(0.035, h / 2 + 0.12 - foot, 0.035, s * (w / 2 + 0.05), (h / 2 + 0.12 + foot) / 2, -0.03); bar(0.05, 0.03, 0.6, s * (w / 2 + 0.05), foot + 0.015, -0.03); bar(0.014, 0.09, 0.014, s * w * 0.42, h / 2 + 0.05, -0.02); }
    bar(w + 0.2, 0.035, 0.035, 0, h / 2 + 0.1, -0.03);
    this.u = { uTex: { value: null }, uTime: { value: 0 }, uShow: { value: 0 }, uTrail: { value: -20 }, uNow: { value: -9 }, uLeave: { value: 0 }, uInk: { value: INK }, uRed: { value: RED }, uPale: { value: PALE }, uDim: { value: 1 } };
    this.page = 0; this.pages = 1; this.show = 0; this.draw(); this.setPage(0);
  }
  draw() {
    const { w, h, px } = this.size, W = px, H = Math.round(px * h / w); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const hs = Math.round(W * (w < 2 ? 0.075 : 0.05)); g.font = `${hs}px ${HEAD}, Georgia, serif`;
    let hl = [''], cur; for (const s of (this.board.heading || '').split(/\s+/)) { cur = hl.at(-1); const t = cur ? cur + ' ' + s : s; if (g.measureText(t).width > W * 0.83 && cur) hl.push(s); else hl[hl.length - 1] = t; }
    this.hl = hl; this.hs = hs; const top = H * 0.075 + hs * 1.12 * hl.length + hs * 0.55;
    const max = W / w * 0.074, min = W / w * 0.05; let fs = max, l; do { l = layout(g, this.words, W, H, fs, top); fs *= 0.965; } while (l.pages > 1 && fs > min);
    this.l = l; this.pages = l.pages; this.canvas = c; this.W = W; this.H = H; this.top = top;
  }
  setPage(n) {
    this.page = n; const { W, H, l, canvas } = this, g = canvas.getContext('2d'), { w, h } = this.size; g.clearRect(0, 0, W, H); g.fillStyle = '#fff';
    const items = [];
    if (n === 0) { g.font = `${this.hs}px ${HEAD}, Georgia, serif`; this.hl.forEach((s, i) => { const y = H * 0.075 + this.hs * (0.9 + i * 1.12); g.fillText(s, W * 0.085, y); items.push({ x: W * 0.085, y, w: g.measureText(s).width, fs: this.hs, i: -6, red: false }); }); }
    l.out.forEach((o, i) => { if (o.page !== n) return; g.font = `${o.red ? 'italic ' : ''}${l.fs}px ${BODY}, Georgia, serif`; g.fillText(o.s, o.x, o.y); items.push({ ...o, fs: l.fs, i }); });
    if (this.pages > 1) { const s = `${n + 1} of ${this.pages}`; g.font = `${l.fs * 0.7}px ${BODY}, serif`; const ww = g.measureText(s).width; g.fillText(s, W * 0.915 - ww, H * 0.965); items.push({ x: W * 0.915 - ww, y: H * 0.965, w: ww, fs: l.fs * 0.7, i: -6 }); }
    const pos = [], uv = [], cen = [], a = [], rnd = [];
    for (const o of items) {
      const p = o.fs * 0.12, x0 = o.x - p, x1 = o.x + o.w + p, y0 = o.y - o.fs * 0.86, y1 = o.y + o.fs * 0.34, X = (v) => (v / W - 0.5) * w, Y = (v) => (0.5 - v / H) * h, r = [Math.random(), Math.random(), Math.random()];
      for (const [x, y] of [[x0, y1], [x1, y1], [x1, y0], [x0, y1], [x1, y0], [x0, y0]]) { pos.push(X(x), Y(y), 0.004); uv.push(x / W, 1 - y / H); cen.push(X((x0 + x1) / 2), Y((y0 + y1) / 2)); a.push(o.i, o.red ? 1 : 0); rnd.push(...r); }
    }
    const geo = new THREE.BufferGeometry(); const A = (k, d, s) => geo.setAttribute(k, new THREE.Float32BufferAttribute(d, s)); A('position', pos, 3); A('uv', uv, 2); A('cen', cen, 2); A('inf', a, 2); A('rnd', rnd, 3);
    if (this.ink) { this.ink.geometry.dispose(); this.ink.geometry = geo; }
    else {
      this.ink = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        vertexShader: `attribute vec2 cen,inf; attribute vec3 rnd; uniform float uTime,uShow,uTrail,uLeave,uNow; varying vec2 vU; varying float vA,vF,vR;
        void main(){ float lv=clamp(uLeave*1.7-rnd.x*.7,0.,1.); float sp=inf.x<-1.?0.:smoothstep(0.,16.,uTrail-inf.x); float f=max(lv,sp); f=f*f*(3.-2.*f);
          vec3 p=position; vec2 r=p.xy-cen; float now=1.-min(1.,abs(uNow-inf.x)/1.6);
          p.xy=cen+r*(1.+f*(1.2+rnd.y)+now*.07); p.z+=now*.012-f*(.3+rnd.z*3.2)*(.35+.65*step(.001,uLeave))+f*(1.-step(.001,uLeave))*rnd.z*.9; p.x+=f*(rnd.y-.5)*2.6+f*sin(uTime*.5+rnd.x*9.)*.12; p.y+=f*(.25+rnd.x*1.5)+f*sin(uTime*.4+rnd.z*9.)*.08;
          vA=smoothstep(0.,14.,uShow-inf.x)*(1.-f*f); vF=f; vR=inf.y; vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
        fragmentShader: `uniform sampler2D uTex; uniform vec3 uInk,uRed,uPale; uniform float uDim; varying vec2 vU; varying float vA,vF,vR;
        void main(){ float a=texture2D(uTex,vU).a*vA; if(a<.01)discard; vec3 c=mix(mix(uInk,uRed,vR),uPale,smoothstep(0.02,.3,vF)); gl_FragColor=vec4(c*uDim,a); #include <colorspace_fragment>
        }`.replace('; #include', ';\n#include') }));
      this.ink.frustumCulled = false; this.ink.renderOrder = 5; this.group.add(this.ink);
    }
    this.u.uTex.value?.dispose(); const t = new THREE.CanvasTexture(canvas); t.anisotropy = this.aniso; this.u.uTex.value = t;
    const own = l.out.map((o, i) => [o.page, i]).filter((o) => o[0] === n); this.from = own[0]?.[1] ?? 0; this.to = own.at(-1)?.[1] ?? 0; this.show = this.from - 14;
  }
  pageOf(i) { return this.l.out[Math.max(0, Math.min(this.l.out.length - 1, i))]?.page ?? 0; }
  dispose() { this.u.uTex.value?.dispose(); this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.group.removeFromParent(); }
}
