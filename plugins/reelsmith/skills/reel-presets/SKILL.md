---
name: "reel-presets"
description: "Every preset and effect for your reel in one tap menu (143), each named for what you see: titles, scenes, carousels, camera moves, text graphics, frames and looks. Send it alone for the menu, or describe what you want after it. One category at a time: /reel-titles, /reel-scenes, /reel-carousels, /reel-camera, /reel-text, /reel-frames, /reel-looks."
---

# /reel-presets — pick presets, effects and looks

Part of the Reelsmith toolkit. This skill finds the right presets and effects; the **reel** skill sets up the renderer and makes
the video. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render. `<base>` below = this skill's folder (shown when it loads).

## What the user typed
- **Only `/reel-presets`** (or "show me the presets"): show the **in-chat menu**: every preset and effect as tap-to-pick options. Call the visualizer's
  `read_me` with modules `["elicitation"]` once per conversation, then `show_widget` with the full content of
  `<base>/menu/presets-form.html` as `widget_code`. Then reply with one short line ("Tap what you want and hit Continue.") and wait.
  Don't send picture files for this: the user wants the options inside the chat.
- **The user asks to see pictures** of them: send the sheets in `<base>/gallery/` (SendUserFile, display render). Numbers match `<base>/catalog.md`.
- **A description** (their words for the look): read `<base>/catalog.md`, look at the gallery sheets yourself (Read them), pick the 2–4 closest.
- **Numbers or names**: use exactly those.
- **A menu answer** ("Preset details — Titles: vx-serif-behind (titles 1), … · Camera: punch-in (camera 3) · Where: … · Exact text: …"): each value starts with the effect id: add those to the recipe (catalog.md has their settings), anchored to Where (`"word"`), with Exact text word for word (`"src":"custom"` + text fields). Amount 1–5 → roughly one every 9 / 7 / 6 / 5 / 4 s.
  No video in the chat yet: ask for it in one line, then carry on with the reel workflow.
- No widget tool in this session: give the options as a short numbered text list instead.

## Show it on their clip
If the user has sent a video in this chat: load the reel skill and run its setup, transcribe, then render the candidates on the moment the user means:
```
python3 ~/reelsmith/render.py --video take.mp4 --words words.json --compare variants.json --at "<phrase>" --thumb 300 --out options.jpg
```
`variants.json`: `[{"label":"Gold glow words behind you","fx":[{"type":"vx-serif-behind","params":{"src":"custom","l1":"…","l2":"…"}}]}, …]`
Send `options.jpg`. When the user picks, add it to `recipe.json` anchored to their words (`"word":"…"`) and carry on with the reel workflow.
No video yet: answer from the gallery and ask them to attach it.

## Preset rules
- **Their text, exactly**: presets read the transcript by default. When the user gives words, set `"src":"custom"` and fill the preset's
  text fields (l1, l2 … listed per preset in catalog.md) with their words as written.
- Most presets sit behind them (`behind: true`), so their head covers part of the middle. If key words get hidden, nudge with
  `oy` (e.g. -0.12 moves up) or `ox`, or set `behind: false`.
- One behind-the-person preset at a time; 1 every ~5–8 s is plenty for a talking head. Effects (punch-in, zoom-blur) can go between.
