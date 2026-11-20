#!/usr/bin/env python3

import hashlib
import inspect
import json
import logging
import math
import os
import textwrap
from glob import glob, iglob

import yaml
from PIL import Image
from unityparser import UnityDocument

import blacklist
import dump
import util
from util import get_translations

SPRITESHEET_COLUMNS = 64


def get_objectinfo_monobehaviour() -> [dict]:
    # The cache holds this function's parse results, so it is only valid for this exact code (and for the dump,
    # which extract.sh clears it for).
    code_hash = hashlib.sha1(inspect.getsource(get_objectinfo_monobehaviour).encode()).hexdigest()
    cached = util.load_cache('objectinfo_monobehaviour')
    if isinstance(cached, dict) and cached.get('code') == code_hash:
        return cached['data']

    logger = logging.getLogger('get_objectinfo_monobehaviour')
    # The PugDatabase prefab is empty nowadays, so every prefab that carries an objectInfo is a candidate.
    prefab_paths: [str] = []
    for prefab_path in glob('dump/CoreKeeper/ExportedProject/Assets/GameObject/*.prefab'):
        with open(prefab_path) as file:
            if 'objectInfo:' in file.read():
                prefab_paths.append(prefab_path)

    objectinfo_monobehaviour = []
    # Now we know all the paths to the prefabs, itterate and parse over all items.
    # Next filter all the objects out, that we know are not items (Enemy, Projectile, etc.)
    for prefab_path in prefab_paths:
        prefab_doc = UnityDocument.load_yaml(prefab_path)
        prefab_monobehaviour_list = prefab_doc.filter(class_names=('MonoBehaviour',), attributes=('objectInfo',))
        if len(prefab_monobehaviour_list) > 1:
            logger.warning(
                'Prefab has %d Monobehaviour with objectInfo: "%s"' % (len(prefab_monobehaviour_list), prefab_path)
            )
        prefab_monobehaviour = prefab_monobehaviour_list[0]
        prefab_objectinfo = prefab_monobehaviour.objectInfo

        object_id = prefab_objectinfo['objectID']
        object_type = prefab_objectinfo['objectType']
        file_id = prefab_objectinfo['icon']['fileID']
        # 900 -> Creature, 6000 -> PlayerType, file_id == 0 -> not found
        if object_type in (900, 6000) or file_id == 0 or object_id in blacklist.ITEM_BLACKLIST:
            continue

        monobehaviour_gives_conditions_when_equipped = prefab_doc.filter(
            class_names=('MonoBehaviour',), attributes=('givesConditionsWhenEquipped',)
        )

        if len(monobehaviour_gives_conditions_when_equipped) > 1:
            logging.warning('Multiple Conditions MonoBehaviour found in %s', prefab_path)
        # Add all the conditions to the objectinfo
        if len(monobehaviour_gives_conditions_when_equipped) > 0:
            gives_conditions_when_equipped = []
            for mono_behaviour_with_conditions in monobehaviour_gives_conditions_when_equipped:
                for condition in mono_behaviour_with_conditions.givesConditionsWhenEquipped:
                    gives_conditions_when_equipped.append(condition)
            prefab_objectinfo['givesConditionsWhenEquipped'] = gives_conditions_when_equipped

        monobehaviour_damage = prefab_doc.filter(class_names=('MonoBehaviour',), attributes=('damage', 'isRange'))

        if len(monobehaviour_damage) > 1:
            logging.warning('Multiple Damage MonoBehaviour found in %s', prefab_path)
        # Add damage to objectinfo
        if len(monobehaviour_damage) > 0:
            prefab_objectinfo['damage'] = monobehaviour_damage[0].damage
            prefab_objectinfo['isRange'] = monobehaviour_damage[0].isRange

        # Some MonoBehaviours only reference the cooldown ({fileID}); the number sits in another one.
        monobehaviour_cooldown = [m.cooldown for m in
                                  prefab_doc.filter(class_names=('MonoBehaviour',), attributes=('cooldown',))
                                  if isinstance(m.cooldown, (int, float))]
        if len(monobehaviour_cooldown) > 1:
            logging.warning('Multiple Cooldown MonoBehaviour found in %s', prefab_path)
        if len(monobehaviour_cooldown) > 0:
            prefab_objectinfo['cooldown'] = monobehaviour_cooldown[0]

        monobehaviour_turns_into_food = prefab_doc.filter(class_names=('MonoBehaviour',), attributes=('turnsIntoFood',))
        if len(monobehaviour_turns_into_food) > 1:
            logging.warning('Multiple TurnsIntoFood MonoBehaviour found in %s', prefab_path)

        monobehaviour_cooked_food = prefab_doc.filter(class_names=('MonoBehaviour',), attributes=('rareVersion',))
        if len(monobehaviour_turns_into_food) > 0 or len(monobehaviour_cooked_food) > 0:
            monobehaviour_values = prefab_doc.filter(class_names=('MonoBehaviour',), attributes=('Values',))
            if len(monobehaviour_values) > 1:
                logging.warning('Multiple Values MonoBehaviour found in %s', prefab_path)
            # What the item gives when consumed (conditionData raw, conditionDataWhenCooked inside the pot)
            values = monobehaviour_values[0].Values if monobehaviour_values else []

            if len(monobehaviour_turns_into_food) > 0:
                prefab_objectinfo['ingredient'] = {
                    'brightColor': monobehaviour_turns_into_food[0].brightColor,
                    'brightestColor': monobehaviour_turns_into_food[0].brightestColor,
                    'darkColor': monobehaviour_turns_into_food[0].darkColor,
                    'darkestColor': monobehaviour_turns_into_food[0].darkestColor,
                    'turnsIntoFood': monobehaviour_turns_into_food[0].turnsIntoFood,
                    'ingredientType': monobehaviour_turns_into_food[0].ingredientType,
                    'values': values
                }
            if len(monobehaviour_cooked_food) > 0:
                cooked_food = monobehaviour_cooked_food[0]
                prefab_objectinfo['cookedFood'] = {
                    'rareVersion': cooked_food.rareVersion,
                    'epicVersion': cooked_food.epicVersion,
                    # Palette of the icon: ingredient 1 (primary) bright->dark, then ingredient 2
                    'colors': [getattr(cooked_food, 'ingredient%d%sColor' % (n, shade))
                               for n in (1, 2) for shade in ('Brightest', 'Bright', 'Dark', 'Darkest')],
                    'values': values
                }

        objectinfo_monobehaviour.append(prefab_objectinfo)

    util.set_cache('objectinfo_monobehaviour', {'code': code_hash, 'data': objectinfo_monobehaviour})
    return objectinfo_monobehaviour


def get_textures() -> dict:
    textures = util.load_cache('textures')
    if textures is None:
        textures = {}
        for filepath in iglob(os.path.join('dump/CoreKeeper/ExportedProject/Assets/Texture2D/*.png.meta')):
            with open(filepath, 'r') as stream:
                metadata = yaml.safe_load(stream)
                textures[metadata['guid']] = {
                    'metadata': metadata,
                    'filepath': filepath[:len(filepath) - 5]
                }

        util.set_cache('textures', textures)
    return textures


def get_item_translations():
    translations = get_translations()
    # item_and_desc_translations includes both the name and description: Items/AdderStone and Items/AdderStoneDesc
    item_and_desc_translations = {}
    for translation in translations:
        term = translation['term']
        text = translation['value']
        if term.startswith('Items/'):
            item_and_desc_translations[term[6:]] = text

    item_translations = {}
    # Go over both of the name and descrption and combine them in item_translations
    for item in item_and_desc_translations:
        text = item_and_desc_translations[item]
        if item.endswith('Desc'):
            key = item[:len(item) - 4]
            is_description = True
        else:
            key = item
            is_description = False

        # Check if the item with the given key is None
        if item_translations.get(key) is None:
            item_translations[key] = {}

        if is_description:
            item_translations[key]['description'] = text
        else:
            item_translations[key]['text'] = text

    return item_translations


def get_object_ids() -> dict:
    enum = util.get_enum('Pug.Base.dll', 'ObjectID')
    # Edges cases for AmberLarva2 and GiantMushroom2
    enum[5502] = 'GiantMushroom'
    enum[5503] = 'AmberLarva'
    return enum


def get_set_bonuses():
    set_bonuses_doc = UnityDocument.load_yaml('dump/CoreKeeper/ExportedProject/Assets/Resources/SetBonusesTable.asset')
    mono_behaviour = set_bonuses_doc.data[0]
    mono_behvaiour_set_bonuses = mono_behaviour.setBonuses
    set_bonuses = {}
    for set_bonus in mono_behvaiour_set_bonuses:
        pieces = []
        # 'avaiablePices' is a string which contains multiple hex strings. These are 8 characters long
        # Example for avaiablePices: 382100009c21000000220000
        # Example for object_id_hex: ['38210000', '9c210000', '00220000']
        object_id_hex = textwrap.wrap(str(set_bonus['availablePieces']), 8)
        # We can't parse the hex string as it is, we need to format before that
        for hex_string in object_id_hex:
            # Example for hex_string: 38210000
            # Example for normalized_hex_string 00002138
            # So we need to split hex so we get 4 elements of the length 2 and reverse the order
            hex_list = textwrap.wrap(hex_string, 2)
            hex_list.reverse()
            object_id = int("0x%s" % ''.join(hex_list), 0)
            pieces.append(object_id)

        # Remove the duration as it is constant to 0
        set_bonus_datas = set_bonus['setBonusDatas']
        for set_bonus_data in set_bonus_datas:
            set_bonus_data['conditionData'].pop('duration', None)

        set_bonus_id = set_bonus['setBonusID']
        set_bonuses[set_bonus_id] = {
            'id': set_bonus_id,
            'rarity': set_bonus['rarity'],
            'data': set_bonus_datas,
            'pieces': pieces
        }

    return set_bonuses


def get_icon(objectinfo: dict, textures: dict) -> Image.Image | None:
    """Crops the 16x16 icon of an objectInfo out of its texture; None if it cannot be resolved."""
    logger = logging.getLogger('get_icon')
    object_id = objectinfo['objectID']
    icon_offset = objectinfo['iconOffset']
    icon_offset_x = icon_offset['x']
    icon_offset_y = icon_offset['y']
    icon = objectinfo['icon']

    # Get the texture file based on the icon object
    texture = textures.get(icon['guid'])
    if texture is None:
        # AssetRipper 2.0 exports each sprite as its own asset pointing at a (atlas) texture
        sprite = dump.read_sprite(icon['guid'])
        if sprite is None:
            logger.warning("Skipping %d: unresolved icon guid %s" % (object_id, icon['guid']))
            return None
        texture = {
            'metadata': {'TextureImporter': {
                'spritePixelsToUnits': sprite['pixels_per_unit'],
                'spriteSheet': {'sprites': [{'internalID': icon['fileID'], 'rect': sprite['rect']}]}}},
            'filepath': textures[sprite['texture_guid']]['filepath']}
    # Loop over all the icons of the spritesheet and find the correct one
    found_image = False
    cropped_image = None
    for sprite in texture['metadata']['TextureImporter']['spriteSheet']['sprites']:
        if sprite['internalID'] == icon['fileID']:
            found_image = True
            rect = sprite['rect']
            x = rect['x']
            y = rect['y']
            width = rect['width']
            height = rect['height']
            sprite_pixels_to_units = texture['metadata']['TextureImporter']['spritePixelsToUnits']
            offset_x = icon_offset_x * sprite_pixels_to_units
            offset_y = icon_offset_y * sprite_pixels_to_units

            # The coordinate system of the games starts from bottem left,
            # so we have to reverse the y
            # The spritesheet is perfectly uniform with 16x16 icons
            # The tool sprites (which is also used for animation) on the other hand are not
            # We have found x / y values of 40, 50, ...
            # But the width is still 16 pixel of that icon
            # We just have to crop it right
            # We need to width - 16 and split that in 2
            # For example: 40 - 16 = 24. We make the crop 12 pixel in both directions smaller
            # This would mean for cropped_x to add 12 and cropped_x2 to remove 12
            # ------------------- cropped_y to add 12 and cropped_y2 to remove 12
            # For perfect values of 16 the result will be 0 and the crop won't be effected
            # For some objectInfo the iconOffset is set to something other than 0
            # We need to apply this offset to center the icon. Just multiply the offset with the pixel ratio
            # and apply it on
            image = Image.open(texture['filepath'])
            diff = (width - 16) / 2
            cropped_x = x + diff
            cropped_y = image.height - y - width + diff + offset_y
            cropped_x2 = x + width - diff + offset_x
            cropped_y2 = image.height - y - diff

            area = (cropped_x, cropped_y, cropped_x2, cropped_y2)
            cropped_image = image.crop(area)

    # Edge case for texture files that are not spritesheets
    if not found_image and cropped_image is None:
        if object_id not in blacklist.TEXTURE_WHOLE_IMAGE_BLACKLIST:
            logger.warning("Edge case: %d. Using whole image" % object_id)
        found_image = True
        image = Image.open(texture['filepath'])
        cropped_image = image.crop((1, 0, 17, 16))

    # If we found no image we skip this and don't add anything
    if not found_image or cropped_image is None:
        logger.warning("Skipping %d due to no image" % object_id)
        return None
    return cropped_image


if __name__ == '__main__':
    logging.basicConfig()
    logger = logging.getLogger(__name__)

    objectinfo_monobehaviour = get_objectinfo_monobehaviour()
    textures = get_textures()
    item_translations = get_item_translations()
    object_ids = get_object_ids()
    set_bonuses = get_set_bonuses()
    item_data = {}
    item_descriptions = {}
    duplicate_entries = {}
    images: [Image] = []
    icon_index = 0

    # Create a dict where we can later retrieve the set_bonus.id by object_id
    set_bonus_ids = {}
    for set_bonus_id, set_bonus in set_bonuses.items():
        for piece in set_bonus['pieces']:
            set_bonus_ids[piece] = set_bonus_id

    for objectinfo in objectinfo_monobehaviour:
        object_id = objectinfo['objectID']
        object_name = object_ids[object_id]

        # Speical handler for Rare and Epic version of food. They don't have a seperate translation
        if object_name.startswith('Cooked') and (object_name.endswith('Rare') or object_name.endswith('Epic')):
            translation = item_translations.get(object_name[:-4])
        else:
            translation = item_translations.get(object_name)

        if translation is None:
            logger.warning("No Translation found for: (%s, %d)" % (object_name, object_id))
            continue

        single_data = {
            'objectID': object_id,
            'name': translation['text'],
            'initialAmount': objectinfo['initialAmount'],
            'objectType': objectinfo['objectType'],
            'rarity': objectinfo['rarity'],
            'isStackable': objectinfo['isStackable'],
            'iconIndex': icon_index
        }

        # Add condition array if there is a 'givesConditionsWhenEquipped' attribute
        conditions = objectinfo.get('givesConditionsWhenEquipped')
        if conditions is not None and len(conditions) > 0:
            single_data['whenEquipped'] = []
            for condition in conditions:
                single_data['whenEquipped'].append({
                    'id': condition['id'],
                    'value': condition['value']
                })

        # Add damage if there is a 'damage' property
        damage = objectinfo.get('damage')
        if damage is not None:
            is_range = objectinfo.get('isRange')
            damage_tenth = damage * 0.1
            damage_min = damage - math.floor(damage_tenth)
            damage_max = damage + math.floor(damage_tenth)
            single_data['damage'] = {
                'range': [damage_min, damage_max],
                'isRange': is_range == 1
            }

        # Add damage if there is a 'damage' property
        cooldown = objectinfo.get('cooldown')
        if isinstance(cooldown, (int, float)) and cooldown:
            single_data['cooldown'] = round(1 / cooldown, 2)

        # Add setBonusId if these items belongs to one
        set_bonus_id = set_bonus_ids.get(object_id)
        if set_bonus_id is not None:
            single_data['setBonusId'] = set_bonus_id

        cropped_image = get_icon(objectinfo, textures)
        if cropped_image is None:
            continue

        # If there is already an entry with the given object_id we skip it and increment a number so we can later
        # display how many duplicate entries there were
        if item_data.get(object_id) is not None:
            logger.info("Skipping %d due to duplicate entry" % object_id)
            duplicate_entry_count = duplicate_entries.get(object_id)
            if duplicate_entry_count is None:
                duplicate_entries[object_id] = 1
            else:
                duplicate_entries[object_id] = duplicate_entry_count + 1
            continue

        item_data[object_id] = single_data
        description = translation.get('description')
        if description:
            item_descriptions[object_id] = description
        images.append(cropped_image)
        icon_index += 1

    os.makedirs('out/item', exist_ok=True)
    # Create spritesheet
    # A grid with a fixed number of columns, so an icon never moves when items are added. Keep
    # SPRITESHEET_COLUMNS in sync with src/app/services/spritesheet.ts. A one row sheet would exceed the 16383px WebP limit.
    rows = -(-icon_index // SPRITESHEET_COLUMNS)
    image = Image.new('RGBA', (SPRITESHEET_COLUMNS * 16, rows * 16))
    for index, single_image in enumerate(images):
        image.paste(single_image, (index % SPRITESHEET_COLUMNS * 16, index // SPRITESHEET_COLUMNS * 16))
    image.save('out/item/item-spritesheet.webp', lossless=True, quality=100, method=6)

    # Sort by key (objectID)
    sorted_item_data = dict(sorted(item_data.items(), key=lambda x: x[0]))

    # Create the final result.json by combined all the extracted data:
    with open('out/item/item-data.json', 'w') as file:
        result_json = json.dumps({
            'items': sorted_item_data,
            'setBonuses': set_bonuses,
        })
        file.write(result_json)

    # Descriptions are only needed for tooltips, so the app loads them lazily from their own file
    with open('out/item/item-descriptions.json', 'w') as file:
        file.write(json.dumps(dict(sorted(item_descriptions.items()))))

    # Display which object id was multiple times found but added 1 time
    for duplicate_object_id, duplicate_count in duplicate_entries.items():
        logger.warning(
            "ObjectID %s was ignored %d times due to being a duplicate entry" % (duplicate_object_id, duplicate_count)
        )
