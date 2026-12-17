/* Reelsmith templates — data recipes that adapt to any video.
   Spec:
   { id, name, desc, tags:[], accent, aspect?,
     captions: {style, anim, y, words, size, font, upper, color, hi} | null,
     look:  [{type, params}]                       — run the whole video
     intro: {type, params, dur} | null             — at 0s (the hook)
     beats: {every: seconds, pool: [{type, params, dur?}], order:'cycle'|'shuffle'}  — one effect per beat, landed on a word
     emphasis: {numbers: {type, params, dur}?, questions: {...}?}   — fired on matching words
     transitions: {pool: [type,...]}               — centred on every cut
     outro: {type, params, dur} | null             — ends the video
     audio: {studio, enhance, normalize, duck, duckAmt, fadeIn, fadeOut} | null }
   Text tokens inside params: $HOOK (first words), $KEYWORD (strongest word at that moment), $SENTENCE, $NUMBER, $NAME. */
(function (G) {
'use strict';
const R = G.Reelsmith;
const T = (o) => o;
const TEMPLATES = [
  T({ id: 'viral-talking-head', name: 'Viral Talking Head', tags: ['hook', 'edu', 'popular'], accent: '#FEBB22', desc: 'Word-stack hook, bouncy Hormozi captions, punch-ins every few seconds, zoom-through on cuts, follow button to close.',
    captions: { style: 'hormozi', anim: 'bounce', y: .7, words: 2 }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .7 } }],
    intro: { type: 'word-stack', params: { text: '$HOOK' }, dur: 2.2 },
    beats: { every: 3, pool: [{ type: 'punch-in', params: { amount: 1.22 }, dur: 1.4 }, { type: 'zoom-blur', params: {}, dur: .45 }, { type: 'punch-in', params: { amount: 1.15 }, dur: 1.6 }, { type: 'impact-shake', params: { power: .8 }, dur: .45 }] },
    emphasis: { numbers: { type: 'number-roll', params: { from: 0, to: '$NUMBER', prefix: '', label: '' }, dur: 2 } },
    transitions: { pool: ['zoom-through', 'whip-pan'] }, outro: { type: 'cta-button', params: { text: 'Follow for more' }, dur: 2.5 }, audio: { studio: true, duck: true } }),
  T({ id: 'claude-signature', name: 'Claude Code Signature', tags: ['viral', 'signature', 'popular'], accent: '#FEBB22', desc: 'The “effects built by Claude” reel: code-body hook, post wall, banknote, ink impact, carousel — one per beat — and a blow-away ending.',
    captions: { style: 'boxed', anim: 'pop', y: .74, words: 3 }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .5 } }],
    intro: { type: 'code-body', params: {}, dur: 2.4 },
    beats: { every: 2.9, pool: [{ type: 'post-wall', params: {} }, { type: 'orbit-ring', params: { text: '$KEYWORD' } }, { type: 'engraved-note', params: {} }, { type: 'ink-impact', params: { word: '$KEYWORD' }, dur: .8 }, { type: 'glass-widgets', params: {} }, { type: 'dolly-zoom', params: {} }, { type: 'carousel-spin', params: {} }, { type: 'layer-explode', params: { text: '$KEYWORD' } }] },
    transitions: { pool: ['dot-reveal', 'blade-slice', 'glitch'] }, outro: { type: 'blow-away', params: {}, dur: 2.4 }, audio: { studio: true, duck: true } }),
  T({ id: 'clean-creator', name: 'Clean Creator', tags: ['minimal', 'everyday'], accent: '#FEBB22', desc: 'Clean captions, warm grade, gentle punch-ins, your name on screen at the start, dip transitions.',
    captions: { style: 'clean', anim: 'fade', y: .74, words: 3, upper: false }, look: [{ type: 'color-grade', params: { look: 'warm', mix: .8 } }],
    intro: { type: 'lower-third', params: { name: '$NAME', role: 'Web designer · 1655 Studio' }, dur: 3.2 },
    beats: { every: 4.5, pool: [{ type: 'punch-in', params: { amount: 1.12 }, dur: 2 }, { type: 'slow-push', params: { amount: 1.08 }, dur: 3 }] },
    transitions: { pool: ['dip'] }, outro: null, audio: { studio: true, duck: true } }),
  T({ id: 'podcast-clip', name: 'Podcast Clip', tags: ['podcast', 'interview'], accent: '#22c55e', desc: 'Karaoke captions, blurred background, guest name card, progress bar, flash cuts.',
    captions: { style: 'karaoke', anim: 'none', y: .75, words: 4 }, look: [{ type: 'background', params: { mode: 'blur', amount: 14 } }, { type: 'progress-bar', params: {} }, { type: 'color-grade', params: { look: 'warm', mix: .5 } }],
    intro: { type: 'lower-third', params: { name: '$NAME', role: 'on the podcast' }, dur: 3.5 }, beats: { every: 6, pool: [{ type: 'punch-in', params: { amount: 1.1 }, dur: 2.5 }] },
    transitions: { pool: ['flash'] }, outro: null, audio: { studio: true, duck: true, duckAmt: .8 } }),
  T({ id: 'tutorial-steps', name: 'Tutorial Steps', tags: ['edu', 'how-to'], accent: '#4040ee', desc: 'Typed headline hook, the key line of each step types on, circle marks and a magnifier to point at details, swipe transitions.',
    captions: { style: 'clean', anim: 'slide', y: .78, words: 4 }, look: [{ type: 'progress-bar', params: {} }],
    intro: { type: 'type-on', params: { text: '$SENTENCE', pos: 'high' }, dur: 2.8 },
    beats: { every: 4, pool: [{ type: 'marker', params: { text: '$KEYWORD', pos: 'high' }, dur: 2 }, { type: 'circle-mark', params: { label: '$KEYWORD', y: .55 }, dur: 2.2 }, { type: 'magnifier', params: { y: .45 }, dur: 2 }, { type: 'checklist', params: { title: 'Steps', items: '$KEYWORD' }, dur: 3 }] },
    transitions: { pool: ['swipe'] }, outro: { type: 'cta-button', params: { text: 'Save this for later', done: 'Saved' }, dur: 2.5 }, audio: { studio: true } }),
  T({ id: 'myth-vs-fact', name: 'Myth vs Fact', tags: ['hook', 'opinion'], accent: '#ff1d67', desc: 'MYTH slams in, ink-impact on the turn, marker-swept facts, red stamp energy and glitch cuts.',
    captions: { style: 'outline', anim: 'pop', y: .72, words: 3 }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .6 } }],
    intro: { type: 'slam-title', params: { text: 'MYTH:\n$HOOK', pos: 'mid' }, dur: 1.8 },
    beats: { every: 3.6, pool: [{ type: 'ink-impact', params: { word: 'FACT' }, dur: .7 }, { type: 'marker', params: { text: '$KEYWORD', pos: 'high' }, dur: 2 }, { type: 'impact-shake', params: {}, dur: .5 }] },
    transitions: { pool: ['glitch', 'blade-slice'] }, outro: { type: 'slam-title', params: { text: 'NOW YOU KNOW', pos: 'mid' }, dur: 1.6 }, audio: { studio: true } }),
  T({ id: 'storytime', name: 'Storytime', tags: ['story', 'cinematic'], accent: '#e8d8c0', desc: 'Serif captions, Super 8 film look, cinema bars, quote card at the key line, iris transitions.',
    captions: { style: 'serif', anim: 'fade', y: .76, words: 4 }, look: [{ type: 'film-8mm', params: { amount: .7 } }, { type: 'cinema-bars', params: { size: .08 } }],
    intro: { type: 'chapter-card', params: { num: '01', title: '$HOOK', theme: 'dark' }, dur: 2 }, beats: { every: 6, pool: [{ type: 'slow-push', params: { amount: 1.1 }, dur: 4 }, { type: 'quote-card', params: { text: '$SENTENCE', author: '' }, dur: 3 }] },
    transitions: { pool: ['iris', 'dip'] }, outro: null, audio: { studio: true, duck: true } }),
  T({ id: 'cinematic-vlog', name: 'Cinematic Vlog', tags: ['vlog', 'cinematic'], accent: '#ff8a3c', desc: 'Teal-orange grade, letterbox, slow push, light leaks between shots, quiet lowercase captions.',
    captions: { style: 'minimal', anim: 'fade', y: .8, words: 4, upper: false }, look: [{ type: 'color-grade', params: { look: 'teal-orange', mix: .9 } }, { type: 'cinema-bars', params: { size: .1 } }, { type: 'film-grain', params: { amount: .3, vignette: .5 } }, { type: 'slow-push', params: { amount: 1.1 } }],
    intro: null, beats: { every: 8, pool: [{ type: 'rack-focus', params: { blur: 14 }, dur: 3 }] }, transitions: { pool: ['light-leak'] }, outro: null, audio: { studio: false, duck: true, duckAmt: .5, fadeIn: 1, fadeOut: 2 } }),
  T({ id: 'designer-portfolio', name: 'Designer Portfolio', tags: ['designer', 'work'], accent: '#FEBB22', desc: 'Cover-star hook, glass stat widgets, Figma select & resize, post wall and carousel of your work.',
    captions: { style: 'boxed', anim: 'pop', y: .76, words: 3 }, look: [{ type: 'color-grade', params: { look: 'warm', mix: .5 } }],
    intro: { type: 'magazine-cover', params: { title: '$NAME' }, dur: 2.6 },
    beats: { every: 3.4, pool: [{ type: 'glass-widgets', params: {} }, { type: 'select-resize', params: {} }, { type: 'post-wall', params: {} }, { type: 'carousel-spin', params: {} }, { type: 'live-cursor', params: { label: 'Book a call' }, dur: 2 }] },
    transitions: { pool: ['swipe', 'card-flip'] }, outro: { type: 'notification', params: { app: 'Stripe', title: 'Payment received', msg: 'New client booked' }, dur: 2.8 }, audio: { studio: true, duck: true } }),
  T({ id: 'coach-authority', name: 'Coach Authority', tags: ['coach', 'proof'], accent: '#22c55e', desc: 'Results-first: number roll, bar chart, testimonial quote card, payment ping — proof on every beat.',
    captions: { style: 'gradient', anim: 'pop', y: .74, words: 3 }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .5 } }],
    intro: { type: 'number-roll', params: { from: 0, to: '$NUMBER', prefix: '', label: '$HOOK' }, dur: 2.2 },
    beats: { every: 4, pool: [{ type: 'bar-chart', params: {} }, { type: 'quote-card', params: { text: '$SENTENCE', author: '— client' } }, { type: 'punch-in', params: {}, dur: 1.5 }, { type: 'notification', params: {} }] },
    transitions: { pool: ['zoom-through'] }, outro: { type: 'cta-button', params: { text: 'Book a free call', done: 'Booked' }, dur: 2.5 }, audio: { studio: true, duck: true } }),
  T({ id: 'product-launch', name: 'Product Launch', tags: ['launch', 'promo'], accent: '#4040ee', desc: 'Dot-reveal open, glowing neon captions, iMessage hype, confetti on the numbers, LED sign close.',
    captions: { style: 'neon', anim: 'pop', y: .74, words: 3 }, look: [{ type: 'color-grade', params: { look: 'night', mix: .5 } }],
    intro: { type: 'dot-reveal', params: {}, dur: 1.6 }, beats: { every: 3.5, pool: [{ type: 'imessage-stack', params: {} }, { type: 'glass-widgets', params: {} }, { type: 'punch-in', params: {}, dur: 1.4 }] },
    emphasis: { numbers: { type: 'confetti', params: {}, dur: 2 } }, transitions: { pool: ['light-leak', 'zoom-through'] }, outro: { type: 'led-sign', params: { text: 'LINK IN BIO' }, dur: 3 }, audio: { studio: true, duck: true } }),
  T({ id: 'listicle', name: 'Top 5 Listicle', tags: ['list', 'edu'], accent: '#FEBB22', desc: 'Numbered chapter cards on every point, bold captions, stripes between points.',
    captions: { style: 'bold', anim: 'pop', y: .72, words: 3 }, look: [{ type: 'progress-bar', params: {} }],
    intro: { type: 'slam-title', params: { text: '$HOOK', pos: 'mid' }, dur: 1.8 }, beats: { every: 4.5, pool: [{ type: 'chapter-card', params: { num: '$INDEX', title: '$KEYWORD', theme: 'accent' }, dur: 1.6 }], order: 'cycle' },
    transitions: { pool: ['stripes'] }, outro: { type: 'cta-button', params: {}, dur: 2.5 }, audio: { studio: true } }),
  T({ id: 'hot-take', name: 'Hot Take', tags: ['opinion', 'edgy'], accent: '#ff1d67', desc: 'VHS grade, impact frames on the strong words, glitch and rewind cuts, outline captions.',
    captions: { style: 'outline', anim: 'bounce', y: .7, words: 2 }, look: [{ type: 'vhs', params: { amount: .7 } }],
    intro: { type: 'ink-impact', params: { word: 'HOT TAKE' }, dur: .9 }, beats: { every: 3.2, pool: [{ type: 'impact-shake', params: { power: 1.2 }, dur: .5 }, { type: 'punch-in', params: { amount: 1.25 }, dur: 1.2 }, { type: 'ink-impact', params: { word: '$KEYWORD' }, dur: .6 }] },
    transitions: { pool: ['vhs-rewind', 'glitch'] }, outro: null, audio: { studio: true } }),
  T({ id: 'minimal-aesthetic', name: 'Minimal Aesthetic', tags: ['minimal', 'aesthetic'], accent: '#e8d8c0', desc: 'Matte grade, soft grain, lowercase captions, floating text, dip-to-white transitions.',
    captions: { style: 'minimal', anim: 'fade', y: .82, words: 4, upper: false }, look: [{ type: 'color-grade', params: { look: 'matte', mix: 1 } }, { type: 'film-grain', params: { amount: .2, vignette: .2 } }],
    intro: { type: 'text-box', params: { text: '$HOOK', font: 'Serif', size: 1.2, look: 'plain', anim: 'fade', y: .2 }, dur: 2.5 }, beats: { every: 6, pool: [{ type: 'slow-push', params: { amount: 1.06 }, dur: 4 }] },
    transitions: { pool: ['dip'] }, outro: null, audio: { studio: true, duck: true, duckAmt: .6 } }),
  T({ id: 'hype-edit', name: 'Hype Edit', tags: ['energy', 'fast'], accent: '#FEBB22', desc: 'Fast punch-ins every 2s, flashes, shakes on numbers, boxed captions, film grain.',
    captions: { style: 'boxed', anim: 'bounce', y: .62, words: 2 }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .8 } }, { type: 'film-grain', params: { amount: .3 } }],
    intro: { type: 'slam-title', params: { text: '$HOOK', pos: 'high' }, dur: 1.5 }, beats: { every: 2, pool: [{ type: 'punch-in', params: { amount: 1.25 }, dur: 1.2 }, { type: 'flash', params: {}, dur: .3 }, { type: 'zoom-blur', params: {}, dur: .45 }] },
    emphasis: { numbers: { type: 'impact-shake', params: {}, dur: .5 } }, transitions: { pool: ['whip-pan', 'zoom-through'] }, outro: null, audio: { studio: true } }),
  T({ id: 'retro-tape', name: 'Retro Tape', tags: ['retro', 'fun'], accent: '#ffa31a', desc: 'VHS look with REC stamp, rewind transitions, karaoke captions.',
    captions: { style: 'karaoke', anim: 'none', y: .76, words: 3 }, look: [{ type: 'vhs', params: { amount: 1 } }, { type: 'date-stamp', params: {} }],
    intro: null, beats: { every: 5, pool: [{ type: 'stutter', params: { fps: 8 }, dur: 1.2 }, { type: 'punch-in', params: {}, dur: 1.5 }] }, transitions: { pool: ['vhs-rewind'] }, outro: null, audio: { studio: false } }),
  T({ id: 'newsroom', name: 'Newsroom', tags: ['news', 'editorial'], accent: '#ff1d67', desc: 'You make the front page, marker-swept headlines, serif captions, progress bar.',
    captions: { style: 'serif', anim: 'fade', y: .76, words: 4 }, look: [{ type: 'color-grade', params: { look: 'matte', mix: .8 } }, { type: 'progress-bar', params: {} }],
    intro: { type: 'front-page', params: { headline: '$HOOK' }, dur: 2.6 }, beats: { every: 4, pool: [{ type: 'marker', params: { text: '$KEYWORD', pos: 'high' }, dur: 2 }, { type: 'punch-in', params: { amount: 1.12 }, dur: 1.6 }] },
    transitions: { pool: ['swipe'] }, outro: null, audio: { studio: true } }),
  T({ id: 'comic-pop', name: 'Comic Pop', tags: ['fun', 'bold'], accent: '#FEBB22', desc: 'Manga ink panels, sketch words, highlighter captions, card-flip transitions.',
    captions: { style: 'highlight', anim: 'pop', y: .72, words: 2 }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .6 } }],
    intro: { type: 'ink-impact', params: { word: '$KEYWORD' }, dur: .9 }, beats: { every: 3.5, pool: [{ type: 'sketch-words', params: { text: '$KEYWORD' }, dur: 2 }, { type: 'ink-impact', params: { word: '$KEYWORD' }, dur: .7 }, { type: 'freeze-sticker', params: {}, dur: 1.6 }] },
    transitions: { pool: ['card-flip'] }, outro: null, audio: { studio: true } }),
  T({ id: 'luxury', name: 'Luxury', tags: ['premium', 'money'], accent: '#d4af37', desc: 'Engraved banknote open, gold duotone moments, serif captions, slow push and light leaks.',
    captions: { style: 'serif', anim: 'fade', y: .76, words: 3, hi: '#d4af37' }, look: [{ type: 'color-grade', params: { look: 'warm', mix: .6 } }, { type: 'film-grain', params: { amount: .2, vignette: .55 } }],
    intro: { type: 'engraved-note', params: { tint: '#2a2410' }, dur: 2.6 }, beats: { every: 5, pool: [{ type: 'slow-push', params: { amount: 1.1 }, dur: 3.5 }, { type: 'duotone', params: { dark: '#14100b', light: '#d4af37', mix: .9 }, dur: 1.8 }] },
    transitions: { pool: ['light-leak'] }, outro: null, audio: { studio: true, duck: true } }),
  T({ id: 'day-in-the-life', name: 'Day in the Life', tags: ['vlog', 'lifestyle'], accent: '#ff8a3c', desc: 'Camcorder date stamp, polaroid moments, Super 8 warmth, name card, swipe cuts.',
    captions: { style: 'minimal', anim: 'fade', y: .8, words: 4, upper: false }, look: [{ type: 'film-8mm', params: { amount: .5 } }, { type: 'date-stamp', params: { rec: false } }],
    intro: { type: 'lower-third', params: { name: '$NAME', role: 'a day in my life' }, dur: 3 }, beats: { every: 5, pool: [{ type: 'polaroid', params: { caption: '$KEYWORD' }, dur: 2.2 }, { type: 'slow-push', params: {}, dur: 3 }] },
    transitions: { pool: ['swipe', 'light-leak'] }, outro: null, audio: { studio: false, duck: true } }),
  T({ id: 'tech-explainer', name: 'Tech Explainer', tags: ['tech', 'edu'], accent: '#3dff8b', desc: 'Code-body hook, keyboard typing your line, LED sign, select & resize, mono-green accents.',
    captions: { style: 'boxed', anim: 'pop', y: .7, words: 3, hi: '#3dff8b' }, look: [{ type: 'color-grade', params: { look: 'night', mix: .4 } }],
    intro: { type: 'code-body', params: {}, dur: 2.2 }, beats: { every: 4, pool: [{ type: 'predict-keys', params: { text: '$SENTENCE' }, dur: 3 }, { type: 'select-resize', params: {} }, { type: 'led-sign', params: { text: '$KEYWORD', color: '#3dff8b' }, dur: 2.5 }] },
    transitions: { pool: ['pixelate', 'glitch'] }, outro: null, audio: { studio: true } }),
  T({ id: 'magazine-talk', name: 'Magazine Talk', tags: ['captions', 'editorial', 'popular'], accent: '#F6F1E7', desc: 'Caption Studio “Magazine” — justified serif + caps pages, warm grade, slow push, dip cuts. Calm, premium, readable.',
    captions: { studio: true, style: 'magazine' }, look: [{ type: 'color-grade', params: { look: 'warm', mix: .7 } }, { type: 'slow-push', params: { amount: 1.06 } }],
    intro: null, beats: { every: 6, pool: [{ type: 'punch-in', params: { amount: 1.08 }, dur: 2.2 }] }, transitions: { pool: ['dip'] }, outro: null, audio: { studio: true, duck: true } }),
  T({ id: 'rise-behind', name: 'Rise Behind You', tags: ['captions', 'viral', 'popular'], accent: '#FFE08A', desc: 'Caption Studio “Rise” — one giant word climbs out from behind your shoulders on every word. Punch-ins and zoom cuts.',
    captions: { studio: true, style: 'rise', behind: true }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .5 } }],
    intro: null, beats: { every: 4, pool: [{ type: 'punch-in', params: { amount: 1.14 }, dur: 1.6 }] }, transitions: { pool: ['zoom-through'] }, outro: { type: 'cta-button', params: { text: 'Follow for more' }, dur: 2.5 }, audio: { studio: true } }),
  T({ id: 'sticker-chat', name: 'Sticker Chat', tags: ['captions', 'fun'], accent: '#FF3D7F', desc: 'Caption Studio “Sticker” — pink message bubbles stack as you talk, plus iMessage and notification moments.',
    captions: { studio: true, style: 'sticker' }, look: [{ type: 'color-grade', params: { look: 'warm', mix: .5 } }],
    intro: null, beats: { every: 5, pool: [{ type: 'imessage-stack', params: {} }, { type: 'punch-in', params: {}, dur: 1.6 }, { type: 'notification', params: {} }] }, transitions: { pool: ['swipe'] }, outro: null, audio: { studio: true, duck: true } }),
  T({ id: 'numbers-proof', name: 'Numbers Proof', tags: ['captions', 'proof', 'coach'], accent: '#FFE08A', desc: 'Caption Studio “Numeral” — every number and name goes giant behind you and rolls into place. Built for results talk.',
    captions: { studio: true, style: 'numeral', behind: true }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .5 } }],
    intro: null, beats: { every: 5, pool: [{ type: 'bar-chart', params: {} }, { type: 'punch-in', params: {}, dur: 1.6 }] }, transitions: { pool: ['flash'] }, outro: { type: 'cta-button', params: { text: 'Book a free call' }, dur: 2.5 }, audio: { studio: true } }),
  T({ id: 'subtle-cover', name: 'Cover Story', tags: ['captions', 'subtle', 'popular', 'editorial'], accent: '#FFE9A8', desc: 'Subtle “Cover” — magazine-cover serif words behind you with small caps in front. Warm grade, slow push, dip cuts.',
    captions: { subtle: true, style: 'cover' }, look: [{ type: 'color-grade', params: { look: 'warm', mix: .6 } }, { type: 'slow-push', params: { amount: 1.06 } }],
    intro: null, beats: { every: 6, pool: [{ type: 'punch-in', params: { amount: 1.08 }, dur: 2 }] }, transitions: { pool: ['dip'] }, outro: null, audio: { studio: true, duck: true } }),
  T({ id: 'subtle-outline', name: 'Outline Behind', tags: ['captions', 'subtle', 'viral'], accent: '#FFFFFF', desc: 'Subtle “Outline” — huge outlined words fill in behind you on the key beats. Punchy grade, zoom cuts.',
    captions: { subtle: true, style: 'outline' }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .5 } }],
    intro: null, beats: { every: 4.5, pool: [{ type: 'punch-in', params: { amount: 1.12 }, dur: 1.6 }] }, transitions: { pool: ['zoom-through'] }, outro: { type: 'cta-button', params: { text: 'Follow for more' }, dur: 2.5 }, audio: { studio: true } }),
  T({ id: 'subtle-glass', name: 'Glass Minimal', tags: ['captions', 'subtle', 'minimal'], accent: '#FFFFFF', desc: 'Subtle “Glass” — frosted glass caption card that blurs the video behind it. Clean, premium, calm.',
    captions: { subtle: true, style: 'glass' }, look: [{ type: 'color-grade', params: { look: 'matte', mix: .7 } }],
    intro: null, beats: { every: 7, pool: [{ type: 'slow-push', params: { amount: 1.05 }, dur: 4 }] }, transitions: { pool: ['dip'] }, outro: null, audio: { studio: true, duck: true } }),
  T({ id: 'subtle-keyword', name: 'Keyword Pop', tags: ['captions', 'subtle', 'hook'], accent: '#C6F432', desc: 'Subtle “Keyword” — the key word of each line goes huge in your accent, the rest stays small. Fast punch-ins.',
    captions: { subtle: true, style: 'keyword' }, look: [{ type: 'color-grade', params: { look: 'punch', mix: .6 } }],
    intro: null, beats: { every: 3.2, pool: [{ type: 'punch-in', params: { amount: 1.18 }, dur: 1.3 }, { type: 'zoom-blur', params: {}, dur: .45 }] }, transitions: { pool: ['whip-pan'] }, outro: null, audio: { studio: true } }),
];

/* ---------- apply a template to a transcript ---------- */
const STOP = new Set('the a an and or but to of in on for with is are was were be it this that i you we they my your our at as so do just not get got have has can will its im me him her them what how why when'.split(' '));
const clean = w => String(w || '').replace(/[^\w'$%₹.,-]/g, '').replace(/[.,]+$/, '');
function keyAt(words, t) { const near = words.filter(w => Math.abs(w.s - t) < 2.5 && clean(w.w).length > 3 && !STOP.has(clean(w.w).toLowerCase())); return clean((near.sort((a, b) => b.w.length - a.w.length)[0] || words.find(w => w.s >= t) || { w: 'THIS' }).w).toUpperCase(); }
function sentenceAt(words, t) { const ss = R.sentences(words); const s = ss.find(s => t >= s.s - .2 && t <= s.e + .2) || ss.find(s => s.s >= t) || ss[ss.length - 1]; if (!s) return ''; const txt = s.text.replace(/\s+/g, ' ').trim(); return txt.length > 60 ? txt.slice(0, 58).replace(/\s\S*$/, '') + '…' : txt; }
function fill(params, ctx) {
  const out = {}; for (const [k, v] of Object.entries(params || {})) {
    if (typeof v !== 'string') { out[k] = v; continue; }
    if (v === '$NUMBER') { out[k] = ctx.number; continue; }
    out[k] = v.replace(/\$HOOK/g, ctx.hook).replace(/\$KEYWORD/g, ctx.keyword).replace(/\$SENTENCE/g, ctx.sentence).replace(/\$NAME/g, ctx.name).replace(/\$INDEX/g, ctx.index).replace(/\$NUMBER/g, String(ctx.number));
  }
  return out;
}
function applyTemplate(spec, words, dur, cuts = [], opts = {}) {
  words = words || []; const fx = [], fxi = R.fxi, D = dur;
  const nums = words.filter(w => /\d/.test(w.w)), firstNum = nums.length ? parseFloat(clean(nums[0].w).replace(/[^\d.]/g, '')) || 100 : 100;
  const hookWords = words.slice(0, 4).map(w => clean(w.w)).filter(Boolean), base = { hook: (hookWords.join(' ') || 'WATCH THIS').toUpperCase(), name: opts.name || 'Vinay Juneja', number: firstNum, index: '01' };
  const ctxAt = (t, i = 0) => Object.assign({}, base, { keyword: keyAt(words, t), sentence: sentenceAt(words, t) || base.hook, index: String(i + 1).padStart(2, '0') });
  const add = (type, s, e, params, i) => { if (!R.FX[type] || e - s < .15) return; fx.push(fxi(type, +Math.max(0, s).toFixed(3), +Math.min(D, e).toFixed(3), fill(params, ctxAt(s, i)))); };
  for (const l of spec.look || []) add(l.type, 0, D, l.params);
  if (spec.captions) add(spec.captions.subtle ? 'subtle-captions' : spec.captions.studio ? 'caption-studio' : 'pop-captions', 0, D, Object.fromEntries(Object.entries(spec.captions).filter(([k]) => k !== 'studio' && k !== 'subtle')));
  let introEnd = 0, outroStart = D;
  if (spec.intro && R.FX[spec.intro.type]) { const d = Math.min(spec.intro.dur || R.FX[spec.intro.type].dur || 2, D * .4); add(spec.intro.type, 0, d, spec.intro.params); introEnd = d; }
  if (spec.outro && R.FX[spec.outro.type] && D > 6) { const d = Math.min(spec.outro.dur || R.FX[spec.outro.type].dur || 2.5, D * .3); outroStart = D - d; add(spec.outro.type, outroStart, D, spec.outro.params); }
  const b = spec.beats; if (b && b.pool && b.pool.length) {
    const starts = words.map(w => w.s), every = Math.max(1.2, b.every || 3.5); let i = 0, order = b.pool.map((_, j) => j);
    if (b.order === 'shuffle') { let s = 7; order.sort(() => ((s = (s * 9301 + 49297) % 233280) / 233280) - .5); }
    for (let t = introEnd + .3; t < outroStart - .8;) {
      const near = starts.find(x => x >= t && x < t + 1.2), at = near ?? t, item = b.pool[order[i % order.length]], d = item.dur || R.FX[item.type]?.dur || 2;
      const end = Math.min(at + d, outroStart - .05); if (end - at > .35) add(item.type, at, end, item.params, i); i++; t = at + every;
    }
  }
  const em = spec.emphasis || {};
  if (em.numbers) nums.slice(0, 3).forEach((w, i) => { if (w.s > introEnd && w.s < outroStart - 1) { const v = parseFloat(clean(w.w).replace(/[^\d.]/g, '')) || 0; add(em.numbers.type, w.s, w.s + (em.numbers.dur || 1.5), Object.assign({}, em.numbers.params, em.numbers.params && em.numbers.params.to === '$NUMBER' ? { to: v } : {}), i); } });
  const tp = spec.transitions && spec.transitions.pool || []; if (tp.length) cuts.forEach((c, i) => { const type = tp[i % tp.length], d = R.FX[type]?.dur || .6; add(type, c - d / 2, c + d / 2, {}); });
  return { fx, accent: spec.accent, aspect: spec.aspect, audio: spec.audio };
}
/* turn an existing edit into a template */
function templateFromProject(p, meta = {}) {
  const D = Math.max(1, ...p.clips.filter(c => c.track === 'video').map(c => c.start + (c.out - c.in) / (c.speed || 1)), 1), fx = p.fx.filter(f => R.FX[f.type]);
  const strip = (f) => { const d = R.FX[f.type], o = {}; for (const [k, v] of Object.entries(f.params || {})) if (k !== 'asset' && v !== d.params[k]?.def) o[k] = v; return o; };
  const whole = f => f.start <= .3 && f.end >= D - .3, cap = fx.find(f => f.type === 'pop-captions' || f.type === 'caption-studio' || f.type === 'subtle-captions');
  const look = fx.filter(f => whole(f) && f !== cap && R.FX[f.type].cat !== 'Transition').map(f => ({ type: f.type, params: strip(f) }));
  const rest = fx.filter(f => !whole(f) && f !== cap && R.FX[f.type].cat !== 'Transition').sort((a, b) => a.start - b.start);
  const intro = rest.find(f => f.start < .5), outro = [...rest].reverse().find(f => f.end > D - .4 && f !== intro);
  const mid = rest.filter(f => f !== intro && f !== outro), gaps = mid.slice(1).map((f, i) => f.start - mid[i].start), every = gaps.length ? +(gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1) : 3.5;
  const pool = []; for (const f of mid) if (!pool.find(p2 => p2.type === f.type)) pool.push({ type: f.type, params: strip(f), dur: +(f.end - f.start).toFixed(2) });
  const trans = [...new Set(fx.filter(f => R.FX[f.type].cat === 'Transition').map(f => f.type))];
  return { id: 'my-' + Date.now().toString(36), name: meta.name || 'My template', desc: meta.desc || 'Made from my edit', tags: ['mine'], accent: p.accent, aspect: p.aspect !== '9:16' ? p.aspect : undefined,
    captions: cap ? Object.assign(strip(cap), cap.type === 'caption-studio' ? { studio: true, style: cap.params.style } : cap.type === 'subtle-captions' ? { subtle: true, style: cap.params.style } : {}) : null, look, intro: intro ? { type: intro.type, params: strip(intro), dur: +(intro.end - intro.start).toFixed(2) } : null,
    beats: { every: Math.max(1.5, every), pool }, transitions: { pool: trans }, outro: outro ? { type: outro.type, params: strip(outro), dur: +(outro.end - outro.start).toFixed(2) } : null, audio: p.audio ? { ...p.audio } : null, mine: true };
}
R.TEMPLATES = TEMPLATES; R.applyTemplate = applyTemplate; R.templateFromProject = templateFromProject;
})(typeof window !== 'undefined' ? window : self);
