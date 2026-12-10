# Presets — 71 (fx type "vx-…")
Animated title/scene/carousel designs. Most go **behind the person** (needs the cut-out, automatic).
**Text:** by default a preset picks its words from the script (`src: "script"`). To use the creator's exact words set `"src":"custom"` and fill its text fields (l1, l2 …) — word for word, never reworded.
Common settings on most presets: `look` (motion style), `speed` (default|fast|slow), `size`, `theme`, colours (c1, c2 …), `behind` (behind the person, default true), `follow` (follow the person), `mblur`, `grain`, `ox/oy/scale` (position).
Recipe example: {"type":"vx-serif-behind","word":"most editors","params":{"src":"custom","l1":"Most","l2":"editors","l3":"never learn how to","l4":"finish","l5":"the edit,"}}

## Titles (43) — gallery: presets-titles.jpg

1. **Gold glow words behind you** `vx-serif-behind` (was Gold Serif Behind) · 4.6s — Two small lines and two giant words — a glowing italic serif and a heavy heat-gradient word — set behind you. Reads your strongest words from the script.
   text → l1 (Line 1, e.g. "Most"), l2 (Big word, e.g. "editors"), l3 (Line 2, e.g. "never learn how to"), l4 (Heavy word, e.g. "finish"), l5 (Tail, e.g. "the edit,") · look: glide|signature|swing|molten|counter|elastic · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, follow, ox, oy, scale, behind, match…
2. **Numbered steps with big number** `vx-steps` (was Step Sequence) · 6.6s — Numbered steps with a progress track, a giant gradient numeral and a two-line item. With your script, each thing you say becomes the next step.
   text → i1 (Item 1, e.g. "Plan your"), k1 (Item 1 key, e.g. "first hook"), i2 (Item 2, e.g. "Film it in"), k2 (Item 2 key, e.g. "one take"), i3 (Item 3, e.g. "Post it"), k3 (Item 3 key, e.g. "every day") · look: signature|overshoot|depth|swing|domino|glide · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: each, size, c1, c2, c3, follow, ox, oy, scale, behind…
3. **Neon sign word** `vx-neon-script` (was Brush Glow) · 3.6s — A heavy word over a glowing brush-script word, like a neon sign switching on. The script word is the strongest word you say.
   text → l1 (Top word, e.g. "Pure"), l2 (Script word, e.g. "Energy.") · look: glow|write|flicker · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
4. **Words fly in, big italic word** `vx-italic-whip` (was Italic Accent Whip) · 3.8s — Words whip in as you say them; your strongest word lands as a big italic accent with a swoosh underline.
   text → text (Text, e.g. "and the *best* part / is free") · look: whip|glide|elastic · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
5. **Giant word behind + handwriting** `vx-script-condensed` (was Script + Condensed) · 3.8s — Your strongest word as giant condensed type behind you, with a hand-script word and a small line over the top.
   text → small (Small line, e.g. "the comeback is always"), script (Script word, e.g. "stay"), big (Condensed word, e.g. "STRONG") · look: stamp|rise|split · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
6. **Number counts up in a ring** `vx-counter` (was Counter + Geometric) · 3.8s — A number counts up inside a ticking ring, with an outlined unit and a bold word underneath. Say a number (“10 minutes”) and it counts to it.
   text → unit (Unit, e.g. "MIN"), word (Word, e.g. "discipline") · look: count|slot|flip · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: from, to, size, c1, c2, follow, ox, oy, scale, behind…
7. **Red poster headline behind you** `vx-poster` (was Editorial Poster) · 3.8s — A magazine-poster stack: a spaced caps line, a huge red condensed headline behind you and a script tag in front.
   text → l1 (Caps line, e.g. "ASK YOURSELF"), l2 (Headline, e.g. "WHAT IS IT"), l3 (Script tag, e.g. "all for?") · look: stack|slice|shutter · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
8. **Three blocks joined by a line** `vx-split-blocks` (was Split Blocks + Line) · 3.8s — What you say lands on three alternating blocks, joined by a thin line that draws itself down the frame.
   text → l1 (Block 1, e.g. "how will"), l2 (Block 2, e.g. "people see"), l3 (Block 3, e.g. "the value?") · look: slide|wipe|pop · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
9. **Giant word behind, outline in front** `vx-behind-outline` (was Behind + Outline) · 3.8s — Your two strongest words as giant solid type behind you, with an outlined copy in front — you stand inside the type.
   text → l1 (Line 1, e.g. "POSTING"), l2 (Line 2, e.g. "DAILY.") · look: rise|slam|track · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
10. **Wide word with soft echo** `vx-extended` (was Extended Echo) · 3.8s — Your strongest word wide-tracked over a soft italic echo, with the rest of the line underneath.
   text → word (Wide word, e.g. "CLARITY"), echo (Echo word, e.g. "Clarity"), small (Small line, e.g. "comes from action") · look: focus|expand|echo · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
11. **Caption line, one huge word** `vx-keyword` (was Caption Key Word) · 3.4s — What you say as a caption line, with your strongest word huge and highlighted — perfect over the lower third.
   text → small (Lead line, e.g. "when you speak to your"), key (Key word, e.g. "Audience"), tail (Tail, e.g. "they trust you") · look: pop|sweep|type · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
12. **Word pills circle around you** `vx-orbit-pills` (was Orbit Pills) · 5s — The key words you say become label pills that orbit around you — passing behind your head and back in front.
   text → items (Pills, e.g. "Strategy, Design, Content, Growth…") · look: pop|fade|scatter · speed: fast|default|slow · src: script|custom · pstyle: solid|glass|outline · theme: light|dark|glass · also: radius, tilt, spin, size, c1, c2, follow, ox, oy, scale…
13. **Floating word cloud** `vx-word-cloud` (was Word Cloud Title) · 4s — Your two strongest words in three typefaces lock together while the other words you say drift around them.
   text → w1 (Word 1, e.g. "limit"), w2 (Script word, e.g. "your"), w3 (Word 3, e.g. "mindset"), cloud (Small words, e.g. "focus, habits, energy, growth, ca…") · look: pop|drift|scatter · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
14. **Gradient word behind you** `vx-gradient-word` (was Gradient Word) · 3.8s — Your strongest word as giant condensed type filled with a moving three-colour gradient, behind you.
   text → top (Top line, e.g. "LATE"), word (Gradient word, e.g. "NIGHT"), small (Small line, e.g. "shift energy") · look: sweep|rise|glitch · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, follow, ox, oy, scale, behind, match…
15. **Logo end card** `vx-logo-end` (was Logo Ending) · 2.6s — End card: the shot frosts and dims, your logo (or a plus mark) appears with your handle.
   text → handle (Handle, e.g. "yourstudio.com"), tag (Tag line, e.g. "Follow for more") · look: reveal|glass|slide · speed: fast|default|slow · theme: light|dark|glass · also: logo, dim, size, c1, c2, ox, oy, scale
16. **Sticky note with your words** `vx-sticky` (was Sticky Note) · 3.2s — A yellow sticky note slaps onto the frame with what you say written in marker.
   text → text (Note, e.g. "Open text box") · look: slap|spin|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
17. **Marker-highlighted word** `vx-highlighter` (was Highlighter Note) · 3.8s — A handwritten line, then your strongest word in heavy type with a marker highlight swept behind it and a red underline.
   text → small (Handwritten, e.g. "a friend of mine"), key (Big word, e.g. "$100"), tail (Underlined, e.g. "billion company") · look: marker|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, follow, ox, oy, scale, behind, match…
18. **Big number with title** `vx-big-number` (was Big Number Title) · 3.6s — A huge number counts up with a bold two-line title under it — say a number and it uses it.
   text → text (Title, e.g. "Open tabs in your brain") · look: count|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: num, size, c1, c2, follow, ox, oy, scale, behind, match…
19. **Cream headline band** `vx-swiss` (was Swiss Headline) · 3.8s — An off-white Swiss poster band: red square bullet, a two-tone headline and a small italic line.
   text → a (Red word, e.g. "Exactly"), b (Black words, e.g. "what"), sub (Small line, e.g. "the end user got") · look: wipe|rise · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, band, follow, ox, oy, scale, behind, match…
20. **Coloured tape strips** `vx-tape-labels` (was Tape Labels) · 4.6s — Each thing you say lands as a strip of coloured tape with typewriter caps, slapped on at an angle.
   text → l1 (Tape 1, e.g. "PM #1: their thing"), l2 (Tape 2, e.g. "blends together"), l3 (Tape 3, e.g. "smoothie, almost") · look: slap|unfold · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, c4, follow, ox, oy, scale, behind…
21. **Spiky badge with your words** `vx-starburst` (was Starburst Sticker) · 3s — A spiky sticker badge spins in with your strongest word or two.
   text → text (Sticker, e.g. "Save it!") · look: spin|slap · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
22. **Retro print word** `vx-riso` (was Riso Word) · 3.8s — A giant word printed riso-style — two inks slightly off-register — over a halftone sun, with a small mono label.
   text → label (Label, e.g. "people feel it"), word (Big word, e.g. "Feel it.") · look: bloom|rise · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, follow, ox, oy, scale, behind, match…
23. **Paper card No. 01** `vx-numbered` (was Numbered Editorial) · 3.8s — A paper card at the top: “No. 01” in red italic, a small heading and a headline that ends on your strongest word in red serif.
   text → head (Heading, e.g. "Inside it"), l1 (Headline, e.g. "A chemical"), l2 (Red serif, e.g. "sandwich") · look: unfold|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: no, size, c1, c2, card, follow, ox, oy, scale, behind…
24. **Red bar behind each line** `vx-red-bar` (was Red Bar Title) · 3.4s — Heavy white lines with a red bar sweeping in behind each one as you say it.
   text → text (Text, e.g. "Right culture wins") · look: sweep|push · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
25. **Red dash sentence lights up** `vx-dash` (was Dash Statement) · 4.4s — A small red dash, then a serif sentence where each word lights from grey to white as you say it.
   text → text (Sentence, e.g. "So that's something actually call…") · look: fade|lift · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, follow, ox, oy, scale, behind, match…
26. **Numbered list builds up** `vx-num-list` (was Numbered List) · 5s — A title bar and a numbered list; each thing you say becomes the next line, the newest one highlighted.
   text → title (Title, e.g. "The team"), i1 (Item 1, e.g. "Small"), i2 (Item 2, e.g. "Incredibly cracked"), i3 (Item 3, e.g. "Highly technical"), i4 (Item 4, e.g. "Very flat") · look: stagger|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
27. **Glitch word slams in** `vx-glitch` (was Glitch Word) · 3s — Your strongest word slams in with an RGB glitch and scanlines, a small line above it.
   text → pre (Small line, e.g. "this is how you"), key (Glitch word, e.g. "Scale") · look: glitch|stamp · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, follow, ox, oy, scale, behind, match…
28. **Word circled in marker** `vx-circled` (was Circled Word) · 3.8s — A clean line of what you say; your strongest word gets circled by hand in marker, with a little arrow.
   text → pre (Before, e.g. "The one thing that"), key (Circled word, e.g. "changed"), post (After, e.g. "everything") · look: draw|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
29. **Breaking news bar** `vx-ticker` (was News Ticker) · 5s — A breaking-news lower third: label box, your headline, and a ticker below scrolling everything you say.
   text → label (Label, e.g. "BREAKING"), head (Headline, e.g. "Websites that book calls"), tick (Ticker, e.g. "Clear offer · fast pages · one ca…") · look: slide|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, bar, follow, ox, oy, scale, behind, match…
30. **Chat bubbles back and forth** `vx-chat` (was Chat Thread) · 5.5s — Each thing you say pops up as the next chat bubble, alternating sides like a DM thread.
   text → m1 (Message 1, e.g. "how do I get clients?"), m2 (Message 2, e.g. "fix your website first"), m3 (Message 3, e.g. "wait, really?"), m4 (Message 4, e.g. "it is your best salesperson") · look: pop|slide · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, follow, ox, oy, scale, behind, match…
31. **Search box types it out** `vx-search` (was Search Bar) · 4s — A search box types out what you say, letter by letter, then drops suggestions from the rest of your words.
   text → q (Search, e.g. "how to get clients as a designer"), s1 (Suggestion 1, e.g. "without cold calls"), s2 (Suggestion 2, e.g. "on instagram") · look: type|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, box, follow, ox, oy, scale, behind, match…
32. **Phone notifications stack up** `vx-notifs` (was Notification Stack) · 5s — Phone notifications drop in from the top, one for each thing you say, stacking up.
   text → app (App name, e.g. "Reminder"), n1 (Note 1, e.g. "Post your first reel"), n2 (Note 2, e.g. "Reply to every comment"), n3 (Note 3, e.g. "Send the proposal") · look: drop|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
33. **Code window typing** `vx-terminal` (was Terminal) · 5s — A code window types out what you say as commands, line by line, with a blinking cursor.
   text → l1 (Line 1, e.g. "npm run build-the-offer"), l2 (Line 2, e.g. "git commit -m "show proof""), l3 (Line 3, e.g. "deploy --to clients") · look: type|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, win, follow, ox, oy, scale, behind, match…
34. **Rubber stamp word** `vx-stamp` (was Stamp) · 2.8s — Your strongest word is slammed down as an inked rubber stamp, tilted, with a little bounce.
   text → text (Stamp, e.g. "Approved") · look: stamp|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
35. **Airport flip board** `vx-flipboard` (was Flip Board) · 3.6s — Split-flap tiles spin through letters and settle on your strongest word, like an airport board.
   text → text (Word, e.g. "LAUNCH") · look: flip|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
36. **Floating word bubbles** `vx-bubbles` (was Bubble Words) · 4.5s — Your key words pop up as round bubbles that float upwards as you say them.
   text → words (Words (comma-separated), e.g. "Clarity, Proof, Speed, Trust") · look: float|pop · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, follow, ox, oy, scale, behind, match…
37. **Caution tape X** `vx-tapes` (was Crossed Tapes) · 4s — Two caution-tape bands cross the frame in an X, each scrolling a phrase of yours in opposite directions.
   text → a (Tape 1, e.g. "Stop guessing"), b (Tape 2, e.g. "Start booking") · look: scroll|wipe · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, c3, follow, ox, oy, scale, behind, match…
38. **Brush underline on key words** `vx-swoosh` (was Swoosh Underline) · 4s — A clean two-line sentence; your strongest words get a brush-stroke underline swept under them as you say them.
   text → text (Sentence, e.g. "Your website should book calls wh…") · look: draw|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
39. **3-2-1 countdown list** `vx-top3` (was Top 3 Countdown) · 6s — A 3-2-1 countdown list: each thing you say lands as the next number, the newest one biggest.
   text → title (Title, e.g. "Top 3 mistakes"), i1 (Number 3, e.g. "No clear offer"), i2 (Number 2, e.g. "Slow pages"), i3 (Number 1, e.g. "No proof") · look: drop|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
40. **Checklist ticks as you talk** `vx-checkoff` (was Check It Off) · 6s — A checklist where each line appears as you start saying it and ticks itself off when you finish.
   text → i1 (Item 1, e.g. "Clear offer"), i2 (Item 2, e.g. "Fast pages"), i3 (Item 3, e.g. "Proof up top"), i4 (Item 4, e.g. "One button") · look: tick|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, card, follow, ox, oy, scale, behind, match…
41. **Quote with big quote marks** `vx-pullquote` (was Pull Quote) · 5s — Giant quote marks and an elegant serif quote of what you say, word by word, signed with your name.
   text → text (Quote, e.g. "People don’t buy websites. They b…"), by (Signed, e.g. "— Vinay Juneja") · look: fade|lift · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
42. **Label-maker word strips** `vx-labelmaker` (was Label Maker) · 3.6s — Each word you say is punched out on its own strip of embossed label tape, slightly askew.
   text → text (Text, e.g. "Do the hard thing first") · look: stamp|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…
43. **Word flies past the camera** `vx-zoomthru` (was Zoom Through) · 2.6s — Your strongest word rushes from far away straight past the camera, a small line waiting behind it.
   text → key (Big word, e.g. "Faster"), pre (Small line, e.g. "make it") · look: zoom|grow · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · also: size, c1, c2, follow, ox, oy, scale, behind, match, mblur…

## Scenes (17) — gallery: presets-scenes.jpg

1. **Pastel page, card on top** `vx-scene-pastel` (was Pastel Split) · 4.6s — Your room turns pastel; you stand cut out at the bottom while an editorial card (label, title, picture, caption) fills the top.
   text → label (Label, e.g. "Childhood"), title (Title, e.g. "Big dreams"), caption (Caption, e.g. "Astronaut. Planet-saver. World-ch…") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: media, bg, c1, c2
2. **You in a circle, headline above** `vx-scene-circle` (was Circle Cam) · 4.6s — A clean page with a tag and a two-part headline; you sit in a circle below while your words run in a caption pill.
   text → tag (Tag, e.g. "Productivity"), l1 (Headline, e.g. "Unfinished tasks"), l2 (Italic line, e.g. "in your head") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · page: light|dark · also: c2
3. **Blueprint drawing frame** `vx-scene-blueprint` (was Blueprint Frame) · 4.6s — A blue technical drawing: grid, caps headline, and you in a measured frame with dimension lines and a name tag.
   text → l1 (Headline, e.g. "200+ direct reports."), l2 (Yellow line, e.g. "On purpose."), tag (Tag, e.g. "Wang") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: bg, c2
4. **Glowing orb with word labels** `vx-scene-orb` (was Grid Orb Diagram) · 4.8s — A light grid page with a glowing orb; the key words you say become labelled nodes around it, and you sit in a card below.
   text → small (Small line, e.g. "inside a battery,"), title (Title, e.g. "three parts"), nodes (Nodes, e.g. "anode, cathode, electrolyte") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: bg, c2
5. **Cream paper, you taped on** `vx-scene-paper` (was Paper Desk) · 4.6s — A cream paper page: a handwritten line, your strongest word highlighted in marker, and you taped on as a photo.
   text → small (Handwritten, e.g. "a friend of mine"), key (Big word, e.g. "$100"), tail (Underlined, e.g. "billion company") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: paper, c2, c3
6. **Glass cards stack up** `vx-scene-glass` (was Glass Card List) · 5s — A dark stage: frosted cards stack up, one for each thing you say (headline + detail), and you stand cut out below.
   text → head (Header, e.g. "Tasks in your head"), c1t (Card 1, e.g. "A bunch"), c1s (Card 1 detail, e.g. "of unfinished tasks"), c2t (Card 2, e.g. "Harder"), c2s (Card 2 detail, e.g. "to get through them"), c3t (Card 3, e.g. "Pile up"), c3s (Card 3 detail, e.g. "as they keep stacking up") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: bg, c2
7. **Funnel chart with you** `vx-scene-funnel` (was Funnel Chart) · 5s — A dark data scene: your line as the title and a funnel of narrowing bars with numbers, with you in a circle below.
   text → title (Title, e.g. "Harder to get through"), sub (Subtitle, e.g. "The more that piles up, the less…"), data (Bars, e.g. "On your list: 13, Started: 9, Hal…") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: bg, c2
8. **Mind map around a word** `vx-scene-mindmap` (was Mind Map) · 5s — A soft gradient page: your strongest word in a big circle, the other key words pop up as pills around it, and you sit framed below.
   text → title (Title, e.g. "Too many open tabs."), center (Centre, e.g. "Brain"), pills (Pills, e.g. "Emails, Bills, Deadlines, Calls,…") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: c2
9. **Rings pulse from a word** `vx-scene-radar` (was Radar Rings) · 4.6s — A dark stage with rings pulsing out from your strongest word, a small header above and you cut out below.
   text → head (Header, e.g. "Open tabs in your brain"), center (Centre, e.g. "Your brain") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: bg, c2
10. **Numbered photo strips on top** `vx-scene-photos` (was Numbered Photo Split) · 5s — The top half fills with numbered picture strips — one per thing you say, each with a red number label — over you below.
   text → l1 (Strip 1, e.g. "From scratch"), l2 (Strip 2, e.g. "Right principles"), l3 (Strip 3, e.g. "Right culture") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: media, c2
11. **Red slide, giant word** `vx-scene-impact` (was Impact Slide) · 2.8s — A full red slide snaps in: your strongest word huge in white with a black bar and a small line under it.
   text → word (Big word, e.g. "Taste."), sub (Small line, e.g. "His taste and sensibilities") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: bg, c1
12. **This vs that split** `vx-scene-versus` (was This vs That) · 5s — A split page: a red ✕ column for the first thing you say, a green ✓ column for the second, you cut out in front.
   text → a (Left (✕), e.g. "Posting and praying"), b (Right (✓), e.g. "A page that books calls") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: c2, c3
13. **Notebook page handwriting** `vx-scene-notebook` (was Notebook Page) · 5s — A lined notebook page: what you say is written out by hand line by line, with you taped on as a photo.
   text → text (Notes, e.g. "Three things that changed my busi…") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: paper, c2
14. **You in an app window** `vx-scene-window` (was Desktop Window) · 5s — A soft desktop wallpaper with you inside an app window; the window title and caption come from what you say.
   text → title (Window title, e.g. "client-call.mov"), cap (Caption, e.g. "This is how I pitch") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: c2
15. **You in a phone, headline above** `vx-scene-phone` (was Phone Frame) · 5s — You inside a phone on a clean page, with a bold headline from what you say above it.
   text → head (Headline, e.g. "Built for your phone") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: bg, c2
16. **Word repeated in rows behind you** `vx-scene-wordwall` (was Word Wall) · 4.5s — Your strongest word repeated in giant rows behind you, rows sliding in opposite directions, you standing in front.
   text → word (Word, e.g. "Focus") · look: wipeup|fade · speed: fast|default|slow · src: script|custom · also: bg, c2
17. **Dark room, glowing word above** `vx-scene-spotlight` (was Spotlight) · 4s — The room goes dark except a soft spotlight on you; your strongest word glows above in warm light.
   text → word (Word, e.g. "Listen") · look: fade|wipeup · speed: fast|default|slow · src: script|custom · also: c2

## Carousels and VFX (11) — gallery: presets-carousels-vfx.jpg

1. **Photos orbit around you** `vx-media-orbit` (was Media Orbit) · 6s — Your images start as a full-screen cover, then orbit around you — passing behind and in front — and burst away.
   aspect: landscape|portrait|square · appear: pop|fade|flip|blur · empty: words|colour · start: cover|stack|pop · ending: burst|collapse|hold · speed: fast|default|slow · also: media, cards, csize, radius, turns, stagger, spread, orbit, follow, ox…
2. **Photo cards slide behind you** `vx-carousel` (was Carousel) · 5s — A cover-flow row of cards sliding sideways behind you, one step at a time.
   aspect: landscape|portrait|square · appear: pop|fade|flip|blur · empty: words|colour · speed: fast|default|slow · also: media, cards, csize, radius, hold, gap, follow, ox, oy, scale…
3. **Photo trail on a curve** `vx-image-trail` (was Image Trail) · 4.5s — Cards drop one after another along a curving path, like a cursor leaving an image trail.
   aspect: landscape|portrait|square · appear: pop|fade|flip|blur · empty: words|colour · speed: fast|default|slow · also: media, cards, csize, radius, gap2, life, follow, ox, oy, scale…
4. **Photos fall and pile up** `vx-tumble` (was Tumble) · 4.5s — Cards fall from the top, tumble and pile up behind you, then the pile drops away.
   aspect: landscape|portrait|square · appear: pop|fade|flip|blur · empty: words|colour · speed: fast|default|slow · also: media, cards, csize, radius, follow, ox, oy, scale, behind, match…
5. **Photos tossed around you** `vx-toss` (was Toss) · 4.5s — Cards are tossed in from the bottom corners, spin through the air and land scattered around you.
   aspect: landscape|portrait|square · appear: pop|fade|flip|blur · empty: words|colour · speed: fast|default|slow · also: media, cards, csize, radius, scatter, follow, ox, oy, scale, behind…
6. **Tilted photo wall scrolls** `vx-grid-3d` (was 3D Grid) · 5s — A wall of cards tilted back in perspective, rippling in from the centre and scrolling up behind you.
   aspect: landscape|portrait|square · appear: pop|fade|flip|blur · empty: words|colour · speed: fast|default|slow · also: media, cards, csize, radius, tilt, scroll, follow, ox, oy, scale…
7. **Photos fan out like cards** `vx-card-fan` (was Card Fan) · 4.5s — Cards fan out from behind you like a hand of cards, then fold back.
   aspect: landscape|portrait|square · appear: pop|fade|flip|blur · empty: words|colour · speed: fast|default|slow · also: media, cards, csize, radius, spreadA, follow, ox, oy, scale, behind…
8. **Photos slam onto a pile** `vx-stack` (was Stacking Cards) · 4.5s — Cards slam down onto a pile one after another, each slightly turned.
   aspect: landscape|portrait|square · appear: pop|fade|flip|blur · empty: words|colour · speed: fast|default|slow · also: media, cards, csize, radius, every, follow, ox, oy, scale, behind…
9. **Steady shaky camera** `vx-camera-lock` (was Camera Lock) — Locks the frame onto you: steadies handheld shake, keeps you centred, or follows you smoothly.
   lock: steady|centre|follow · also: strength, zoom
10. **Blurred background** `vx-bg-blur` (was Background Blur) — Blurs and dims the room behind you so you pop — like a wide-open lens.
   also: amount, dim
11. **Auto zoom on your face** `vx-zoom` (was Smart Zoom) · 2.5s — Pushes in on your face, punches in on a beat, or pulls out — centred on you.
   mode: push|punch|pull · also: amount

Caption presets (vx-cap-…) are with the captions (captions.md, /reel-captions).

# Effects — camera moves, text graphics, frames, overlays, looks
Place them on the words they stress (`"word": "…"`), usually 0.5–3 s. Camera effects stack fine with captions and presets.

## Text graphics (15) — gallery: effects-text.jpg

1. **Big headline slams in** `slam-title` (was Slam Title) · 1.6s — Huge headline slams onto the screen with a hit of shake.
   text → text (Text, e.g. "THIS CHANGED EVERYTHING") · pos: high|mid|low · also: color
2. **Giant word behind you** `behind-me` (was Behind Me) · 2.5s — Giant word sits behind you — you stand in front of the text.
   text → text (Text, e.g. "DESIGN") · also: y, color, outline
3. **Text ring around your head** `orbit-ring` (was Orbit Ring) · 3s — A ring of text orbits your head — passing behind and in front of you.
   text → text (Text, e.g. "WEB DESIGN") · also: speed, size, color
4. **Text types in a card** `type-on` (was Type On) · 3s — Text types itself out in a clean card with a blinking cursor.
   text → text (Text, e.g. "How I booked 3 clients this week") · pos: high|mid|low · theme: light|dark|none
5. **Highlighter under lines** `marker` (was Marker Sweep) · 2.5s — Bold lines get a highlighter swept under them, editorial style.
   text → text (Text, e.g. "Your website is your best salespe…") · pos: high|mid|low
6. **Wobbly hand-drawn words** `sketch-words` (was Sketch Words) · 2.5s — Hand-written words that wobble like a sketch, with a drawn underline.
   text → text (Text, e.g. "trust me") · pos: high|mid|low · mark: underline|circle|arrow|none · also: color
7. **Number rolls up** `number-roll` (was Number Roll) · 2.5s — A big number counts up fast to the result, with a label.
   text → prefix (Prefix, e.g. "$"), suffix (Suffix), label (Label, e.g. "in 30 days") · pos: high|mid|low · also: from, to
8. **Plain text** `text-box` (was Text) · 3s — Free text you can drag anywhere on the video — any font, size, colour and box.
   text → text (Text, e.g. "Your text here") · font: Inter|Anton|Serif|Hand · look: plain|shadow|box|pill|outline · anim: pop|fade|slide|type|none · also: size, color, box, x, y
9. **Name bar at the bottom** `lower-third` (was Lower Third) · 3.5s — Name and role bar that slides in — introduce yourself or a guest.
   text → name (Name, e.g. "Vinay Juneja"), role (Role, e.g. "Web designer · 1655 Studio") · theme: light|dark · also: y
10. **Chapter title screen** `chapter-card` (was Chapter Card) · 2s — Full-screen chapter title that wipes in and out between sections.
   text → num (Number, e.g. "01"), title (Title, e.g. "The problem") · theme: dark|light|accent
11. **Tick-off list card** `checklist` (was Checklist) · 4s — Points tick off one by one in a clean card — great for tips and steps.
   text → title (Title, e.g. "Your site needs"), items (Items (one per line), e.g. "A clear offer Proof from clients…") · also: y
12. **Quote on a card** `quote-card` (was Quote Card) · 3.5s — A testimonial or quote on an elegant card over a dimmed background.
   text → text (Quote, e.g. "Our bookings doubled in the first…"), author (Author, e.g. "— A happy client") · also: y
13. **Words slam and stack** `word-stack` (was Word Stack) · 2.5s — Big words slam in one per beat and stack up — punchy hook text.
   text → text (Lines, e.g. "STOP BUILDING UGLY WEBSITES") · also: y, dim
14. **Bar chart grows** `bar-chart` (was Bar Chart) · 3.5s — Animated bars with counting numbers — show before/after results.
   text → title (Title, e.g. "Conversion rate"), data (Data (label:value, …), e.g. "Before:1.2, After:4.8"), unit (Unit, e.g. "%") · also: y
15. **Fancy text box** `kit-text` (was Text+) · 3s — Fully styled text: 19 fonts, gradient, outline, glow, shadow, 8 box styles, spacing, rotation and 15 animations. Drag it anywhere.
   text → text (Text, e.g. "Your text here") · font: Inter|Poppins|Montserrat|Archivo|Bebas|Anton|Abril|Playfair|… (19) · weight: 0|400|500|600|700|800|900 · align: left|center|right · case: none|upper|lower|title · fill: solid|gradient|outline · bg: none|tag|card|pill|marker|underline|bar|outline|… (9) · anim: none|fade|pop|slide-up|slide-down|slide-left|slide-right|zoom-in|… (16) · out: none|fade|slide-down|slide-up|zoom-out|blur-out · idle: none|float|pulse|wiggle|breathe|shake|swing|spin · also: size, color, color2, gradAngle, accent, bgColor, bgOpacity, radius, stroke, strokeColor…

## Camera (22) — gallery: effects-camera.jpg

1. **Quick zoom-in** `punch-in` (was Punch In) · 1.5s — Snappy zoom into your face to stress a point.
   also: amount, hold
2. **Slow zoom-in** `slow-push` (was Slow Push) · 4s — Gentle cinematic push-in across the whole clip.
   dir: in|out · also: amount
3. **Hard camera shake** `impact-shake` (was Impact Shake) · 0.5s — Hard camera shake with a colour split — for hits and reveals.
   also: power
4. **Zoom blur burst** `zoom-blur` (was Zoom Blur) · 0.45s — Radial speed-blur zoom — great on a cut.
   also: power
5. **Room melts into blur** `rack-focus` (was Rack Focus) · 3s — Background melts into blur while you stay sharp.
   also: blur
6. **Spotlight on you** `spotlight` (was Spotlight) · 3s — The room goes dark and a light lands on you.
   also: dim
7. **Anime speed-lines flash** `impact-frame` (was Impact Frame) · 0.5s — Anime-style ink frame with speed lines that flickers for a split second.
   text → word (Word, e.g. "IMPACT") · also: paper
8. **Freeze frame, you as sticker** `freeze-sticker` (was Freeze Sticker) · 1.8s — Time freezes — you pop out as a die-cut sticker over a grey world.
   also: tilt
9. **Copies of you line up** `clone-row` (was Clone Row) · 2.5s — Copies of you line up on both sides, one by one.
   count: 2|4|6 · also: spread
10. **Change your background** `background` (was Background Swap) — Replace or blur the room behind you — colour, gradient, image, blur or black & white.
   mode: blur|color|gradient|image|mono|dark · also: color, asset, amount
11. **Neon glow around you** `neon-outline` (was Neon Outline) · 3s — A glowing neon line traces around you and pulses.
   also: color, width
12. **Ghost trail of your moves** `echo-trail` (was Echo Trail) · 2.5s — Ghost copies of you trail behind every move.
   also: count, color
13. **Mirror twin of you** `mirror-me` (was Mirror Twin) · 2.5s — A mirrored twin of you appears on the other side.
   also: shift
14. **Auto-crop to your face** `face-follow` (was Face Follow) — Auto-reframe: the camera keeps your face centred and zoomed (great for wide clips in 9:16).
   also: zoom, height
15. **You step out of a photo** `pop-out` (was Pop-Out Frame) · 3s — You step out of a framed photo — head breaks over the frame edge (3D pop-out).
   also: color, top, border
16. **You on a banknote** `engraved-note` (was Banknote) · 3s — You turn into an engraved portrait on a banknote, full screen, with a value counting up.
   text → label (Top line, e.g. "THE CENTRAL BANK OF REELS") · also: value, tint
17. **You as manga ink drawing** `ink-impact` (was Ink Impact) · 0.8s — Manga panel: you turn into black ink line art with speed lines and a word that slams in.
   text → word (Word, e.g. "IMPACT") · also: paper
18. **You made of glowing code** `code-body` (was Code Body) · 2.5s — The room goes dark and your body turns into glowing lines of code.
   also: color, size
19. **You turn to dust** `blow-away` (was Blow Away) · 2.5s — You dissolve into dust and blow away, leaving the empty room.
   dir: right|left|up · also: cell
20. **Room stretches behind you** `dolly-zoom` (was Dolly Zoom) · 2s — Vertigo shot: the room stretches away behind you while you stay the same size.
   dir: in|out · also: amount
21. **Shot splits into 3D layers** `layer-explode` (was Layer Explode) · 2.2s — The shot explodes into floating depth layers (room, you, title) and snaps back.
   text → text (Title layer, e.g. "layer explode")
22. **Room tunnels behind you** `rabbit-hole` (was Rabbit Hole) · 3s — Nested frames of the room tunnel away behind you, endlessly.
   also: frame, spin

## Frames and overlays (28) — gallery: effects-frame-overlay.jpg
Frames that need a picture or clip take `params.asset` = an id from the recipe "assets" map.

1. **Sliding banknote frame** `money-frame` (was Money Frame) · 2.5s — You become the face on a banknote that slides into frame.
   text → label (Line under portrait, e.g. "In Design We Trust")
2. **You on a newspaper front page** `front-page` (was Front Page) · 3s — Old-film newspaper spin: you make the front page.
   text → paper (Paper name, e.g. "The Daily Reel"), headline (Headline, e.g. "LOCAL DESIGNER BREAKS THE INTERNET"), sub (Subhead, e.g. "Sources confirm the website actua…")
3. **Polaroid photo drops** `polaroid` (was Polaroid Drop) · 2.5s — The shot freezes into a polaroid that drops onto the table with a caption.
   text → caption (Caption, e.g. "day one of 1655 ✦")
4. **Phone with social feed** `phone-frame` (was In The Phone) · 3s — Your clip plays inside a phone with a social feed overlay.
   text → handle (Handle, e.g. "@vinayjunejaa"), likes (Likes, e.g. "12.4K")
5. **Split screen react** `split-react` (was Split React) · 4s — Screen splits: another clip or image on one half, you on the other.
   you: bottom|top · also: asset
6. **Screenshot pops up** `picture-pop` (was Picture Pop) · 3s — A screenshot or clip pops up as a card — show your work while you talk.
   pos: high|mid|low · also: asset, size, tilt
7. **Comment card drops in** `comment-drop` (was Comment Drop) · 2.5s — A viewer comment card drops in — answer it on camera.
   text → user (Username, e.g. "mandeep_matcha"), text (Comment, e.g. "How do you get clients from Insta…") · pos: high|mid|low
8. **Voice note with live wave** `voice-note` (was Voice Note) · 3s — A chat voice-note bubble with a live waveform while you speak.
   text → length (Length label, e.g. "0:14") · pos: high|mid|low
9. **Mouse cursor clicks** `live-cursor` (was Live Cursor) · 2s — A mouse cursor glides across and clicks, with a ripple and label.
   text → label (Button label, e.g. "Book a call") · also: x1, y1, x2, y2
10. **Notification slides down** `notification` (was Notification) · 2.8s — A phone notification banner slides down from the top.
   text → app (App, e.g. "Stripe"), title (Title, e.g. "Payment received"), msg (Message, e.g. "₹45,000 from a new client")
11. **Video progress line on top** `progress-bar` (was Progress Bar) — Thin bar along the top that fills as the video plays.
   text → label (Chapter label)
12. **Follow button gets tapped** `cta-button` (was CTA Button) · 2.5s — A “Follow for more” button pops up and gets tapped.
   text → text (Text, e.g. "Follow for more"), done (After tap, e.g. "Following") · also: y
13. **Camcorder REC date** `date-stamp` (was Date Stamp) — Camcorder REC dot, running timecode and an orange date stamp.
   text → date (Date (blank = today)) · also: rec
14. **Confetti burst** `confetti` (was Confetti) · 2.5s — A burst of confetti — celebrate a win or a launch.
   also: x, y, amount
15. **Circle and arrow to point** `circle-mark` (was Circle Mark) · 2.5s — Hand-drawn circle and arrow to point at something — drag it into place.
   text → label (Label, e.g. "look here") · also: x, y, size, color
16. **Magnifying glass zoom** `magnifier` (was Magnifier) · 2.5s — A round lens zooms into one spot of the frame — drag it over the detail.
   also: x, y, zoom, size
17. **Film strip frame** `film-frame` (was Film Strip) · 3s — Your shot runs inside a film strip with sprocket holes.
   text → label (Edge text, e.g. "KODAK 400TX")
18. **Tags pop out of your head** `head-stack` (was Head Stack) · 3s — Sticker tags pop out of your head and stack up one by one.
   text → items (Tags (one per line), e.g. "Orbit ring Blade slice Press fron…")
19. **Wall of your posts** `post-wall` (was Post Wall) · 3s — A wall of your posts fills the room behind you while a counter races up.
   text → label (Label, e.g. "POSTS") · also: count, tint
20. **Posts spin around you** `carousel-spin` (was Carousel Spin) · 3.5s — A 3D carousel of your posts spins around you — behind, then in front.
   also: count, speed
21. **Giant dial behind you** `day-dial` (was Day Dial) · 2.5s — A giant engraved dial sits behind your head and a pointer swings to the answer.
   text → words (Ring words (comma), e.g. "day,week,month,year"), tag (Pointer tag, e.g. "dial") · also: target
22. **Glass widgets around your head** `glass-widgets` (was Glass Widgets) · 3.5s — Frosted-glass stat widgets float around your head (number, chart, notification).
   text → big (Big number, e.g. "38"), bigLabel (Number label, e.g. "effects in one clip"), chart (Chart title, e.g. "Views"), note (Notification, e.g. "Rendered in 4K")
23. **You on a magazine cover** `magazine-cover` (was Cover Star) · 3s — You become a magazine cover — huge masthead behind your head, cover lines, barcode.
   text → title (Masthead, e.g. "VINAY"), left (Left line, e.g. "THE AI ISSUE"), right (Right line, e.g. "22 EFFECTS NO EDITOR") · also: color
24. **LED sign behind you** `led-sign` (was LED Sign) · 3s — Lights drop and a glowing LED dot-matrix sign types itself out behind you.
   text → text (Text, e.g. "OPEN FOR CLIENTS") · also: color, y
25. **iMessage pop-ups stack** `imessage-stack` (was Messages) · 3.5s — iMessage notifications pop in one after another and stack with a soft glow.
   text → from (Sender, e.g. "Client"), lines (Messages (one per line), e.g. "Can we start Monday? Loved the ho…")
26. **Tier list ranking** `tier-list` (was Tier List) · 4s — A tier list drops in and your pick flies into S tier.
   text → items (Items (tier: name), e.g. "C: Doing it by hand B: Templates…")
27. **Phone keyboard types** `predict-keys` (was Predict Keys) · 3.5s — A phone keyboard types your line key by key, with predictive words popping above.
   text → text (Typed text, e.g. "make my reels go viral") · theme: light|dark
28. **Selection box resizes** `select-resize` (was Select & Resize) · 2.5s — Figma-style selection box grabs part of the shot and a cursor drags it bigger.
   also: x, y, size, grow

## Looks (full-video colour and texture) (7) — gallery: effects-look.jpg
Usually the whole video: "start":0,"end":"end".

1. **Colour filters** `color-grade` (was Colour Grade) — One-tap film looks: warm, teal-orange, mono, matte, night, punch.
   look: warm|teal-orange|mono|matte|night|punch · also: mix
2. **Film grain** `film-grain` (was Film Grain) — Moving film grain plus a soft vignette.
   also: amount, vignette
3. **Black movie bars** `cinema-bars` (was Cinema Bars) — Black letterbox bars slide in for a filmic frame.
   also: size
4. **Old VHS tape look** `vhs` (was VHS Tape) — Retro VHS: colour bleed, scan lines, tracking wobble and noise.
   also: amount
5. **Old home-movie film** `film-8mm` (was Super 8) — Home-movie film: warm fade, gate weave, flicker, dust and scratches.
   also: amount
6. **Two-colour poster look** `duotone` (was Duotone) — Two-colour poster look — shadows in one colour, highlights in another.
   also: dark, light, mix
7. **Choppy stop-motion** `stutter` (was Stutter) · 1.5s — Choppy stop-motion frame rate — a stylish hiccup.
   also: fps


# Templates — complete looks in one word ("template": "<id>")
A template brings captions, colour, a hook intro, beat effects on the words, transitions on cuts and an outro. Extra fx in the recipe go on top.

1. **Bold captions, fast zooms** `viral-talking-head` (was Viral Talking Head) — Words-slam-and-stack hook, huge bold yellow word captions, quick zoom-ins every few seconds, dive-into-the-next-shot cuts, a follow button to close. (hook, edu, popular)
2. **Big wow effects reel** `claude-signature` (was Claude Code Signature) — The “effects built by Claude” reel: you made of glowing code for the hook, a wall of your posts, you on a banknote, you as a manga ink drawing, photo cards — one per beat — and you turn to dust at th… (viral, signature, popular)
3. **Clean & warm** `clean-creator` (was Clean Creator) — Clean lowercase captions, warm colour, gentle zoom-ins, your name on screen at the start, fade-to-colour cuts. (minimal, everyday)
4. **Podcast clip** `podcast-clip` (was Podcast Clip) — Karaoke colour-fill captions, blurred background, guest name bar, video progress line, white flash cuts. (podcast, interview)
5. **Step-by-step tutorial** `tutorial-steps` (was Tutorial Steps) — A typed headline for the hook, the key line of each step types in, circles and a magnifying glass to point at details, smooth push slides between steps. (edu, how-to)
6. **Myth vs fact** `myth-vs-fact` (was Myth vs Fact) — MYTH slams in, you as a manga ink drawing on the turn, highlighter under the facts, red stamp energy and glitch cuts. (hook, opinion)
7. **Storytime, old film** `storytime` (was Storytime) — Thin italic captions, old home-movie film, black movie bars, a quote on a card at the key line, circle-closes cuts. (story, cinematic)
8. **Movie-look vlog** `cinematic-vlog` (was Cinematic Vlog) — Teal-orange colour, black movie bars, slow zoom-in, warm light flashes between shots, quiet lowercase captions. (vlog, cinematic)
9. **Designer work showcase** `designer-portfolio` (was Designer Portfolio) — You on a magazine cover for the hook, glass widgets, a selection box that resizes, a wall of your posts and posts spinning around you. (designer, work)
10. **Results & proof** `coach-authority` (was Coach Authority) — Results first: number rolls up, bar chart grows, a quote card testimonial, a payment ping — proof on every beat. (coach, proof)
11. **Product launch** `product-launch` (was Product Launch) — Dots build the picture to open, neon glow captions, iMessage pop-ups, confetti on the numbers, an LED sign to close. (launch, promo)
12. **Top 5 list** `listicle` (was Top 5 Listicle) — A numbered chapter title screen on every point, bold captions, diagonal stripes between points. (list, edu)
13. **Hot take, VHS glitch** `hot-take` (was Hot Take) — Old VHS look, anime speed-line flashes on the strong words, glitch and VHS rewind cuts, hollow outline captions. (opinion, edgy)
14. **Soft minimal** `minimal-aesthetic` (was Minimal Aesthetic) — Matte colour, soft film grain, lowercase captions, floating text, fade-to-white cuts. (minimal, aesthetic)
15. **Hype, fast & loud** `hype-edit` (was Hype Edit) — Quick zoom-ins every 2 s, white flashes, shakes on numbers, rounded-box captions, film grain. (energy, fast)
16. **Retro VHS tape** `retro-tape` (was Retro Tape) — Old VHS look with a camcorder REC date, VHS rewind cuts, karaoke captions. (retro, fun)
17. **News front page** `newsroom` (was Newsroom) — You on a newspaper front page, highlighter under the headlines, thin italic captions, video progress line. (news, editorial)
18. **Comic book** `comic-pop` (was Comic Pop) — Manga ink drawings of you, wobbly hand-drawn words, marker captions, card-flip cuts. (fun, bold)
19. **Luxury gold** `luxury` (was Luxury) — You on a banknote to open, gold two-colour moments, thin italic captions, slow zoom-in and warm light flashes. (premium, money)
20. **Day in my life** `day-in-the-life` (was Day in the Life) — Camcorder REC date, polaroid moments, old home-movie warmth, a name bar, smooth push slides. (vlog, lifestyle)
21. **Tech explainer** `tech-explainer` (was Tech Explainer) — You made of glowing code for the hook, a phone keyboard typing your line, an LED sign, a selection box that resizes, green code accents. (tech, edu)
22. **Calm magazine captions** `magazine-talk` (was Magazine Talk) — Magazine mixed-fonts captions, warm colour, slow zoom-in, fade cuts. Calm, premium, readable. (captions, editorial, popular)
23. **Rising words edit** `rise-behind` (was Rise Behind You) — Big word rises behind you on every word, with quick zoom-ins and zoom cuts. (captions, viral, popular)
24. **Chat bubbles edit** `sticker-chat` (was Sticker Chat) — Pink message bubble captions stack as you talk, plus iMessage and notification moments. (captions, fun)
25. **Big numbers edit** `numbers-proof` (was Numbers Proof) — Every number and name goes giant behind you and rolls into place. Built for results talk. (captions, proof, coach)
26. **Magazine word behind you edit** `subtle-cover` (was Cover Story) — Magazine title word behind you with small caps in front. Warm colour, slow zoom-in, fade cuts. (captions, subtle, popular, editorial)
27. **Outline words edit** `subtle-outline` (was Outline Behind) — Huge outline words fill in behind you on the key beats. Punchy colour, zoom cuts. (captions, subtle, viral)
28. **Glass captions, minimal** `subtle-glass` (was Glass Minimal) — Words on a glass pill that blurs the video behind it. Clean, premium, calm. (captions, subtle, minimal)
29. **Big keyword edit** `subtle-keyword` (was Keyword Pop) — The key word of each line goes huge behind you in your colour, the rest stays small. Fast zoom-ins. (captions, subtle, hook)

## Style presets ("preset": "<id>")
- `clean-creator` — Clean lowercase captions, warm colour, a quick zoom-in at every new sentence.
- `hype` — Rounded-box captions, quick zoom-ins every few seconds, shakes and flashes on big words, film grain.
- `editorial` — Newspaper front-page intro, highlighter under key lines, matte colour, video progress line.
- `cinematic` — Black movie bars, teal-orange colour, slow zoom-in, film grain, quiet captions.
- `viral-hook` — Words-slam-and-stack hook, huge bold yellow word captions, quick zoom-ins, confetti on numbers, film grain.
- `podcast-clip` — Karaoke colour-fill captions, name bar at the bottom, soft background blur, video progress line.
- `designer-mode` — Your niche look: rounded-box captions, text behind you on the hook, a mouse cursor click and a payment ping near the end.
- `signature` — The “Claude Code effects” reel look: you made of glowing code for the hook, a wall of your posts, you on a banknote, you as a manga ink drawing and you turn to…

## Style presets ("preset": "<id>")
- **Clean style** `clean-creator` (was Clean Creator) — Clean lowercase captions, warm colour, a quick zoom-in at every new sentence.
- **Hype style** `hype` (was Hype) — Rounded-box captions, quick zoom-ins every few seconds, shakes and flashes on big words, film grain.
- **Newspaper style** `editorial` (was Editorial) — Newspaper front-page intro, highlighter under key lines, matte colour, video progress line.
- **Movie style** `cinematic` (was Cinematic) — Black movie bars, teal-orange colour, slow zoom-in, film grain, quiet captions.
- **Viral hook style** `viral-hook` (was Viral Hook) — Words-slam-and-stack hook, huge bold yellow word captions, quick zoom-ins, confetti on numbers, film grain.
- **Podcast style** `podcast-clip` (was Podcast Clip) — Karaoke colour-fill captions, name bar at the bottom, soft background blur, video progress line.
- **Designer style** `designer-mode` (was Designer Mode) — Your niche look: rounded-box captions, text behind you on the hook, a mouse cursor click and a payment ping near the end.
- **Wow effects style** `signature` (was Signature Reel) — The “Claude Code effects” reel look: you made of glowing code for the hook, a wall of your posts, you on a banknote, you as a manga ink drawing and you turn to dust at the end — one per beat.
