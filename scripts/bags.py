#!/usr/bin/env python3
"""Warns when the bags in the game data and the bags the app knows about no longer agree.

The app keeps the bag list (src/app/enums/bag.ts) and the bag sizes (CharacterStore.getBagSize) by hand. A bag the
app does not know counts as "no bag", so its extra slots are hidden. This script compares them with the dump:

* bags are the items of ObjectType.Bag (106) that carry an ExtraInventorySizeAuthoring component
* the size is `sameSizeForAllLevels` when set, else ExtraInventorySizeAuthoring.GetSizeFromLevel(item level)

Nothing is written; it only logs warnings. Run it after update.sh's other steps.
"""
import logging
import re
from glob import iglob

import dump

logger = logging.getLogger('bags')

BAG_OBJECT_TYPE = 106
BAG_ENUM = '../src/app/enums/bag.ts'
CHARACTER_STORE = '../src/app/services/character-store.ts'


def size_from_level(level: int) -> int:
    """Port of ExtraInventorySizeAuthoring.GetSizeFromLevel."""
    if level <= 5:
        return 10
    return {6: 11, 7: 11, 8: 12, 9: 13, 10: 15, 11: 17}.get(level, 20)


def game_bags() -> dict[int, tuple[str, int]]:
    """objectID -> (name, slots) of every bag in the dump."""
    bags = {}
    for prefab in iglob(f'{dump.ASSETS}/GameObject/*.prefab'):
        with open(prefab, 'r', errors='replace') as f:
            text = re.sub(r'\n\s*\n', '\n', f.read())
        if 'sameSizeForAllLevels:' not in text:
            continue
        if int(re.search(r'objectType: (\d+)', text).group(1)) != BAG_OBJECT_TYPE:
            continue
        object_id = int(re.search(r'objectID: (\d+)', text).group(1))
        name = re.search(r'm_Name: (\S+)', text).group(1)
        fixed = re.search(r'sameSizeForAllLevels:\n\s+hasValue: (\d)\n\s+value: (\d+)', text)
        if fixed.group(1) == '1':
            size = int(fixed.group(2))
        else:
            size = size_from_level(int(re.search(r'\n  level: (\d+)', text).group(1)))
        bags[object_id] = (name, size)
    return bags


def app_bags() -> dict[int, str]:
    """objectID -> name of the Bag enum."""
    with open(BAG_ENUM) as f:
        return {int(i): name for name, i in re.findall(r'(\w+) = (\d+)', f.read()) if int(i) != 0}


def app_sizes() -> dict[str, int]:
    """Bag enum name -> slots, read from the cases of getBagSize."""
    with open(CHARACTER_STORE) as f:
        body = re.search(r'getBagSize\(.*?\n  }\n', f.read(), re.S).group(0)
    sizes, names = {}, []
    for line in body.splitlines():
        if case := re.search(r'case Bag\.(\w+):', line):
            names.append(case.group(1))
        elif (ret := re.search(r'return (\d+);', line)) and names:
            sizes.update({name: int(ret.group(1)) for name in names})
            names = []
    return sizes


def check() -> int:
    """Logs every difference and returns how many there are."""
    game, enum, sizes = game_bags(), app_bags(), app_sizes()
    problems = 0
    for object_id, (name, size) in sorted(game.items()):
        if object_id not in enum:
            logger.warning('Bag %d %s (%d slots) is not in %s: it would count as no bag',
                           object_id, name, size, BAG_ENUM)
        elif sizes.get(enum[object_id]) != size:
            logger.warning('Bag %d %s has %d slots in the game but getBagSize says %s',
                           object_id, name, size, sizes.get(enum[object_id]))
        else:
            continue
        problems += 1
    for object_id, name in sorted(enum.items()):
        if object_id not in game:
            logger.warning('Bag %d %s is in %s but not a bag in the game', object_id, name, BAG_ENUM)
            problems += 1
    logger.warning('%d bags in the game, %d in the app, %d differences', len(game), len(enum), problems)
    return problems


if __name__ == '__main__':
    logging.basicConfig(level=logging.WARNING)
    check()
