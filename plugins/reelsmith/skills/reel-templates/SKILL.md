---
name: "reel-templates"
description: "Complete templates for your reel (29), named for what you see. Each brings captions, hook, effects, transitions and an outro. Type one after the command, or send it alone for the tap menu: Bold captions, fast zooms · Big wow effects reel · Clean & warm · Podcast clip · Step-by-step tutorial · Myth vs fact · Storytime, old film · Movie-look vlog · Designer work showcase · Results & proof · Product launch · Top 5 list · Hot take, VHS glitch · Soft minimal · Hype, fast & loud · Retro VHS tape · News front page · Comic book · Luxury gold · Day in my life · Tech explainer · Calm magazine captions · Rising words edit · Chat bubbles edit · Big numbers edit · Magazine word behind you edit · Outline words edit · Glass captions, minimal · Big keyword edit."
---

# /reel-templates — complete looks in one word

Part of the Reelsmith toolkit. A template brings captions, colour, a hook intro, beat effects on their words, transitions on
cuts and an outro. The **reel** skill makes the video: load it with the Skill tool (it may be listed as `anthropic-skills:reel`).

## What the user typed
- **Only `/reel-templates`**: show the menu at the bottom of this file in the chat (visualizer `read_me` with modules
  `["elicitation"]` once per conversation, then `show_widget` with that HTML exactly). One short line, then wait.
- **`/reel-templates` + a name or a description** ("luxury gold", "something for a tutorial"): pick from the list below (old names still work). No video yet:
  ask for it in one line. Then load the reel skill and render with `"template": "<id>"`.
- **A menu answer** ("Template details — Template: luxury (templates 19) · Hook: … · Notes: …"): the value starts with the id.
  Hook text goes on screen word for word (the template's intro `$HOOK`); notes become recipe changes (their own captions replace the template's automatically).

## Options (29)
| # | Name (what you see) | Was called | id | What it brings |
|---|---|---|---|---|
| 1 | Bold captions, fast zooms | Viral Talking Head | `viral-talking-head` | Words-slam-and-stack hook, huge bold yellow word captions, quick zoom-ins every few seconds, dive-into-the-next-shot cuts, a follo |
| 2 | Big wow effects reel | Claude Code Signature | `claude-signature` | The “effects built by Claude” reel: you made of glowing code for the hook, a wall of your posts, you on a banknote, you as a manga |
| 3 | Clean & warm | Clean Creator | `clean-creator` | Clean lowercase captions, warm colour, gentle zoom-ins, your name on screen at the start, fade-to-colour cuts. |
| 4 | Podcast clip | Podcast Clip | `podcast-clip` | Karaoke colour-fill captions, blurred background, guest name bar, video progress line, white flash cuts. |
| 5 | Step-by-step tutorial | Tutorial Steps | `tutorial-steps` | A typed headline for the hook, the key line of each step types in, circles and a magnifying glass to point at details, smooth push |
| 6 | Myth vs fact | Myth vs Fact | `myth-vs-fact` | MYTH slams in, you as a manga ink drawing on the turn, highlighter under the facts, red stamp energy and glitch cuts. |
| 7 | Storytime, old film | Storytime | `storytime` | Thin italic captions, old home-movie film, black movie bars, a quote on a card at the key line, circle-closes cuts. |
| 8 | Movie-look vlog | Cinematic Vlog | `cinematic-vlog` | Teal-orange colour, black movie bars, slow zoom-in, warm light flashes between shots, quiet lowercase captions. |
| 9 | Designer work showcase | Designer Portfolio | `designer-portfolio` | You on a magazine cover for the hook, glass widgets, a selection box that resizes, a wall of your posts and posts spinning around  |
| 10 | Results & proof | Coach Authority | `coach-authority` | Results first: number rolls up, bar chart grows, a quote card testimonial, a payment ping — proof on every beat. |
| 11 | Product launch | Product Launch | `product-launch` | Dots build the picture to open, neon glow captions, iMessage pop-ups, confetti on the numbers, an LED sign to close. |
| 12 | Top 5 list | Top 5 Listicle | `listicle` | A numbered chapter title screen on every point, bold captions, diagonal stripes between points. |
| 13 | Hot take, VHS glitch | Hot Take | `hot-take` | Old VHS look, anime speed-line flashes on the strong words, glitch and VHS rewind cuts, hollow outline captions. |
| 14 | Soft minimal | Minimal Aesthetic | `minimal-aesthetic` | Matte colour, soft film grain, lowercase captions, floating text, fade-to-white cuts. |
| 15 | Hype, fast & loud | Hype Edit | `hype-edit` | Quick zoom-ins every 2 s, white flashes, shakes on numbers, rounded-box captions, film grain. |
| 16 | Retro VHS tape | Retro Tape | `retro-tape` | Old VHS look with a camcorder REC date, VHS rewind cuts, karaoke captions. |
| 17 | News front page | Newsroom | `newsroom` | You on a newspaper front page, highlighter under the headlines, thin italic captions, video progress line. |
| 18 | Comic book | Comic Pop | `comic-pop` | Manga ink drawings of you, wobbly hand-drawn words, marker captions, card-flip cuts. |
| 19 | Luxury gold | Luxury | `luxury` | You on a banknote to open, gold two-colour moments, thin italic captions, slow zoom-in and warm light flashes. |
| 20 | Day in my life | Day in the Life | `day-in-the-life` | Camcorder REC date, polaroid moments, old home-movie warmth, a name bar, smooth push slides. |
| 21 | Tech explainer | Tech Explainer | `tech-explainer` | You made of glowing code for the hook, a phone keyboard typing your line, an LED sign, a selection box that resizes, green code ac |
| 22 | Calm magazine captions | Magazine Talk | `magazine-talk` | Magazine mixed-fonts captions, warm colour, slow zoom-in, fade cuts. Calm, premium, readable. |
| 23 | Rising words edit | Rise Behind You | `rise-behind` | Big word rises behind you on every word, with quick zoom-ins and zoom cuts. |
| 24 | Chat bubbles edit | Sticker Chat | `sticker-chat` | Pink message bubble captions stack as you talk, plus iMessage and notification moments. |
| 25 | Big numbers edit | Numbers Proof | `numbers-proof` | Every number and name goes giant behind you and rolls into place. Built for results talk. |
| 26 | Magazine word behind you edit | Cover Story | `subtle-cover` | Magazine title word behind you with small caps in front. Warm colour, slow zoom-in, fade cuts. |
| 27 | Outline words edit | Outline Behind | `subtle-outline` | Huge outline words fill in behind you on the key beats. Punchy colour, zoom cuts. |
| 28 | Glass captions, minimal | Glass Minimal | `subtle-glass` | Words on a glass pill that blurs the video behind it. Clean, premium, calm. |
| 29 | Big keyword edit | Keyword Pop | `subtle-keyword` | The key word of each line goes huge behind you in your colour, the rest stays small. Fast zoom-ins. |

## Menu (show exactly this)
```html
<h2 class="sr-only">Reel templates: tap one, then add your hook line.</h2>
<form class="elicit">
  <div class="elicit-header">
    <svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.586 2a1.5 1.5 0 0 1 1.06.44l2.914 2.914a1.5 1.5 0 0 1 .44 1.06V16.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.492-1.347L4 16.5v-13A1.5 1.5 0 0 1 5.5 2zM5.5 3a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V7h-2.5A1.5 1.5 0 0 1 11 5.5V3zm7.04 10.304a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696m0-4a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696M12 5.5a.5.5 0 0 0 .5.5h2.293L12 3.207z"/></svg>
    <span>Template details</span>
  </div>
  <div class="elicit-body">
    <div class="elicit-group">
      <label class="elicit-question">Which template? (29)</label>
      <div class="elicit-pills" data-name="template" data-multi="false">
        <button type="button" class="elicit-pill" data-value="viral-talking-head (templates 1)">Bold captions, fast zooms</button>
        <button type="button" class="elicit-pill" data-value="claude-signature (templates 2)">Big wow effects reel</button>
        <button type="button" class="elicit-pill" data-value="clean-creator (templates 3)">Clean &amp; warm</button>
        <button type="button" class="elicit-pill" data-value="podcast-clip (templates 4)">Podcast clip</button>
        <button type="button" class="elicit-pill" data-value="tutorial-steps (templates 5)">Step-by-step tutorial</button>
        <button type="button" class="elicit-pill" data-value="myth-vs-fact (templates 6)">Myth vs fact</button>
        <button type="button" class="elicit-pill" data-value="storytime (templates 7)">Storytime, old film</button>
        <button type="button" class="elicit-pill" data-value="cinematic-vlog (templates 8)">Movie-look vlog</button>
        <button type="button" class="elicit-pill" data-value="designer-portfolio (templates 9)">Designer work showcase</button>
        <button type="button" class="elicit-pill" data-value="coach-authority (templates 10)">Results &amp; proof</button>
        <button type="button" class="elicit-pill" data-value="product-launch (templates 11)">Product launch</button>
        <button type="button" class="elicit-pill" data-value="listicle (templates 12)">Top 5 list</button>
        <button type="button" class="elicit-pill" data-value="hot-take (templates 13)">Hot take, VHS glitch</button>
        <button type="button" class="elicit-pill" data-value="minimal-aesthetic (templates 14)">Soft minimal</button>
        <button type="button" class="elicit-pill" data-value="hype-edit (templates 15)">Hype, fast &amp; loud</button>
        <button type="button" class="elicit-pill" data-value="retro-tape (templates 16)">Retro VHS tape</button>
        <button type="button" class="elicit-pill" data-value="newsroom (templates 17)">News front page</button>
        <button type="button" class="elicit-pill" data-value="comic-pop (templates 18)">Comic book</button>
        <button type="button" class="elicit-pill" data-value="luxury (templates 19)">Luxury gold</button>
        <button type="button" class="elicit-pill" data-value="day-in-the-life (templates 20)">Day in my life</button>
        <button type="button" class="elicit-pill" data-value="tech-explainer (templates 21)">Tech explainer</button>
        <button type="button" class="elicit-pill" data-value="magazine-talk (templates 22)">Calm magazine captions</button>
        <button type="button" class="elicit-pill" data-value="rise-behind (templates 23)">Rising words edit</button>
        <button type="button" class="elicit-pill" data-value="sticker-chat (templates 24)">Chat bubbles edit</button>
        <button type="button" class="elicit-pill" data-value="numbers-proof (templates 25)">Big numbers edit</button>
        <button type="button" class="elicit-pill" data-value="subtle-cover (templates 26)">Magazine word behind you edit</button>
        <button type="button" class="elicit-pill" data-value="subtle-outline (templates 27)">Outline words edit</button>
        <button type="button" class="elicit-pill" data-value="subtle-glass (templates 28)">Glass captions, minimal</button>
        <button type="button" class="elicit-pill" data-value="subtle-keyword (templates 29)">Big keyword edit</button>
      </div>
    </div>
    <div class="elicit-group">
      <label class="elicit-question">What should the hook say word for word?</label>
      <textarea class="elicit-textarea" data-name="hook" placeholder="Leave empty to use your first line"></textarea>
    </div>
    <div class="elicit-group">
      <label class="elicit-question">Anything to change in it?</label>
      <textarea class="elicit-textarea" data-name="notes" placeholder="My own captions, no music, slower cuts"></textarea>
    </div>
  </div>
  <div class="elicit-footer">
    <button type="button" class="elicit-skip">Skip</button>
    <button type="button" class="elicit-submit">Continue</button>
  </div>
</form>
```
