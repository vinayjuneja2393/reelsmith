---
name: "reel-transitions"
description: "Transitions for your reel (21), named for what you see. They go on the cuts. Type one after the command, or send it alone for the tap menu: Paper tears open · White slash cut · Fast swipe blur · White flash · Glitch cut · Dive into the next shot · Spin to next shot · Smooth push slide · Circle closes and opens · Warm light flash · Diagonal stripes wipe · Pixels break apart · Camera shutter closes · Fade to colour · VHS rewind · Doors slide open · Card flips over · Blur out, blur in · Speed zoom cut · Dots build the picture · Zoom into a letter."
---

# /reel-transitions — pick transitions for the cuts

Part of the Reelsmith toolkit. This skill finds the right transitions; the **reel** skill sets up the renderer, makes the cuts
and renders. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render. `<base>` below = this skill's folder (shown when it loads).

## What the user typed
- **Only `/reel-transitions`** (or "show me the transitions"): show the **in-chat menu**: every transition as tap-to-pick options. Call the visualizer's
  `read_me` with modules `["elicitation"]` once per conversation, then `show_widget` with the full content of
  `<base>/menu/transitions-form.html` as `widget_code`. Then reply with one short line ("Tap what you want and hit Continue.") and wait.
  Don't send picture files for this: the user wants the options inside the chat.
- **The user asks to see pictures** of them: send the sheets in `<base>/gallery/` (SendUserFile, display render). Numbers match `<base>/catalog.md`.
- **A description** (their words for the look): read `<base>/catalog.md`, look at the gallery sheets yourself (Read them), pick the 2–4 closest.
- **Numbers or names**: use exactly those.
- **A menu answer** ("Transition details — Transitions: swipe (transitions 8), focus-pull (transitions 20) · Where: every cut · Speed: 3"): each value starts with the transition id: put them on the cuts (`"cut":"all"`, a cut number, or only the cuts where the topic changes), alternating if several. Speed 1–5 → `dur` × .7 / .85 / 1 / 1.2 / 1.4. No cuts yet: make them first (reel skill, cuts.py).
  No video in the chat yet: ask for it in one line, then carry on with the reel workflow.
- No widget tool in this session: give the options as a short numbered text list instead.

## Show it on their clip
Transitions read best moving: render a short piece around one cut per candidate (about 20 s each):
```
python3 ~/reelsmith/render.py <same --video list> --words words_cut.json --recipe try_swipe.json --trim <cut-0.8>:<cut+0.8> --out try_swipe.mp4
```
(`try_*.json` = the edit's recipe plus `{"type":"swipe","cut":1}`). Send the clips, or a `--compare` sheet with per-variant `"at"` just before the cut.
When the user picks, add `{"type":"…","cut":"all"}` or specific cut numbers to `recipe.json` and carry on with the reel workflow.

## Transition rules
- 1–3 per 30 s on a talking head, on cuts that change topic or angle. Pauses removed mid-sentence are better as plain jump cuts.
- Lengths (catalog shows defaults) around 0.3–0.9 s; `"dur"` changes it. Paper tears open, Dots build the picture and Zoom into a letter are long (1.6 s) section breaks.
