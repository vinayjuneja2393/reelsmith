---
name: "reel-looks"
description: "Film looks for your reel (7), named for what you see. Type one after the command, or send it alone for the tap menu: Colour filters · Film grain · Black movie bars · Old VHS tape look · Old home-movie film · Two-colour poster look · Choppy stop-motion."
---

# /reel-looks — film looks

Part of the Reelsmith toolkit. This command picks film looks; the **reel** skill sets up the renderer and makes the
video. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render.

## What the user typed
- **Only `/reel-looks`**: show the menu at the bottom of this file in the chat. Call the visualizer's `read_me` with modules
  `["elicitation"]` once per conversation, then `show_widget` with that HTML exactly as `widget_code`. Reply with one short
  line ("Tap what you want and hit Continue.") and wait. No picture files.
- **`/reel-looks` followed by names, numbers or a description** (like "colour filters on 'three days'"): match them in the list below
  (names say what each one looks like, so pick the closest name or description; old names still work, the table lists them). No video in the chat yet: ask for it in one line. Then load the reel skill and make the
  edit: each pick goes in the recipe by its id, on their words (`"word"`), with their exact text.
- **A menu answer** ("Look details — Looks: color-grade (looks 1) · …"): every value starts with the id. Same as above.
- **The user asks to see them**: send `gallery/effects-look.jpg` from the reel skill's folder (its base directory when it loads; or `find ~/.claude/skills -maxdepth 4 -type d -path '*/reel/gallery'`) with SendUserFile (display render). Numbers match the list below.
- Settings and text fields of each: the reel skill's `references/effects.md`, or `node ~/reelsmith/catalog.js --fx <id>` after setup.

## Rules
- Looks run over the whole video (`"start":0,"end":"end"`). One or two at most (a grade plus grain, say).

## Options (7)
| # | Name (what you see) | Was called | id |
|---|---|---|---|
| 1 | Colour filters | Colour Grade | `color-grade` |
| 2 | Film grain | Film Grain | `film-grain` |
| 3 | Black movie bars | Cinema Bars | `cinema-bars` |
| 4 | Old VHS tape look | VHS Tape | `vhs` |
| 5 | Old home-movie film | Super 8 | `film-8mm` |
| 6 | Two-colour poster look | Duotone | `duotone` |
| 7 | Choppy stop-motion | Stutter | `stutter` |

## Menu (show exactly this)
```html
<h2 class="sr-only">Film looks: tap to pick, then say where they go.</h2>
<form class="elicit">
  <div class="elicit-header">
    <svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.586 2a1.5 1.5 0 0 1 1.06.44l2.914 2.914a1.5 1.5 0 0 1 .44 1.06V16.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.492-1.347L4 16.5v-13A1.5 1.5 0 0 1 5.5 2zM5.5 3a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V7h-2.5A1.5 1.5 0 0 1 11 5.5V3zm7.04 10.304a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696m0-4a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696M12 5.5a.5.5 0 0 0 .5.5h2.293L12 3.207z"/></svg>
    <span>Look details</span>
  </div>
  <div class="elicit-body">
    <div class="elicit-group">
      <label class="elicit-question">Which looks? (7)</label>
      <div class="elicit-pills" data-name="looks" data-multi="true">
        <button type="button" class="elicit-pill" data-value="color-grade (looks 1)">Colour filters</button>
        <button type="button" class="elicit-pill" data-value="film-grain (looks 2)">Film grain</button>
        <button type="button" class="elicit-pill" data-value="cinema-bars (looks 3)">Black movie bars</button>
        <button type="button" class="elicit-pill" data-value="vhs (looks 4)">Old VHS tape look</button>
        <button type="button" class="elicit-pill" data-value="film-8mm (looks 5)">Old home-movie film</button>
        <button type="button" class="elicit-pill" data-value="duotone (looks 6)">Two-colour poster look</button>
        <button type="button" class="elicit-pill" data-value="stutter (looks 7)">Choppy stop-motion</button>
      </div>
    </div>
    <div class="elicit-group">
      <label class="elicit-question">How strong?</label>
      <div style="display:flex; align-items:center; gap:12px;">
        <span style="font-size:13px; color:var(--text-secondary);">Subtle</span>
        <input type="range" data-name="strength" min="1" max="5" step="1" value="3" style="flex:1;">
        <span style="font-size:13px; color:var(--text-secondary);">Strong</span>
      </div>
    </div>
  </div>
  <div class="elicit-footer">
    <button type="button" class="elicit-skip">Skip</button>
    <button type="button" class="elicit-submit">Continue</button>
  </div>
</form>
```
