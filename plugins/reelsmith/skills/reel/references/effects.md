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

