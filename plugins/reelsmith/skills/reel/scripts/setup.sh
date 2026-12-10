#!/usr/bin/env bash
# Reelsmith setup: installs the renderer into ~/reelsmith (or $REELSMITH_HOME) and checks it works.
# Safe to run again: it refreshes the engine from this skill and skips downloads that are already there.
# Takes 1-3 minutes the first time in a session (Python packages, cut-out models), seconds after that.
set -uo pipefail
SKILL="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RS="${REELSMITH_HOME:-$HOME/reelsmith}"
say() { printf '%s\n' "$*"; }
fail() { say "SETUP FAILED: $*"; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

say "Reelsmith setup -> $RS"
mkdir -p "$RS" || fail "cannot create $RS"
cp -R "$SKILL/engine/." "$RS/" || fail "could not copy the engine"
mkdir -p "$RS/references" && cp -R "$SKILL/references/." "$RS/references/" 2>/dev/null
# sound effects: shipped as one joined file per group, split back into one MP3 per sound in $RS/sounds
if [ -f "$RS/sounds/pack.json" ]; then find "$RS/sounds" -mindepth 1 -type d -exec rm -rf {} + ; python3 "$SKILL/scripts/split_sounds.py" "$RS/sounds" || fail "could not unpack the sound effects"; fi
# sound effects: shipped as one joined file per group, split back into one MP3 per sound in $RS/sounds
if [ -f "$RS/sounds/pack.json" ]; then find "$RS/sounds" -mindepth 1 -type d -exec rm -rf {} + ; python3 "$SKILL/scripts/split_sounds.py" "$RS/sounds" || fail "could not unpack the sound effects"; fi

# ---- tools
for t in node npm ffmpeg ffprobe python3 curl tar; do have "$t" || fail "'$t' is not installed"; done

# ---- python packages (only the missing ones; the native cut-out is optional)
missing() { python3 -c 'import importlib.util as u, sys; print(" ".join(p for p in sys.argv[1:] if u.find_spec(p) is None))' "$@"; }
REQ=$(missing faster_whisper PIL numpy playwright)
if [ -n "$REQ" ]; then
  PKGS=$(echo "$REQ" | sed 's/faster_whisper/faster-whisper/; s/PIL/pillow/')
  say "installing Python packages: $PKGS"
  python3 -m pip install -q --break-system-packages $PKGS > "$TMP/pip.log" 2>&1 || tail -5 "$TMP/pip.log"
  REQ=$(missing faster_whisper PIL numpy playwright); [ -z "$REQ" ] || fail "could not install: $REQ"
fi
if [ -n "$(missing mediapipe)" ]; then
  say "installing mediapipe (native HD person cut-out)"
  python3 -m pip install -q --break-system-packages mediapipe > "$TMP/pip2.log" 2>&1 || say "note: mediapipe didn't install - the person cut-out will run in the browser (slower)"
fi

# ---- a browser for headless rendering
if ! (have google-chrome || have google-chrome-stable || have chromium || have chromium-browser); then
  say "no Chrome found - installing Playwright's Chromium"
  python3 -m playwright install chromium > /dev/null 2>&1 || python3 -m playwright install --with-deps chromium > /dev/null 2>&1 || fail "could not install a browser"
fi

# ---- the person cut-out (MediaPipe, Apache-2.0) and the voice-cleanup model, downloaded once
npm_get() { (cd "$TMP" && rm -rf package ./*.tgz && npm pack "$1" --silent > /dev/null 2>&1 && tar xzf ./*.tgz) || return 1; }
if [ ! -s "$RS/vendor/seg/selfie_segmentation_solution_simd_wasm_bin.wasm" ]; then
  say "fetching the basic cut-out (@mediapipe/selfie_segmentation)"
  npm_get @mediapipe/selfie_segmentation@0.1.1675465747 || fail "npm could not fetch @mediapipe/selfie_segmentation"
  mkdir -p "$RS/vendor/seg"; P="$TMP/package"
  cp "$P"/selfie_segmentation.js "$P"/*wasm_bin.js "$P"/*.wasm "$RS/vendor/seg/"
  cp "$P/selfie_segmentation.binarypb" "$RS/vendor/seg/graph.png"; cp "$P/selfie_segmentation.tflite" "$RS/vendor/seg/model.png"; : > "$RS/vendor/seg/simd-data.txt"
fi
if [ ! -s "$RS/vendor/seg2/wasm/vision_wasm_internal.wasm" ]; then
  say "fetching the HD cut-out runtime (@mediapipe/tasks-vision 0.10.21)"
  npm_get @mediapipe/tasks-vision@0.10.21 || fail "npm could not fetch @mediapipe/tasks-vision"
  mkdir -p "$RS/vendor/seg2/wasm"; cp "$TMP/package/vision_bundle.mjs" "$RS/vendor/seg2/"; cp "$TMP/package/wasm/vision_wasm_internal."* "$RS/vendor/seg2/wasm/"
fi
if [ "$(stat -c %s "$RS/vendor/seg2/multiclass.png" 2>/dev/null || echo 0)" -lt 1000000 ]; then
  say "fetching the HD cut-out model (selfie_multiclass_256x256)"
  curl -fsSL -o "$RS/vendor/seg2/multiclass.png" https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite \
    || { rm -f "$RS/vendor/seg2/multiclass.png"; say "note: couldn't download the HD model - renders will use the basic cut-out"; }
fi
if [ ! -s "$RS/rnnoise-std.rnnn.txt" ]; then
  curl -fsSL -o "$RS/rnnoise-std.rnnn.txt" https://raw.githubusercontent.com/richardpl/arnndn-models/master/std.rnnn \
    || { rm -f "$RS/rnnoise-std.rnnn.txt"; say "note: Studio Sound (--studio) unavailable: couldn't download its model"; }
fi

# ---- catalog + a one-frame smoke test (engine, fonts, cut-out, encoder)
node "$RS/catalog.js" --json "$RS/catalog.json" --md "$RS/references" || fail "the engine did not load in Node"
S="$TMP/smoke"; mkdir -p "$S"
ffmpeg -v error -y -f lavfi -i "testsrc2=s=540x960:d=1.5:r=30" -f lavfi -i "sine=f=220:d=1.5" -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac "$S/t.mp4" || fail "ffmpeg cannot encode"
echo '[{"w":"Hello","s":0.1,"e":0.6},{"w":"there","s":0.6,"e":1.1}]' > "$S/w.json"
echo '{"fx":[{"type":"caption-studio","start":0,"end":"end","params":{"style":"magazine"}},{"type":"behind-me","start":0,"end":1.4,"params":{"text":"OK"}},{"type":"st-poll","start":0,"end":1.4}]}' > "$S/r.json"
python3 "$RS/render.py" --video "$S/t.mp4" --words "$S/w.json" --recipe "$S/r.json" --stills 0.9 --out "$S/smoke.jpg" > "$S/log.txt" 2>&1 || { tail -15 "$S/log.txt"; fail "test render failed"; }
grep -q "native cut-out unavailable" "$S/log.txt" && say "note: person cut-out runs in the browser (mediapipe missing) - renders are slower"
date -u +"%Y-%m-%d %H:%M" > "$RS/READY"
say "READY  ($(python3 -c "import json;c=json.load(open('$RS/catalog.json'));print(f\"{len(c['fx'])} effects, {len(c['templates'])} templates\")"))"
say "Renderer: python3 $RS/render.py --help"
