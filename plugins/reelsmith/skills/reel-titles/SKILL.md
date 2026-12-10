---
name: "reel-titles"
description: "Title presets for your reel (43), named for what you see. Type one after the command, or send it alone for the tap menu: Gold glow words behind you · Numbered steps with big number · Neon sign word · Words fly in, big italic word · Giant word behind + handwriting · Number counts up in a ring · Red poster headline behind you · Three blocks joined by a line · Giant word behind, outline in front · Wide word with soft echo · Caption line, one huge word · Word pills circle around you · Floating word cloud · Gradient word behind you · Logo end card · Sticky note with your words · Marker-highlighted word · Big number with title · Cream headline band · Coloured tape strips · Spiky badge with your words · Retro print word · Paper card No. 01 · Red bar behind each line · Red dash sentence lights up · Numbered list builds up · Glitch word slams in · Word circled in marker · Breaking news bar · Chat bubbles back and forth · Search box types it out · Phone notifications stack up and 11 more"
---

# /reel-titles — title presets

Part of the Reelsmith toolkit. This command picks title presets; the **reel** skill sets up the renderer and makes the
video. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render.

## What the user typed
- **Only `/reel-titles`**: show the menu at the bottom of this file in the chat. Call the visualizer's `read_me` with modules
  `["elicitation"]` once per conversation, then `show_widget` with that HTML exactly as `widget_code`. Reply with one short
  line ("Tap what you want and hit Continue.") and wait. No picture files.
- **`/reel-titles` followed by names, numbers or a description** (like "gold glow words behind you on 'three days'"): match them in the list below
  (names say what each one looks like, so pick the closest name or description; old names still work, the table lists them). No video in the chat yet: ask for it in one line. Then load the reel skill and make the
  edit: each pick goes in the recipe by its id, on their words (`"word"`), with their exact text.
- **A menu answer** ("Title details — Titles: vx-serif-behind (titles 1) · …"): every value starts with the id. Same as above.
- **The user asks to see them**: send `gallery/presets-titles.jpg` from the reel skill's folder (its base directory when it loads; or `find ~/.claude/skills -maxdepth 4 -type d -path '*/reel/gallery'`) with SendUserFile (display render). Numbers match the list below.
- Settings and text fields of each: the reel skill's `references/presets.md`, or `node ~/reelsmith/catalog.js --fx <id>` after setup.

## Rules
- **Their text, exactly**: titles read the transcript by default. When the user gives words, set `"src":"custom"` and fill its text fields (l1, l2 …) word for word.
- Most sit behind them (`behind: true`); if key words hide behind their head, nudge `oy` up (e.g. -0.12) or set `behind: false`.
- One title at a time, about one every 5–8 s.

## Options (43)
| # | Name (what you see) | Was called | id |
|---|---|---|---|
| 1 | Gold glow words behind you | Gold Serif Behind | `vx-serif-behind` |
| 2 | Numbered steps with big number | Step Sequence | `vx-steps` |
| 3 | Neon sign word | Brush Glow | `vx-neon-script` |
| 4 | Words fly in, big italic word | Italic Accent Whip | `vx-italic-whip` |
| 5 | Giant word behind + handwriting | Script + Condensed | `vx-script-condensed` |
| 6 | Number counts up in a ring | Counter + Geometric | `vx-counter` |
| 7 | Red poster headline behind you | Editorial Poster | `vx-poster` |
| 8 | Three blocks joined by a line | Split Blocks + Line | `vx-split-blocks` |
| 9 | Giant word behind, outline in front | Behind + Outline | `vx-behind-outline` |
| 10 | Wide word with soft echo | Extended Echo | `vx-extended` |
| 11 | Caption line, one huge word | Caption Key Word | `vx-keyword` |
| 12 | Word pills circle around you | Orbit Pills | `vx-orbit-pills` |
| 13 | Floating word cloud | Word Cloud Title | `vx-word-cloud` |
| 14 | Gradient word behind you | Gradient Word | `vx-gradient-word` |
| 15 | Logo end card | Logo Ending | `vx-logo-end` |
| 16 | Sticky note with your words | Sticky Note | `vx-sticky` |
| 17 | Marker-highlighted word | Highlighter Note | `vx-highlighter` |
| 18 | Big number with title | Big Number Title | `vx-big-number` |
| 19 | Cream headline band | Swiss Headline | `vx-swiss` |
| 20 | Coloured tape strips | Tape Labels | `vx-tape-labels` |
| 21 | Spiky badge with your words | Starburst Sticker | `vx-starburst` |
| 22 | Retro print word | Riso Word | `vx-riso` |
| 23 | Paper card No. 01 | Numbered Editorial | `vx-numbered` |
| 24 | Red bar behind each line | Red Bar Title | `vx-red-bar` |
| 25 | Red dash sentence lights up | Dash Statement | `vx-dash` |
| 26 | Numbered list builds up | Numbered List | `vx-num-list` |
| 27 | Glitch word slams in | Glitch Word | `vx-glitch` |
| 28 | Word circled in marker | Circled Word | `vx-circled` |
| 29 | Breaking news bar | News Ticker | `vx-ticker` |
| 30 | Chat bubbles back and forth | Chat Thread | `vx-chat` |
| 31 | Search box types it out | Search Bar | `vx-search` |
| 32 | Phone notifications stack up | Notification Stack | `vx-notifs` |
| 33 | Code window typing | Terminal | `vx-terminal` |
| 34 | Rubber stamp word | Stamp | `vx-stamp` |
| 35 | Airport flip board | Flip Board | `vx-flipboard` |
| 36 | Floating word bubbles | Bubble Words | `vx-bubbles` |
| 37 | Caution tape X | Crossed Tapes | `vx-tapes` |
| 38 | Brush underline on key words | Swoosh Underline | `vx-swoosh` |
| 39 | 3-2-1 countdown list | Top 3 Countdown | `vx-top3` |
| 40 | Checklist ticks as you talk | Check It Off | `vx-checkoff` |
| 41 | Quote with big quote marks | Pull Quote | `vx-pullquote` |
| 42 | Label-maker word strips | Label Maker | `vx-labelmaker` |
| 43 | Word flies past the camera | Zoom Through | `vx-zoomthru` |

## Menu (show exactly this)
```html
<h2 class="sr-only">Title presets: tap to pick, then say where they go.</h2>
<form class="elicit">
  <div class="elicit-header">
    <svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.586 2a1.5 1.5 0 0 1 1.06.44l2.914 2.914a1.5 1.5 0 0 1 .44 1.06V16.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.492-1.347L4 16.5v-13A1.5 1.5 0 0 1 5.5 2zM5.5 3a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V7h-2.5A1.5 1.5 0 0 1 11 5.5V3zm7.04 10.304a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696m0-4a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696M12 5.5a.5.5 0 0 0 .5.5h2.293L12 3.207z"/></svg>
    <span>Title details</span>
  </div>
  <div class="elicit-body">
    <div class="elicit-group">
      <label class="elicit-question">Which titles? (43)</label>
      <div class="elicit-pills" data-name="titles" data-multi="true">
        <button type="button" class="elicit-pill" data-value="vx-serif-behind (titles 1)">Gold glow words behind you</button>
        <button type="button" class="elicit-pill" data-value="vx-steps (titles 2)">Numbered steps with big number</button>
        <button type="button" class="elicit-pill" data-value="vx-neon-script (titles 3)">Neon sign word</button>
        <button type="button" class="elicit-pill" data-value="vx-italic-whip (titles 4)">Words fly in, big italic word</button>
        <button type="button" class="elicit-pill" data-value="vx-script-condensed (titles 5)">Giant word behind + handwriting</button>
        <button type="button" class="elicit-pill" data-value="vx-counter (titles 6)">Number counts up in a ring</button>
        <button type="button" class="elicit-pill" data-value="vx-poster (titles 7)">Red poster headline behind you</button>
        <button type="button" class="elicit-pill" data-value="vx-split-blocks (titles 8)">Three blocks joined by a line</button>
        <button type="button" class="elicit-pill" data-value="vx-behind-outline (titles 9)">Giant word behind, outline in front</button>
        <button type="button" class="elicit-pill" data-value="vx-extended (titles 10)">Wide word with soft echo</button>
        <button type="button" class="elicit-pill" data-value="vx-keyword (titles 11)">Caption line, one huge word</button>
        <button type="button" class="elicit-pill" data-value="vx-orbit-pills (titles 12)">Word pills circle around you</button>
        <button type="button" class="elicit-pill" data-value="vx-word-cloud (titles 13)">Floating word cloud</button>
        <button type="button" class="elicit-pill" data-value="vx-gradient-word (titles 14)">Gradient word behind you</button>
        <button type="button" class="elicit-pill" data-value="vx-logo-end (titles 15)">Logo end card</button>
        <button type="button" class="elicit-pill" data-value="vx-sticky (titles 16)">Sticky note with your words</button>
        <button type="button" class="elicit-pill" data-value="vx-highlighter (titles 17)">Marker-highlighted word</button>
        <button type="button" class="elicit-pill" data-value="vx-big-number (titles 18)">Big number with title</button>
        <button type="button" class="elicit-pill" data-value="vx-swiss (titles 19)">Cream headline band</button>
        <button type="button" class="elicit-pill" data-value="vx-tape-labels (titles 20)">Coloured tape strips</button>
        <button type="button" class="elicit-pill" data-value="vx-starburst (titles 21)">Spiky badge with your words</button>
        <button type="button" class="elicit-pill" data-value="vx-riso (titles 22)">Retro print word</button>
        <button type="button" class="elicit-pill" data-value="vx-numbered (titles 23)">Paper card No. 01</button>
        <button type="button" class="elicit-pill" data-value="vx-red-bar (titles 24)">Red bar behind each line</button>
        <button type="button" class="elicit-pill" data-value="vx-dash (titles 25)">Red dash sentence lights up</button>
        <button type="button" class="elicit-pill" data-value="vx-num-list (titles 26)">Numbered list builds up</button>
        <button type="button" class="elicit-pill" data-value="vx-glitch (titles 27)">Glitch word slams in</button>
        <button type="button" class="elicit-pill" data-value="vx-circled (titles 28)">Word circled in marker</button>
        <button type="button" class="elicit-pill" data-value="vx-ticker (titles 29)">Breaking news bar</button>
        <button type="button" class="elicit-pill" data-value="vx-chat (titles 30)">Chat bubbles back and forth</button>
        <button type="button" class="elicit-pill" data-value="vx-search (titles 31)">Search box types it out</button>
        <button type="button" class="elicit-pill" data-value="vx-notifs (titles 32)">Phone notifications stack up</button>
        <button type="button" class="elicit-pill" data-value="vx-terminal (titles 33)">Code window typing</button>
        <button type="button" class="elicit-pill" data-value="vx-stamp (titles 34)">Rubber stamp word</button>
        <button type="button" class="elicit-pill" data-value="vx-flipboard (titles 35)">Airport flip board</button>
        <button type="button" class="elicit-pill" data-value="vx-bubbles (titles 36)">Floating word bubbles</button>
        <button type="button" class="elicit-pill" data-value="vx-tapes (titles 37)">Caution tape X</button>
        <button type="button" class="elicit-pill" data-value="vx-swoosh (titles 38)">Brush underline on key words</button>
        <button type="button" class="elicit-pill" data-value="vx-top3 (titles 39)">3-2-1 countdown list</button>
        <button type="button" class="elicit-pill" data-value="vx-checkoff (titles 40)">Checklist ticks as you talk</button>
        <button type="button" class="elicit-pill" data-value="vx-pullquote (titles 41)">Quote with big quote marks</button>
        <button type="button" class="elicit-pill" data-value="vx-labelmaker (titles 42)">Label-maker word strips</button>
        <button type="button" class="elicit-pill" data-value="vx-zoomthru (titles 43)">Word flies past the camera</button>
      </div>
    </div>
      <textarea class="elicit-textarea" data-name="where" placeholder="The hook, &#x27;three days&#x27;, every key point"></textarea>
      <textarea class="elicit-textarea" data-name="exact_text" placeholder="Leave empty to use your own spoken words"></textarea>
  </div>
  <div class="elicit-footer">
    <button type="button" class="elicit-skip">Skip</button>
    <button type="button" class="elicit-submit">Continue</button>
  </div>
</form>
```
