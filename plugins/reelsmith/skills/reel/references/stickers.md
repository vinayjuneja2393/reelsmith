# Stickers — 72 Instagram Reels and Stories stickers (fx type "st-…")
Fill the text fields with the creator's exact words. Position: `x`,`y` (0–1, centre of the sticker), `w` size, `rot`; animation: `anim` in, `out`, `idle` loop; `skin` light/dark where offered.
Keep stickers clear of the face and of the captions (captions usually sit around y 0.7–0.8).
Recipe example: {"type":"st-poll","word":"which one","dur":3.5,"params":{"q":"Framer or Webflow?","a":"Framer","b":"Webflow","y":0.3}}

## Interactive (15) — gallery: stickers-interactive.jpg

1. **Question box** `st-question` (was Q&A box)
   text → title (Prompt, e.g. "Ask me anything"), hint (Hint, e.g. "Type something…")
2. **Reply to a comment** `st-reply` (was Comment reply)
   text → text (Comment, e.g. "does this come with templates?"), name (Name, e.g. "username"), note (Note, e.g. "Replying to username") · skin: light|dark|glass
3. **Poll** `st-poll`
   text → q (Question, e.g. "Which would help you more?"), a (Option A, e.g. "Templates"), b (Option B, e.g. "Coaching") · skin: light|dark|glass
4. **Quiz** `st-quiz`
   text → q (Question, e.g. "What kills most websites?"), a (Answer A, e.g. "Slow pages"), b (Answer B, e.g. "No clear offer"), c (Answer C, e.g. "Bad fonts"), right (Correct (A/B/C), e.g. "B")
5. **Emoji slider** `st-slider`
   text → q (Question, e.g. "How stuck are you on this?"), emoji (Emoji, e.g. "🔥"), val (Value 0-100, e.g. "62") · skin: light|dark|glass
6. **Countdown** `st-countdown`
   text → title (Title, e.g. "Doors open"), clock (Clock, e.g. "02 : 14 : 37"), when (When, e.g. "Tuesday · 9 AM")
7. **Link sticker** `st-link`
   text → label (Label, e.g. "Get the guide")
8. **DM me keyword** `st-dm` (was DM keyword)
   text → lead (Lead-in, e.g. "DM me"), keyword (Keyword, e.g. "STORIES")
9. **@ Mention** `st-mention`
   text → handle (Handle, e.g. "@vinayjunejaa")
10. **# Hashtag** `st-hashtag`
   text → tag (Tag, e.g. "#buildinpublic")
11. **Location** `st-location`
   text → place (Place, e.g. "New Delhi, India")
12. **Clock time** `st-time` (was Time)
   text → time (Time, e.g. "9:41"), ampm (AM / PM, e.g. "AM")
13. **Add Yours** `st-addyours`
   text → prompt (Prompt, e.g. "Show your desk setup"), count (People, e.g. "1.2K") · skin: light|dark|glass
14. **Song playing** `st-music` (was Music)
   text → song (Song, e.g. "Midnight Drive"), artist (Artist, e.g. "Lo-fi Studio") · skin: light|dark|glass
15. **Emoji** `st-emoji`
   text → emoji (Emoji, e.g. "🔥")

## Reels (17) — gallery: stickers-reels.jpg

1. **Answer to a question** `st-qa-answer` (was Q&A answer) — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → q (Question, e.g. "How do I get my first client?"), name (Asked by, e.g. "@username"), label (Label, e.g. "YOU ASKED") · skin: light|dark|glass
2. **Ask me anything pill** `st-ask-pill` (was Ask me pill) — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "Ask me anything")
3. **Poll results** `st-poll-result` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → q (Question, e.g. "Do you post every day?"), a (Option A, e.g. "Yes"), b (Option B, e.g. "Not yet"), pa (Option A %, e.g. "38") · skin: light|dark|glass
4. **Poll with 4 options** `st-poll4` (was Poll · 4 options) — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → q (Question, e.g. "What should I cover next?"), a (Option 1, e.g. "Pricing"), b (Option 2, e.g. "Finding clients"), c (Option 3, e.g. "My tools"), d (Option 4, e.g. "Portfolio tips") · skin: light|dark|glass
5. **Yes or no poll** `st-yesno` (was Yes / No) — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → q (Question, e.g. "Would you try this?"), yes (Yes, e.g. "YES"), no (No, e.g. "NO") · skin: light|dark|glass
6. **Emoji reactions row** `st-reactions` (was Quick reactions) — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → emojis (Emojis, e.g. "😍 😂 🔥 👏 😮 😢") · skin: light|dark|glass
7. **Follow card** `st-follow` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → name (Name, e.g. "Vinay Juneja"), handle (Handle, e.g. "@vinayjunejaa"), btn (Button, e.g. "Follow") · skin: light|dark|glass
8. **Like heart** `st-like` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → count (Count, e.g. "12.4K")
9. **Pinned comment** `st-pinned` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → name (Name, e.g. "vinayjunejaa"), text (Comment, e.g. "Comment “SITE” and I’ll send you…"), note (Label, e.g. "Pinned by creator") · skin: light|dark|glass
10. **View count** `st-views` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → value (Views, e.g. "1.2M"), label (Label, e.g. "views")
11. **Save this** `st-save` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "Save this for later")
12. **Send to a friend** `st-share` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "Send this to a friend who needs it") · skin: light|dark|glass
13. **Part 1 of 3** `st-part` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → label (Label, e.g. "PART"), n (Number, e.g. "1"), of (Of, e.g. "3")
14. **Collab tag** `st-collab` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → a (You, e.g. "Vinay"), b (With, e.g. "@partner")
15. **Watch till the end** `st-watch` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "Watch till the end")
16. **Product tag** `st-product` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → name (Product, e.g. "Website audit"), price (Price, e.g. "₹2,999")
17. **Reminder** `st-remind` — Reels sticker — drag it anywhere, edit its text, colour and animation.
   text → title (Title, e.g. "Live Q&A"), when (When, e.g. "Sun · 7 PM"), btn (Button, e.g. "Remind me") · skin: light|dark|glass

## Story UI (12) — gallery: stickers-story-ui.jpg

1. **Story bars at top** `st-storybar` (was Story top bar) — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → name (Name, e.g. "vinayjunejaa"), ago (Time, e.g. "2h"), n (Slides, e.g. "4"), cur (Current slide, e.g. "2")
2. **Story profile ring** `st-ring` (was Story ring) — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → name (Name, e.g. "your story")
3. **Highlight circle** `st-highlight` — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → emoji (Icon, e.g. "💼"), label (Label, e.g. "Work")
4. **Note bubble** `st-note` — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Note, e.g. "shipping a new site today ✨"), name (Name, e.g. "Vinay")
5. **Typing dots** `st-typing` — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   
6. **Voice note** `st-voice` — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → len (Length, e.g. "0:12")
7. **Send message bar** `st-replybar` — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Placeholder, e.g. "Send message")
8. **Close friends badge** `st-closefriends` (was Close Friends) — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "Close Friends")
9. **Profile card** `st-profile` — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → name (Name, e.g. "Vinay Juneja"), bio (Bio, e.g. "Websites for coaches & creators"), posts (Posts, e.g. "214"), followers (Followers, e.g. "18.2K"), following (Following, e.g. "312") · skin: light|dark|glass
10. **Weather** `st-weather` — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → temp (Temperature, e.g. "28°"), emoji (Icon, e.g. "☀️"), place (Place, e.g. "Delhi")
11. **Your turn (tag friends)** `st-nominate` (was Your turn) — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → title (Title, e.g. "Your turn"), text (Prompt, e.g. "Share your workspace and tag 3 fr…") · skin: light|dark|glass
12. **New post alert** `st-newpost` (was New post) — Story UI sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "NEW POST"), sub (Sub, e.g. "tap to see")

## Graphics (11) — gallery: stickers-graphics.jpg

1. **Arrow** `st-arrow` — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   dir: right|left|up|down|curve-right|curve-left
2. **Hand-drawn circle** `st-circle` (was Circle doodle) — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   
3. **Hand-drawn underline** `st-scribble` (was Scribble underline) — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   
4. **Shape** `st-shape` — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   shape: circle|square|heart|star|blob|triangle
5. **Starburst badge** `st-burst` (was Burst badge) — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "NEW!")
6. **Live badge** `st-badge` — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "LIVE")
7. **Label** `st-label` — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "TIP #1")
8. **Price tag** `st-price` — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   text → price (Price, e.g. "₹4,999"), was (Was, e.g. "₹9,999")
9. **Button with text** `st-button` (was CTA button) — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "Book a call")
10. **Tap here** `st-tap` — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "TAP")
11. **Swipe up** `st-swipe` — Graphics sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "See more")

## Cards (17) — gallery: stickers-cards.jpg

1. **Notification card** `st-notification` (was Notification) — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → app (App, e.g. "STRIPE"), title (Title, e.g. "Payment received"), msg (Message, e.g. "₹24,000 from a new client"), ago (Time, e.g. "now") · skin: light|dark|glass
2. **Tweet card** `st-tweet` (was Post card) — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → name (Name, e.g. "Vinay Juneja"), handle (Handle, e.g. "@vinayjunejaa"), text (Post, e.g. "Your website is your best salespe…"), likes (Likes, e.g. "2.4K") · skin: light|dark|glass
3. **Chat bubbles** `st-imessage` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → lines (Messages (one per line, > for yours), e.g. "how much for a website? > starts…")
4. **Quote** `st-quote` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Quote, e.g. "The best time to fix your website…"), by (Author, e.g. "— a client") · skin: light|dark|glass
5. **Checklist** `st-checklist` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → items (Items (one per line, x = done), e.g. "x Clear offer x Fast pages Proof…") · skin: light|dark|glass
6. **Progress bar** `st-progress` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → label (Label, e.g. "Launch progress"), pct (Percent, e.g. "72") · skin: light|dark|glass
7. **Step counter** `st-steps` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → n (Step, e.g. "2"), of (Of, e.g. "5"), label (Label, e.g. "STEP")
8. **Sticky note** `st-sticky` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Note, e.g. "don't forget: ship it friday")
9. **Speech bubble** `st-speech` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → text (Text, e.g. "wait, what?!")
10. **Calendar date** `st-date` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → month (Month, e.g. "DEC"), day (Day, e.g. "12"), note (Note, e.g. "Launch")
11. **Big stat number** `st-stat` (was Stat) — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → value (Value, e.g. "+312%"), label (Label, e.g. "more booked calls") · skin: light|dark|glass
12. **Before / After** `st-beforeafter` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → a (Left, e.g. "BEFORE"), b (Right, e.g. "AFTER")
13. **Timer** `st-timer` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → secs (Seconds, e.g. "30")
14. **Star rating** `st-rating` (was Rating) — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → stars (Stars (0-5), e.g. "5"), label (Label, e.g. "“Best website we ever had”") · skin: light|dark|glass
15. **Photo frame** `st-frame` — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → caption (Caption, e.g. "day 1 vs day 100")
16. **Pro tip card** `st-tip` (was Pro tip) — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → label (Label, e.g. "PRO TIP"), text (Tip, e.g. "Put your offer in the first line…") · skin: light|dark|glass
17. **Myth vs fact card** `st-mythfact` (was Myth vs Fact) — Cards sticker — drag it anywhere, edit its text, colour and animation.
   text → myth (Myth, e.g. "You need 10K followers to get cli…"), fact (Fact, e.g. "You need a clear offer and a way…")
