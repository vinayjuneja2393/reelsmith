---
name: "reel-carousels"
description: "Carousels and VFX for your reel (11), named for what you see. Type one after the command, or send it alone for the tap menu: Photos orbit around you · Photo cards slide behind you · Photo trail on a curve · Photos fall and pile up · Photos tossed around you · Tilted photo wall scrolls · Photos fan out like cards · Photos slam onto a pile · Steady shaky camera · Blurred background · Auto zoom on your face."
---

# /reel-carousels — carousels and vfx

Part of the Reelsmith toolkit. This command picks carousels and vfx; the **reel** skill sets up the renderer and makes the
video. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render.

## What the user typed
- **Only `/reel-carousels`**: show the menu at the bottom of this file in the chat. Call the visualizer's `read_me` with modules
  `["elicitation"]` once per conversation, then `show_widget` with that HTML exactly as `widget_code`. Reply with one short
  line ("Tap what you want and hit Continue.") and wait. No picture files.
- **`/reel-carousels` followed by names, numbers or a description** (like "photos orbit around you on 'three days'"): match them in the list below
  (names say what each one looks like, so pick the closest name or description; old names still work, the table lists them). No video in the chat yet: ask for it in one line. Then load the reel skill and make the
  edit: each pick goes in the recipe by its id, on their words (`"word"`), with their exact text.
- **A menu answer** ("Carousel details — Carousels: vx-media-orbit (carousels 1) · …"): every value starts with the id. Same as above.
- **The user asks to see them**: send `gallery/presets-carousels-vfx.jpg` from the reel skill's folder (its base directory when it loads; or `find ~/.claude/skills -maxdepth 4 -type d -path '*/reel/gallery'`) with SendUserFile (display render). Numbers match the list below.
- Settings and text fields of each: the reel skill's `references/presets.md`, or `node ~/reelsmith/catalog.js --fx <id>` after setup.

## Rules
- Carousels show their pictures or clips: ask them to attach them and pass them as recipe `assets` (`params.asset`). Without them they show placeholders.
- Steady shaky camera, Blurred background and Auto zoom on your face need no pictures.

## Options (11)
| # | Name (what you see) | Was called | id |
|---|---|---|---|
| 1 | Photos orbit around you | Media Orbit | `vx-media-orbit` |
| 2 | Photo cards slide behind you | Carousel | `vx-carousel` |
| 3 | Photo trail on a curve | Image Trail | `vx-image-trail` |
| 4 | Photos fall and pile up | Tumble | `vx-tumble` |
| 5 | Photos tossed around you | Toss | `vx-toss` |
| 6 | Tilted photo wall scrolls | 3D Grid | `vx-grid-3d` |
| 7 | Photos fan out like cards | Card Fan | `vx-card-fan` |
| 8 | Photos slam onto a pile | Stacking Cards | `vx-stack` |
| 9 | Steady shaky camera | Camera Lock | `vx-camera-lock` |
| 10 | Blurred background | Background Blur | `vx-bg-blur` |
| 11 | Auto zoom on your face | Smart Zoom | `vx-zoom` |

## Menu (show exactly this)
```html
<h2 class="sr-only">Carousels and VFX: tap to pick, then say where they go.</h2>
<form class="elicit">
  <div class="elicit-header">
    <svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.586 2a1.5 1.5 0 0 1 1.06.44l2.914 2.914a1.5 1.5 0 0 1 .44 1.06V16.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.492-1.347L4 16.5v-13A1.5 1.5 0 0 1 5.5 2zM5.5 3a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V7h-2.5A1.5 1.5 0 0 1 11 5.5V3zm7.04 10.304a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696m0-4a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696M12 5.5a.5.5 0 0 0 .5.5h2.293L12 3.207z"/></svg>
    <span>Carousel details</span>
  </div>
  <div class="elicit-body">
    <div class="elicit-group">
      <label class="elicit-question">Which carousels or VFX? (11)</label>
      <div class="elicit-pills" data-name="carousels" data-multi="true">
        <button type="button" class="elicit-pill" data-value="vx-media-orbit (carousels 1)">Photos orbit around you</button>
        <button type="button" class="elicit-pill" data-value="vx-carousel (carousels 2)">Photo cards slide behind you</button>
        <button type="button" class="elicit-pill" data-value="vx-image-trail (carousels 3)">Photo trail on a curve</button>
        <button type="button" class="elicit-pill" data-value="vx-tumble (carousels 4)">Photos fall and pile up</button>
        <button type="button" class="elicit-pill" data-value="vx-toss (carousels 5)">Photos tossed around you</button>
        <button type="button" class="elicit-pill" data-value="vx-grid-3d (carousels 6)">Tilted photo wall scrolls</button>
        <button type="button" class="elicit-pill" data-value="vx-card-fan (carousels 7)">Photos fan out like cards</button>
        <button type="button" class="elicit-pill" data-value="vx-stack (carousels 8)">Photos slam onto a pile</button>
        <button type="button" class="elicit-pill" data-value="vx-camera-lock (carousels 9)">Steady shaky camera</button>
        <button type="button" class="elicit-pill" data-value="vx-bg-blur (carousels 10)">Blurred background</button>
        <button type="button" class="elicit-pill" data-value="vx-zoom (carousels 11)">Auto zoom on your face</button>
      </div>
    </div>
    <div class="elicit-group">
      <label class="elicit-question">Which pictures or clips should they show?</label>
      <div class="elicit-files" data-name="media">
        <label class="elicit-dropzone">
          <svg viewBox="0 0 20 20" fill="currentColor"><path d="M16.5 13a.5.5 0 0 1 .5.5v2a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15.5v-2a.5.5 0 0 1 1 0v2a.5.5 0 0 0 .5.5h11a.5.5 0 0 0 .5-.5v-2a.5.5 0 0 1 .5-.5M10 3a.5.5 0 0 1 .374.168l4 4.5.059.082a.5.5 0 0 1-.732.65l-.075-.068L10.5 4.814V13.5a.5.5 0 0 1-1 0V4.814L6.374 8.332a.5.5 0 0 1-.748-.664l4-4.5.08-.071A.5.5 0 0 1 10 3"/></svg>
          <span>Choose file</span>
          <input type="file" multiple>
        </label>
      </div>
      <textarea class="elicit-textarea" data-name="media_text" placeholder="or describe them, like my homepage screenshot"></textarea>
    </div>
      <textarea class="elicit-textarea" data-name="where" placeholder="The hook, &#x27;three days&#x27;, every key point"></textarea>
  </div>
  <div class="elicit-footer">
    <button type="button" class="elicit-skip">Skip</button>
    <button type="button" class="elicit-submit">Continue</button>
  </div>
</form>
```
