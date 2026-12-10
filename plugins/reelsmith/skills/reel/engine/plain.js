/* Reelsmith — plain names. Every effect, caption style, sticker, template and style is named for what you see.
   Ids never change, so recipes keep working. The old name stays on each item as `aka`, so searching or typing an old name
   still finds it. Also gives every caption style a Side setting (left · centre · right). Load after all effect files. */
(function (G) {
  'use strict';
  const FX = {
    /* titles */
    'vx-serif-behind': 'Gold glow words behind you', 'vx-steps': 'Numbered steps with big number', 'vx-neon-script': 'Neon sign word',
    'vx-italic-whip': 'Words fly in, big italic word', 'vx-script-condensed': 'Giant word behind + handwriting', 'vx-counter': 'Number counts up in a ring',
    'vx-poster': 'Red poster headline behind you', 'vx-split-blocks': 'Three blocks joined by a line', 'vx-behind-outline': 'Giant word behind, outline in front',
    'vx-extended': 'Wide word with soft echo', 'vx-keyword': 'Caption line, one huge word', 'vx-orbit-pills': 'Word pills circle around you',
    'vx-word-cloud': 'Floating word cloud', 'vx-gradient-word': 'Gradient word behind you', 'vx-logo-end': 'Logo end card',
    'vx-sticky': 'Sticky note with your words', 'vx-highlighter': 'Marker-highlighted word', 'vx-big-number': 'Big number with title',
    'vx-swiss': 'Cream headline band', 'vx-tape-labels': 'Coloured tape strips', 'vx-starburst': 'Spiky badge with your words',
    'vx-riso': 'Retro print word', 'vx-numbered': 'Paper card No. 01', 'vx-red-bar': 'Red bar behind each line',
    'vx-dash': 'Red dash sentence lights up', 'vx-num-list': 'Numbered list builds up', 'vx-glitch': 'Glitch word slams in',
    'vx-circled': 'Word circled in marker', 'vx-ticker': 'Breaking news bar', 'vx-chat': 'Chat bubbles back and forth',
    'vx-search': 'Search box types it out', 'vx-notifs': 'Phone notifications stack up', 'vx-terminal': 'Code window typing',
    'vx-stamp': 'Rubber stamp word', 'vx-flipboard': 'Airport flip board', 'vx-bubbles': 'Floating word bubbles',
    'vx-tapes': 'Caution tape X', 'vx-swoosh': 'Brush underline on key words', 'vx-top3': '3-2-1 countdown list',
    'vx-checkoff': 'Checklist ticks as you talk', 'vx-pullquote': 'Quote with big quote marks', 'vx-labelmaker': 'Label-maker word strips',
    'vx-zoomthru': 'Word flies past the camera',
    /* scenes */
    'vx-scene-pastel': 'Pastel page, card on top', 'vx-scene-circle': 'You in a circle, headline above', 'vx-scene-blueprint': 'Blueprint drawing frame',
    'vx-scene-orb': 'Glowing orb with word labels', 'vx-scene-paper': 'Cream paper, you taped on', 'vx-scene-glass': 'Glass cards stack up',
    'vx-scene-funnel': 'Funnel chart with you', 'vx-scene-mindmap': 'Mind map around a word', 'vx-scene-radar': 'Rings pulse from a word',
    'vx-scene-photos': 'Numbered photo strips on top', 'vx-scene-impact': 'Red slide, giant word', 'vx-scene-versus': 'This vs that split',
    'vx-scene-notebook': 'Notebook page handwriting', 'vx-scene-window': 'You in an app window', 'vx-scene-phone': 'You in a phone, headline above',
    'vx-scene-wordwall': 'Word repeated in rows behind you', 'vx-scene-spotlight': 'Dark room, glowing word above',
    /* carousels and camera helpers */
    'vx-media-orbit': 'Photos orbit around you', 'vx-carousel': 'Photo cards slide behind you', 'vx-image-trail': 'Photo trail on a curve',
    'vx-tumble': 'Photos fall and pile up', 'vx-toss': 'Photos tossed around you', 'vx-grid-3d': 'Tilted photo wall scrolls',
    'vx-card-fan': 'Photos fan out like cards', 'vx-stack': 'Photos slam onto a pile', 'vx-camera-lock': 'Steady shaky camera',
    'vx-bg-blur': 'Blurred background', 'vx-zoom': 'Auto zoom on your face',
    /* caption presets */
    'vx-cap-frost': 'Words on a glass pill', 'vx-cap-xray': 'Huge word with video inside', 'vx-cap-muse': 'Plain words, fancy italic word',
    'vx-cap-focus': 'Yellow glowing words', 'vx-cap-reveal': 'Paragraph lights up word by word', 'vx-cap-hop': 'Colour box jumps word to word',
    'vx-cap-stack': 'Small line over big line', 'vx-cap-type': 'Typewriter captions', 'vx-cap-label': 'Black label-tape captions',
    'vx-cap-one': 'One word bounces in', 'vx-cap-outline': 'Outlined words fill in', 'vx-cap-grad': 'Warm colour sweep captions',
    /* camera */
    'punch-in': 'Quick zoom-in', 'slow-push': 'Slow zoom-in', 'impact-shake': 'Hard camera shake', 'zoom-blur': 'Zoom blur burst',
    'rack-focus': 'Room melts into blur', spotlight: 'Spotlight on you', 'impact-frame': 'Anime speed-lines flash',
    'freeze-sticker': 'Freeze frame, you as sticker', 'clone-row': 'Copies of you line up', background: 'Change your background',
    'neon-outline': 'Neon glow around you', 'echo-trail': 'Ghost trail of your moves', 'mirror-me': 'Mirror twin of you',
    'face-follow': 'Auto-crop to your face', 'pop-out': 'You step out of a photo', 'engraved-note': 'You on a banknote',
    'ink-impact': 'You as manga ink drawing', 'code-body': 'You made of glowing code', 'blow-away': 'You turn to dust',
    'dolly-zoom': 'Room stretches behind you', 'layer-explode': 'Shot splits into 3D layers', 'rabbit-hole': 'Room tunnels behind you',
    /* transitions */
    'paper-tear': 'Paper tears open', 'blade-slice': 'White slash cut', 'whip-pan': 'Fast swipe blur', flash: 'White flash', glitch: 'Glitch cut',
    'zoom-through': 'Dive into the next shot', 'spin-cut': 'Spin to next shot', swipe: 'Smooth push slide', iris: 'Circle closes and opens',
    'light-leak': 'Warm light flash', stripes: 'Diagonal stripes wipe', pixelate: 'Pixels break apart', shutter: 'Camera shutter closes',
    dip: 'Fade to colour', 'vhs-rewind': 'VHS rewind', 'door-split': 'Doors slide open', 'card-flip': 'Card flips over',
    'focus-pull': 'Blur out, blur in', 'zoom-rush': 'Speed zoom cut', 'dot-reveal': 'Dots build the picture', 'letter-dive': 'Zoom into a letter',
    /* text */
    'pop-captions': 'Captions · classic', 'caption-studio': 'Captions · designer', 'subtle-captions': 'Captions · more styles',
    'slam-title': 'Big headline slams in', 'behind-me': 'Giant word behind you', 'orbit-ring': 'Text ring around your head',
    'type-on': 'Text types in a card', marker: 'Highlighter under lines', 'sketch-words': 'Wobbly hand-drawn words', 'number-roll': 'Number rolls up',
    'text-box': 'Plain text', 'lower-third': 'Name bar at the bottom', 'chapter-card': 'Chapter title screen', checklist: 'Tick-off list card',
    'quote-card': 'Quote on a card', 'word-stack': 'Words slam and stack', 'bar-chart': 'Bar chart grows', 'kit-text': 'Fancy text box',
    /* overlays */
    'comment-drop': 'Comment card drops in', 'voice-note': 'Voice note with live wave', 'live-cursor': 'Mouse cursor clicks',
    notification: 'Notification slides down', 'progress-bar': 'Video progress line on top', 'cta-button': 'Follow button gets tapped',
    'date-stamp': 'Camcorder REC date', confetti: 'Confetti burst', 'circle-mark': 'Circle and arrow to point', magnifier: 'Magnifying glass zoom',
    'head-stack': 'Tags pop out of your head', 'glass-widgets': 'Glass widgets around your head', 'imessage-stack': 'iMessage pop-ups stack',
    'tier-list': 'Tier list ranking', 'predict-keys': 'Phone keyboard types', 'select-resize': 'Selection box resizes',
    /* frames */
    'money-frame': 'Sliding banknote frame', 'front-page': 'You on a newspaper front page', polaroid: 'Polaroid photo drops',
    'phone-frame': 'Phone with social feed', 'split-react': 'Split screen react', 'picture-pop': 'Screenshot pops up', 'film-frame': 'Film strip frame',
    'post-wall': 'Wall of your posts', 'carousel-spin': 'Posts spin around you', 'day-dial': 'Giant dial behind you',
    'magazine-cover': 'You on a magazine cover', 'led-sign': 'LED sign behind you',
    /* looks */
    'color-grade': 'Colour filters', 'film-grain': 'Film grain', 'cinema-bars': 'Black movie bars', vhs: 'Old VHS tape look',
    'film-8mm': 'Old home-movie film', duotone: 'Two-colour poster look', stutter: 'Choppy stop-motion',
  };
  const STICKERS = {
    question: 'Question box', reply: 'Reply to a comment', poll: 'Poll', quiz: 'Quiz', slider: 'Emoji slider', countdown: 'Countdown',
    link: 'Link sticker', dm: 'DM me keyword', mention: '@ Mention', hashtag: '# Hashtag', location: 'Location', time: 'Clock time',
    addyours: 'Add Yours', music: 'Song playing', emoji: 'Emoji', arrow: 'Arrow', circle: 'Hand-drawn circle', scribble: 'Hand-drawn underline',
    shape: 'Shape', burst: 'Starburst badge', badge: 'Live badge', label: 'Label', price: 'Price tag', button: 'Button with text',
    tap: 'Tap here', swipe: 'Swipe up', notification: 'Notification card', tweet: 'Tweet card', imessage: 'Chat bubbles', quote: 'Quote',
    checklist: 'Checklist', progress: 'Progress bar', steps: 'Step counter', sticky: 'Sticky note', speech: 'Speech bubble',
    date: 'Calendar date', stat: 'Big stat number', beforeafter: 'Before / After', timer: 'Timer', rating: 'Star rating', frame: 'Photo frame',
    'qa-answer': 'Answer to a question', 'ask-pill': 'Ask me anything pill', 'poll-result': 'Poll results', poll4: 'Poll with 4 options',
    yesno: 'Yes or no poll', reactions: 'Emoji reactions row', follow: 'Follow card', like: 'Like heart', pinned: 'Pinned comment',
    views: 'View count', save: 'Save this', share: 'Send to a friend', part: 'Part 1 of 3', collab: 'Collab tag', watch: 'Watch till the end',
    product: 'Product tag', remind: 'Reminder', storybar: 'Story bars at top', ring: 'Story profile ring', highlight: 'Highlight circle',
    note: 'Note bubble', typing: 'Typing dots', voice: 'Voice note', replybar: 'Send message bar', closefriends: 'Close friends badge',
    profile: 'Profile card', weather: 'Weather', nominate: 'Your turn (tag friends)', newpost: 'New post alert', tip: 'Pro tip card',
    mythfact: 'Myth vs fact card',
  };
  const CAPTIONS = {
    'pop-captions': {
      bold: 'Bold white, coloured word', boxed: 'Rounded box on spoken word', clean: 'Clean lowercase', serif: 'Thin italic captions',
      karaoke: 'Karaoke colour fill', neon: 'Neon glow caps', outline: 'Hollow outline caps', highlight: 'Marker on spoken word',
      bubble: 'White bubble captions', hormozi: 'Huge bold yellow words', minimal: 'Small minimal text', gradient: 'Gradient spoken word',
    },
    'caption-studio': {
      magazine: 'Magazine mixed fonts', stack: 'Tilted word pile', rise: 'Big word rises behind you', sticker: 'Pink message bubbles',
      duo: 'Big headline, small lines', editorial: 'Big italic word overlapping', cinema: 'Tiny movie-trailer text', impact: 'Bouncy letters with shadow',
      block: 'Coloured blocks pile up', highlighter: 'Box hops, big hot word', numeral: 'Big numbers behind you', tape: 'Crooked label-tape stack',
      giant: 'Wall-to-wall word behind you', typewriter: 'Typing in a dark card', split: 'Half-white, half-colour caps',
    },
    'subtle-captions': {
      cover: 'Magazine title word behind you', outline: 'Outline word fills behind you', magazine: 'Magazine mixed fonts 2', stack: 'Tilted word pile 2',
      rise: 'Big word rises behind you 2', sticker: 'Pink message bubbles 2', duo: 'Big headline, small lines 2', editorial: 'Big italic word overlapping 2',
      cinema: 'Tiny movie-trailer text 2', impact: 'Bouncy letters with shadow 2', block: 'Coloured blocks pile up 2', highlighter: 'Box hops, big hot word 2',
      numeral: 'Big numbers behind you 2', split: 'Words step around your head', keyword: 'Giant keyword behind you', glide: 'Fancy script key words',
      serif: 'Silver fancy italic', shine: 'Shiny italic light sweep', newsroom: 'News-style yellow captions', cards: 'White text on dark card',
      punch: 'Punchy caps, lime word', flip: 'Flipping letter captions', accent: 'Soft lime, italic word', chip: 'Light pill, grey to black',
      glass: 'Words on a glass pill 2', quiet: 'Soft premium lowercase', ticket: 'Tilted label each page', poster: 'Movie poster title behind you',
      hype: 'Calm white, yellow key word', karaoke: 'Dim line turns solid', bottom: 'Big bold caps at bottom', haiku: 'One small yellow word',
      terminal: 'Green code typing', title: 'Typed title, handwritten note', whisper: 'Soft yellow wipe-in', downbeat: 'Colour flash words (music)',
      billboard: 'Huge words off the edges', chalkline: 'Chalkboard handwriting', singalong: 'Lyrics fill as sung',
    },
  };
  /* what the 12 classic styles look like (the other caption styles carry their own descriptions) */
  const CAPTION_DESC = {
    bold: 'Bold white caps with a dark edge; the word you are saying turns your colour.',
    boxed: 'Bold white caps; the word you are saying sits in a rounded colour box.',
    clean: 'Clean white words, no edge; the spoken word in your colour.',
    serif: 'Thin, elegant italic words; calm and classy.',
    karaoke: 'The whole line shows; your colour fills each word as you say it.',
    neon: 'Glowing caps like a neon sign; the spoken word glows in your colour.',
    outline: 'Hollow outlined caps; the word you are saying fills in solid colour.',
    highlight: 'Bold white caps; a marker-style colour bar sits behind the spoken word.',
    bubble: 'Words in a white rounded bubble; the spoken word in your colour.',
    hormozi: 'One or two huge bold words at a time, yellow, with a heavy shadow.',
    minimal: 'Small, quiet lowercase text low on the screen.',
    gradient: 'Bold white caps; the spoken word gets a warm colour gradient.',
  };
  const DESCS = {
    'caption-studio': '15 designer caption styles that lay out a page at a time: tilted word pile, big word rises behind you, pink message bubbles, big numbers behind you and more.',
    'subtle-captions': '39 more caption styles (from Subtle by Refs, open source): magazine title word behind you, words step around your head, chalkboard handwriting, lyrics fill as sung and more.',
  };
  const TEMPLATES = {
    'viral-talking-head': ['Bold captions, fast zooms', 'Words-slam-and-stack hook, huge bold yellow word captions, quick zoom-ins every few seconds, dive-into-the-next-shot cuts, a follow button to close.'],
    'claude-signature': ['Big wow effects reel', 'The “effects built by Claude” reel: you made of glowing code for the hook, a wall of your posts, you on a banknote, you as a manga ink drawing, photo cards — one per beat — and you turn to dust at the end.'],
    'clean-creator': ['Clean & warm', 'Clean lowercase captions, warm colour, gentle zoom-ins, your name on screen at the start, fade-to-colour cuts.'],
    'podcast-clip': ['Podcast clip', 'Karaoke colour-fill captions, blurred background, guest name bar, video progress line, white flash cuts.'],
    'tutorial-steps': ['Step-by-step tutorial', 'A typed headline for the hook, the key line of each step types in, circles and a magnifying glass to point at details, smooth push slides between steps.'],
    'myth-vs-fact': ['Myth vs fact', 'MYTH slams in, you as a manga ink drawing on the turn, highlighter under the facts, red stamp energy and glitch cuts.'],
    storytime: ['Storytime, old film', 'Thin italic captions, old home-movie film, black movie bars, a quote on a card at the key line, circle-closes cuts.'],
    'cinematic-vlog': ['Movie-look vlog', 'Teal-orange colour, black movie bars, slow zoom-in, warm light flashes between shots, quiet lowercase captions.'],
    'designer-portfolio': ['Designer work showcase', 'You on a magazine cover for the hook, glass widgets, a selection box that resizes, a wall of your posts and posts spinning around you.'],
    'coach-authority': ['Results & proof', 'Results first: number rolls up, bar chart grows, a quote card testimonial, a payment ping — proof on every beat.'],
    'product-launch': ['Product launch', 'Dots build the picture to open, neon glow captions, iMessage pop-ups, confetti on the numbers, an LED sign to close.'],
    listicle: ['Top 5 list', 'A numbered chapter title screen on every point, bold captions, diagonal stripes between points.'],
    'hot-take': ['Hot take, VHS glitch', 'Old VHS look, anime speed-line flashes on the strong words, glitch and VHS rewind cuts, hollow outline captions.'],
    'minimal-aesthetic': ['Soft minimal', 'Matte colour, soft film grain, lowercase captions, floating text, fade-to-white cuts.'],
    'hype-edit': ['Hype, fast & loud', 'Quick zoom-ins every 2 s, white flashes, shakes on numbers, rounded-box captions, film grain.'],
    'retro-tape': ['Retro VHS tape', 'Old VHS look with a camcorder REC date, VHS rewind cuts, karaoke captions.'],
    newsroom: ['News front page', 'You on a newspaper front page, highlighter under the headlines, thin italic captions, video progress line.'],
    'comic-pop': ['Comic book', 'Manga ink drawings of you, wobbly hand-drawn words, marker captions, card-flip cuts.'],
    luxury: ['Luxury gold', 'You on a banknote to open, gold two-colour moments, thin italic captions, slow zoom-in and warm light flashes.'],
    'day-in-the-life': ['Day in my life', 'Camcorder REC date, polaroid moments, old home-movie warmth, a name bar, smooth push slides.'],
    'tech-explainer': ['Tech explainer', 'You made of glowing code for the hook, a phone keyboard typing your line, an LED sign, a selection box that resizes, green code accents.'],
    'magazine-talk': ['Calm magazine captions', 'Magazine mixed-fonts captions, warm colour, slow zoom-in, fade cuts. Calm, premium, readable.'],
    'rise-behind': ['Rising words edit', 'Big word rises behind you on every word, with quick zoom-ins and zoom cuts.'],
    'sticker-chat': ['Chat bubbles edit', 'Pink message bubble captions stack as you talk, plus iMessage and notification moments.'],
    'numbers-proof': ['Big numbers edit', 'Every number and name goes giant behind you and rolls into place. Built for results talk.'],
    'subtle-cover': ['Magazine word behind you edit', 'Magazine title word behind you with small caps in front. Warm colour, slow zoom-in, fade cuts.'],
    'subtle-outline': ['Outline words edit', 'Huge outline words fill in behind you on the key beats. Punchy colour, zoom cuts.'],
    'subtle-glass': ['Glass captions, minimal', 'Words on a glass pill that blurs the video behind it. Clean, premium, calm.'],
    'subtle-keyword': ['Big keyword edit', 'The key word of each line goes huge behind you in your colour, the rest stays small. Fast zoom-ins.'],
  };
  const STYLES = {
    'clean-creator': ['Clean style', 'Clean lowercase captions, warm colour, a quick zoom-in at every new sentence.'],
    hype: ['Hype style', 'Rounded-box captions, quick zoom-ins every few seconds, shakes and flashes on big words, film grain.'],
    editorial: ['Newspaper style', 'Newspaper front-page intro, highlighter under key lines, matte colour, video progress line.'],
    cinematic: ['Movie style', 'Black movie bars, teal-orange colour, slow zoom-in, film grain, quiet captions.'],
    'viral-hook': ['Viral hook style', 'Words-slam-and-stack hook, huge bold yellow word captions, quick zoom-ins, confetti on numbers, film grain.'],
    'podcast-clip': ['Podcast style', 'Karaoke colour-fill captions, name bar at the bottom, soft background blur, video progress line.'],
    'designer-mode': ['Designer style', 'Your niche look: rounded-box captions, text behind you on the hook, a mouse cursor click and a payment ping near the end.'],
    signature: ['Wow effects style', 'The “Claude Code effects” reel look: you made of glowing code for the hook, a wall of your posts, you on a banknote, you as a manga ink drawing and you turn to dust at the end — one per beat.'],
  };
  const SIDE = { type: 'select', def: 'center', label: 'Side', options: ['left', 'center', 'right'], labels: ['Left', 'Centre', 'Right'] };
  const title = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  const rename = (o, name) => { if (!o || !name || o.name === name) return; if (o.aka === undefined) o.aka = o.name; o.name = name; };

  function apply() {
    const R = G.Reelsmith; if (!R || !R.FX) return;
    const K = G.ReelKit;
    for (const [id, n] of Object.entries(FX)) rename(R.FX[id], n);
    for (const [id, d] of Object.entries(DESCS)) if (R.FX[id]) R.FX[id].desc = d;
    for (const [k, n] of Object.entries(STICKERS)) { if (K && K.STICKERS && K.STICKERS[k]) rename(K.STICKERS[k], n); rename(R.FX['st-' + k], n); }
    for (const [eng, map] of Object.entries(CAPTIONS)) {
      const d = R.FX[eng]; if (!d || !d.params || !d.params.style) continue;
      const st = d.params.style, old = st.aka || (st.labels || st.options.map(title)).slice();
      st.aka = old; st.labels = st.options.map((o, i) => map[o] || old[i]);
    }
    if (R.CAPTION_STUDIO) for (const [k, n] of Object.entries(CAPTIONS['caption-studio'])) rename(R.CAPTION_STUDIO[k], n);
    if (R.SUBTLE && R.SUBTLE.label && !R.SUBTLE.label.plain) { const old = R.SUBTLE.label, m = CAPTIONS['subtle-captions']; R.SUBTLE.label = k => m[k] || old(k); R.SUBTLE.label.plain = true; R.SUBTLE.oldLabel = old; }
    for (const t of R.TEMPLATES || []) { const m = TEMPLATES[t.id]; if (m) { rename(t, m[0]); t.desc = m[1]; } }
    for (const [k, p] of Object.entries(R.PRESETS || {})) { const m = STYLES[k]; if (m) { rename(p, m[0]); p.desc = m[1]; } }
    /* every caption style gets a Side setting: left, centre or right */
    for (const [id, d] of Object.entries(R.FX)) {
      const isCap = ['pop-captions', 'caption-studio', 'subtle-captions'].includes(id) || (d.cat === 'Preset' && d.kind === 'Captions');
      if (isCap && d.params && !d.params.side) d.params.side = Object.assign({}, SIDE);
    }
  }
  /* names for display: an id (or engine + style) to its plain name, with the old name */
  function nameOf(id, style) {
    const R = G.Reelsmith; if (style) { const d = R && R.FX[id]; if (!d) return style; const st = d.params.style, i = st.options.indexOf(style); return { name: (st.labels || [])[i] || style, aka: (st.aka || [])[i] || style }; }
    const d = R && R.FX[id]; return d ? { name: d.name, aka: d.aka || d.name } : null;
  }
  apply();
  (G.Reelsmith || (G.Reelsmith = {})).PLAIN = { FX, STICKERS, CAPTIONS, CAPTION_DESC, TEMPLATES, STYLES, apply, nameOf };
})(typeof window !== 'undefined' ? window : globalThis);
