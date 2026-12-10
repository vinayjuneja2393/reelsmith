#!/usr/bin/env python3
"""Split the joined sound files (one per group) back into one MP3 per sound: sounds/<Group>/<Name>.mp3"""
import json, os, sys
d = sys.argv[1]; idx = json.load(open(os.path.join(d, 'pack.json'))); blobs = {}
for x in idx:
    if x['from'] not in blobs: blobs[x['from']] = open(os.path.join(d, x['from']), 'rb').read()
    out = os.path.join(d, x['file']); os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'wb').write(blobs[x['from']][x['offset']:x['offset'] + x['bytes']])
for b in blobs: os.remove(os.path.join(d, b))
os.remove(os.path.join(d, 'pack.json')); print(f'{len(idx)} sound effects ready')
