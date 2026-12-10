# Captions — use ONE caption style per video, full length ("start":0,"end":"end")
Every style is named for what it looks like. All read the transcript automatically, word-timed.

## Say it in plain words — how each part of a request maps to settings
| The user says | Setting |
|---|---|
| a look ("tilted word pile", "3 captions stacked at angles", "glass pill") | the style whose name or description matches best (lists below) |
| "main word / key word / spoken word in purple" | classic: `hi` · designer and more: `accent` · caption presets: `c2` |
| "captions in purple" (all the words) | classic: `color` (and `hi`) · designer and more: `accent` · caption presets: `c1` |
| "on the left" / "on the right" / "in the middle" | `side`: left · right · center |
| "at the top" / "middle" / "bottom" | `y`: 0.2 · 0.5 · 0.8 |
| "3 at a time", "two words", "one word at a time" | `words`: 3 · 2 · 1 |
| "bigger" / "huge" / "smaller" | `size`: 1.2 · 1.4 · 0.85 |
| "all caps" / "lowercase" | classic: `upper` true/false · designer and more: `case` upper/lower |
| "behind me", "behind my head" | `behind: true` (styles that go behind you) |

Colours: yellow #FFD60A · purple #8B5CF6 · violet #7C3AED · pink #FF3D7F · red #FF3B30 · orange #FF8A00 · green #22C55E · lime #C6F432 · blue #3B82F6 · light blue #38BDF8 · teal #14B8A6 · gold #E8C27A · cream #F6F1E7 · white #FFFFFF · black #111111. Any other colour the user names: its usual hex.
Example: "3 captions stack, main caption in purple, on the left" → {"type":"caption-studio","start":0,"end":"end","params":{"style":"stack","words":3,"accent":"#8B5CF6","side":"left"}}

## Captions · classic — `pop-captions` — 12 word-by-word styles — gallery: captions-pop.jpg
1. **Bold white, coloured word** — style `bold` (was Bold) — Bold white caps with a dark edge; the word you are saying turns your colour.
2. **Rounded box on spoken word** — style `boxed` (was Boxed) — Bold white caps; the word you are saying sits in a rounded colour box.
3. **Clean lowercase** — style `clean` (was Clean) — Clean white words, no edge; the spoken word in your colour.
4. **Thin italic captions** — style `serif` (was Serif) — Thin, elegant italic words; calm and classy.
5. **Karaoke colour fill** — style `karaoke` (was Karaoke) — The whole line shows; your colour fills each word as you say it.
6. **Neon glow caps** — style `neon` (was Neon) — Glowing caps like a neon sign; the spoken word glows in your colour.
7. **Hollow outline caps** — style `outline` (was Outline) — Hollow outlined caps; the word you are saying fills in solid colour.
8. **Marker on spoken word** — style `highlight` (was Highlight) — Bold white caps; a marker-style colour bar sits behind the spoken word.
9. **White bubble captions** — style `bubble` (was Bubble) — Words in a white rounded bubble; the spoken word in your colour.
10. **Huge bold yellow words** — style `hormozi` (was Hormozi) — One or two huge bold words at a time, yellow, with a heavy shadow.
11. **Small minimal text** — style `minimal` (was Minimal) — Small, quiet lowercase text low on the screen.
12. **Gradient spoken word** — style `gradient` (was Gradient) — Bold white caps; the spoken word gets a warm colour gradient.
Settings: anim: pop|bounce|slide|fade|none · font: auto|Inter|Anton|Serif|Hand · side: left|center|right · also: size, y, words, color, hi, upper

## Captions · designer — `caption-studio` — 15 page-at-a-time styles — gallery: captions-studio.jpg
1. **Magazine mixed fonts** — style `magazine` (was Magazine) — A tight justified stack like an ad: key words in big serif italic, glue words in small spaced capitals, every line the same width.
2. **Tilted word pile** — style `stack` (was Stack) — A tilted, overlapping pile of words, each at its own size and angle; key words in the accent colour. The tilt mirrors on alternate pages.
3. **Big word rises behind you** — style `rise` (was Rise) — One giant word climbs out from behind your shoulders letter by letter; the next word replaces it, and it sinks back at a pause.
4. **Pink message bubbles** — style `sticker` (was Sticker) — Rounded bubbles, one per line, each offset like typed messages; the stack tilts a little more every page. Words go white as they are spoken.
5. **Big headline, small lines** — style `duo` (was Duo) — A big condensed caps headline word with a tiny spaced-out lead-in above and a bold italic tail below.
6. **Big italic word overlapping** — style `editorial` (was Editorial) — A bold lowercase sans line with the key word three times larger in a high-contrast italic serif, overlapping. Lower-left third.
7. **Tiny movie-trailer text** — style `cinema` (was Cinema) — Tiny, wide-tracked serif capitals low in the frame that fade in and out slowly, like an arthouse trailer.
8. **Bouncy letters with shadow** — style `impact` (was Impact) — Heavy round caps; every letter bounces in along an arc with overshoot and a little tilt, on a hard offset shadow.
9. **Coloured blocks pile up** — style `block` (was Block) — Every line sits in its own warm coloured block with depth; lines rise in with motion blur and pile up as a stack.
10. **Box hops, big hot word** — style `highlighter` (was Highlighter) — Bold caps with one flat box hopping from word to word as you speak; finished words turn lime; the hot word comes alone, large.
11. **Big numbers behind you** — style `numeral` (was Numeral) — Numbers, years and names go giant behind you, digits rolling into place like an odometer; everything else stays small in front.
12. **Crooked label-tape stack** — style `tape` (was Tape) — Each word punched onto its own label-maker strip, slightly crooked, stacking as you talk.
13. **Wall-to-wall word behind you** — style `giant` (was Giant) — One word at a time, wall to wall, behind you. Key words switch to an outlined accent.
14. **Typing in a dark card** — style `typewriter` (was Typewriter) — Monospace letters typed in on a dark glass card with a blinking cursor.
15. **Half-white, half-colour caps** — style `split` (was Split) — Heavy caps cut in two: the top half white, the bottom half your accent, sliding into place.
Settings: case: auto|upper|title|lower · side: left|center|right · also: accent, size, y, words, shadow, highlights, behind
`behind: true` puts the big word behind you (big word rises behind you, big numbers behind you, wall-to-wall word behind you).

## Captions · more styles — `subtle-captions` — 39 styles (from Subtle by Refs, open source) — gallery: captions-subtle.jpg
1. **Magazine title word behind you** — style `cover` (was Cover) — One huge serif italic word behind the speaker's head, like a magazine masthead; the rest of the line small and tracked in front.
2. **Outline word fills behind you** — style `outline` (was Outline) — A giant hollow word behind the speaker that draws on, then fills with colour as it is spoken; a small bold line in front.
3. **Magazine mixed fonts 2** — style `magazine` (was Magazine) — A tight justified block like an ad super: keywords in big serif italic, glue words in small grotesk capitals, every line the same width.
4. **Tilted word pile 2** — style `stack` (was Stack) — A tilted, overlapping pile of words, each at its own size and angle, key words in yellow; the tilt mirrors on alternate pages.
5. **Big word rises behind you 2** — style `rise` (was Rise) — The giant word climbs out from behind the speaker's shoulders letter by letter, and sinks back when the word is done.
6. **Pink message bubbles 2** — style `sticker` (was Sticker) — Rounded pink bubbles, one per line, each new line offset to the right of the last and stacked like typed messages; the stack tilts a little more on e…
7. **Big headline, small lines 2** — style `duo` (was Duo) — A big condensed caps headline word with a tiny spaced-out lead-in above and a bold italic tail below. The lead-in fades in, the headline cuts in, the…
8. **Big italic word overlapping 2** — style `editorial` (was Editorial) — A bold sans lowercase line with the keyword set about three times larger in a high-contrast italic serif in cinema red, overlapping the sans. Lower-l…
9. **Tiny movie-trailer text 2** — style `cinema` (was Cinema) — Tiny, wide-tracked serif capitals low in the frame that fade in and out slowly, like the subtitles of an arthouse trailer.
10. **Bouncy letters with shadow 2** — style `impact` (was Impact) — Heavy round caps; every letter bounces in along an arc with overshoot and a little tilt, on a hard offset shadow.
11. **Coloured blocks pile up 2** — style `block` (was Block) — Every line in its own warm coloured block with depth; lines rise in with motion blur and pile up as a stack.
12. **Box hops, big hot word 2** — style `highlighter` (was Highlighter) — Bold caps with one flat box behind the word being spoken, hopping from word to word. A finished word turns lime; the hot word comes alone, large.
13. **Big numbers behind you 2** — style `numeral` (was Numeral) — Numbers, years and names go giant behind the speaker, digits rolling into place like an odometer; everything else stays small in front.
14. **Words step around your head** — style `split` (was Split) — Words alternate to the two sides of the speaker and step down around the head like a staircase, never over the face.
15. **Giant keyword behind you** — style `keyword` (was Keyword) — One giant pale-lime keyword behind the speaker, the other words small and stacked beside it.
16. **Fancy script key words** — style `glide` (was Glide) — Key words in a large calligraphic script, the small words in bold white sans, on one baseline.
17. **Silver fancy italic** — style `serif` (was Serif) — Display serif italic filled with a top-lit silver gradient; quiet and luxurious.
18. **Shiny italic light sweep** — style `shine` (was Shine) — Serif italic in one accent colour; a diagonal band of light sweeps across each word, then a soft glow fades.
19. **News-style yellow captions** — style `newsroom` (was Newsroom) — Bold yellow sans, every word on screen at once, the word being spoken turns white; soft black outline, lower third. The news-explainer look.
20. **White text on dark card** — style `cards` (was Cards) — White serif on a dark rounded card; the phrase appears at once, key words in red. The essay and serif-card look.
21. **Punchy caps, lime word** — style `punch` (was Punch) — Heavy upper-case sans that pops in word by word with overshoot; the spoken word swells and turns lime, thick black outline. The short-form creator lo…
22. **Flipping letter captions** — style `flip` (was Flip) — Every letter flips in like a split-flap tile, turning edge-on and settling upright with a motion-blur trail.
23. **Soft lime, italic word** — style `accent` (was Accent) — Pale-lime sans in very short pages, with the key word in a light serif italic; soft fade with a small drift.
24. **Light pill, grey to black** — style `chip` (was Chip) — A light rounded chip that hugs the page; words turn from grey to black as they are spoken.
25. **Words on a glass pill 2** — style `glass` (was Glass) — One frosted-glass pill per page in soft lowercase; upcoming words are dim and brighten as they are spoken.
26. **Soft premium lowercase** — style `quiet` (was Quiet) — Lowercase medium sans, each line rises gently into place; no box, a refined soft shadow. The premium brand-film look.
27. **Tilted label each page** — style `ticket` (was Ticket) — A hard-edged label tight around the text, tilted a different angle on every page. The hot word sits alone on a big label, filler phrases on a small o…
28. **Movie poster title behind you** — style `poster` (was Poster) — Two or three words stacked behind the speaker, each line a different face fitted to the same width, like a film poster's title block.
29. **Calm white, yellow key word** — style `hype` (was Hype) — A calm medium-weight line in soft white with a gentle shadow; the key word turns warm yellow. Hard cut in, no outline.
30. **Dim line turns solid** — style `karaoke` (was Karaoke) — The whole line shows dim; each word turns solid as it is spoken. One weight, no motion.
31. **Big bold caps at bottom** — style `bottom` (was Bottom) — Big bold caps low in the frame that build word by word with no animation; the key word is yellow.
32. **One small yellow word** — style `haiku` (was Haiku) — One small condensed serif word at a time in acid yellow. Hard cuts, no box. A hot word turns italic and a lighter yellow.
33. **Green code typing** — style `terminal` (was Terminal) — Green monospace typed character by character with a blinking block cursor.
34. **Typed title, handwritten note** — style `title` (was Title) — A typed title whose letter spacing collapses as the letters arrive, with a small handwritten note under it.
35. **Soft yellow wipe-in** — style `whisper` (was Whisper) — Lowercase warm-yellow text; each word is revealed by a soft left-to-right wipe and the page dissolves with a blur.
36. **Colour flash words (music)** — style `downbeat` (was Downbeat) — Bold caps on flat colour fields, one to four words a page. Lines spin or slide in with overshoot on the beat; the field flips colour every few bars.
37. **Huge words off the edges** — style `billboard` (was Billboard) — A fat lowercase serif, one or two words so big they bleed off the frame. Three flat tones swap between text and background; the pair changes every tw…
38. **Chalkboard handwriting** — style `chalkline` (was Chalkline) — Hand-written lines that write on, left to right, over a dark chalkboard. Lines pile up down the page and indent in steps, then the page clears. The k…
39. **Lyrics fill as sung** — style `singalong` (was Singalong) — A block of up to four lyric lines; the sung part of each line fills with a soft colour, letter by letter, as it is sung. Variant lit: no fill, words…
Settings: text → force (Always highlight (comma separated)) · case: auto|upper|sentence|lower · side: left|center|right · also: accent, size, y, shadow, highlights, behind, words
`behind: true` puts giant words behind you (magazine title word, outline word, big word rises, big numbers, giant keyword …). `force` = words to always highlight.
Names ending in 2 are a second version of the designer style with the same name.

## Caption presets (vx-cap-…) (12) — gallery: captions-presets.jpg
Full-length caption designs; use one instead of a style above. Colours: c1 text, c2 highlight.

1. **Words on a glass pill** `vx-cap-frost` (was Frost Pill) — Lowercase words on a frosted-glass pill; what you have said is bright, what is coming waits in grey.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: fade|lift · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
2. **Huge word with video inside** `vx-cap-xray` (was X-Ray Word) — Bold words pop in as you say them; the strongest word goes huge, filled with a negative of your own shot.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: pop|slap · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
3. **Plain words, fancy italic word** `vx-cap-muse` (was Muse Serif) — Clean sans words with your strongest word set large in an elegant italic serif, each landing as you say it.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: lift|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
4. **Yellow glowing words** `vx-cap-focus` (was Focus Glow) — Heavy yellow words; what is coming shows faintly, the word you are saying pops and glows.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: pop|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
5. **Paragraph lights up word by word** `vx-cap-reveal` (was Light-Up Paragraph) — A big paragraph of what you are saying; each word lights from grey to white as you say it, the key word in colour.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: fade|lift · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
6. **Colour box jumps word to word** `vx-cap-hop` (was Hop Chip) — A coloured chip hops from word to word as you say them.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: slide|pop · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
7. **Small line over big line** `vx-cap-stack` (was Stack Punch) — Two stacked lines: the line with your strongest word punches in big and condensed, the rest sits small above it.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: slap|wipeup · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
8. **Typewriter captions** `vx-cap-type` (was Typewriter Mono) — Monospace captions typed out letter by letter in time with your voice, with a blinking block cursor.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: type|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
9. **Black label-tape captions** `vx-cap-label` (was Label Tape) — Every word punched out on black label tape; the word you are saying lights up.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: stamp|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
10. **One word bounces in** `vx-cap-one` (was One Word Pop) — One word at a time, huge in the middle, bouncing in the moment you say it.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: pop|slap · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
11. **Outlined words fill in** `vx-cap-outline` (was Outline Fill) — Heavy outlined words that fill in solid as you say them.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: fill|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2
12. **Warm colour sweep captions** `vx-cap-grad` (was Gradient Sweep) — Bold captions with a warm gradient sweeping across each word as you say it.
   text → sample (Sample text, e.g. "Your words show up here the momen…") · look: sweep|fade · speed: fast|default|slow · src: script|custom · theme: light|dark|glass · side: left|center|right · also: words, size, y, c1, c2, c3

Recipe example: {"type":"caption-studio","start":0,"end":"end","params":{"style":"magazine","accent":"#FFD60A"}}
