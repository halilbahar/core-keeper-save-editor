#!/usr/bin/env python3
"""Writes src/app/data/object-names.json: the game's internal name of every object ID.

Current saves store these names in `inventoryObjectNames`, next to the numeric IDs in `inventory`.
The input is the game's own ObjectID.json. It is not valid JSON (BOM, no commas), so it is read with a regex.

Usage: object_names.py [ObjectID.json]    (default: local-fixtures/ObjectID.json)
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / 'src/app/data/object-names.json'


def main(source):
    entries = re.findall(r'"([^"]+)"\s*:\s*(-?\d+)', source.read_text(encoding='utf-8-sig'))
    names = {}
    for name, object_id in entries:
        object_id = int(object_id)
        if object_id == 0:  # "None", an empty slot has an empty name in the save
            continue
        if object_id in names:
            sys.exit('ID %d has two names: %s and %s' % (object_id, names[object_id], name))
        names[object_id] = name
    if not names:
        sys.exit('No entries found in %s' % source)
    with open(OUTPUT, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(dict(sorted(names.items())), f, indent=2, ensure_ascii=False)
        f.write('\n')
    print('%d names -> %s' % (len(names), OUTPUT.relative_to(ROOT)))


if __name__ == '__main__':
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'local-fixtures/ObjectID.json')
