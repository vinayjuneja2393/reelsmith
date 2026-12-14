#!/usr/bin/env node
/* Reelsmith: your own asset folders, for the renderer and /reel.
   Same plain names and categories as the editor's Assets tab. Files stay where they are; only a list is saved.

   node assets-cli.js add "D:\Packs\Editing bundle"     index a folder (add several; run again after adding files)
   node assets-cli.js search light leak                 find assets by plain words
   node assets-cli.js list                              categories and counts
   node assets-cli.js remove "D:\Packs\Editing bundle"  forget a folder
   The list lives in ~/reelsmith/my-assets.json (or $REELSMITH_HOME). */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
require('./assets.js'); const A = globalThis.ReelAssets;
const HOME = process.env.REELSMITH_HOME || path.join(os.homedir(), 'reelsmith'), DB = path.join(HOME, 'my-assets.json');
const KIND = n => /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(n) ? 'image' : /\.(mp4|mov|webm|m4v|mkv|avi)$/i.test(n) ? 'video' : /\.(mp3|wav|m4a|aac|ogg|flac|aif|aiff)$/i.test(n) ? 'audio' : null;

const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch (e) { return { folders: [], items: [] }; } };
const save = d => { fs.mkdirSync(HOME, { recursive: true }); fs.writeFileSync(DB, JSON.stringify(d, null, 1)); };

function scan(root) {
  const out = []; let skipped = 0;
  (function walk(dir, rel) {
    let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of ents) {
      if (e.name.startsWith('.') || /^__macosx$/i.test(e.name)) continue;
      const full = path.join(dir, e.name), r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(full, r);
      else { const k = KIND(e.name); if (k) out.push({ kind: k, rel: r, path: full }); else skipped++; }
    }
  })(root, '');
  return { out, skipped };
}
function rebuild(d) {              // names unique across all folders
  const seen = {};
  for (const it of d.items.sort((a, b) => a.cat.localeCompare(b.cat) || a.base.localeCompare(b.base, undefined, { numeric: true }))) {
    const key = (it.cat + '|' + it.base).toLowerCase(); seen[key] = (seen[key] || 0) + 1; it.name = seen[key] > 1 ? `${it.base} ${seen[key]}` : it.base;
  }
  return d;
}
const words = s => s.toLowerCase().split(/\s+/).filter(Boolean);
function find(d, q) { const w = words(q); return d.items.filter(it => w.every(x => (it.name + ' ' + it.cat + ' ' + it.rel).toLowerCase().includes(x))); }
const how = it => { const s = A.defaults(it); return Object.entries(s).map(([k, v]) => `${k}:${v}`).join(' '); };

const [cmd, ...rest] = process.argv.slice(2), arg = rest.join(' ');
const d = load();
if (cmd === 'add') {
  const root = path.resolve(arg.replace(/^~(?=$|[\\/])/, os.homedir())); if (!fs.existsSync(root)) { console.error('Folder not found: ' + root); process.exit(1); }
  const { out, skipped } = scan(root);
  d.items = d.items.filter(it => it.folder !== root); d.folders = [...new Set([...d.folders.filter(f => f !== root), root])];
  for (const r of out) { const cat = A.categorize(r.kind, r.rel); d.items.push({ folder: root, rel: r.rel, path: r.path, kind: r.kind, cat, base: A.plainName(r.rel.split('/').pop(), cat) }); }
  save(rebuild(d));
  const by = {}; for (const it of d.items.filter(i => i.folder === root)) by[it.cat] = (by[it.cat] || 0) + 1;
  console.log(`${out.length} assets from ${root}${skipped ? ` (${skipped} other files skipped: project files, LUTs, archives…)` : ''}`);
  for (const [c, n] of Object.entries(by).sort()) console.log(`  ${c}: ${n}`);
} else if (cmd === 'remove') {
  const root = path.resolve(arg); d.items = d.items.filter(it => it.folder !== root); d.folders = d.folders.filter(f => f !== root); save(rebuild(d)); console.log('Removed ' + root);
} else if (cmd === 'search') {
  const hits = find(d, arg); if (!hits.length) { console.log('No match. Try fewer or other words, or run: node assets-cli.js list'); process.exit(0); }
  for (const it of hits.slice(0, 40)) console.log(`${it.name}  [${it.cat}, ${it.kind}]  ${how(it)}\n    ${it.path}`);
  if (hits.length > 40) console.log(`… ${hits.length - 40} more`);
} else if (cmd === 'list') {
  if (!d.items.length) { console.log('No asset folders yet. Add one: node assets-cli.js add "<folder>"'); process.exit(0); }
  console.log('Folders:\n' + d.folders.map(f => '  ' + f).join('\n')); const by = {};
  for (const it of d.items) by[it.cat] = (by[it.cat] || 0) + 1;
  console.log(`\n${d.items.length} assets:`); for (const [c, n] of Object.entries(by).sort()) console.log(`  ${c}: ${n}`);
} else {
  console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 10).map(l => l.replace(/^\/\*|\*\/$|^ {3}/g, '')).join('\n'));
}
