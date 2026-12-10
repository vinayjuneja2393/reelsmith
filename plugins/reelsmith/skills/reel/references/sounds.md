# Sound effects

169 sounds in `~/reelsmith/sounds/` (free sound pack, trimmed, levelled to −3 dB peak, MP3). Names say what you hear.

## In the recipe

```json
"autoSfx": true,
"sfx": [
  {"word": "three days", "sound": "Camera shutter", "vol": 0.7},
  {"at": 12.4, "sound": "Fast whoosh"},
  {"word": "money", "nth": 2, "offset": -0.1, "sound": "Ka-ching"}
]
```

- `"autoSfx": true` (or `--auto-sfx`): a fitting sound where each effect starts (table below). Whooshes on transitions peak on the cut.
- `sfx`: sounds you place. `word` (transcript phrase, `nth`, `offset` seconds) or `at` (seconds / m:ss, same clock as fx). `vol` 0–1.5 (default .6).
- Both together is fine; sounds closer than 0.2 s are thinned. `--sfx-volume 1.3` makes every sound louder (default 1).
- A wrong name prints `note: sfx N: no sound called …` with the closest names; fix it and re-render.
- The editor (Audio tab → Sound effects) uses the same names once the user adds the pack folder, so the recipe opens there with the same sounds.

## Plain words → recipe

| The user says | Do |
|---|---|
| "sound effects", "add SFX", "whoosh on every zoom" | `"autoSfx": true` |
| "camera click on the freeze" | `sfx` with `"Camera shutter"` at that effect's start |
| "boom when I say X", "hit on X" | `sfx` with `word` X and `"Impact"` / `"Boom"` |
| "ding on the notification" | `"Message"` or `"Ding"` at its start |
| "typing sound" | `"Keyboard typing"` |
| "louder / quieter sounds" | `--sfx-volume 1.4` / `.7` |
| "no sounds" | drop `autoSfx` and `sfx` |

## Auto sounds: which effect gets what

| Sound | Effects |
|---|---|
| Whoosh → Whoosh 1, Fast whoosh, Whoosh 2 | `punch-in`, `zoom-blur`, `whip-pan`, `swipe`, `spin-cut`, `zoom-through`, `zoom-rush`, `card-flip`, `door-split`, `stripes`, `iris`, `shutter`, `light-leak`, `focus-pull`, `blade-slice`, `flash`, `vx-zoomthru`, `vx-italic-whip`, `vx-card-fan`, `vx-toss`, `vx-carousel`, `carousel-spin`, `orbit-ring`, `vx-media-orbit`, `vx-image-trail`, `blow-away`, `dip`, `behind-me`, `lower-third`, `chapter-card`, `quote-card`, `text-box`, `magnifier`, `vx-serif-behind`, `vx-steps`, `vx-split-blocks`, `vx-behind-outline`, `vx-extended`, `vx-keyword`, `vx-gradient-word`, `vx-numbered`, `vx-red-bar`, `vx-num-list`, `vx-top3`, `vx-pullquote`, `vx-swoosh`, `vx-ticker`, `vx-flipboard`, `vx-tapes`, `vx-scene-pastel`, `vx-scene-circle`, `vx-scene-blueprint`, `vx-scene-orb`, `vx-scene-glass`, `vx-scene-funnel`, `vx-scene-mindmap`, `vx-scene-radar`, `vx-scene-versus`, `vx-scene-window`, `vx-scene-phone`, `vx-scene-wordwall`, `vx-scene-spotlight`, `post-wall`, `day-dial`, `led-sign` |
| Pop → Pop, Pop 2, Bloop | `marker`, `sketch-words`, `vx-highlighter`, `vx-dash`, `voice-note`, `picture-pop`, `comment-drop`, `vx-sticky`, `vx-bubbles`, `vx-orbit-pills`, `head-stack`, `glass-widgets`, `vx-starburst`, `circle-mark`, `vx-circled`, `vx-word-cloud`, `vx-tape-labels`, `vx-labelmaker` |
| Click → Mouse click, Click, Mouse click 3 | `date-stamp`, `cta-button`, `live-cursor`, `select-resize`, `vx-checkoff`, `checklist`, `tier-list` |
| Hit → Impact, Punch, Grand hit | `impact-shake`, `impact-frame`, `slam-title`, `word-stack`, `ink-impact`, `vx-stamp`, `vx-stack`, `vx-tumble`, `vx-scene-impact`, `vx-poster`, `layer-explode`, `vx-big-number` |
| Rising build-up → Suction riser, Power up, Build-up | `dolly-zoom`, `rabbit-hole`, `letter-dive`, `dot-reveal`, `rack-focus` |
| Camera shutter → Camera shutter, Shutter click, Camera snap | `freeze-sticker`, `polaroid`, `pop-out`, `magazine-cover`, `front-page`, `vx-scene-photos`, `clone-row` |
| Message ding → Message, Ding | `notification`, `imessage-stack`, `vx-chat`, `vx-notifs` |
| Keyboard typing → Keyboard typing | `type-on`, `predict-keys`, `vx-terminal`, `vx-search`, `code-body` |
| Digital ticks, then a ding → Digital count | `number-roll`, `vx-counter`, `bar-chart` |
| Cash ting → Cash ting, Ka-ching | `money-frame`, `engraved-note` |
| Glitch → Glitch, Glitch 3, Glitch 1 | `glitch`, `vx-glitch`, `pixelate` |
| Tape rewind → Tape rewind, Rewind | `vhs-rewind` |
| Paper rip → Paper rip, Page flip | `paper-tear`, `vx-scene-paper`, `vx-scene-notebook` |
| Party horn → Party horn, Kids yay | `confetti` |
| Stickers (`st-*`) | pop; message stickers → ding; buttons, tap, checklist → click; price → cash; stat, countdown, timer → ticks |

## All sounds

**Camera** (10): Camera click 1.8s · Camera shutter 0.6s · Camera shutter 2 0.7s · Camera snap 0.4s · Flash shot 1.1s · Flash shot 2 0.8s · Quick shutter 0.4s · Shutter click 0.8s · Shutter click 2 0.7s · Snap click 1.2s

**Click** (12): Click 0.8s · Click 2 0.4s · Click 3 0.6s · Key press 0.4s · Menu select 1.6s · Metal click 0.9s · Mouse click 0.4s · Mouse click 2 0.3s · Mouse click 3 2.0s · Mouse click 4 1.0s · Switch click 1.1s · Trigger click 0.8s

**Clock** (4): Clock ticking 8.1s · Clock ticking 2 8.1s · Fast ticking 8.1s · Slow tick 8.1s

**Ding & win** (9): Bell chime 2.5s · Boxing bell 4.0s · Correct 1.4s · Ding 0.6s · Ding 2 2.6s · Good idea 3.5s · Idea chime 4.0s · Party horn 0.9s · Quick win 1.9s

**Funny** (10): Blow 0.4s · Boing 4.0s · Censor beep 1.5s · Censor beep 2 0.6s · Dog bark 1.6s · Fart 1.1s · Fart 2 0.4s · Fart 3 1.4s · Splat 1.0s · Toy whistle 1.1s

**Glitch & digital** (30): Connect 3.0s · Data erased 2.0s · Data transfer 2.0s · Dial-up 3.5s · Digital count 4.0s · Digits 1 3.5s · Digits 2 3.6s · Digits 3 3.5s · Digits 4 3.6s · Disc read 2.0s · Disconnect 3.5s · Download 2.4s · Glitch 2.4s · Glitch 1 1.0s · Glitch 10 1.7s · Glitch 2 1.6s · Glitch 3 0.9s · Glitch 4 1.9s · Glitch 5 1.8s · Glitch 6 2.4s · Glitch 7 1.6s · Glitch 8 1.4s · Glitch 9 2.0s · Line break 3.1s · Processing 1.8s · Radio switch 2.2s · Reboot fail 4.0s · Sci-fi key 0.9s · Static buzz 4.0s · Terminal glitch 4.0s

**Hit & boom** (28): Bass drop 5.0s · Bass drop 2 4.1s · Body thud 1.7s · Bone crack 1.1s · Boom 5.0s · Boom 2 1.2s · Boom shot 5.0s · Brass boom 5.0s · Cinematic impact 5.0s · Dark drop 5.0s · Deep boom 5.0s · Drum hit 4.8s · Glass hit 4.8s · Grand hit 5.0s · Grand hit 2 5.0s · Hit 5.0s · Impact 5.0s · Low quick hit 3.9s · Metal boom 5.0s · Metal slam 5.0s · Punch 0.8s · Space boom 5.0s · Space boom 2 5.0s · Space impact 4.9s · Struck down 3.5s · Sub boom 5.0s · Sub boom 2 5.0s · Trailer boom 5.0s

**Message** (3): Access denied 3.0s · Access granted 2.1s · Message 0.9s

**Money** (6): Cash register 2.7s · Cash register 2 2.2s · Cash ting 1.4s · Ka-ching 2.7s · Money counter 4.0s · Purchase ping 2.7s

**Other** (1): Projector whirr 4.0s

**Paper** (5): Page flip 1.5s · Paper crumple 2.1s · Paper rip 0.7s · Paper rustle 4.0s · Paper slide 1.1s

**Pop** (7): Bloop 1.4s · Cork pop 0.7s · Hard pop 1.2s · Pop 1.2s · Pop 2 0.7s · Pop 3 1.1s · Suction pop 0.6s

**Reaction** (5): Applause 6.0s · Aww 1.7s · Crowd gasp 1.4s · Hmm 0.8s · Kids yay 4.8s

**Riser** (5): Build-up 1.7s · Power up 2.8s · Rising notes 4.0s · Robot drum riser 5.0s · Suction riser 2.3s

**Typing** (2): Fast hacker typing 6.0s · Keyboard typing 6.0s

**Whoosh** (25): Arrow whoosh 1.0s · Clean swoosh 0.8s · Close swing whoosh 2.0s · Energy whoosh 4.0s · Fast whoosh 1.8s · Fast whoosh 2 1.0s · Jump swish 0.9s · Lens flare swish 0.7s · Long whoosh 4.0s · Long whoosh 2 4.0s · Metal whoosh hit 0.5s · Quick swish 1.2s · Short whoosh 3.9s · Snip swish 0.8s · Soft swish 1.2s · Static swish 1.6s · Swing whoosh 1.0s · Whoosh 1 2.1s · Whoosh 2 2.0s · Whoosh 3 1.8s · Whoosh 4 1.7s · Whoosh 5 1.6s · Wind swoosh 1.3s · Wind swoosh 2 1.2s · Zip swipe 0.9s

**Zoom & rewind** (7): Fast forward 2.2s · Fast forward 2 2.7s · Portal hop 2.1s · Rewind 2.3s · Tape rewind 1.9s · Warp slide 1.9s · Zoom in and out 1.2s
