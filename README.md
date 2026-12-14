# Reelsmith

[![test](https://github.com/vinayjuneja2393/reelsmith/actions/workflows/test.yml/badge.svg)](https://github.com/vinayjuneja2393/reelsmith/actions/workflows/test.yml)

**Talking-head video in, finished Instagram reel out.** Tell your AI what you want in plain words and Reelsmith edits it:
captions, effects, stickers, transitions, sound effects, cut pauses, clean voice. Rendered on your own computer.

> "bold yellow captions, words behind me sometimes, a poll at the end, whoosh on every zoom, 4K"

- **251 effects**: titles behind you, camera moves, glitch, freeze frames, magazine covers, phone mockups…
- **78 caption styles**: karaoke, stacked words, words behind you, magazine, neon…
- **72 Instagram stickers**: poll, quiz, question box, countdown, DM-me keyword…
- **21 transitions**, **29 templates**, **169 sound effects**, HD person cut-out (text goes behind you)
- Everything is named for what it looks like: "3 captions stack, main word purple, on the left"
- **Use your own asset packs** in /reel and MCP: add a folder of light leaks, film burns, overlays, stickers and sounds you own, any size. Every file gets a plain name you can search ("light leak", "film burn", "arrow", "whoosh"). Nothing is uploaded.

Web editor: **[open Reelsmith](https://claude.ai/artifact/1bUMtTRrgNx4fKiiT8s4Zh)** (no install)

**New here? Read the [install and use guide](docs/GUIDE.md)**: what to install, every install option, your first reel and fixes.

---

## Install

### Claude Code: `/reel` commands

Type these inside Claude Code (run `claude` first), not in PowerShell or Terminal.

```
/plugin marketplace add vinayjuneja2393/reelsmith
/plugin install reelsmith@reelsmith
```

Then send a video with `/reelsmith:reel`, or open a menu: `/reelsmith:reel-captions`, `/reelsmith:reel-templates`,
`/reelsmith:reel-stickers`, `/reelsmith:reel-transitions`, `/reelsmith:reel-titles` …

Want plain `/reel` instead? In your terminal: `npx skills add vinayjuneja2393/reelsmith -g -a claude-code --skill "*" -y`

### Any coding agent: Claude Code, Cursor, Codex, Gemini CLI, Copilot…

```
npx skills add vinayjuneja2393/reelsmith
```

### MCP server: Claude Desktop, Cursor, Windsurf, any MCP app

Add this to your MCP config (Claude Desktop: Settings → Developer → Edit Config):

```json
{
  "mcpServers": {
    "reelsmith": { "command": "npx", "args": ["-y", "github:vinayjuneja2393/reelsmith"] }
  }
}
```

Claude Code: `claude mcp add reelsmith -- npx -y github:vinayjuneja2393/reelsmith`

Then ask: *"Set up Reelsmith, then edit ~/Videos/take1.mp4 into a reel with bold captions and sound effects."*

Tools: `setup` · `guide` · `search_effects` · `effect_settings` · `list_sounds` · `my_assets` · `transcribe` · `render` · `job`

### Claude app (web / desktop): as a skill

**[Download reel.skill](https://github.com/vinayjuneja2393/reelsmith/raw/download/reel.skill)**, then in Claude: **Customize → Skills → + → Upload a skill**.

---

## Needs

- **Node.js 18+**, **Python 3.9+**, **ffmpeg** (`winget install Gyan.FFmpeg` · `brew install ffmpeg` · `sudo apt install ffmpeg`)
- A few hundred MB of disk for the speech and cut-out models. First setup takes 1-3 minutes; everything after runs offline.
- Your videos never leave your computer.

## How it works

1. **Transcribe**: word-level timings (faster-whisper), so captions and effects land on the exact word.
2. **Recipe**: your words become a small JSON recipe (effects, times, text). Open it in the web editor to tweak by hand.
3. **Render**: the same engine as the web editor runs headless (Chrome + ffmpeg), so what you see in the editor is what you get.

```
plugins/reelsmith/
  skills/reel/            main skill: engine, renderer, references, menus, sound effects
  skills/reel-*/          one-category menus (captions, titles, stickers, transitions…)
  mcp/server.js           MCP server (no dependencies)
  mcp/setup.js            installer for Windows, macOS, Linux
```

## Credits

- Person cut-out: [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache-2.0)
- Speech to text: [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (MIT)
- Subtle caption styles: MIT, see `skills/reel/engine/vendor/subtle/LICENSE.txt`
- Fonts: SIL Open Font License
- Sound effects: from a free sound pack shared as free for commercial use

Built by [Vinay Juneja](https://x.com/vinayjunejaa). MIT licence.
