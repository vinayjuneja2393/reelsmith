# Your own assets

Use the user's own graphics, video overlays and sounds (light leaks, film burns, lens flares, dust, paper textures,
arrows, doodles, stickers, social buttons, whooshes, hits…). Files stay where they are; Reelsmith only keeps a list
with a plain name and a category for each file, so the user can ask in everyday words.

This works where the files are: Claude Code or an MCP app on the user's computer. In the Claude app (web chat) the
renderer runs in Claude's workspace, so only files attached to the message can be used: put their path in the
recipe's `assets` and use the asset id in `my-asset`.

## Add a folder (once per folder; again after adding files)

```
node ~/reelsmith/assets-cli.js add "D:\Packs\Editing bundle"
node ~/reelsmith/assets-cli.js list
node ~/reelsmith/assets-cli.js search film burn
```

`add` prints how many files went into each category. Project files, LUTs, archives and fonts are skipped.
MCP: the `my_assets` tool does the same (`action`: add, search, list, remove).

Search prints each match with its plain name, category, kind and the settings that suit it, e.g.
`Light leak 04  [Light leaks, video]  blend:screen fit:cover opacity:0.9`.

## In the recipe

```json
{"type": "my-asset", "start": 0.4, "end": 2.6,
 "params": {"asset": "Light leak 04", "blend": "screen", "fit": "cover", "opacity": 0.9}}
```

- `asset`: the plain name from `search` (or a file path). A wrong name prints the closest names.
- `blend`: `screen` brightens (light leaks, flares, film burns, dust, smoke, sparks, bokeh) · `multiply` darkens
  (paper, textures) · `normal` for files with transparency (arrows, stickers, buttons, titles) · `add`, `overlay`, `soft-light`.
- `fit`: `cover` fills the screen · `contain` shows the whole file · `place` puts it at `x`, `y` (0–1) with `size`
  (share of the width) and `pop: true` to pop in.
- `opacity` 0.05–1, `fade` seconds in and out (default 0.25), `loop: true` repeats a short clip for the whole time.
- Video clips play from their start; clips with transparency (ProRes 4444, WebM with alpha) keep it.
- Sounds from the user's folders work by plain name in `sfx`, like the built-in ones.

## Plain words → recipe

| The user says | Do |
|---|---|
| "light leak at the start" | search `light leak`, `my-asset` 0 → 2 s, screen, cover |
| "film burn on every cut" | search `film burn`, one `my-asset` per cut, centred on it (cut − 0.5 → cut + 0.5), screen |
| "lens flare when I say launch" | word anchor on "launch", search `flare`, screen |
| "old film look the whole video" | search `grain` or `dust`, `my-asset` 0 → end, screen, opacity 0.5, `loop: true` |
| "paper texture behind everything" | search `paper`, 0 → end, multiply, opacity 0.6 |
| "arrow pointing at me" | search `arrow`, place, x .3, y .35, size .35, pop |
| "subscribe button at the end" | search `subscribe`, place, y .78, size .6, pop, last 3 s |
| "my whoosh on every zoom" | search the sound, `sfx` entries by its name at each zoom |

Pick the best match by name; if several fit, use the first and say which one was used. Never invent an asset name:
use one that `search` printed.
