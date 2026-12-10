# Reelsmith

Reelsmith turns a talking-head video into a finished Instagram reel. You describe what you want in plain words, such as
"bold yellow captions, a poll at the end, whoosh on every zoom", and Claude writes a short recipe and renders the video
on your own computer: captions timed to each word, titles that sit behind you, camera moves, Instagram stickers,
transitions on cuts, sound effects, cut pauses and voice clean-up.

## What's inside

- **Skills**: `reel` (the main editor) and 12 menus that pick one kind of thing: `reel-captions`, `reel-templates`,
  `reel-titles`, `reel-scenes`, `reel-carousels`, `reel-camera`, `reel-text`, `reel-frames`, `reel-looks`,
  `reel-stickers`, `reel-transitions`, `reel-presets`. 251 effects, 78 caption styles, 72 stickers, 21 transitions,
  29 templates and 169 sound effects, each named for what it looks or sounds like.
- **MCP server** `reelsmith` (`mcp/server.js`, no dependencies) with the tools `setup`, `guide`, `search_effects`,
  `effect_settings`, `list_sounds`, `transcribe`, `render` and `job`, for apps that use MCP rather than skills.

## Use it

Send a video with `/reelsmith:reel` and say what you want, or send the command alone for a tap menu. Through MCP, ask
Claude to run `setup` once, then to transcribe, write the recipe, check stills and render.

## What it runs, installs and downloads

Everything runs on your computer. Your videos, transcripts and renders stay on your computer and are never uploaded.
Reelsmith sends no analytics and has no server of its own. The shared engine also contains two features of the web editor that reach the internet only when used: stock-photo search (api.openverse.org) and an AI voice (kokoro-js from cdn.jsdelivr.net, model from Hugging Face). The skills and the MCP server don't use either.

The first setup (`scripts/setup.sh` in the skill, or `mcp/setup.js` for the MCP server) does the following, once:

- Copies the engine into `~/reelsmith` (or `$REELSMITH_HOME`) and unpacks the bundled sound effects there.
- Installs the Python packages `faster-whisper` (speech to text), `pillow`, `numpy`, `playwright` and, optionally,
  `mediapipe` from PyPI with `pip`.
- If no Chrome is installed, installs Playwright's Chromium for headless rendering.
- Downloads `@mediapipe/selfie_segmentation` and `@mediapipe/tasks-vision` from the npm registry (`npm pack`), the
  `selfie_multiclass_256x256` model from storage.googleapis.com, and the RNNoise voice model from
  raw.githubusercontent.com (richardpl/arnndn-models).
- The first transcription downloads a Whisper speech model from Hugging Face.

Rendering runs headless Chrome and ffmpeg on your computer. You need Node.js 18+, Python 3.9+ and ffmpeg.

## Licence

MIT, see `LICENSE`. Bundled parts keep their own licences: subtle caption styles (MIT, `skills/reel/engine/vendor/subtle/LICENSE.txt`),
fonts (SIL Open Font License). Sound effects come from a free sound pack shared as free for commercial use.

Made by Vinay Juneja: https://github.com/vinayjuneja2393/reelsmith
