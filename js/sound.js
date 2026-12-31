// All ambience is synthesised, so there are no sound files to load. A zone asks
// for a mix such as { wind: .4, drone: .3, tick: 1 } and the engine fades to it.
export class Sound {
  constructor() {
    const c = (this.c = new (window.AudioContext || window.webkitAudioContext)()); this.on = true; this.out = c.createGain(); this.out.gain.value = 0.8; this.out.connect(c.destination); this.ch = {}; this.mix = {};
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    const ir = c.createBuffer(2, c.sampleRate * 3, c.sampleRate); for (let k = 0; k < 2; k++) { const b = ir.getChannelData(k); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 3.2); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.35; this.rev.connect(rg).connect(this.out);
    const chan = (k) => { const g = c.createGain(); g.gain.value = 0; g.connect(this.out); g.connect(this.rev); return (this.ch[k] = g); };
    const nz = (k, type, f, q, lfo, depth) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const o = c.createOscillator(), og = c.createGain(); o.frequency.value = lfo; og.gain.value = depth; o.connect(og).connect(b.frequency); o.start(); s.connect(b).connect(chan(k)); s.start(); };
    nz('wind', 'bandpass', 380, 1.4, 0.07, 210); nz('street', 'lowpass', 150, 0.6, 0.11, 50);
    const tone = (k, fs, type, cut) => { const g = chan(k), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.connect(g); fs.forEach((x, i) => { const o = c.createOscillator(); o.type = type; o.frequency.value = x; o.detune.value = i * 5 - 6; const a = c.createGain(); a.gain.value = 0.3 / fs.length; o.connect(a).connect(f); o.start(); }); };
    tone('drone', [41.2, 41.5, 61.9, 82.1], 'sawtooth', 190); tone('dread', [38.9, 55, 58.3, 77.9], 'sawtooth', 260); tone('held', [392, 392.8, 587.3, 784], 'sine', 2400);
    for (const k of ['tick', 'bell', 'fire', 'phone', 'bird', 'drip', 'waltz', 'clock']) chan(k);
    this.timer = setInterval(() => this.beat(), 250); this.t = 0;
  }
  to(mix) { this.mix = mix; const t = this.c.currentTime; for (const k in this.ch) this.ch[k].gain.setTargetAtTime(mix[k] || 0, t, 1.6); }
  ping(k, f, dur, vol, type = 'sine', at = 0) { const c = this.c, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.ch[k]); o.start(t); o.stop(t + dur + 0.05); return o; }
  puff(k, f, dur, vol, at = 0) { const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(this.ch[k]); s.start(t, Math.random() * 3); s.stop(t + dur); }
  beat() {
    if (!this.on || this.c.state !== 'running') return; const n = this.t++, m = this.mix;
    if (m.tick && n % 4 === 0) this.puff('tick', n % 8 ? 2100 : 1700, 0.05, 0.5);
    if (m.bell && n % 44 === 6) [1, 2.01, 2.74, 5.4].forEach((r, i) => this.ping('bell', 98 * r, 6 - i, 0.3 / (i + 1)));
    if (m.fire && Math.random() < 0.6) this.puff('fire', 700 + Math.random() * 2600, 0.03 + Math.random() * 0.07, Math.random() * 0.6, Math.random() * 0.2);
    if (m.phone && n % 12 < 6 && n % 12 !== 2 && n % 12 !== 3) for (let i = 0; i < 5; i++) this.ping('phone', i % 2 ? 1180 : 1010, 0.16, 0.09, 'triangle', i * 0.05);
    if (m.bird && Math.random() < 0.09) { const f = 2300 + Math.random() * 1500; for (let i = 0; i < 4; i++) { const o = this.ping('bird', f, 0.1, 0.07, 'sine', i * 0.13); o.frequency.linearRampToValueAtTime(f * 1.3, this.c.currentTime + i * 0.13 + 0.09); } }
    // A slow minor waltz, a bar every six beats, that stops dead when the dancers do.
    if (m.waltz && performance.now() / 1000 % 22 < 16) { const bar = Math.floor(n / 6) % 8, q = n % 6, root = [110, 110, 146.8, 110, 87.3, 98, 82.4, 110][bar], third = [1.2, 1.2, 1.2, 1.2, 1.26, 1.26, 1.26, 1.2][bar]; if (q === 0) this.ping('waltz', root, 0.9, 0.3, 'triangle'); if (q === 2 || q === 4) for (const r of [2, 2 * third, 3]) this.ping('waltz', root * r, 0.35, 0.07, 'triangle'); const tune = [[4, 0, 4.8, 0, 6, 0], [5.99, 0, 5.34, 0, 4.8, 0], [4, 0, 4.8, 6, 5.34, 4.8], [6, 0, 0, 0, 4.8, 0], [5.04, 0, 6, 0, 8, 0], [7.56, 0, 6, 0, 5.04, 0], [5.04, 0, 6, 5.04, 4.5, 4], [4, 0, 0, 0, 0, 0]][bar][q]; if (tune) { const o = this.ping('waltz', root * tune, 0.7, 0.13); o.detune.value = Math.random() * 14 - 7; } }
    if (m.clock && n % 8 === 0) { [1, 2.41, 3.87, 5.13].forEach((r, i) => this.ping('clock', 73 * r, 1.5 - i * 0.3, 0.42 / (i + 1))); this.puff('clock', 420, 0.07, 0.5); }
    if (m.drip && Math.random() < 0.05) this.ping('drip', 900 + Math.random() * 500, 0.12, 0.2);
  }
  step(hard) { if (this.on && this.c.state === 'running') { this.ch.step ||= (() => { const g = this.c.createGain(); g.gain.value = 0.5; g.connect(this.out); g.connect(this.rev); return g; })(); this.puff('step', hard ? 320 : 180, 0.1, hard ? 0.5 : 0.35); } }
  set(on) { this.on = on; this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.c.currentTime, 0.2); }
  resume() { return this.c.resume(); }
  close() { clearInterval(this.timer); this.c.close(); }
}
