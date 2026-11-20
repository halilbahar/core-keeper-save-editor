#!/usr/bin/env python3
"""Cuts the placeholder sprites for empty pouch slots out of the game's slot silhouette sheet.

1. The pouch slot itself:

src/assets/equipment-placeholder/7.png is the `backgroundIcon` of the Pouch1..4 InventorySlotUI in
Resources/Global Objects (Main Manager).prefab: sprite guid 6e7b690dd2d03ac4491f399d442ce786, a 16x16 tile at x=64, y=0 of
Texture2D/equipment_slot_silhouettes.png (144x32; Unity's y counts from the bottom, so the PIL box starts at y=16).
The sheet shades the silhouettes with semi-transparent black; the existing placeholders (0-6) are one flat colour,
so the tile is flattened to the same colour (opaque where the sheet is at least 70% opaque).
2. The contents: an empty slot of a filtered pouch shows the sprite of the pouch's first accepted tag
(UIManager.categoryTagSprites, table in the same prefab, see InventorySlotUI.cs ~l.566) as src/assets/pouch-hint/<tag>.png.
Their background colour is in pouch-data.json (pouches.py).

3. The pet slot: 8.png, the `backgroundIcon` of the PetSlot InventorySlotUI (sprite guid 23a87613500ea2044bb19572fc209159),
the tile at x=48, y=0 of the same sheet, flattened the same way.

Run it after a game update, it overwrites the pngs in place. Needs only Pillow and the dump.
"""
import glob
import json
import os
import re

from PIL import Image

SHEET = 'dump/CoreKeeper/ExportedProject/Assets/Texture2D/equipment_slot_silhouettes.png'
OUT_DIR = '../src/assets/equipment-placeholder'
ASSETS = 'dump/CoreKeeper/ExportedProject/Assets'
MANAGER = f'{ASSETS}/Resources/Global Objects (Main Manager).prefab'
HINT_DIR = '../src/assets/pouch-hint'
POUCH_DATA = '../src/app/data/pouch-data.json'
TILE = 16
COLOR = (57, 52, 31, 255)  # the flat colour of placeholders 0-6
Y_FROM_BOTTOM = 0
TILES = {7: 64, 8: 48}  # placeholder number -> x of its tile in the sheet (7 pouch, 8 pet)

def find_guid(folder: str, guid: str, ext: str) -> str:
    """Path of the asset with this guid (its .meta sits next to it)."""
    for meta in glob.iglob(f'{ASSETS}/{folder}/*{ext}.meta'):
        with open(meta, errors='replace') as f:
            if f'guid: {guid}\n' in f.read(300):
                return meta[:-5]
    raise LookupError(guid)


def tag_sprites() -> dict[int, str]:
    """UIManager.categoryTagSprites: tag -> sprite guid."""
    with open(MANAGER, errors='replace') as f:
        block = re.search(r'\n  categoryTagSprites:\n((?:  - tag: .*\n    sprite: .*\n)+)', f.read()).group(1)
    return {int(t): g for t, g in re.findall(r'tag: (\d+)\n    sprite: \{fileID: \d+, guid: ([0-9a-f]{32})', block)}


def cut_sprite(guid: str) -> Image.Image:
    """Crops a Unity sprite out of its texture (rect y counts from the bottom)."""
    with open(find_guid('Sprite', guid, '.asset'), errors='replace') as f:
        text = f.read()
    x, y, w, h = (int(float(v)) for v in re.search(
        r'm_Rect:.*?x: (\S+)\s+y: (\S+)\s+width: (\S+)\s+height: (\S+)', text, re.S).groups())
    texture = Image.open(find_guid('Texture2D', re.search(r'm_RD:.*?texture: \{[^}]*guid: ([0-9a-f]{32})', text, re.S).group(1), '.png'))
    texture = texture.convert('RGBA')
    return texture.crop((x, texture.height - y - h, x + w, texture.height - y))


def cut_pouch_hints() -> None:
    with open(POUCH_DATA) as f:
        wanted = {p['tags'][0] for p in json.load(f)['pouches'].values()}
    sprites = tag_sprites()
    os.makedirs(HINT_DIR, exist_ok=True)
    for tag in sorted(wanted):
        cut_sprite(sprites[tag]).save(f'{HINT_DIR}/{tag}.png')
        print('wrote', f'{HINT_DIR}/{tag}.png')


if __name__ == '__main__':
    sheet = Image.open(SHEET).convert('RGBA')
    top = sheet.height - Y_FROM_BOTTOM - TILE
    for number, x in TILES.items():
        tile = sheet.crop((x, top, x + TILE, top + TILE))
        tile.putdata([COLOR if a >= 180 else (0, 0, 0, 0) for _, _, _, a in tile.getdata()])
        tile.save(f'{OUT_DIR}/{number}.png')
        print('wrote', f'{OUT_DIR}/{number}.png')
    cut_pouch_hints()
