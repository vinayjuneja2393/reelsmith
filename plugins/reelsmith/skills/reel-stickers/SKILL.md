---
name: "reel-stickers"
description: "Instagram stickers for your reel (72), named for what you see. Type one after the command, or send it alone for the tap menu: Question box · Reply to a comment · Poll · Quiz · Emoji slider · Countdown · Link sticker · DM me keyword · @ Mention · # Hashtag · Location · Clock time · Add Yours · Song playing · Emoji · Answer to a question · Ask me anything pill · Poll results · Poll with 4 options · Yes or no poll · Emoji reactions row · Follow card · Like heart · Pinned comment · View count · Save this · Send to a friend · Part 1 of 3 · Collab tag · Watch till the end · Product tag · Reminder · Story bars at top · Story profile ring · Highlight circle · Note bubble · Typing dots · Voice note · Send message bar · Close friends badge · Profile card · Weather · Your turn (tag friends) · New post alert · Arrow · Hand-drawn circle · Hand-drawn underline · Shape · Starburst badge · Live badge · Label · Price tag · Button with text · Tap here · Swipe up · Notification card and 16 more."
---

# /reel-stickers — pick Instagram stickers

Part of the Reelsmith toolkit. This skill finds the right stickers; the **reel** skill sets up the renderer and makes the video.
Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render. `<base>` below = this skill's folder (shown when it loads).

## What the user typed
- **Only `/reel-stickers`** (or "show me the stickers"): show the **in-chat menu**: every sticker as tap-to-pick options. Call the visualizer's
  `read_me` with modules `["elicitation"]` once per conversation, then `show_widget` with the full content of
  `<base>/menu/stickers-form.html` as `widget_code`. Then reply with one short line ("Tap what you want and hit Continue.") and wait.
  Don't send picture files for this: the user wants the options inside the chat.
- **The user asks to see pictures** of them: send the sheets in `<base>/gallery/` (SendUserFile, display render). Numbers match `<base>/catalog.md`.
- **A description** (their words for the look): read `<base>/catalog.md`, look at the gallery sheets yourself (Read them), pick the 2–4 closest.
- **Numbers or names**: use exactly those.
- **A menu answer** ("Sticker details — Interactive: st-poll (interactive 1) · Exact text: … · Position: near the top · When: …"): each value starts with the sticker id (`st-…`): fill its text fields (catalog.md) from Exact text word for word, position → `y` (top .12, middle .5, above captions .58), When → `"word"` anchor, 2–4 s each.
  No video in the chat yet: ask for it in one line, then carry on with the reel workflow.
- No widget tool in this session: give the options as a short numbered text list instead.

## Show it on their clip
If the user has sent a video in this chat: load the reel skill, set up, transcribe, then preview where it will sit:
```
python3 ~/reelsmith/render.py --video take.mp4 --words words.json --recipe recipe.json --stills <time> --out check.jpg
```
or compare a few stickers or positions with `--compare variants.json --at "<phrase>"`. Then carry on with the reel workflow.

## Sticker rules
- **Their text, exactly**, in the sticker's text fields (catalog.md lists them, e.g. st-poll `q`, `a`, `b`). Never make up numbers
  (votes, views, prices) the user didn't give; ask, or use the sticker's neutral default only if they're fine with it.
- Place on the words they belong to: `{"type":"st-poll","word":"which one","dur":3.5,"params":{…}}`. 2–4 s each, one at a time.
- Keep clear of their face (y ≈ 0.15–0.45) and the captions (y ≈ 0.7–0.8): use y ≈ 0.55–0.62 or near the top (y ≈ 0.12). `x`, `w`, `rot` adjust.
- Motion: `anim` in (pop, slide-up …), `out`, `idle` loop. Keep it calm: pop in, fade out.
