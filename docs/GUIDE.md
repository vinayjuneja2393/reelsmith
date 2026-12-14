# Reelsmith: install and use guide

Reelsmith turns a talking-head video into a finished Instagram reel. You say what you want in plain words, like "bold yellow captions, a poll at the end, whoosh on every zoom", and your AI edits it: captions on every word, titles behind you, stickers, transitions, sound effects, cut pauses and voice clean-up.

It has 251 effects, 78 caption styles, 72 Instagram stickers, 21 transitions, 29 templates and 169 sound effects. In Claude Code, coding agents and MCP apps it runs on your own computer, and your videos never leave it. In the Claude app it runs in Claude's own workspace, so you need nothing installed.

- **Code and install commands:** [github.com/vinayjuneja2393/reelsmith](https://github.com/vinayjuneja2393/reelsmith)
- **Try it in the browser first, no install:** [Reelsmith web editor](https://claude.ai/artifact/1bUMtTRrgNx4fKiiT8s4Zh)

## Pick your way

Use the row for the app you already have. Each needs one install, then you just talk to it.

| You use | Install with | You get | Setup time |
| --- | --- | --- | --- |
| Claude Code (terminal) | Two `/plugin` commands | `/reelsmith:reel` and 12 menu commands, plus the MCP tools | 1 minute + first setup |
| Claude app (web or desktop) | Upload one skill file | Send a video in chat and ask | 1 minute + first setup |
| Cursor, Codex, Gemini CLI, Copilot, Windsurf | `npx skills add` | The same skills in your coding agent | 1 minute + first setup |
| Claude Desktop, Cursor or any MCP app | Paste a few lines into the MCP config | 8 tools: setup, guide, search, sounds, transcribe, render, job | 2 minutes + first setup |

The first setup takes 1 to 3 minutes, once. It installs the speech and cut-out models on your computer.

## Before you start

The Claude app needs nothing installed. Every other way needs three free tools on your computer: **Node.js 18 or newer**, **Python 3.9 or newer** and **ffmpeg**. Reelsmith installs the rest by itself.

**Windows** (in PowerShell):

```
winget install OpenJS.NodeJS.LTS
winget install Python.Python.3.12
winget install Gyan.FFmpeg
```

**Mac** (with [Homebrew](https://brew.sh)):

```
brew install node python ffmpeg
```

**Linux** (Ubuntu or Debian):

```
sudo apt install nodejs npm python3 python3-pip ffmpeg
```

Close and reopen your terminal afterwards, then check all three answer with a version number:

```
node --version
python --version
ffmpeg -version
```

On Mac and Linux the Python check is `python3 --version`. You also need a few hundred MB of free disk space for the speech and cut-out models.

## Install

### Claude Code

Slash commands work inside Claude Code, not in PowerShell or Terminal on their own. First install Claude Code (it needs a paid Claude plan): in PowerShell run `irm https://claude.ai/install.ps1 | iex`, on Mac or Linux `curl -fsSL https://claude.ai/install.sh | bash`. Open a new terminal, type `claude` and sign in. Then, inside Claude Code, run these two commands:

```
/plugin marketplace add vinayjuneja2393/reelsmith
/plugin install reelsmith@reelsmith
```

Then run `/reload-plugins` or start a new session. Type `/reelsmith:` to see all 13 commands.

Prefer plain `/reel`? Install the skills directly instead. In PowerShell or Terminal run `npx skills add vinayjuneja2393/reelsmith -g -a claude-code --skill "*" -y`, then start `claude` and type `/reel`.

### Claude app (web or desktop)

1. Download [reel.skill](https://github.com/vinayjuneja2393/reelsmith/raw/download/reel.skill).
2. In Claude, open **Customize → Skills**, click **+**, then **Upload a skill**, and pick the file.
3. Make sure code execution is turned on in your settings: the skill runs code to render the video.

### Cursor, Codex, Gemini CLI, Copilot and other coding agents

In your terminal:

```
npx skills add vinayjuneja2393/reelsmith
```

It asks which agents to add it to. Add `-g` to install for every project instead of just the current folder.

### MCP: Claude Desktop, Cursor and other MCP apps

Open your app's MCP config. In Claude Desktop that is **Settings → Developer → Edit Config**; in Cursor it is `~/.cursor/mcp.json`. Add Reelsmith inside `mcpServers`:

```json
{
  "mcpServers": {
    "reelsmith": {
      "command": "npx",
      "args": ["-y", "github:vinayjuneja2393/reelsmith"]
    }
  }
}
```

On Windows, if the app can't start it, use `"command": "cmd"` with `"args": ["/c", "npx", "-y", "github:vinayjuneja2393/reelsmith"]` instead.

Save, then quit and reopen the app. Reelsmith appears in its tools list.

In Claude Code you can add the MCP server with one command instead: `claude mcp add reelsmith -- npx -y github:vinayjuneja2393/reelsmith`. The Claude Code plugin above already includes it.

## Your first reel

A 30-second reel takes about 5 to 10 minutes the first time, most of it one-off setup.

1. **Film it.** A talking-head video, vertical (9:16) works best. Clear voice, face in the upper half of the frame.
2. **Hand it over.** In Claude Code, run `/reelsmith:reel` and give the file's path. In the Claude app, attach the video to your message. In an MCP app, give the path: `edit ~/Videos/take1.mp4 into a reel`.
3. **Say what you want**, or send the command alone to get a tap menu of choices.
4. **First setup runs once** (1 to 3 minutes). After that it starts in seconds.
5. **It transcribes your words** so captions and effects land on the exact word.
6. **You get preview stills** first, a few frames as one picture. Say what to change: "move the title up", "captions smaller".
7. **The full render** takes about 3 to 6 minutes per 30 seconds of video at 1080p (4K takes about four times as long).
8. **You get the MP4** plus a `.recipe.json` file. Open the recipe in the [web editor](https://claude.ai/artifact/1bUMtTRrgNx4fKiiT8s4Zh) to tweak anything by hand.

Want changes after? Just ask: "swap the captions for the karaoke style" re-renders with the same transcript.

## What to say

Describe what you want to see, the way you'd tell a friend. Every style is named for what it looks like, so there are no codes to learn.

| You say | You get |
| --- | --- |
| "bold yellow captions, sometimes behind my face" | Big yellow word-by-word captions, some tucked behind you |
| "3 captions stack, main word purple, on the left" | A tilted pile of three words, the key one in purple |
| "use the Hype, fast & loud template" | A full edit: captions, hook, zooms, transitions and outro |
| "giant word behind me on 'three days'" | That phrase, huge, behind your head when you say it |
| "quick zoom-ins on the important words" | Punch-in zooms on stressed words |
| "a poll at the end: Framer or Webflow?" | An Instagram poll sticker with exactly that text |
| "cut the pauses and remove ums" | Tighter pacing, filler words gone |
| "clean up my voice" | Background noise removed, voice levelled |
| "whoosh on every zoom, camera click on the freeze" | Sound effects placed on those moments |
| "4:5 for the feed, 4K" | The format and quality you asked for |

Text you give goes on screen exactly as you typed it. Reelsmith never invents numbers or claims for you.

### Menus

Not sure what to pick? Send a menu command alone and tap your choices. In Claude Code each starts with `/reelsmith:`; in the Claude app and coding agents, ask by name, for example "show me the reel-captions menu".

| Command | Choose from |
| --- | --- |
| `reel` | Everything at once: look, captions, add-ons, sound effects, edit, pace, format |
| `reel-templates` | 29 complete edits |
| `reel-captions` | 78 caption styles |
| `reel-titles` | 43 title presets |
| `reel-scenes` | 17 scene layouts |
| `reel-carousels` | 11 photo carousels and visual effects |
| `reel-camera` | 22 camera moves |
| `reel-text` | 15 text graphics |
| `reel-frames` | 28 frames and overlays |
| `reel-looks` | 7 film looks |
| `reel-stickers` | 72 Instagram stickers |
| `reel-transitions` | 21 transitions |
| `reel-presets` | All 143 presets and effects in one menu |

### Sound effects

Reelsmith has 169 sound effects: whooshes, hits and booms, camera shutters, clicks, pops, dings, glitches, typing, cash register, risers and more. Say "add sound effects" and every effect gets a fitting sound: whoosh on zooms and cuts, shutter on freeze frames, pop on stickers, ticks then a ding on counting numbers. Or place them yourself: "boom when I say money". Say "louder sounds" or "no sounds" to change them.

## Use your own asset packs

Got light leaks, film burns, overlays, stickers or sound packs you own? Reelsmith can use them without uploading anything. Each file gets a plain name and a category, so you search in everyday words: "light leak", "film burn", "paper texture", "arrow", "whoosh".

- **Web editor:** open the **Assets** tab, click **Choose folder** and pick the folder with your packs. Any size works. Chrome and Edge remember the folder; tap a file to add it at the playhead.
- **Claude Code or MCP:** add the folder once, then just ask ("film burn on every cut", "my whoosh on every zoom"):

```
node ~/reelsmith/assets-cli.js add "D:\Packs\Editing bundle"
```

Run it again after you add new files. Project files, LUTs and archives are skipped. ProRes `.mov` files work in renders but don't play in the browser editor; convert them to MP4 or WebM for the editor.

Only use packs you have the rights to. Reelsmith never copies or shares them.

## If something goes wrong

| You see | Fix |
| --- | --- |
| "'ffmpeg' is not installed" | Install ffmpeg (Before you start), then close and reopen your terminal or app |
| "Python 3.9+ is not installed" | Install Python. On Windows, tick **Add python.exe to PATH** in the installer |
| "could not install: faster_whisper" | Use Python 3.12. The very newest Python sometimes lacks these packages for a while |
| Reelsmith doesn't appear in Claude Desktop or Cursor | Quit and reopen the app. On Windows, use the `cmd` version of the config |
| "isn't in the transcript" | Quote the words exactly as you said them in the video |
| Rendering feels slow | Ask for 1080p instead of 4K, or ask it to trim to the part you need first |
| Anything else | Run setup again: ask "run Reelsmith setup again". It's safe and refreshes everything |

Still stuck? Open an issue on [GitHub](https://github.com/vinayjuneja2393/reelsmith/issues) with the message you saw.

## Privacy

In Claude Code, coding agents and MCP apps, your videos, transcripts and renders stay on your computer. Reelsmith has no server, no account and no analytics. Its first setup downloads open-source models and packages (speech to text, person cut-out, voice clean-up) from PyPI, npm, Google and GitHub, and the first transcription downloads the speech model from Hugging Face. After that it works offline. In the Claude app, the video goes to Claude like any other file you attach.

Made by [Vinay Juneja](https://x.com/vinayjunejaa). Free and open source under the MIT licence.
