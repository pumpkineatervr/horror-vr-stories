"""Record the narrator for a story.

With ElevenLabs (ffmpeg must be installed):
    python tools/narrate.py war-in-heaven --eleven <voice id> --name <short voice name>
    The key comes from ELEVENLABS_API_KEY, or is added on the way out by a network secret.
    One character of narration costs about one credit.

With the free Kokoro voice (pip install kokoro-onnx soundfile numpy):
    python tools/narrate.py war-in-heaven --models <folder with kokoro-v1.0.onnx and voices-v1.0.bin>
    The two model files are on https://github.com/thewh1teagle/kokoro-onnx/releases.

Only boards whose narration or voice changed since the last run are recorded again. The site
ignores a recording whose text no longer matches, and uses the device's voice instead.
"""
import argparse, json, os, re, subprocess, tempfile
from pathlib import Path

# Spellings that the voice would otherwise get wrong. Used for speech only.
SAY = {"Colquhoun": "Cahoon", "Manasseh": "Manassa", "Mr.": "Mister", "Mrs.": "Missus", "Dr.": "Doctor"}

def fnv(s):  # the same hash as hash() in js/kit.js
    h = 2166136261
    for c in s:
        h = ((h ^ ord(c)) * 16777619) & 0xFFFFFFFF
    return h

p = argparse.ArgumentParser(); p.add_argument("slug"); p.add_argument("--models"); p.add_argument("--voice", default="bm_george"); p.add_argument("--speed", type=float, default=0.88)
p.add_argument("--eleven", help="ElevenLabs voice id"); p.add_argument("--name", help="short voice name, used in the file names"); p.add_argument("--model", default="eleven_v4")
p.add_argument("--only", help="comma-separated board ids"); p.add_argument("--shard", default="0/1"); p.add_argument("--sample", help="record this text to --out instead of the story"); p.add_argument("--out"); a = p.parse_args()
if bool(a.eleven) == bool(a.models): p.error("give either --eleven or --models")
if a.eleven and not a.name: p.error("--eleven needs --name")

def finish(src, dst):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-af", "loudnorm=I=-18:TP=-2", "-ar", "44100" if a.eleven else "24000", "-ac", "1", "-b:a", "64k" if a.eleven else "48k", str(dst)], check=True)

def eleven(text, dst):
    body = {"text": text, "model_id": a.model, "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}}
    key = os.environ.get("ELEVENLABS_API_KEY"); head = f'header = "xi-api-key: {key}"\n' if key else ""  # on stdin, so it never shows in the process list
    with tempfile.NamedTemporaryFile(suffix=".mp3") as t:
        r = subprocess.run(["curl", "-sS", "-K", "-", "-o", t.name, "-w", "%{http_code}", "-H", "content-type: application/json", "--data-binary", json.dumps(body), f"https://api.elevenlabs.io/v1/text-to-speech/{a.eleven}?output_format=mp3_44100_128"], input=head, capture_output=True, text=True)
        if r.stdout != "200": raise SystemExit(f"ElevenLabs refused: {r.stdout} {r.stderr} {Path(t.name).read_text(errors='replace')[:400]}")
        finish(t.name, dst)

def kokoro(text, dst, made=[]):
    import numpy as np, soundfile as sf
    if not made:
        from kokoro_onnx import Kokoro
        made.append(Kokoro(str(Path(a.models) / "kokoro-v1.0.onnx"), str(Path(a.models) / "voices-v1.0.bin")))
    parts = []
    for s in re.findall(r"[^.!?]+[.!?]*[\"')\]]*\s*", text):
        if not re.search(r"\w", s): continue
        w, rate = made[0].create(s.strip(), voice=a.voice, speed=a.speed, lang="en-gb"); parts += [w, np.zeros(int(rate * 0.32), w.dtype)]
    with tempfile.NamedTemporaryFile(suffix=".wav") as t: sf.write(t.name, np.concatenate(parts), rate); finish(t.name, dst)

def say(text, dst):
    for x, y in SAY.items(): text = text.replace(x, y)
    (eleven if a.eleven else kokoro)(text, dst)

if a.sample: say(a.sample, a.out); raise SystemExit
root = Path(__file__).resolve().parent.parent / "stories" / a.slug; out = root / "audio"; out.mkdir(exist_ok=True)
boards = json.loads((root / "story.json").read_text())["boards"]; k, n = map(int, a.shard.split("/"))
name = lambda b: f"{b['id']}.{fnv(b['narration']):08x}" + (f".{a.name}" if a.eleven else "") + ".mp3"
for i, b in enumerate(boards):
    if i % n != k or (a.only and b["id"] not in a.only.split(",")): continue
    f = out / name(b)
    if f.exists(): continue
    say(b["narration"], f)
    for old in out.glob(f"{b['id']}.*.mp3"):
        if old != f: old.unlink()
    print(b["id"], flush=True)
have = {b["id"]: next(iter(sorted(out.glob(f"{b['id']}.{fnv(b['narration']):08x}*.mp3"))), None) for b in boards}
(out / "index.json").write_text(json.dumps({i: f.name for i, f in have.items() if f}, indent=1) + "\n")
