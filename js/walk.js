// The walkway: lays a story's boards out as stops, builds the places around them
// as the visitor comes near, and handles walking on a screen or in a headset.
import * as THREE from 'three';
import { Kit, rng, hash, canvasTex, glowTex } from './kit.js';
import { Page, pageSize } from './page.js';
import { PROPS, choose, table } from './props.js';
import { Narrator } from './narrator.js';
import { Sound } from './sound.js';

const STEP = 12, LEAD = 5, EYE = 1.62, POOL = 6, POOL_LIGHT = 3, BEGIN = 1.2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class Walk {
  constructor({ story, recordings, world, canvas, start = 0, prefs, onChange, onExit }) {
    Object.assign(this, { story, world, canvas, prefs, onChange, onExit }); this.pos = 0; this.v = 0; this.goal = null; this.stop = -1; this.keys = new Set(); this.yaw = this.pitch = 0; this.pages = new Map(); this.segs = []; this.stops = []; this.time = 0; this.narrator = new Narrator(recordings, `stories/${story.slug}/audio/`); this.off = new AbortController();
    this.plan();
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })); r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.35; r.xr.enabled = true; r.xr.setReferenceSpaceType('local-floor'); r.xr.setFoveation?.(0.6);
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#000'); this.scene.fog = new THREE.FogExp2('#000', 0.05); this.rig = new THREE.Group(); this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 260); this.camera.position.y = EYE; this.rig.add(this.camera); this.scene.add(this.rig);
    this.hemi = new THREE.HemisphereLight('#fff', '#222', 1); this.scene.add(this.hemi); this.pool = Array.from({ length: POOL }, () => { const l = new THREE.PointLight('#fff', 0, 8, 1.7); l.userData = { src: null, k: 0 }; this.scene.add(l); return l; });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(200, 40, 24), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.sky.visible = false; this.scene.add(this.sky);
    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: world.beacon || '#ffe3a8', blending: THREE.AdditiveBlending, fog: false, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })); this.scene.add(this.beacon);
    this.lighten(/Quest 2/.test(navigator.userAgent) || /[?&]light\b/.test(location.search) || Walk.light);
    this.dust(); this.title(); this.overlay(); this.panel(); this.resize(); this.listen();
    this.jump(start, true); r.setAnimationLoop((t, frame) => this.tick(t, frame));
  }
  // ---- layout ---------------------------------------------------------------
  plan() {
    let z = 0, prev = null; this.story.boards.forEach((b, i) => { const zone = this.world.pick(b, prev); let s = this.segs.at(-1); if (!s || s.zone !== zone) { s = { zone, def: this.world.zones[zone], z, L: (this.segs.length ? 0 : 4) + (this.world.zones[zone].out ? 9 : 0), idx: [] }; this.segs.push(s); } prev = zone; s.idx.push(i); s.L += STEP; z = s.z + s.L; });
    const f = this.world.finale; this.segs.push({ zone: 'end', def: f, z, L: f.length, idx: [] }); this.end = z + f.length - 4.5; this.total = z + f.length;
    this.segs.forEach((s, k) => { s.k = k; s.idx.forEach((i, j) => (this.stops[i] = { at: s.z + (k ? LEAD : LEAD + 4) + j * STEP, side: i % 2 ? 1 : -1, seg: s })); });
  }
  build(s) {
    if (!s || s.kit) return; const k = (s.kit = new Kit(rng(hash(this.story.slug + s.k)))); const st = s.idx.map((i) => ({ z: -(this.stops[i].at - s.z + 2), side: this.stops[i].side, i }));
    this.world.door(k, s.k ? this.segs[s.k - 1].zone : null, s.zone); if (s.k === 0) k.box('black', 6, 6, 0.1, 0, 2, 0.3);
    s.def.build(k, s.L, st); const hw = s.def.hw || (s.def.tallRoom ? 3.2 : 3.6);
    for (const t of st) {
      const o = -t.side, c = choose(this.story.boards[t.i]), face = (x) => -Math.sign(x) * Math.PI / 2;
      const spots = [[o, -3.7], [o, 1.1], [t.side, -4.6]];
      c.big.forEach((b, n) => { const [sd, dz] = spots[n]; const x = sd * (b.p.wall ? hw - 0.25 : b.p.along ? hw - 1.1 : hw - 0.75); k.at(x, 0, t.z + dz, b.p.along ? -Math.PI / 2 : face(x) + (b.p.wall ? 0 : sd * 0.55), () => b.p.build(k, b.t)); });
      if (c.small.length) k.at(o * 1.75, 0, t.z - 1.3, face(o) + o * 0.6, () => { table(k, Math.max(0.8, c.small.reduce((a, b) => a + (b.p.w || 0.3) + 0.08, 0.15)), 0.6); const W = c.small.reduce((a, b) => a + b.p.w + 0.08, -0.08); let x = -W / 2; for (const b of c.small) { k.at(x + b.p.w / 2, 0.78, 0, k.r.r(-0.2, 0.2), () => b.p.build(k, b.t)); x += b.p.w + 0.08; } k.light(0, 1.7, 0.5, s.def.amb[0], 3.5, 5); });
      if (c.floor) k.at(/circle/.test(c.floor.p.re.source) ? o * 1.85 : 0, 0.004, t.z - 1.3, 0, () => c.floor.p.build(k, c.floor.t));
      k.light(t.side * 0.7, 2.7, t.z + 1.5, '#ffe9c8', 3.2, 6);
    }
    k.finish(); k.group.position.z = -s.z; k.lights.forEach((l) => { l.p.z -= s.z; }); this.scene.add(k.group);
  }
  drop(s) { if (!s.kit) return; for (const l of this.pool) if (s.kit.lights.includes(l.userData.src)) l.userData.src = null; s.kit.dispose(); s.kit = null; }
  segAt(p) { return this.segs.find((s) => p < s.z + s.L) || this.segs.at(-1); }
  stream(force) {
    const k = this.segAt(this.pos).k, need = [k, k + 1, k - 1, k + 2]; const idle = Math.abs(this.v) < 0.05;
    for (const i of need.slice(0, force ? 3 : 4)) { const s = this.segs[i]; if (s && !s.kit && (force || idle || i === k || i === k + 1)) { this.build(s); if (!force) break; } } for (const s of this.segs) if (s.k < k - 2 || s.k > k + 3) this.drop(s);
    const near = this.nearest(); for (const i of [near, near + 1]) if (this.stops[i] && !this.pages.has(i) && (force || idle || Math.abs(this.stops[i].at - this.pos) < 9)) { this.addPage(i); if (!force) break; } for (const [i, p] of this.pages) if (Math.abs(i - near) > 1) { p.dispose(); this.pages.delete(i); }
  }
  addPage(i) { const p = new Page(this.story.boards[i], this.portrait && !this.xr, this.renderer.capabilities.getMaxAnisotropy() > 8 ? 8 : 4); this.pages.set(i, p); this.place(i, p); this.scene.add(p.group); }
  place(i, p) { const s = this.stops[i], [x, d] = this.xr ? [1.6, 2.1] : this.portrait ? [0.85, 2.1] : [1.35, 1.95]; const y = this.xr ? 1.55 : 1.6; p.group.position.set(s.side * x, y, -(s.at + d)); p.group.rotation.y = -Math.atan2(s.side * x, d); s.yaw = -Math.atan2(s.side * x, d); }
  nearest() { let b = 0, d = 1e9; this.stops.forEach((s, i) => { const e = Math.abs(s.at - this.pos); if (e < d) { d = e; b = i; } }); return b; }
  // ---- small scene pieces ------------------------------------------------------
  dust() { const n = 260, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([(Math.random() - 0.5) * 9, Math.random() * 4, -Math.random() * 12], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); this.motes = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), size: 0.045, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffe8c4' })); this.motes.frustumCulled = false; this.scene.add(this.motes); }
  title() { const t = canvasTex('title-' + this.story.slug, 1024, 512, (g) => { g.fillStyle = '#efe3c8'; g.textAlign = 'center'; let f = 150; do { g.font = `${f}px "Goudy Bookletter 1911", Georgia, serif`; f -= 4; } while (g.measureText(this.story.title).width > 960); g.fillText(this.story.title, 512, 250); g.font = 'italic 52px "Sorts Mill Goudy", Georgia, serif'; g.fillText(`${this.story.author}, ${this.story.year}`, 512, 345); }); this.name = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, toneMapped: false, depthWrite: false })); this.name.position.set(0, 1.85, -5.4); this.name.renderOrder = 6; this.scene.add(this.name); }
  // A veil in front of the eyes: narrows the view while gliding in a headset, and blinks to black for jumps.
  overlay() { this.veil = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uV: { value: 0 }, uB: { value: 1 } }, vertexShader: 'varying vec2 p; void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p; uniform float uV,uB; void main(){ float r=length(p); gl_FragColor=vec4(0.,0.,0.,max(uB,uV*smoothstep(.22,.5,r)));}' })); this.veil.position.z = -0.4; this.veil.renderOrder = 100; this.veil.frustumCulled = false; this.camera.add(this.veil); this.black = 1; this.blackTo = 0; }
  // Buttons at waist height for headsets: pointed at with a controller, a hand or a look and pinch.
  panel() { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; this.pc = c; const t = (this.pt = new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; this.plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.23), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false, transparent: true })); this.plaque.position.set(0, 0.92, -0.85); this.plaque.rotation.x = -0.75; this.plaque.visible = false; this.plaque.renderOrder = 20; this.rig.add(this.plaque); }
  drawPanel() {
    const g = this.pc.getContext('2d'), n = this.prefs; this.buttons = [['Back', () => this.go(-1)], ['Next', () => this.go(1)], [this.mute ? 'No voice here' : n.voice ? 'Narrator on' : 'Narrator off', () => this.set('voice', !n.voice)], [n.fade ? 'Words fade' : 'Words stay', () => this.set('fade', !n.fade)], [n.jump ? 'Move: jump' : 'Move: walk', () => this.set('jump', !n.jump)], ['Leave', () => this.session?.end()]];
    g.clearRect(0, 0, 1024, 256); this.buttons.forEach(([s], i) => { const x = (i % 3) * 341 + 6, y = i < 3 ? 6 : 132; g.fillStyle = this.hot === i || this.pressed === i ? '#8f1710' : 'rgba(22,17,15,.94)'; g.beginPath(); g.roundRect(x, y, 329, 118, 14); g.fill(); g.fillStyle = '#efe3c8'; g.font = '46px "Sorts Mill Goudy", Georgia, serif'; g.textAlign = 'center'; g.fillText(s, x + 164, y + 75); }); this.pt.needsUpdate = true;
  }
  // ---- walking ---------------------------------------------------------------
  go(d) {
    const p = this.pages.get(this.stop); if (p && d > 0 && p.page < p.pages - 1) { p.setPage(p.page + 1); p.u.uShow.value = p.show; return; } if (p && d < 0 && p.page > 0) { p.setPage(p.page - 1); return; }
    const here = this.pos, list = this.stops.map((s) => s.at).concat(this.end); const t = d > 0 ? list.findIndex((a) => a > here + 0.6) : list.findLastIndex((a) => a < here - 0.6); if (t < 0) { if (d < 0) this.goal = BEGIN; else this.finish(); return; }
    if (this.prefs.jump || calm.matches) this.blink(() => this.jump(t, true)); else this.goal = list[t];
  }
  finish() { if (this.xr) this.session.end(); else this.onExit(true); }
  jump(i, hard) { this.goal = null; this.v = 0; this.pos = i >= this.stops.length ? this.end : i === 0 && this.stop < 0 && this.time === 0 ? BEGIN : this.stops[i].at; this.yaw = this.pitch = 0; if (hard) { this.stream(true); this.mood(1e3); this.lamps(1e3); } }
  blink(fn) { this.blackTo = 1; this.after = fn; }
  set(k, v) { this.prefs[k] = v; if (k === 'voice') { if (v) this.read(); else this.narrator.stop(); } if (k === 'sound') this.sound?.set(v); this.drawPanel(); this.onChange({ prefs: this.prefs }); }
  read() {
    const i = this.stop, b = this.story.boards[i]; if (!b || !this.prefs.voice) return; if (!this.narrator.available(b)) { this.prefs.voice = false; this.mute = true; this.drawPanel(); this.onChange({ prefs: this.prefs, note: 'This browser has no English reading voice, so the narrator can’t speak here.' }); return; }
    this.startSound(); this.narrator.fetch(this.story.boards[i + 1]); this.said = 0; this.narrator.speak(b, (f) => { this.said = f; }, (ok) => { this.onChange(ok ? { done: true } : { note: 'The reading voice stopped. Turn the narrator off and on to try again.' }); });
  }
  arrive(i) { this.narrator.stop(); this.said = null; this.stop = i; const b = this.story.boards[i]; this.onChange({ stop: i, board: b, ended: i < 0 && this.pos > this.stops.at(-1).at + 3 }); if (b) { const p = this.pages.get(i); if (p) { p.u.uLeave.value = 0; p.u.uTrail.value = -20; if (p.page) p.setPage(0); } this.read(); } }
  // ---- light mode: for headsets with a weaker graphics chip ----------------------
  // Lamps are the main cost for every pixel drawn, so light mode keeps the nearest few and blurs the edge of
  // the view more. A Quest 2 starts this way; any other headset that can't keep up is switched by pace().
  lighten(on) { this.light = !!on; this.pool.forEach((l, i) => { l.visible = !on || i < POOL_LIGHT; if (!l.visible) { l.userData.src = null; l.userData.k = 0; } }); this.renderer.xr.setFoveation?.(on ? 1 : 0.6); }
  pace(ms) {
    const d = ms - (this.was ?? ms); this.was = ms; if (this.light || this.session.visibilityState !== 'visible' || d <= 0) return; const f = (this.frames ||= []); f.push(d); if (f.length < 240) return;
    f.sort((a, b) => a - b); const typical = f[120]; this.frames = []; this.slow = typical > 1250 / (this.session.frameRate || 72) ? (this.slow || 0) + 1 : 0;
    if (this.slow > 1 && !this.after) { Walk.light = true; this.blink(() => { this.lighten(true); this.lamps(1e3); }); }
  }
  // ---- each frame --------------------------------------------------------------
  mood(dt) {
    const s = this.segAt(this.pos + 0.6), d = s.def, k = dt > 99 ? 1e3 : 1.3; const C = (this.tmp ||= new THREE.Color()); const f = this.scene.fog; f.color.lerp(C.set(d.fog[0]), 1 - Math.exp(-k * dt)); f.density = damp(f.density, d.fog[1], k, dt); this.scene.background.copy(f.color); this.hemi.color.lerp(C.set(d.amb[0]), 1 - Math.exp(-k * dt)); this.hemi.groundColor.lerp(C.set(d.amb[1]), 1 - Math.exp(-k * dt)); this.hemi.intensity = damp(this.hemi.intensity, d.amb[2] * (this.light ? 1.45 : 1), k, dt);
    if (this.seg !== s) { this.seg = s; const sk = d.sky || this.segs[s.k + 1]?.def.sky || this.segs[s.k - 1]?.def.sky; this.sky.visible = !!sk; if (sk) { this.sky.material.map = sk(); this.sky.material.needsUpdate = true; } this.sound?.to(d.sound || {}); }
  }
  lamps(dt) {
    const all = []; for (const s of this.segs) if (s.kit) for (const l of s.kit.lights) { const dz = -l.p.z - this.pos; all.push([Math.abs(dz - 1.5) * (dz < -1 ? 2 : 1) + Math.abs(l.p.x) * 0.1 - l.power * 0.06, l]); } all.sort((a, b) => a[0] - b[0]); const pool = this.pool.filter((l) => l.visible); const want = new Set(all.slice(0, pool.length).map((a) => a[1])); const have = new Set(pool.map((p) => p.userData.src)); const free = [...want].filter((l) => !have.has(l));
    for (const p of pool) { const u = p.userData; if (u.src && want.has(u.src)) u.k = Math.min(1, u.k + dt * 2.2); else { u.k = Math.max(0, u.k - dt * 3); if (u.k <= 0 || dt > 99) { u.src = free.pop() || null; u.k = dt > 99 ? 1 : 0; if (u.src) { p.position.copy(u.src.p); p.color.copy(u.src.color); p.distance = u.src.dist * 1.5; } } } const l = u.src; p.intensity = l ? l.power * 1.9 * u.k * (l.flicker ? 1 + l.flicker * (Math.sin(this.time * 11 + l.p.x) * 0.5 + Math.sin(this.time * 23.7) * 0.5) : 1) : 0; }
  }
  tick(ms, frame) {
    const now = ms / 1000, dt = Math.min(0.06, this.last ? now - this.last : 0.016); this.last = now; this.time += dt; const T = this.time, xr = this.xr;
    // input
    let push = 0; if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) push = 1; if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) push = -1; if (xr) push = this.sticks() || push; if (this.wheel) { push = clamp(this.wheel / 60, -1.4, 1.4); this.wheel *= Math.exp(-dt * 5); if (Math.abs(this.wheel) < 4) this.wheel = 0; }
    const top = xr ? 1.5 : 2.6; if (push) this.goal = null; let want = push * (xr ? 1.5 : 2.2); if (this.goal !== null) { const d = this.goal - this.pos; want = Math.sign(d) * Math.min(top, Math.abs(d) * 1.5 + 0.04); if (Math.abs(d) < 0.02) { this.pos = this.goal; this.goal = null; this.v = want = 0; } }
    this.v = damp(this.v, want, xr ? 6 : 4, dt); if (this.goal !== null && Math.abs(this.v * dt) > Math.abs(this.goal - this.pos)) { this.pos = this.goal; this.goal = null; this.v = 0; } else this.pos = clamp(this.pos + this.v * dt, BEGIN, this.end); this.rig.position.z = -this.pos; if (xr) this.camera.position.x ||= 0;
    this.stride = (this.stride || 0) + Math.abs(this.v) * dt; if (this.stride > 0.82) { this.stride = 0; this.sound?.step(!this.seg?.def.out); }
    this.stream(); this.mood(dt); this.lamps(dt);
    // which board are we at?
    const n = this.nearest(), gap = this.pos - this.stops[n].at, here = gap > -1.6 && gap < 1.4 ? n : -1; if (here !== this.stop) this.arrive(here);
    for (const [i, p] of this.pages) {
      const g = this.pos - this.stops[i].at, u = p.u; p.group.visible = g > -15 && g < 9; u.uTime.value = T; const lit = smooth(-9, -2.5, g); p.sheetMat.color.setScalar(0.2 + 0.66 * lit * (1 - smooth(2, 6, g))); u.uDim.value = 1;
      if (g > -5.5) p.show += dt * 95; else if (g < -7) p.show = p.from - 14; u.uShow.value = Math.min(p.show, 1e4);
      const gone = g > 0.12 && this.prefs.fade; if (g < -3) u.uLeave.value = 0; else u.uLeave.value = clamp(u.uLeave.value + (gone ? dt / 2.8 : g < 0.06 ? -dt * 2 : 0), 0, 1);
      if (i === this.stop && this.said != null) { const w = this.said * p.words.length; const pg = p.pageOf(Math.floor(w)); if (pg !== p.page && this.narrator.busy) { p.setPage(pg); u.uTrail.value = p.from - 20; } u.uNow.value = this.narrator.busy ? w : -9; const tr = this.prefs.fade && this.said > 0 ? w - (this.said >= 1 ? -18 : 9) : -20; if (this.said > 0) u.uTrail.value = damp(u.uTrail.value, tr, tr < u.uTrail.value ? 8 : 1.6, dt); } else u.uNow.value = -9;
      if (i === this.stop && !this.prefs.voice && u.uTrail.value > -19) u.uTrail.value = damp(u.uTrail.value, -20, 2, dt);
    }
    // eyes
    if (!xr) {
      const s = this.stops[n], w = gap < 0 ? smooth(-4.2, -0.3, gap) : 1 - smooth(0.2, 1.6, gap); if (Math.abs(this.v) > 0.4 && !this.drag) { this.yaw = damp(this.yaw, 0, 1.2, dt); this.pitch = damp(this.pitch, 0, 1.2, dt); }
      const base = (s.yaw || 0) * w * (this.portrait ? 1 : 0.56); this.look = this.look === undefined ? base : damp(this.look, base, 7, dt); const m = this.drift || (this.drift = { x: 0, y: 0 }); const sway = calm.matches ? 0 : 1; const bob = sway * Math.min(1, Math.abs(this.v) / 2) * 0.016;
      this.camera.rotation.set(this.pitch - 0.045 * w + sway * Math.sin(T * 0.6) * 0.003, this.look + this.yaw + sway * Math.sin(T * 0.43) * 0.004, 0, 'YXZ'); this.camera.position.set(0, EYE + Math.sin(this.pos * 7.6) * bob, 0);
    }
    this.sky.position.z = this.beacon.position.z = -this.pos; const far = this.total - this.pos; this.beacon.position.set(0, 1.9, -this.total + 0.5); this.beacon.scale.setScalar(1.2 + far * 0.012); this.beacon.material.opacity = (this.seg?.def.out ? 0 : 0.42) * (0.85 + 0.15 * Math.sin(T * 0.8)); this.sky.rotation.y = calm.matches ? 0 : T * 0.002;
    this.motes.position.z = -Math.floor(this.pos / 6) * 6; this.motes.position.y = Math.sin(T * 0.2) * 0.15; this.motes.position.x = Math.sin(T * 0.13) * 0.3; this.name.material.opacity = 1 - smooth(2, 4.2, this.pos); this.name.visible = this.pos < 4.4;
    for (const s of this.segs) if (s.kit) { s.kit.group.visible = s.k >= this.seg.k - 1 && s.k <= this.seg.k + 2; if (s.kit.group.visible) for (const [o, how] of s.kit.anims) { if (typeof how === 'function') how(o, T, dt); else if (how === 'flicker') { const b = (o.userData.b ||= o.scale.x); o.scale.setScalar(b * (0.92 + 0.08 * Math.sin(T * 13 + o.position.x * 9) + 0.05 * Math.sin(T * 27 + o.position.z))); } else if (how === 'drift') o.position.x += Math.sin(T * 0.1 + o.position.z) * dt * 0.12; else if (how === 'spin') o.rotation.z += dt * 0.25; else if (how === 'turn') o.rotation.y += dt * 0.08; } }
    this.black = this.after ? Math.min(1, this.black + dt * 5) : Math.max(this.blackTo ? 1 : 0, this.black - dt * 2.2); if (this.after && this.black >= 1) { const f = this.after; this.after = null; this.blackTo = 0; f(); } const V = this.veil.material.uniforms; V.uB.value = this.black; V.uV.value = damp(V.uV.value, xr && Math.abs(this.v) > 0.15 ? 0.92 : 0, 5, dt); this.veil.visible = V.uB.value > 0.004 || V.uV.value > 0.01;
    if (xr && frame) { this.pace(ms); this.pointers(frame); } this.renderer.render(this.scene, this.camera);
  }
  // ---- headset -------------------------------------------------------------------
  sticks() { let p = 0; for (const s of this.session.inputSources) { const a = s.gamepad?.axes; if (!a || a.length < 4) continue; if (Math.abs(a[3]) > 0.25) p = -a[3]; if (Math.abs(a[2]) > 0.7) { if (!this.turned) { this.turned = true; this.rig.rotation.y -= Math.sign(a[2]) * Math.PI / 6; } this.lastTurn = this.time; } } if (this.time - (this.lastTurn || 0) > 0.15) this.turned = false; return p; }
  hit(m) { const ray = (this.ray ||= new THREE.Raycaster()); this.rig.updateMatrixWorld(); ray.ray.origin.setFromMatrixPosition(m).applyMatrix4(this.rig.matrixWorld); ray.ray.direction.set(0, 0, -1).transformDirection(m).transformDirection(this.rig.matrixWorld); const h = ray.intersectObject(this.plaque)[0]; if (!h) return -1; return Math.min(2, Math.floor(h.uv.x * 3)) + (h.uv.y > 0.5 ? 0 : 3); }
  pointers(frame) {
    const ref = this.renderer.xr.getReferenceSpace(); let hot = -1, n = 0; this.beams ||= []; for (const s of this.session.inputSources) { if (s.targetRayMode !== 'tracked-pointer') continue; const p = frame.getPose(s.targetRaySpace, ref); if (!p) continue; const m = new THREE.Matrix4().fromArray(p.transform.matrix); const h = this.hit(m); if (h >= 0) hot = h; let b = this.beams[n]; if (!b) { b = this.beams[n] = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.003, 1, 6).translate(0, 0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#efe3c8', transparent: true, opacity: 0.55, fog: false })); b.matrixAutoUpdate = false; this.rig.add(b); } b.matrix.copy(m); b.visible = true; n++; } for (let i = n; i < this.beams.length; i++) this.beams[i].visible = false; if (hot !== this.hot) { this.hot = hot; this.drawPanel(); }
  }
  async enterVR() {
    const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }); this.session = s; this.xr = true; s.addEventListener('end', () => { this.xr = false; this.session = null; this.plaque.visible = false; this.rig.rotation.y = 0; this.beams?.forEach((b) => (b.visible = false)); this.replace(); this.onChange({ vr: false }); setTimeout(() => !this.off.signal.aborted && this.resize(), 50); });
    // Two kinds of pointing. A controller or a Quest hand has a ray all the time. On Apple Vision Pro there is
    // no ray until a pinch: it starts along the gaze and then follows the hand, so what was looked at is
    // read when the pinch starts and acted on when it ends. A press that misses the buttons walks on.
    const aim = (e) => { const p = e.frame.getPose(e.inputSource.targetRaySpace, this.renderer.xr.getReferenceSpace()); return p ? this.hit(new THREE.Matrix4().fromArray(p.transform.matrix)) : null; };
    const held = new Map(); s.addEventListener('selectstart', (e) => { const h = aim(e); held.set(e.inputSource, h); if (h !== null && h >= 0) { this.pressed = h; this.drawPanel(); } });
    s.addEventListener('select', (e) => { const h = held.has(e.inputSource) ? held.get(e.inputSource) : aim(e); if (h === null) return; if (h >= 0) this.buttons[h][1](); else this.go(1); });
    s.addEventListener('selectend', (e) => { held.delete(e.inputSource); this.pressed = -1; this.drawPanel(); }); s.addEventListener('squeeze', () => this.go(-1));
    this.frames = []; this.was = undefined; this.slow = 0; this.renderer.xr.setFramebufferScaleFactor(this.light ? 0.85 : 1); await this.renderer.xr.setSession(s); this.lighten(this.light); this.look = undefined; this.camera.rotation.set(0, 0, 0); this.plaque.visible = true; this.drawPanel(); this.replace(); this.onChange({ vr: true });
  }
  replace() { for (const p of this.pages.values()) p.dispose(); this.pages.clear(); this.stream(true); }
  // ---- screen --------------------------------------------------------------------
  resize() {
    if (this.xr) return; const w = this.canvas.parentElement.clientWidth || innerWidth, h = this.canvas.parentElement.clientHeight || innerHeight, a = w / h, was = this.portrait; this.portrait = a < 1.05; this.renderer.setSize(w, h, false); const c = this.camera; c.aspect = a; const half = this.portrait ? pageSize(true).w * 0.545 / 2.27 : 0; c.fov = this.portrait ? clamp(2 * Math.atan(half / a) * 180 / Math.PI, 60, 82) : a < 1.5 ? 60 + (1.5 - a) * 30 : 60; c.updateProjectionMatrix(); if (was !== undefined && was !== this.portrait) this.replace();
  }
  listen() {
    const o = { signal: this.off.signal }, c = this.canvas; addEventListener('resize', () => this.resize(), o); new ResizeObserver(() => !this.off.signal.aborted && this.resize()).observe(c.parentElement);
    addEventListener('keydown', (e) => { if (e.target.closest?.('dialog,select,input') || e.metaKey || e.ctrlKey) return; if (/^(KeyW|KeyS|ArrowUp|ArrowDown)$/.test(e.code)) { this.keys.add(e.code); e.preventDefault(); } if ((e.code === 'Space' && !e.target.closest?.('button')) || e.code === 'ArrowRight' || e.code === 'KeyD') { this.go(1); e.preventDefault(); } if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.go(-1); }, o);
    addEventListener('keyup', (e) => this.keys.delete(e.code), o); addEventListener('blur', () => this.keys.clear(), o); c.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel = clamp((this.wheel || 0) + (e.deltaMode ? e.deltaY * 30 : e.deltaY) * 0.5, -130, 130); }, { ...o, passive: false });
    c.addEventListener('pointerdown', (e) => { this.drag = { x: e.clientX, y: e.clientY }; c.setPointerCapture(e.pointerId); }, o); c.addEventListener('pointermove', (e) => { if (!this.drag) return; const k = 0.0032 * (this.portrait ? 1.5 : 1); this.yaw = clamp(this.yaw + (e.clientX - this.drag.x) * k, -2.9, 2.9); this.pitch = clamp(this.pitch + (e.clientY - this.drag.y) * k, -1, 1); this.drag = { x: e.clientX, y: e.clientY }; }, o); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => (this.drag = null), o);
    document.addEventListener('visibilitychange', () => { if (this.xr) return; if (document.hidden) { this.narrator.stop(); this.sound?.c.suspend(); } else this.sound?.resume(); }, o);
  }
  startSound() { if (this.sound) return; try { this.sound = new Sound(); this.sound.set(this.prefs.sound); this.sound.resume(); this.narrator.ctx = this.sound.c; if (this.seg) this.sound.to(this.seg.def.sound || {}); } catch { this.sound = null; } }
  dispose() { this.off.abort(); this.narrator.stop(); this.sound?.close(); this.session?.end(); this.renderer.setAnimationLoop(null); this.segs.forEach((s) => this.drop(s)); this.pages.forEach((p) => p.dispose()); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
