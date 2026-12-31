"""Record the narrator for a story.

    pip install kokoro-onnx soundfile      (ffmpeg must be installed too)
    python tools/narrate.py war-in-heaven --models <folder with kokoro-v1.0.onnx and voices-v1.0.bin>

The two model files are on https://github.com/thewh1teagle/kokoro-onnx/releases.
Only boards whose narration changed since the last run are recorded again. The site
ignores a recording whose text no longer matches, and uses the device's voice instead.
"""
import argparse, json, re, subprocess, tempfile
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

# Spellings that the voice would otherwise get wrong. Used for speech only.
SAY = {"Colquhoun": "Cahoon", "Manasseh": "Manassa", "Mr.": "Mister", "Mrs.": "Missus", "Dr.": "Doctor"}

def fnv(s):  # the same hash as hash() in js/kit.js
    h = 2166136261
    for c in s:
        h = ((h ^ ord(c)) * 16777619) & 0xFFFFFFFF
    return h

p = argparse.ArgumentParser(); p.add_argument("slug"); p.add_argument("--models", required=True); p.add_argument("--voice", default="bm_george"); p.add_argument("--speed", type=float, default=0.88)
p.add_argument("--only", help="comma-separated board ids"); p.add_argument("--shard", default="0/1"); a = p.parse_args()
root = Path(__file__).resolve().parent.parent / "stories" / a.slug; out = root / "audio"; out.mkdir(exist_ok=True)
boards = json.loads((root / "story.json").read_text())["boards"]; k, n = map(int, a.shard.split("/"))
voice = Kokoro(str(Path(a.models) / "kokoro-v1.0.onnx"), str(Path(a.models) / "voices-v1.0.bin"))
for i, b in enumerate(boards):
    if i % n != k or (a.only and b["id"] not in a.only.split(",")): continue
    text = b["narration"]; h = fnv(text); f = out / f"{b['id']}.{h:08x}.mp3"
    if f.exists(): continue
    for old in out.glob(f"{b['id']}.*.mp3"): old.unlink()
    parts = []
    for x, y in SAY.items(): text = text.replace(x, y)
    for s in re.findall(r"[^.!?]+[.!?]*[\"')\]]*\s*", text):
        if not re.search(r"\w", s): continue
        w, rate = voice.create(s.strip(), voice=a.voice, speed=a.speed, lang="en-gb"); parts += [w, np.zeros(int(rate * 0.32), w.dtype)]
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        sf.write(t.name, np.concatenate(parts), rate)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", t.name, "-af", "loudnorm=I=-18:TP=-2", "-ar", "24000", "-ac", "1", "-b:a", "48k", str(f)], check=True)
    print(b["id"], round(sum(map(len, parts)) / rate), "s", flush=True)
have = {b["id"]: f"{b['id']}.{fnv(b['narration']):08x}.mp3" for b in boards}
(out / "index.json").write_text(json.dumps({i: f for i, f in have.items() if (out / f).exists()}, indent=1) + "\n")
