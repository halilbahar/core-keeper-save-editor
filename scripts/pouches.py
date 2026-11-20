#!/usr/bin/env python3
"""Extracts the equippable pouches and which items each of them accepts.

Writes out/pouches/pouch-data.json (deploy.py copies it to src/app/data/pouch-data.json):

{
  "tags":    {"31": "Critter", ...},           only the category tags some pouch accepts
  "tagColors": {"31": "#1e4642", ...},          UIManager.objectCategoryTagColors: slot background of an empty pouch slot
  "pouches": {"8465": {"name": "CritterPouch", "slots": 5, "tags": [31]}, ...},
  "itemTags": {"8001": [11], ...}               for items of the app: which of those tags they carry
}

* pouches are the prefabs of ObjectType.Pouch (108) with an ExtraInventorySizeAuthoring component
* `canOnlyContainObjectsWithCategoryTags` and an item's ObjectAuthoring `tags` are serialized as a List<ObjectCategoryTag>:
  4-byte little-endian ints in hex ("0b0000000f000000" = [11, 15] = Ore, TileBlock). The ints are positions in the
  ObjectCategoryTag enum (dump/src/Pug.Base/ObjectCategoryTag.cs), see ObjectCategoryTagsCD.ConvertToList
* an empty pouch slot shows the sprite of the pouch's FIRST tag (InventorySlotUI, UIManager.GetCategoryTagSprite, cut out
  by placeholders.py) on the background colour of that tag (InventoryUI.UpdateAnyPouchSlotColors), so tag order matters
* the game accepts an item into a pouch slot when it has ANY of the pouch's tags (InventoryUtility)
"""
import json
import os
import re
from glob import iglob

ASSETS = 'dump/CoreKeeper/ExportedProject/Assets'  # as in dump.py, which is not imported to stay free of dnfile
POUCH_OBJECT_TYPE = 108
TAG_ENUM = 'dump/src/Pug.Base/ObjectCategoryTag.cs'
APP_ITEMS = '../src/app/data/item-data.json'
OUT = 'out/pouches/pouch-data.json'
MANAGER = f'{ASSETS}/Resources/Global Objects (Main Manager).prefab'


def tag_names() -> dict[int, str]:
    """Enum member order is the value (the enum has no explicit values)."""
    with open(TAG_ENUM) as f:
        members = re.findall(r'^\s+(\w+),?\s*$', f.read().split('{', 1)[1], re.M)
    return dict(enumerate(members))


def tag_colors() -> dict[int, str]:
    """UIManager.objectCategoryTagColors: tag -> '#rrggbb' (the alpha is always 1)."""
    with open(MANAGER, 'r', errors='replace') as f:
        text = f.read()
    block = re.search(r'\n  objectCategoryTagColors:\n((?:  - categoryTag: .*\n    backgroundColor: .*\n)+)', text).group(1)
    colors = {}
    for tag, r, g, b in re.findall(r'categoryTag: (\d+)\n    backgroundColor: \{r: (\S+), g: (\S+), b: (\S+), a:', block):
        colors[int(tag)] = '#%02x%02x%02x' % tuple(round(float(c) * 255) for c in (r, g, b))
    return colors


def parse_tags(hex_list: str) -> list[int]:
    data = bytes.fromhex(hex_list)
    assert len(data) % 4 == 0, hex_list
    return [int.from_bytes(data[i:i + 4], 'little') for i in range(0, len(data), 4)]


def prefabs():
    for path in iglob(f'{ASSETS}/GameObject/*.prefab'):
        with open(path, 'r', errors='replace') as f:
            text = re.sub(r'\n\s*\n', '\n', f.read())
        if 'objectInfo:' in text:
            yield text


def main():
    names = tag_names()
    pouches, all_tags = {}, {}
    item_tags = {}
    for text in prefabs():
        object_id = int(re.search(r'objectID: (\d+)', text).group(1))
        tags_match = re.search(r'\n\s+tags: ([0-9a-f]*)', text)  # missing or empty when the item has no tags
        tags = parse_tags(tags_match.group(1)) if tags_match else []
        item_tags.setdefault(object_id, tags)
        if 'sameSizeForAllLevels:' not in text:
            continue
        if int(re.search(r'objectType: (\d+)', text).group(1)) != POUCH_OBJECT_TYPE:
            continue
        fixed = re.search(r'sameSizeForAllLevels:\n\s+hasValue: (\d)\n\s+value: (\d+)', text)
        assert fixed.group(1) == '1', 'pouch %d has no fixed size' % object_id
        accepted = parse_tags(re.search(r'canOnlyContainObjectsWithCategoryTags: ([0-9a-f]*)', text).group(1))
        pouches[object_id] = {'name': re.search(r'm_Name: (\S+)', text).group(1),
                              'slots': int(fixed.group(2)), 'tags': accepted}
        all_tags.update({t: names[t] for t in accepted})

    colors = tag_colors()
    first_tags = {p['tags'][0] for p in pouches.values()}
    missing = first_tags - colors.keys()
    assert not missing, 'no background colour for the first tag(s) %s' % missing
    path = 'out/item/item-data.json' if os.path.exists('out/item/item-data.json') else APP_ITEMS
    with open(path) as f:
        app_items = {int(i) for i in json.load(f)['items']}
    relevant = {i: [t for t in tags if t in all_tags] for i, tags in item_tags.items() if i in app_items}

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as f:
        json.dump({'tags': {str(t): n for t, n in sorted(all_tags.items())},
                   'tagColors': {str(t): c for t, c in sorted(colors.items()) if t in first_tags},
                   'pouches': {str(i): pouches[i] for i in sorted(pouches)},
                   'itemTags': {str(i): t for i, t in sorted(relevant.items()) if t}}, f, indent=1)
    print('%d pouches, %d items with a pouch tag' % (len(pouches), sum(1 for t in relevant.values() if t)))


if __name__ == '__main__':
    main()
