# Recipe guide

A recipe is one JSON file that says what goes on the video. `render.py` checks it against the engine before rendering and
stops with suggestions if an effect name or option is wrong — fix and re-run.

```json
{
  "template": "viral-talking-head",          // optional: a complete look (templates.md). Extra fx go on top.
  "preset": "hype",                          // optional: a style preset (templates.md, bottom). Use template OR preset, rarely both.
  "accent": "#FFD60A",                        // highlight colour used by captions, presets and stickers
  "matte": "natural",                         // person cut-out edge: natural | wide (keeps more hair/headphones) | tight | off
  "audio": {"studio": true},                  // optional: Studio Sound (noise removal + voice EQ). Loudness is set to -14 LUFS anyway.
  "aspect": "9:16",                           // 9:16 (default), 4:5, 1:1, 3:4, 16:9 …
  "name_on_screen": "Vinay Juneja",           // used by templates that show a name
  "assets": {"site": "/path/screenshot.png"}, // pictures / clips used by frame effects (params.asset = "site")
  "fx": [ … ]
}
```
(The // notes are explanations only — real recipe files are plain JSON with no comments.)

## Placing an effect

Every fx has a `type` (an id from the catalogs) and optional `params`. Place it one of these ways:

| How | Example | Use for |
|---|---|---|
| on spoken words | `{"type":"orbit-ring","word":"web design","params":{"text":"WEB DESIGN"}}` | anything that should land on a word — the usual way |
| nth time a phrase is said | `"word":"website","nth":2` or `"after": 12` | repeated words |
| hold for the phrase | `"word":"three days","hold_phrase":true` | lasts at least until the phrase ends |
| custom length | `"dur": 2.5` | default length comes from the effect (catalog shows it) |
| fixed times | `"start": 4.2, "end": 7` or `"end":"end"` | full-video things (captions, looks) and exact moments |
| on a cut | `{"type":"swipe","cut":1}` / `"cut":"all"` | transitions (centred on the cut) |
| lead-in | `"lead": 0.2` | start a bit before the word (default 0.08 s) |

Layers: `"lane": 0` is the top layer; higher lanes draw underneath. Captions are usually fine on the default lane.

## Text — the creator's words, exactly
- Presets read words from the transcript by default (`"src":"script"`). When the user gives text, set `"src":"custom"` and put
  their words in the preset's text fields (`l1`, `l2` …, listed per preset in presets.md) exactly as written — same spelling, casing, punctuation and emojis.
- Stickers and text effects take their text in their text fields (catalog lists them: e.g. st-poll `q`, `a`, `b`).
- Never invent numbers, results, names or claims on screen. If a graphic needs a number the user didn't say, ask or leave it out.

## Cuts (tighter edit, removing pauses / false starts / retakes)
1. Transcribe the uncut take: `python3 ~/reelsmith/render.py --video take.mp4 --transcribe-only --words-out words.json --out x`
2. Read it, decide what goes (pauses, "um", a false start, a retake — keep the better take).
3. `python3 ~/reelsmith/cuts.py --video take.mp4 --words words.json --gap 0.45 --remove 12.4-13.1 --drop-words "um,uh" --out-words words_cut.json`
   prints the `--video take.mp4@a-b …` list. Use that list + `--words words_cut.json` for stills and the render.
   `--gap 0.3` = punchier, `0.6` = calmer. Cuts made this way can carry transitions: `{"type":"focus-pull","cut":"all"}` (use sparingly — 1–3 per reel).
Several clips: repeat `--video` in order (`clip1.mp4 --video clip2.mp4@0-8 --video photo.png@2.5`) and transcribe with the same list.

## Good defaults for a talking-head reel (30–60 s)
- One caption engine, full length. Huge bold yellow words or bold white, coloured word for energy; magazine mixed fonts or big italic word overlapping for premium.
- A hook in the first 1–2 s: a title preset or word-stack on the first strong line. Templates already add their own hook intro there — don't stack a second title on it; start your own presets after it (~2.5 s).
- 1 preset or emphasis effect every ~5–8 s on the key words (quick zoom-in `punch-in`, giant word behind you `behind-me`, a title preset). Don't stack two behind-the-person presets at once.
- Stickers: one idea at a time, 2–4 s, clear of the face (face is usually y 0.15–0.45) and of the captions (y ≈ 0.7–0.8). Put them at y ≈ 0.55–0.62 or top y ≈ 0.12.
- Transitions only on real cuts. A look (color-grade) full length is optional.
- Keep their accent colour consistent across captions, presets and stickers.

## Checking before the full render
`--stills 1.2,4.8,9.5` renders just those frames into one sheet (Read it). Check: text exactly right, nothing covering the face or
the captions, the person cut-out clean around hair/headphones (`"matte":"wide"` keeps more), effects landing on the right words.
`--compare variants.json --at "the phrase"` renders options side by side: `[{"label":"A","fx":[{"type":"caption-studio","params":{"style":"magazine"}}]}, …]`
(variant fx are added on top of the recipe's fx; a variant may set its own `"at"`).

## Editor round-trip
Every render writes `OUT.recipe.json` (the full project with transcript). The user can import it in the Reelsmith editor to tweak.
A project the user copies from the editor ("Copy for Claude", has `clips` + `media`) renders with `--recipe that.json --media-dir <folder with their files>`.
