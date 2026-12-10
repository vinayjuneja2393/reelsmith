---
name: "reel-frames"
description: "Frames and overlays for your reel (28), named for what you see. Type one after the command, or send it alone for the tap menu: Sliding banknote frame · You on a newspaper front page · Polaroid photo drops · Phone with social feed · Split screen react · Screenshot pops up · Comment card drops in · Voice note with live wave · Mouse cursor clicks · Notification slides down · Video progress line on top · Follow button gets tapped · Camcorder REC date · Confetti burst · Circle and arrow to point · Magnifying glass zoom · Film strip frame · Tags pop out of your head · Wall of your posts · Posts spin around you · Giant dial behind you · Glass widgets around your head · You on a magazine cover · LED sign behind you · iMessage pop-ups stack · Tier list ranking · Phone keyboard types · Selection box resizes."
---

# /reel-frames — frames and overlays

Part of the Reelsmith toolkit. This command picks frames and overlays; the **reel** skill sets up the renderer and makes the
video. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render.

## What the user typed
- **Only `/reel-frames`**: show the menu at the bottom of this file in the chat. Call the visualizer's `read_me` with modules
  `["elicitation"]` once per conversation, then `show_widget` with that HTML exactly as `widget_code`. Reply with one short
  line ("Tap what you want and hit Continue.") and wait. No picture files.
- **`/reel-frames` followed by names, numbers or a description** (like "sliding banknote frame on 'three days'"): match them in the list below
  (names say what each one looks like, so pick the closest name or description; old names still work, the table lists them). No video in the chat yet: ask for it in one line. Then load the reel skill and make the
  edit: each pick goes in the recipe by its id, on their words (`"word"`), with their exact text.
- **A menu answer** ("Frame details — Frames: money-frame (frames 1) · …"): every value starts with the id. Same as above.
- **The user asks to see them**: send `gallery/effects-frame-overlay.jpg` from the reel skill's folder (its base directory when it loads; or `find ~/.claude/skills -maxdepth 4 -type d -path '*/reel/gallery'`) with SendUserFile (display render). Numbers match the list below.
- Settings and text fields of each: the reel skill's `references/effects.md`, or `node ~/reelsmith/catalog.js --fx <id>` after setup.

## Rules
- Screenshot pops up, Phone with social feed, Split screen react, Polaroid photo drops, Sliding banknote frame and You on a newspaper front page show a picture or clip: ask them to attach it and pass it as a recipe `asset`.
- **Their text, exactly** for Comment card drops in, Notification slides down, Follow button gets tapped, iMessage pop-ups stack and the rest.

## Options (28)
| # | Name (what you see) | Was called | id |
|---|---|---|---|
| 1 | Sliding banknote frame | Money Frame | `money-frame` |
| 2 | You on a newspaper front page | Front Page | `front-page` |
| 3 | Polaroid photo drops | Polaroid Drop | `polaroid` |
| 4 | Phone with social feed | In The Phone | `phone-frame` |
| 5 | Split screen react | Split React | `split-react` |
| 6 | Screenshot pops up | Picture Pop | `picture-pop` |
| 7 | Comment card drops in | Comment Drop | `comment-drop` |
| 8 | Voice note with live wave | Voice Note | `voice-note` |
| 9 | Mouse cursor clicks | Live Cursor | `live-cursor` |
| 10 | Notification slides down | Notification | `notification` |
| 11 | Video progress line on top | Progress Bar | `progress-bar` |
| 12 | Follow button gets tapped | CTA Button | `cta-button` |
| 13 | Camcorder REC date | Date Stamp | `date-stamp` |
| 14 | Confetti burst | Confetti | `confetti` |
| 15 | Circle and arrow to point | Circle Mark | `circle-mark` |
| 16 | Magnifying glass zoom | Magnifier | `magnifier` |
| 17 | Film strip frame | Film Strip | `film-frame` |
| 18 | Tags pop out of your head | Head Stack | `head-stack` |
| 19 | Wall of your posts | Post Wall | `post-wall` |
| 20 | Posts spin around you | Carousel Spin | `carousel-spin` |
| 21 | Giant dial behind you | Day Dial | `day-dial` |
| 22 | Glass widgets around your head | Glass Widgets | `glass-widgets` |
| 23 | You on a magazine cover | Cover Star | `magazine-cover` |
| 24 | LED sign behind you | LED Sign | `led-sign` |
| 25 | iMessage pop-ups stack | Messages | `imessage-stack` |
| 26 | Tier list ranking | Tier List | `tier-list` |
| 27 | Phone keyboard types | Predict Keys | `predict-keys` |
| 28 | Selection box resizes | Select & Resize | `select-resize` |

## Menu (show exactly this)
```html
<h2 class="sr-only">Frames and overlays: tap to pick, then say where they go.</h2>
<form class="elicit">
  <div class="elicit-header">
    <svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.586 2a1.5 1.5 0 0 1 1.06.44l2.914 2.914a1.5 1.5 0 0 1 .44 1.06V16.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.492-1.347L4 16.5v-13A1.5 1.5 0 0 1 5.5 2zM5.5 3a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V7h-2.5A1.5 1.5 0 0 1 11 5.5V3zm7.04 10.304a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696m0-4a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696M12 5.5a.5.5 0 0 0 .5.5h2.293L12 3.207z"/></svg>
    <span>Frame details</span>
  </div>
  <div class="elicit-body">
    <div class="elicit-group">
      <label class="elicit-question">Which frames or overlays? (28)</label>
      <div class="elicit-pills" data-name="frames" data-multi="true">
        <button type="button" class="elicit-pill" data-value="money-frame (frames 1)">Sliding banknote frame</button>
        <button type="button" class="elicit-pill" data-value="front-page (frames 2)">You on a newspaper front page</button>
        <button type="button" class="elicit-pill" data-value="polaroid (frames 3)">Polaroid photo drops</button>
        <button type="button" class="elicit-pill" data-value="phone-frame (frames 4)">Phone with social feed</button>
        <button type="button" class="elicit-pill" data-value="split-react (frames 5)">Split screen react</button>
        <button type="button" class="elicit-pill" data-value="picture-pop (frames 6)">Screenshot pops up</button>
        <button type="button" class="elicit-pill" data-value="comment-drop (frames 7)">Comment card drops in</button>
        <button type="button" class="elicit-pill" data-value="voice-note (frames 8)">Voice note with live wave</button>
        <button type="button" class="elicit-pill" data-value="live-cursor (frames 9)">Mouse cursor clicks</button>
        <button type="button" class="elicit-pill" data-value="notification (frames 10)">Notification slides down</button>
        <button type="button" class="elicit-pill" data-value="progress-bar (frames 11)">Video progress line on top</button>
        <button type="button" class="elicit-pill" data-value="cta-button (frames 12)">Follow button gets tapped</button>
        <button type="button" class="elicit-pill" data-value="date-stamp (frames 13)">Camcorder REC date</button>
        <button type="button" class="elicit-pill" data-value="confetti (frames 14)">Confetti burst</button>
        <button type="button" class="elicit-pill" data-value="circle-mark (frames 15)">Circle and arrow to point</button>
        <button type="button" class="elicit-pill" data-value="magnifier (frames 16)">Magnifying glass zoom</button>
        <button type="button" class="elicit-pill" data-value="film-frame (frames 17)">Film strip frame</button>
        <button type="button" class="elicit-pill" data-value="head-stack (frames 18)">Tags pop out of your head</button>
        <button type="button" class="elicit-pill" data-value="post-wall (frames 19)">Wall of your posts</button>
        <button type="button" class="elicit-pill" data-value="carousel-spin (frames 20)">Posts spin around you</button>
        <button type="button" class="elicit-pill" data-value="day-dial (frames 21)">Giant dial behind you</button>
        <button type="button" class="elicit-pill" data-value="glass-widgets (frames 22)">Glass widgets around your head</button>
        <button type="button" class="elicit-pill" data-value="magazine-cover (frames 23)">You on a magazine cover</button>
        <button type="button" class="elicit-pill" data-value="led-sign (frames 24)">LED sign behind you</button>
        <button type="button" class="elicit-pill" data-value="imessage-stack (frames 25)">iMessage pop-ups stack</button>
        <button type="button" class="elicit-pill" data-value="tier-list (frames 26)">Tier list ranking</button>
        <button type="button" class="elicit-pill" data-value="predict-keys (frames 27)">Phone keyboard types</button>
        <button type="button" class="elicit-pill" data-value="select-resize (frames 28)">Selection box resizes</button>
      </div>
    </div>
    <div class="elicit-group">
      <label class="elicit-question">Any pictures or clips to put in them?</label>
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
      <textarea class="elicit-textarea" data-name="exact_text" placeholder="Leave empty to use your own spoken words"></textarea>
  </div>
  <div class="elicit-footer">
    <button type="button" class="elicit-skip">Skip</button>
    <button type="button" class="elicit-submit">Continue</button>
  </div>
</form>
```
