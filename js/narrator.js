// Reads a board aloud. Uses board.audio (a recording) when there is one, and the
// browser's own reading voice otherwise. Reports progress from 0 to 1.
export class Narrator {
  constructor() { this.id = 0; this.synth = window.speechSynthesis; this.voice = null; this.pick(); this.synth?.addEventListener?.('voiceschanged', () => this.pick()); }
  pick() {
    const v = this.synth?.getVoices() || []; const en = v.filter((x) => /^en/i.test(x.lang));
    const score = (x) => (/GB/i.test(x.lang) ? 4 : 0) + (/natural|premium|enhanced|neural/i.test(x.name) ? 5 : 0) + (/daniel|arthur|george|ryan|male/i.test(x.name) && !/female/i.test(x.name) ? 2 : 0) - (/compact|espeak/i.test(x.name) ? 3 : 0);
    this.voice = en.sort((a, b) => score(b) - score(a))[0] || null;
  }
  available(board) { return !!(board?.audio || this.voice); }
  stop() { this.id++; clearInterval(this.timer); this.synth?.cancel(); this.audio?.pause(); this.audio = null; this.busy = false; }
  speak(board, onProgress, onEnd) {
    this.stop(); const id = this.id, live = () => id === this.id; this.busy = true;
    const done = (ok) => { if (!live()) return; clearInterval(this.timer); this.busy = false; if (ok) onProgress(1); onEnd(ok); };
    if (board.audio) { const a = (this.audio = new Audio(board.audio)); a.ontimeupdate = () => live() && a.duration && onProgress(a.currentTime / a.duration); a.onended = () => done(true); a.onerror = () => done(false); a.play().catch(() => done(false)); return; }
    if (!this.voice) return done(false);
    const text = board.narration || board.text; const parts = text.match(/[^.!?]+(?:[.!?]+["'”’)]*\s*|$)/g) || [text]; let k = 0, off = 0;
    const next = () => {
      if (!live()) return; if (k >= parts.length) return done(true);
      const s = parts[k++], base = off; off += s.length; if (!s.trim()) return next();
      const u = new SpeechSynthesisUtterance(s.trim()); u.voice = this.voice; u.lang = this.voice.lang; u.rate = 0.88; u.pitch = 0.92; let exact = false; const t0 = { v: 0 };
      u.onstart = () => { t0.v = performance.now(); clearInterval(this.timer); this.timer = setInterval(() => { if (live() && !exact) onProgress((base + Math.min(s.length, (performance.now() - t0.v) / 1000 * 13.5)) / text.length); }, 120); };
      u.onboundary = (e) => { exact = true; if (live()) onProgress((base + e.charIndex) / text.length); };
      u.onend = next; u.onerror = () => done(false); this.utter = u; this.synth.speak(u);
    }; next();
  }
}
