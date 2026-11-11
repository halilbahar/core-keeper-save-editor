#!/usr/bin/env python3
"""Lists the pets in character save files, using out/pets/ (run pets.py first).

Documents the save format the configurator must read/write:
- a pet is an inventory item; `amount` is its XP (level via levels.json),
- `inventoryAuxData[slot]` (positional, parallel to `inventory`; its `index` field is not the slot, meaning unknown) holds a JSON string `{"prefabs": [{prefabHash, types: [{stableTypeHash, data}]}]}`:
  type 9923282613123898873 -> [name]; type 13695103918181693450 -> [str(?)];
  type 16038764625220822319 -> PetTalentBuffer entries '{"Talent": <PetTalent id>, "Points": n}'.

Usage: pet_saves.py <save.json>...
"""
import json
import sys

NAME_TYPE = 9923282613123898873
TALENT_TYPE = 16038764625220822319


def load(name):
    with open('out/pets/%s.json' % name) as f:
        return json.load(f)


def main(paths):
    pets, talents, levels = load('pets'), load('talents'), load('levels')
    for path in paths:
        with open(path) as f:
            save = json.load(f)
        aux = {slot: a['data'] for slot, a in enumerate(save['inventoryAuxData']) if a['data']}
        for index, item in enumerate(save['inventory']):
            pet = pets.get(str(item['objectID']))
            if pet is None:
                continue
            xp = item['amount']
            level = sum(1 for needed in levels['xpForLevel'] if xp >= needed)
            name, buffer = '', []
            for prefab in json.loads(aux.get(index, '{"prefabs": []}'))['prefabs']:
                for t in prefab['types']:
                    if t['stableTypeHash'] == NAME_TYPE:
                        name = t['data'][0]
                    elif t['stableTypeHash'] == TALENT_TYPE:
                        buffer = [json.loads(e) for e in t['data']]
            active = [talents[str(e['Talent'])]['name'] for e in buffer if e['Points'] > 0]
            print('%s slot %d: %s "%s" xp=%d level=%d active=%s' % (path, index, pet['name'], name, xp, level, active))


if __name__ == '__main__':
    main(sys.argv[1:])
