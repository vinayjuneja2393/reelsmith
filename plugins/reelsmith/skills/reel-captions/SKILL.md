---
name: "reel-captions"
description: "Caption styles for your reel (78), named for what you see. Add a colour, side or words at a time (\"tilted word pile, purple, left, 3 at a time\"), or send it alone for the tap menu: Magazine mixed fonts · Tilted word pile · Big word rises behind you · Pink message bubbles · Big headline, small lines · Big italic word overlapping · Tiny movie-trailer text · Bouncy letters with shadow · Coloured blocks pile up · Box hops, big hot word · Big numbers behind you · Crooked label-tape stack · Wall-to-wall word behind you · Typing in a dark card · Half-white, half-colour caps · Bold white, coloured word · Rounded box on spoken word · Clean lowercase · Thin italic captions · Karaoke colour fill · Neon glow caps · Hollow outline caps · Marker on spoken word · White bubble captions · Huge bold yellow words · Small minimal text · Gradient spoken word · Words on a glass pill · Huge word with video inside · Plain words, fancy italic word · Yellow glowing words and 47 more."
---

# /reel-captions — pick the captions

Part of the Reelsmith toolkit. This skill finds the right caption style; the **reel** skill sets up the renderer and makes
the video. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render. `<base>` below = this skill's folder (shown when it loads).

## What the user typed
- **Only `/reel-captions`** (or "show me the captions"): show the **in-chat menu**: every caption style as tap-to-pick options. Call the visualizer's
  `read_me` with modules `["elicitation"]` once per conversation, then `show_widget` with the full content of
  `<base>/menu/captions-form.html` as `widget_code`. Then reply with one short line ("Tap what you want and hit Continue.") and wait.
  Don't send picture files for this: the user wants the options inside the chat.
- **The user asks to see pictures** of them: send the sheets in `<base>/gallery/` (SendUserFile, display render). Numbers match `<base>/catalog.md`.
- **A description** (their words for the look): every style is named for what it looks like, so match their words to the names and
  descriptions in `<base>/catalog.md` (look at the gallery sheets yourself when two are close). Colour, side, height, size and
  words at a time come from the "Say it in plain words" table at the top of catalog.md. Example: "3 captions stack, main caption
  in purple, on the left" → Tilted word pile (`caption-studio` `stack`), `words: 3`, `accent: #8B5CF6`, `side: left`.
- **Numbers or names**: use exactly those. Old names still work (catalog.md lists them as "was …").
- **A menu answer** ("Caption details — Designer: caption-studio magazine (designer 1) · Accent: #FFD60A · Position: lower third · …"): the value starts with the engine and style (`pop-captions` / `caption-studio` / `subtle-captions` + style) or a `vx-cap-…` preset id → one full-length caption track. If several are picked, use the first and mention it. Accent → `accent`; position → `y` (upper .3, middle .5, lower .72); behind me → `"behind":true` (needs a behind-capable style); case → `case`; size 1–5 → `size` .8 / .9 / 1 / 1.15 / 1.3.
  No video in the chat yet: ask for it in one line, then carry on with the reel workflow.
- No widget tool in this session: give the options as a short numbered text list instead.

## Show it on their clip
If the user has sent a video in this chat: load the reel skill and run its setup, transcribe, then render the candidates side by side
at a moment where the user says a strong, longer word:
```
python3 ~/reelsmith/render.py --video take.mp4 --words words.json --compare variants.json --at "<phrase the user says>" --thumb 300 --out options.jpg
```
`variants.json`: `[{"label":"Punchy caps, lime word","fx":[{"type":"subtle-captions","params":{"style":"punch","accent":"#FFD60A"}}]}, …]`
Send `options.jpg`. When the user picks (or one is clearly what the user described), put it in `recipe.json` and carry on with the reel
workflow (stills check, render, deliver). No video yet: answer from the gallery and ask them to attach it.

## Caption rules
- One caption engine per video, full length: `{"type":"caption-studio","start":0,"end":"end","params":{"style":"magazine"}}`.
- `accent` = highlight colour (keep it consistent with the rest of the edit). Size, position (`y`), case, words per page are in catalog.md.
- Behind-you styles (`behind: true`: big word rises behind you, big numbers behind you, wall-to-wall word behind you, magazine title
  word behind you, outline word fills behind you, giant keyword behind you …) put giant words behind them. They need the cut-out (automatic) and work best with space around their head.
- Captions come from the transcript, so check spelling of names and brands in `words.json`. Fix a word there (keep its times) if Whisper misheard it.
