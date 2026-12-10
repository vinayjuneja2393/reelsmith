---
name: "reel-camera"
description: "Camera moves for your reel (22), named for what you see. Type one after the command, or send it alone for the tap menu: Quick zoom-in · Slow zoom-in · Hard camera shake · Zoom blur burst · Room melts into blur · Spotlight on you · Anime speed-lines flash · Freeze frame, you as sticker · Copies of you line up · Change your background · Neon glow around you · Ghost trail of your moves · Mirror twin of you · Auto-crop to your face · You step out of a photo · You on a banknote · You as manga ink drawing · You made of glowing code · You turn to dust · Room stretches behind you · Shot splits into 3D layers · Room tunnels behind you."
---

# /reel-camera — camera moves

Part of the Reelsmith toolkit. This command picks camera moves; the **reel** skill sets up the renderer and makes the
video. Load it with the Skill tool (it may be listed as `anthropic-skills:reel`) when you need to preview or render.

## What the user typed
- **Only `/reel-camera`**: show the menu at the bottom of this file in the chat. Call the visualizer's `read_me` with modules
  `["elicitation"]` once per conversation, then `show_widget` with that HTML exactly as `widget_code`. Reply with one short
  line ("Tap what you want and hit Continue.") and wait. No picture files.
- **`/reel-camera` followed by names, numbers or a description** (like "quick zoom-in on 'three days'"): match them in the list below
  (names say what each one looks like, so pick the closest name or description; old names still work, the table lists them). No video in the chat yet: ask for it in one line. Then load the reel skill and make the
  edit: each pick goes in the recipe by its id, on their words (`"word"`), with their exact text.
- **A menu answer** ("Camera details — Camera: punch-in (camera 1) · …"): every value starts with the id. Same as above.
- **The user asks to see them**: send `gallery/effects-camera.jpg` from the reel skill's folder (its base directory when it loads; or `find ~/.claude/skills -maxdepth 4 -type d -path '*/reel/gallery'`) with SendUserFile (display render). Numbers match the list below.
- Settings and text fields of each: the reel skill's `references/effects.md`, or `node ~/reelsmith/catalog.js --fx <id>` after setup.

## Rules
- Land them on stressed words (`"word"`), 0.5–1.5 s each; quick zoom-in, zoom blur burst and hard camera shake are the everyday ones.
- Change your background, Neon glow around you, Copies of you line up, Mirror twin of you and the other “you …” moves use the person cut-out (automatic).

## Options (22)
| # | Name (what you see) | Was called | id |
|---|---|---|---|
| 1 | Quick zoom-in | Punch In | `punch-in` |
| 2 | Slow zoom-in | Slow Push | `slow-push` |
| 3 | Hard camera shake | Impact Shake | `impact-shake` |
| 4 | Zoom blur burst | Zoom Blur | `zoom-blur` |
| 5 | Room melts into blur | Rack Focus | `rack-focus` |
| 6 | Spotlight on you | Spotlight | `spotlight` |
| 7 | Anime speed-lines flash | Impact Frame | `impact-frame` |
| 8 | Freeze frame, you as sticker | Freeze Sticker | `freeze-sticker` |
| 9 | Copies of you line up | Clone Row | `clone-row` |
| 10 | Change your background | Background Swap | `background` |
| 11 | Neon glow around you | Neon Outline | `neon-outline` |
| 12 | Ghost trail of your moves | Echo Trail | `echo-trail` |
| 13 | Mirror twin of you | Mirror Twin | `mirror-me` |
| 14 | Auto-crop to your face | Face Follow | `face-follow` |
| 15 | You step out of a photo | Pop-Out Frame | `pop-out` |
| 16 | You on a banknote | Banknote | `engraved-note` |
| 17 | You as manga ink drawing | Ink Impact | `ink-impact` |
| 18 | You made of glowing code | Code Body | `code-body` |
| 19 | You turn to dust | Blow Away | `blow-away` |
| 20 | Room stretches behind you | Dolly Zoom | `dolly-zoom` |
| 21 | Shot splits into 3D layers | Layer Explode | `layer-explode` |
| 22 | Room tunnels behind you | Rabbit Hole | `rabbit-hole` |

## Menu (show exactly this)
```html
<h2 class="sr-only">Camera moves: tap to pick, then say where they go.</h2>
<form class="elicit">
  <div class="elicit-header">
    <svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.586 2a1.5 1.5 0 0 1 1.06.44l2.914 2.914a1.5 1.5 0 0 1 .44 1.06V16.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.492-1.347L4 16.5v-13A1.5 1.5 0 0 1 5.5 2zM5.5 3a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V7h-2.5A1.5 1.5 0 0 1 11 5.5V3zm7.04 10.304a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696m0-4a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696M12 5.5a.5.5 0 0 0 .5.5h2.293L12 3.207z"/></svg>
    <span>Camera details</span>
  </div>
  <div class="elicit-body">
    <div class="elicit-group">
      <label class="elicit-question">Which camera moves? (22)</label>
      <div class="elicit-pills" data-name="camera" data-multi="true">
        <button type="button" class="elicit-pill" data-value="punch-in (camera 1)">Quick zoom-in</button>
        <button type="button" class="elicit-pill" data-value="slow-push (camera 2)">Slow zoom-in</button>
        <button type="button" class="elicit-pill" data-value="impact-shake (camera 3)">Hard camera shake</button>
        <button type="button" class="elicit-pill" data-value="zoom-blur (camera 4)">Zoom blur burst</button>
        <button type="button" class="elicit-pill" data-value="rack-focus (camera 5)">Room melts into blur</button>
        <button type="button" class="elicit-pill" data-value="spotlight (camera 6)">Spotlight on you</button>
        <button type="button" class="elicit-pill" data-value="impact-frame (camera 7)">Anime speed-lines flash</button>
        <button type="button" class="elicit-pill" data-value="freeze-sticker (camera 8)">Freeze frame, you as sticker</button>
        <button type="button" class="elicit-pill" data-value="clone-row (camera 9)">Copies of you line up</button>
        <button type="button" class="elicit-pill" data-value="background (camera 10)">Change your background</button>
        <button type="button" class="elicit-pill" data-value="neon-outline (camera 11)">Neon glow around you</button>
        <button type="button" class="elicit-pill" data-value="echo-trail (camera 12)">Ghost trail of your moves</button>
        <button type="button" class="elicit-pill" data-value="mirror-me (camera 13)">Mirror twin of you</button>
        <button type="button" class="elicit-pill" data-value="face-follow (camera 14)">Auto-crop to your face</button>
        <button type="button" class="elicit-pill" data-value="pop-out (camera 15)">You step out of a photo</button>
        <button type="button" class="elicit-pill" data-value="engraved-note (camera 16)">You on a banknote</button>
        <button type="button" class="elicit-pill" data-value="ink-impact (camera 17)">You as manga ink drawing</button>
        <button type="button" class="elicit-pill" data-value="code-body (camera 18)">You made of glowing code</button>
        <button type="button" class="elicit-pill" data-value="blow-away (camera 19)">You turn to dust</button>
        <button type="button" class="elicit-pill" data-value="dolly-zoom (camera 20)">Room stretches behind you</button>
        <button type="button" class="elicit-pill" data-value="layer-explode (camera 21)">Shot splits into 3D layers</button>
        <button type="button" class="elicit-pill" data-value="rabbit-hole (camera 22)">Room tunnels behind you</button>
      </div>
    </div>
      <textarea class="elicit-textarea" data-name="where" placeholder="The hook, &#x27;three days&#x27;, every key point"></textarea>
    <div class="elicit-group">
      <label class="elicit-question">How often?</label>
      <div style="display:flex; align-items:center; gap:12px;">
        <span style="font-size:13px; color:var(--text-secondary);">Now and then</span>
        <input type="range" data-name="amount" min="1" max="5" step="1" value="3" style="flex:1;">
        <span style="font-size:13px; color:var(--text-secondary);">A lot</span>
      </div>
    </div>
  </div>
  <div class="elicit-footer">
    <button type="button" class="elicit-skip">Skip</button>
    <button type="button" class="elicit-submit">Continue</button>
  </div>
</form>
```
