#!/usr/bin/env python3
"""Extracts the item types (ObjectType enum) that occur in the item data, for the item browser's category filter.

Writes out/item/item-categories.json: [{"id": 100, "name": "Helm"}, ...] sorted by id. Run after items.py.
Types that are not real categories (NonUsable, NonObtainable, PlayerType) are left out.
"""
import json
import re

import util

EXCLUDED = {'NonUsable', 'NonObtainable', 'PlayerType'}
ITEM_DATA = 'out/item/item-data.json'
OUT = 'out/item/item-categories.json'


def display_name(enum_name: str) -> str:
    return re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', enum_name)  # 'MeleeWeapon' -> 'Melee Weapon'


def main():
    object_types = util.get_enum('Pug.Base.dll', 'ObjectType')
    with open(ITEM_DATA) as f:
        used = {item['objectType'] for item in json.load(f)['items'].values()}

    categories = [{'id': type_id, 'name': display_name(name)}
                  for type_id, name in sorted(object_types.items())
                  if type_id in used and name not in EXCLUDED]
    with open(OUT, 'w') as f:
        json.dump(categories, f, indent=1)
    print('%d categories' % len(categories))


if __name__ == '__main__':
    main()
