#!/usr/bin/env python3
"""Extracts pet and mount data for the configurator into out/pets/.

Sources (all from the AssetRipper export / decompiled source):
- PetInfosTable.asset: every pet talent (condition, value, buff value, per-pet multiplier overrides, icons).
- Pet entity prefabs (`petTalents:`): pet type, flying, and the pool of talents the pet can roll.
- Cattle prefabs (`turnIntoObjectIDWhenSaddled:`): which cattle becomes which mount.
- Mount entity prefabs (`mountDamage:`): speed, damage, default saddle. Mounts have no talents/XP.
- PetExtensions.cs: the XP -> level formula, ported to levels.json (constants are checked against the source).

Talent effects reference ConditionIDs, so the frontend reuses out/conditions/condition-data.json.
"""
import json
import math
import os
import re
from glob import iglob

from PIL import Image
from unityparser import UnityDocument

import dump
import items
import util

ASSETS = dump.ASSETS
OUT = 'out/pets'
PET_TYPES = ['Melee', 'Range', 'Buff']  # PetType enum (translation suffix)


def level_table() -> dict:
    """Port of PetExtensions.GetLevelFromXP / GetXPFromLevel."""
    source = open(os.path.join(dump.SOURCE, 'Pug.Other/PetExtensions.cs')).read()
    mul = float(re.search(r'mulFactor = ([\d.]+)f', source).group(1))
    base = int(re.search(r'baseFactor = (\d+)', source).group(1))
    max_level = int(re.search(r'maxLevel = (\d+)', source).group(1))

    def level_from_xp(xp):
        return min(1 + int(math.log(1 - xp * (1 - mul) / base) / math.log(mul)), max_level)

    def xp_from_level(level):
        xp = round(base * (1 - mul ** (level - 1)) / (1 - mul))
        while level_from_xp(xp) < min(level, max_level):
            xp += 1
        return xp

    return {
        'maxLevel': max_level,
        'xpForLevel': [xp_from_level(level) for level in range(1, max_level + 1)],
        # GetTotalTalentPoints: floor(level / 2)
        'talentPointsForLevel': [level // 2 for level in range(1, max_level + 1)],
    }


def entity_prefabs(marker: str):
    """Yield (path, text) of the entity prefabs containing `marker`."""
    for path in iglob(os.path.join(ASSETS, 'GameObject', '*.prefab')):
        with open(path, 'r', errors='replace') as f:
            text = f.read()
        if marker in text:
            yield path, text


def prefab_object_id(text: str) -> int:
    return int(re.search(r'objectInfo:\s+objectID: (\d+)', text).group(1))


def field(text: str, name: str) -> str:
    return re.search(r'^  %s: (.*)$' % name, text, re.M).group(1).strip()


def save_icon(guid: str, path: str, textures: dict) -> bool:
    sprite = dump.read_sprite(guid)
    texture = dump.resolve(sprite['texture_guid']) if sprite else None
    if texture is None:
        return False
    image = textures.setdefault(texture, Image.open(texture))
    r = sprite['rect']
    image.crop((int(r['x']), int(image.height - r['y'] - r['height']), int(r['x'] + r['width']),
                int(image.height - r['y']))).save(path)
    return True


def main():
    translations = {t['term']: t['value'] for t in util.get_translations()}
    object_ids = items.get_object_ids()
    talent_names = util.get_enum('Pug.Base.dll', 'PetTalent')
    os.makedirs(os.path.join(OUT, 'image'), exist_ok=True)

    table = UnityDocument.load_yaml(os.path.join(ASSETS, 'Resources/PetInfosTable.asset')).data[0]
    textures = {}
    talents = {}
    for info in table.petTalents:
        talent_id = info['petTalentID']
        name = talent_names[talent_id]
        icons = {}
        for pet_type, key in zip(PET_TYPES, ('meleeIcon', 'rangeIcon', 'buffIcon')):
            icon_path = '%d_%s.png' % (talent_id, pet_type)
            if save_icon(info[key]['guid'], os.path.join(OUT, 'image', icon_path), textures):
                icons[pet_type] = icon_path
        talents[talent_id] = {
            'name': name,
            # Translation terms are PetTalents/<name><petType>; LifeToOwnerOnPetHit is termed LifeToOwnerOnHit.
            'text': {t: translations.get('PetTalents/%s%s' % (name.replace('OnPetHit', 'OnHit'), t)) for t in PET_TYPES},
            'conditionId': info['conditionID'],
            'value': info['value'],
            'buffValue': info['buffValue'],  # used when the pet is a buff pet (petCD.buffsOwner)
            'multiplierOverrides': {o['petId']: o['multiplier'] for o in info['multiplierOverrides']},
            'icons': icons,
        }

    # Skin index (PetSkinSerializedCD, second aux value) selects one of the pet's colour variants (gradient maps).
    skin_counts = {s['petId']: len(s['skins']) for s in table.petSkins}

    pets = {}
    for path, text in entity_prefabs('\n  petTalents: '):
        object_id = prefab_object_id(text)
        pool = bytes.fromhex(field(text, 'petTalents'))
        name = object_ids[object_id]
        pets[object_id] = {
            'name': name,
            'text': translations.get('Items/' + name),
            'petType': PET_TYPES[int(field(text, 'petType'))],
            'isFlying': field(text, 'isFlying') == '1',
            'skinCount': skin_counts.get(object_id, 0),
            'talentPool': [int.from_bytes(pool[i:i + 4], 'little') for i in range(0, len(pool), 4)],
        }

    mounts = {}
    for path, text in entity_prefabs('\n  mountDamage: '):
        object_id = prefab_object_id(text)
        name = object_ids[object_id]
        mounts[object_id] = {
            'name': name,
            'text': translations.get('Items/' + name),
            'speedMultiplier': float(field(text, 'speedMultiplier')),
            'damage': int(field(text, 'mountDamage')),
            'alwaysAttackDestructible': field(text, 'alwaysAttackDestructible') == '1',
            'defaultSaddleObjectId': int(field(text, 'defaultSaddleObjectID')),
        }

    saddles = {}
    for path, text in entity_prefabs('\n  mountSpeedMultiplier: '):
        object_id = prefab_object_id(text)
        name = object_ids[object_id]
        saddles[object_id] = {'name': name, 'text': translations.get('Items/' + name),
                              'mountSpeedMultiplier': float(field(text, 'mountSpeedMultiplier'))}

    # Cattle that become a mount when saddled (CattleAuthoring.turnIntoObjectIDWhenSaddled).
    cattle = {}
    for path, text in entity_prefabs('\n  turnIntoObjectIDWhenSaddled: '):
        object_id = prefab_object_id(text)
        if int(field(text, 'turnIntoObjectIDWhenSaddled')) == 0:
            continue  # calves
        cattle[object_id] = {'name': object_ids[object_id], 'text': translations.get('Items/' + object_ids[object_id]),
                             'mountObjectId': int(field(text, 'turnIntoObjectIDWhenSaddled'))}

    result = {'levels': level_table(), 'talents': talents, 'pets': pets, 'mounts': mounts, 'saddles': saddles, 'cattle': cattle}
    for key, value in result.items():
        with open(os.path.join(OUT, key + '.json'), 'w') as f:
            json.dump(value, f, indent=1, sort_keys=True)
    print({k: len(v) for k, v in result.items()})


if __name__ == '__main__':
    main()
