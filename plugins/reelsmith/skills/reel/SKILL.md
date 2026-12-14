---
name: "reel"
description: "Edit your talking-head video into a finished Instagram reel with Reelsmith and get the MP4 back; use whenever a video is sent to edit. Everything is named for what it looks like, so just describe it (\"3 captions stack, main word purple, on the left\", \"whoosh on every zoom\"). Type what you want after /reel, or send it alone for the full tap menu. One-category menus: /reel-templates, /reel-captions, /reel-titles, /reel-scenes, /reel-carousels, /reel-camera, /reel-text, /reel-frames, /reel-looks, /reel-stickers, /reel-transitions."
---

# /reel — edit their video with Reelsmith

Reelsmith is a reel editor for talking-head videos (web editor: https://claude.ai/artifact/1bUMtTRrgNx4fKiiT8s4Zh). This skill carries the same engine
and renders headless here, so what you make looks exactly like the editor: 83 presets, 66 caption styles, 72 Instagram
stickers, 21 transitions, 74 effects, 29 templates, 178 sound effects, HD person cut-out (things go behind them). Everything is named for what
it looks like ("Tilted word pile", "Room tunnels behind you"); the old names still work and are listed as "was …".

**Rules that always apply**
- Their face and videos are used only for the edit the user asked for. Nothing else, nowhere else.
- Text the user gives goes on screen exactly as written. Never invent numbers, results or claims.
- The user wants the finished video, not a running commentary. Menus replace questions: don't ask in prose what a menu can ask.
- **Plain words**: the user says what they want the way they see it ("3 captions stack, main caption in purple, on the left"). Match the
  look to the closest name or description in `references/` (old names are listed as "was …"), and colour, side, height, size
  and words at a time to settings with the table at the top of `references/captions.md`. Don't ask them for ids or style names.

## 0. The menu — start here
| The user typed | Do |
|---|---|
| `/reel` alone, or a video with no instructions | Show the **main menu** (`menu/reel-form.html`). |
| `/reel captions` · `presets` · `effects` · `stickers` · `transitions` | Show that category's **in-chat menu** (every option, tap to pick). Send gallery pictures only if the user asks to see them. |
| `/reel looks` / `templates` | List the templates from `references/templates.md` briefly, then the main menu. |
| One-category commands (`/reel-templates`, `/reel-titles`, `/reel-scenes`, `/reel-carousels`, `/reel-camera`, `/reel-text`, `/reel-frames`, `/reel-looks`, `/reel-captions`, `/reel-stickers`, `/reel-transitions`, `/reel-presets`) | Separate skills with their own menus and option lists; they hand back here to render. |
| `/reel` + what the user wants ("hype style, cut pauses, poll …") | No menu. Do it; ask only what's truly missing. |
| A menu answer ("Reel details — Look: … · Captions: …") | Map it with the table below and make the edit. |

**Showing a menu:** once per conversation call the visualizer's `read_me` with modules `["elicitation"]`, then `show_widget`
with the menu file's full content as `widget_code` (`<base>` = this skill's folder, shown when it loads):
`<base>/menu/reel-form.html` (main), `presets-form.html` (presets + effects), `captions-form.html`, `stickers-form.html`, `transitions-form.html`: every option listed, tap to pick.
Before showing it, delete groups the user already answered, and delete the "Which video should I edit?" group when a video is
already attached. After the menu, reply with one short line ("Pick what you like, or skip and I'll choose.") and wait.
No widget tool in this session: use AskUserQuestion with the same choices (Look, Captions, Add-ons, Sound effects, Edit; 4 options each).

Category menu answers start each value with the effect id ("vx-serif-behind (titles 1)", "caption-studio magazine (designer 1)", "st-poll (interactive 1)", "swipe (transitions 8)"): use those ids directly.

**Galleries**, only when the user asks to see pictures (`<base>/gallery/`, send with SendUserFile, display render; numbers match the lists in `references/*.md`; a stand-in clip, not their video):
captions → `captions-pop.jpg`, `captions-studio.jpg`, `captions-subtle.jpg`, `captions-presets.jpg` ·
presets → `presets-titles.jpg`, `presets-scenes.jpg`, `presets-carousels-vfx.jpg` ·
effects → `effects-text.jpg`, `effects-camera.jpg`, `effects-frame-overlay.jpg`, `effects-look.jpg` ·
stickers → `stickers-interactive.jpg`, `stickers-reels.jpg`, `stickers-story-ui.jpg`, `stickers-graphics.jpg`, `stickers-cards.jpg` ·
transitions → `transitions.jpg`. You can Read them yourself to match a description to a style.

**Reading menu answers**
| Field | Becomes |
|---|---|
| Look | a template id → `"template"`. "pick pieces myself" → no template. Other → closest in templates.md |
| Captions | value names engine + style in brackets: "magazine mixed fonts (caption-studio magazine)" → `{"type":"caption-studio","start":0,"end":"end","params":{"style":"magazine"}}`; "behind" → `"behind":true`. Other → number/name from captions.md. Their captions replace a template's automatically |
| Accent / position / side / words / case / size | caption params: `accent`, `y` (upper .3, middle .5, lower .72), `side` (left / center / right), `words` (at a time), `case` (auto/upper/lower), `size` (.8 / .9 / 1 / 1.15 / 1.3) |
| Add-ons | titles → a title preset on key lines every ~6–8 s (presets.md); stickers → stickers.md, filled from Exact text; transitions → make cuts, then transitions on them; quick zoom-ins → `punch-in` on stressed words; colour filters → `color-grade` full length |
| Sound effects | none → no `sfx`; every effect → `"autoSfx": true`; only zooms and cuts → `sfx` with a whoosh (references/sounds.md) at each zoom start and each cut − .25 s; specific → `sfx` from their words |
| Edit | cut pauses → `cuts.py --gap` (pace); ums and retakes → `--drop-words "um,uh,erm"` + `--remove` for false starts you spot; clean up voice → `--studio`; music → needs a track: ask them to attach one (never download copyrighted music) |
| Pace 1–5 | cut gap .6 / .5 / .42 / .34 / .28 and one emphasis every 9 / 7 / 6 / 5 / 4 s |
| Format / quality | `--aspect 9:16 / 4:5 / 1:1`; `--res 1080 / 1440 / 2160` (1440 ≈ 1.8× and 4K ≈ 4× the render time; say so) |
| Show galleries | send those sheets first and wait for their picks |
| Exact text / which / where / when | word for word on screen; "on 'three days'" → `"word":"three days"` |
| Skipped | viral-talking-head, its captions, cut pauses (gap .42), 1080p 9:16 |

## 1. Setup (once per session, 1–3 min)
Run with a 600000 ms timeout: `bash <base>/scripts/setup.sh`. It installs the renderer in `~/reelsmith`, downloads the cut-out
models and checks a test frame, ending with `READY`. Skip it if `~/reelsmith/READY` exists from earlier in this session.

## 2. Get the video
Attached files are available by name. If it's on their computer, stage it through the device bridge (Downloads, Videos …).
Work on a copy; never edit their original. Note duration and orientation (`ffprobe`).

## 3. Transcribe
`python3 ~/reelsmith/render.py --video take.mp4 --transcribe-only --words-out words.json --out x` prints the transcript with times
(`--whisper base` is faster for long videos).

## 4. Plan the edit
Read only what you need from `<base>/references/` (also in `~/reelsmith/references/`): `templates.md`, `captions.md`, `presets.md`,
`effects.md`, `stickers.md`, `transitions.md`, and **`recipes.md`**: how to write the recipe (word anchors, cuts, text rules, defaults).
Search the engine: `node ~/reelsmith/catalog.js --search "behind"`; one effect's settings: `node ~/reelsmith/catalog.js --fx vx-serif-behind`.
Cuts: `cuts.py` (recipes.md). Then use its `--video …@a-b` list and `words_cut.json` everywhere after. Write `recipe.json`.

**Sound effects** ("whoosh on every zoom", "camera click on the freeze", "boom when I say money"): `"autoSfx": true` and/or
`"sfx": [{"word": "money", "sound": "Boom"}]` in the recipe. Names and the effect → sound table are in `references/sounds.md`.
If the user says nothing about sounds, add none. 

**Your own assets** (light leaks, film burns, arrows, textures, stickers, sounds from the user's own packs): if they ask for one,
read `references/my-assets.md`. Find files by plain words with `node ~/reelsmith/assets-cli.js search <words>` and add
`{"type":"my-asset","params":{"asset":"<name it printed>"}}`. No folder added yet: ask which folder holds the packs and run
`node ~/reelsmith/assets-cli.js add "<folder>"`. Works where the files are (Claude Code or MCP on their computer).

## 5. Check stills, then render
`python3 ~/reelsmith/render.py --video take.mp4 --words words.json --recipe recipe.json --stills 1.5,4.2,8.0 --out check.jpg`
Read `check.jpg`; fix wrong text, a sticker over the face or captions, a rough cut-out (`"matte":"wide"`), effects on the wrong
word, a title hidden behind their head (`oy` up). For a choice that's their, render options with `--compare` (recipes.md) and send them.
Full render: same command with `--out reel.mp4` instead of `--stills`. About 2–3 frames/s here (30 s ≈ 3–6 min); run longer
ones in the background and check the log; tell them the wait once. Extras: `--studio`, `--music song.mp3 --music-volume .2`, `--auto-sfx` / `--sfx-volume 1.2`,
`--aspect 4:5`, `--res 1440`, `--codec hevc|prores`, `--format gif`.

## 6. Verify and deliver
- Frame strip: `ffmpeg -v error -i reel.mp4 -vf "select='not(mod(n\,30))',scale=216:384,tile=10x1" -frames:v 1 strip.jpg`, Read it; `ffprobe` duration and audio. Fix before sending.
- Send `reel.mp4` and `reel.recipe.json` (opens in their editor) with SendUserFile. If the user wants it on their computer, also write it to Downloads through the device bridge.
- Changes: edit `recipe.json` and re-render; keep `words.json`.

## Troubleshooting
- `recipe problems:` lists each bad effect/option with suggestions; fix those lines. `note: … isn't one of its settings` = ignored.
- "isn't in the transcript": the word anchor must match the transcript; use the phrase it suggests.
- `native cut-out unavailable`: mediapipe didn't install; the browser cut-out is used (same model, slower).
- Missing fonts/effects or errors after an update: run setup again (it refreshes the engine).
