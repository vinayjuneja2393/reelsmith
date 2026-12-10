---
name: "reel-scenes"
description: "Scene presets for your reel (17), named for what you see. Type one after the command, or send it alone for the tap menu: Pastel page, card on top · You in a circle, headline above · Blueprint drawing frame · Glowing orb with word labels · Cream paper, you taped on · Glass cards stack up · Funnel chart with you · Mind map around a word · Rings pulse from a word · Numbered photo strips on top · Red slide, giant word · This vs that split · Notebook page handwriting · You in an app window · You in a phone, headline above · Word repeated in rows behind you · Dark room, glowing word above."
---

# /reel-scenes — scene presets

Part of the Reelsmith toolkit. This command picks scene presets; the **reel** skill sets up the renderer and makes the
video. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render.

## What the user typed
- **Only `/reel-scenes`**: show the menu at the bottom of this file in the chat. Call the visualizer's `read_me` with modules
  `["elicitation"]` once per conversation, then `show_widget` with that HTML exactly as `widget_code`. Reply with one short
  line ("Tap what you want and hit Continue.") and wait. No picture files.
- **`/reel-scenes` followed by names, numbers or a description** (like "pastel page, card on top on 'three days'"): match them in the list below
  (names say what each one looks like, so pick the closest name or description; old names still work, the table lists them). No video in the chat yet: ask for it in one line. Then load the reel skill and make the
  edit: each pick goes in the recipe by its id, on their words (`"word"`), with their exact text.
- **A menu answer** ("Scene details — Scenes: vx-scene-pastel (scenes 1) · …"): every value starts with the id. Same as above.
- **The user asks to see them**: send `gallery/presets-scenes.jpg` from the reel skill's folder (its base directory when it loads; or `find ~/.claude/skills -maxdepth 4 -type d -path '*/reel/gallery'`) with SendUserFile (display render). Numbers match the list below.
- Settings and text fields of each: the reel skill's `references/presets.md`, or `node ~/reelsmith/catalog.js --fx <id>` after setup.

## Rules
- Scenes restyle the whole frame for a few seconds (steps, lists, versus, phone, window). Use them for a point with structure.
- **Their text, exactly**: `"src":"custom"` + its text fields; never invent list items or numbers.

## Options (17)
| # | Name (what you see) | Was called | id |
|---|---|---|---|
| 1 | Pastel page, card on top | Pastel Split | `vx-scene-pastel` |
| 2 | You in a circle, headline above | Circle Cam | `vx-scene-circle` |
| 3 | Blueprint drawing frame | Blueprint Frame | `vx-scene-blueprint` |
| 4 | Glowing orb with word labels | Grid Orb Diagram | `vx-scene-orb` |
| 5 | Cream paper, you taped on | Paper Desk | `vx-scene-paper` |
| 6 | Glass cards stack up | Glass Card List | `vx-scene-glass` |
| 7 | Funnel chart with you | Funnel Chart | `vx-scene-funnel` |
| 8 | Mind map around a word | Mind Map | `vx-scene-mindmap` |
| 9 | Rings pulse from a word | Radar Rings | `vx-scene-radar` |
| 10 | Numbered photo strips on top | Numbered Photo Split | `vx-scene-photos` |
| 11 | Red slide, giant word | Impact Slide | `vx-scene-impact` |
| 12 | This vs that split | This vs That | `vx-scene-versus` |
| 13 | Notebook page handwriting | Notebook Page | `vx-scene-notebook` |
| 14 | You in an app window | Desktop Window | `vx-scene-window` |
| 15 | You in a phone, headline above | Phone Frame | `vx-scene-phone` |
| 16 | Word repeated in rows behind you | Word Wall | `vx-scene-wordwall` |
| 17 | Dark room, glowing word above | Spotlight | `vx-scene-spotlight` |

## Menu (show exactly this)
```html
<h2 class="sr-only">Scene presets: tap to pick, then say where they go.</h2>
<form class="elicit">
  <div class="elicit-header">
    <svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.586 2a1.5 1.5 0 0 1 1.06.44l2.914 2.914a1.5 1.5 0 0 1 .44 1.06V16.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.492-1.347L4 16.5v-13A1.5 1.5 0 0 1 5.5 2zM5.5 3a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V7h-2.5A1.5 1.5 0 0 1 11 5.5V3zm7.04 10.304a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696m0-4a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696M12 5.5a.5.5 0 0 0 .5.5h2.293L12 3.207z"/></svg>
    <span>Scene details</span>
  </div>
  <div class="elicit-body">
    <div class="elicit-group">
      <label class="elicit-question">Which scenes? (17)</label>
      <div class="elicit-pills" data-name="scenes" data-multi="true">
        <button type="button" class="elicit-pill" data-value="vx-scene-pastel (scenes 1)">Pastel page, card on top</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-circle (scenes 2)">You in a circle, headline above</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-blueprint (scenes 3)">Blueprint drawing frame</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-orb (scenes 4)">Glowing orb with word labels</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-paper (scenes 5)">Cream paper, you taped on</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-glass (scenes 6)">Glass cards stack up</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-funnel (scenes 7)">Funnel chart with you</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-mindmap (scenes 8)">Mind map around a word</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-radar (scenes 9)">Rings pulse from a word</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-photos (scenes 10)">Numbered photo strips on top</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-impact (scenes 11)">Red slide, giant word</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-versus (scenes 12)">This vs that split</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-notebook (scenes 13)">Notebook page handwriting</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-window (scenes 14)">You in an app window</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-phone (scenes 15)">You in a phone, headline above</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-wordwall (scenes 16)">Word repeated in rows behind you</button>
        <button type="button" class="elicit-pill" data-value="vx-scene-spotlight (scenes 17)">Dark room, glowing word above</button>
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
