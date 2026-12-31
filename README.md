# Haunt Story VR

Classic horror books you can walk through, in a browser or a VR headset. Each story is a walkway through its own places, with large standing pages that tell the book in an abridged form of its own language. Lines in red are the author's exact words. *The Masque of the Red Death* is short enough to be complete, so there every word is Poe's and red marks the key lines.

The site is plain static files with no build step, made to be served by GitHub Pages.

## Run it locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000. A headset needs HTTPS, so test VR on the published site.

## How it is organised

| Path | What it holds |
| --- | --- |
| `stories/index.json` | The list of stories on the front page |
| `stories/<slug>/story.json` | The text of one story, as an ordered list of boards |
| `js/worlds/<slug>.js` | The places of that story, and which board happens where |
| `js/props.js` | Objects built from the words in a board's `scene.key_objects` |
| `js/walk.js` | Walking, looking, headset controls |
| `js/page.js` | The standing pages and the fading words |
| `js/narrator.js`, `js/sound.js` | The reading voice and the ambience |
| `tools/narrate.py` | Records the narrator with the Kokoro voice model (Apache 2.0) |
| `vendor/` | three.js 0.187.0 (MIT) and two Goudy typefaces (SIL OFL) |

## Add a story

1. Put its text at `stories/<slug>/story.json`. The top level has `slug`, `title`, `author`, `year`, `source_url` and `boards`. Each board has `id`, `heading`, `text`, `verbatim` (exact quotations that appear inside `text`), `narration`, `scene` (`setting`, `mood`, `light`, `sounds`, `key_objects`) and, if you like, `chapter`.
2. Add an entry to `stories/index.json`.
3. Set its `world` to an existing one, or write a new file in `js/worlds/` and list it in `WORLDS` in `js/app.js`. Boards that a world doesn't list are placed from the words of their scene.

The narrator plays recordings from `stories/<slug>/audio/`, made with `tools/narrate.py`. Run it again after changing a story's text. A board whose text no longer matches its recording is read by the device's own voice, where it has one.

## 3D models

A world can list GLB files as `models: { name: 'stories/<slug>/models/file.glb' }`. Place a copy with `k.model(name, { x, y, z, ry, s })`, which returns the object so its named parts can be animated, or `null` if the file didn't load. Models are in metres, must not need a Draco or Meshopt decoder, and should keep metalness at 0.5 or less, because there is no environment map.

## Headsets

Quest controllers and hands point with a ray. Apple Vision Pro gives a ray only while the visitor pinches, so there is no hover there. `enterVR` in `js/walk.js` handles both.

## Weaker headsets

Light mode (`lighten()` in `js/walk.js`) uses three lamps instead of six, draws fewer pixels and blurs the edge of the view more. A Quest 2 starts in it, and any headset that stays below its frame rate is switched to it. Add `?light` before the `#` in the address to see it on a computer. Keep each 3D model near 30,000 triangles or less, and avoid several in one view.
