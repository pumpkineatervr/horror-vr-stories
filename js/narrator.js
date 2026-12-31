// Reads a board aloud. A recording is used when the story has one (see tools/narrate.py)
// and the device's own reading voice otherwise. Reports progress from 0 to 1.
import { hash } from './kit.js';

export class Narrator {
  // recordings: { boardId: 'boardId.<hash of its narration>.mp3' }, found under base
  constructor(recordings = {}, base = '') { this.rec = recordings; this.base = base; this.cache = new Map(); this.id = 0; this.synth = window.speechSynthesis; this.voice = null; this.pick(); this.synth?.addEventListener?.('voiceschanged', () => this.pick()); }
  pick() {
    if (!window.SpeechSynthesisUtterance) return; const v = this.synth?.getVoices() || []; const en = v.filter((x) => /^en/i.test(x.lang));
    const score = (x) => (/GB/i.test(x.lang) ? 4 : 0) + (/natural|premium|enhanced|neural/i.test(x.name) ? 5 : 0) + (/daniel|arthur|george|ryan|male/i.test(x.name) && !/female/i.test(x.name) ? 2 : 0) - (/compact|espeak/i.test(x.name) ? 3 : 0);
    this.voice = en.sort((a, b) => score(b) - score(a))[0] || null;
  }
  words(b) { return b.narration || b.text; }
  // A recording counts only while its text is unchanged.
  file(b) { if (b?.audio) return b.audio; const f = this.rec[b?.id]; return f && f.includes(hash(this.words(b)).toString(16).padStart(8, '0')) ? this.base + f : null; }
  available(b) { return !!(this.file(b) || this.voice); }
  fetch(b) {
    const f = this.file(b); if (!f || !this.ctx) return null;
    if (!this.cache.has(f)) { if (this.cache.size > 3) this.cache.delete(this.cache.keys().next().value); const p = fetch(f).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((d) => new Promise((ok, no) => this.ctx.decodeAudioData(d, ok, no))); p.catch(() => this.cache.delete(f)); this.cache.set(f, p); }
    return this.cache.get(f);
  }
  stop() { this.id++; clearInterval(this.timer); this.synth?.cancel(); try { this.src?.stop(); } catch {} this.src = null; this.busy = false; }
  async speak(b, onProgress, onEnd) {
    this.stop(); const id = this.id, live = () => id === this.id; this.busy = true; const done = (ok) => { if (!live()) return; clearInterval(this.timer); this.busy = false; if (ok) onProgress(1); onEnd(ok); };
    const rec = this.fetch(b);
    if (rec) try {
      const buf = await rec; if (!live()) return; const c = this.ctx, s = (this.src = c.createBufferSource()); s.buffer = buf; s.connect(c.destination); s.onended = () => done(true); const t = c.currentTime; s.start();
      this.timer = setInterval(() => live() && onProgress(Math.min(1, (c.currentTime - t) / buf.duration)), 100); return;
    } catch { if (!live()) return; }
    if (this.voice) this.say(this.words(b), live, onProgress, done); else done(false);
  }
  say(text, live, onProgress, done) {
    const parts = text.match(/[^.!?]+(?:[.!?]+["'”’)]*\s*|$)/g) || [text]; let k = 0, off = 0;
    const next = () => {
      if (!live()) return; if (k >= parts.length) return done(true);
      const s = parts[k++], base = off; off += s.length; if (!s.trim()) return next();
      const u = new SpeechSynthesisUtterance(s.trim()); u.voice = this.voice; u.lang = this.voice.lang; u.rate = 0.88; u.pitch = 0.92; let exact = false, t0 = 0;
      u.onstart = () => { t0 = performance.now(); clearInterval(this.timer); this.timer = setInterval(() => { if (live() && !exact) onProgress((base + Math.min(s.length, (performance.now() - t0) / 1000 * 13.5)) / text.length); }, 120); };
      u.onboundary = (e) => { exact = true; if (live()) onProgress((base + e.charIndex) / text.length); };
      u.onend = next; u.onerror = () => done(false); this.utter = u; this.synth.speak(u);
    }; next();
  }
}
