---
name: "reel-text"
description: "Text graphics for your reel (15), named for what you see. Type one after the command, or send it alone for the tap menu: Big headline slams in · Giant word behind you · Text ring around your head · Text types in a card · Highlighter under lines · Wobbly hand-drawn words · Number rolls up · Plain text · Name bar at the bottom · Chapter title screen · Tick-off list card · Quote on a card · Words slam and stack · Bar chart grows · Fancy text box."
---

# /reel-text — text graphics

Part of the Reelsmith toolkit. This command picks text graphics; the **reel** skill sets up the renderer and makes the
video. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render.

## What the user typed
- **Only `/reel-text`**: show the menu at the bottom of this file in the chat. Call the visualizer's `read_me` with modules
  `["elicitation"]` once per conversation, then `show_widget` with that HTML exactly as `widget_code`. Reply with one short
  line ("Tap what you want and hit Continue.") and wait. No picture files.
- **`/reel-text` followed by names, numbers or a description** (like "big headline slams in on 'three days'"): match them in the list below
  (names say what each one looks like, so pick the closest name or description; old names still work, the table lists them). No video in the chat yet: ask for it in one line. Then load the reel skill and make the
  edit: each pick goes in the recipe by its id, on their words (`"word"`), with their exact text.
- **A menu answer** ("Text graphic details — Text: slam-title (text 1) · …"): every value starts with the id. Same as above.
- **The user asks to see them**: send `gallery/effects-text.jpg` from the reel skill's folder (its base directory when it loads; or `find ~/.claude/skills -maxdepth 4 -type d -path '*/reel/gallery'`) with SendUserFile (display render). Numbers match the list below.
- Settings and text fields of each: the reel skill's `references/effects.md`, or `node ~/reelsmith/catalog.js --fx <id>` after setup.

## Rules
- **Their text, exactly** in the effect's text field; never invent numbers for Number rolls up or Bar chart grows.
- Keep clear of their face and the captions.

## Options (15)
| # | Name (what you see) | Was called | id |
|---|---|---|---|
| 1 | Big headline slams in | Slam Title | `slam-title` |
| 2 | Giant word behind you | Behind Me | `behind-me` |
| 3 | Text ring around your head | Orbit Ring | `orbit-ring` |
| 4 | Text types in a card | Type On | `type-on` |
| 5 | Highlighter under lines | Marker Sweep | `marker` |
| 6 | Wobbly hand-drawn words | Sketch Words | `sketch-words` |
| 7 | Number rolls up | Number Roll | `number-roll` |
| 8 | Plain text | Text | `text-box` |
| 9 | Name bar at the bottom | Lower Third | `lower-third` |
| 10 | Chapter title screen | Chapter Card | `chapter-card` |
| 11 | Tick-off list card | Checklist | `checklist` |
| 12 | Quote on a card | Quote Card | `quote-card` |
| 13 | Words slam and stack | Word Stack | `word-stack` |
| 14 | Bar chart grows | Bar Chart | `bar-chart` |
| 15 | Fancy text box | Text+ | `kit-text` |

## Menu (show exactly this)
```html
<h2 class="sr-only">Text graphics: tap to pick, then say where they go.</h2>
<form class="elicit">
  <div class="elicit-header">
    <svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.586 2a1.5 1.5 0 0 1 1.06.44l2.914 2.914a1.5 1.5 0 0 1 .44 1.06V16.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.492-1.347L4 16.5v-13A1.5 1.5 0 0 1 5.5 2zM5.5 3a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V7h-2.5A1.5 1.5 0 0 1 11 5.5V3zm7.04 10.304a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696m0-4a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696M12 5.5a.5.5 0 0 0 .5.5h2.293L12 3.207z"/></svg>
    <span>Text graphic details</span>
  </div>
  <div class="elicit-body">
    <div class="elicit-group">
      <label class="elicit-question">Which text graphics? (15)</label>
      <div class="elicit-pills" data-name="text" data-multi="true">
        <button type="button" class="elicit-pill" data-value="slam-title (text 1)">Big headline slams in</button>
        <button type="button" class="elicit-pill" data-value="behind-me (text 2)">Giant word behind you</button>
        <button type="button" class="elicit-pill" data-value="orbit-ring (text 3)">Text ring around your head</button>
        <button type="button" class="elicit-pill" data-value="type-on (text 4)">Text types in a card</button>
        <button type="button" class="elicit-pill" data-value="marker (text 5)">Highlighter under lines</button>
        <button type="button" class="elicit-pill" data-value="sketch-words (text 6)">Wobbly hand-drawn words</button>
        <button type="button" class="elicit-pill" data-value="number-roll (text 7)">Number rolls up</button>
        <button type="button" class="elicit-pill" data-value="text-box (text 8)">Plain text</button>
        <button type="button" class="elicit-pill" data-value="lower-third (text 9)">Name bar at the bottom</button>
        <button type="button" class="elicit-pill" data-value="chapter-card (text 10)">Chapter title screen</button>
        <button type="button" class="elicit-pill" data-value="checklist (text 11)">Tick-off list card</button>
        <button type="button" class="elicit-pill" data-value="quote-card (text 12)">Quote on a card</button>
        <button type="button" class="elicit-pill" data-value="word-stack (text 13)">Words slam and stack</button>
        <button type="button" class="elicit-pill" data-value="bar-chart (text 14)">Bar chart grows</button>
        <button type="button" class="elicit-pill" data-value="kit-text (text 15)">Fancy text box</button>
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
