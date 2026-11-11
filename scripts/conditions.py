#!/usr/bin/env python3

import json
import os

from PIL import Image
from unityparser import UnityDocument

import logging

import blacklist
import dump
import items
import util

logger = logging.getLogger(__name__)


def get_icon(condition: dict, textures: dict):
    """The status icon (a 14x14 sprite) of a condition; None if it has none."""
    icon = condition['icon']
    sprite = dump.read_sprite(icon['guid']) if icon.get('guid') else None
    if sprite is None:
        return None
    rect = sprite['rect']
    image = Image.open(textures[sprite['texture_guid']]['filepath'])
    # Unity's origin is the bottom left corner
    top = image.height - rect['y'] - rect['height']
    return image.crop((rect['x'], top, rect['x'] + rect['width'], top + rect['height']))


def get_condition_ids() -> dict:
    return util.get_enum('Pug.Base.dll', 'ConditionID')



if __name__ == '__main__':
    translations = util.get_translations()
    condition_ids_enum = {v: k for k, v in get_condition_ids().items()}
    condition_id_to_translation = {}

    # Find all the translations that start with 'Conditions/'
    # After that split them: 'Conditions/AcidDamage' is split into _ = 'Conditions' and condition_name = 'AcidDamage'
    # Use the condition_name to get the id of that condition
    for translation in translations:
        term = translation['term']
        translation_value = translation['value']
        if term.startswith('Conditions/'):
            _, condition_name = term.split('/')
            condition_id = condition_ids_enum.get(condition_name)
            if condition_id is None:
                logger.warning('No ConditionID for translation: %s' % condition_name)
                continue
            condition_id_to_translation[condition_id] = translation_value

    condition_table_doc = UnityDocument.load_yaml(
        'dump/CoreKeeper/ExportedProject/Assets/Resources/ConditionsTable.asset'
    )
    mono_behaviour = condition_table_doc.data[0]
    condition_results = {}
    textures = items.get_textures()
    os.makedirs('out/conditions/icon', exist_ok=True)

    # Now that we have the ids -> text we can loop over the conditionsTable
    for conditions_category in mono_behaviour.conditionCategories:
        for condition in conditions_category['conditions']:
            condition_id = condition['Id']
            effect_id = condition['effect']
            # Ignore Null, ApplySnare, ImmuneToDamageAfterLogin, Charmed, ImmuneToCharm
            if condition_id in blacklist.CONDITION_BLACKLIST:
                continue

            id_to_use_same_desc = condition['useSameDescAsId']
            condition_description = condition_id_to_translation.get(
                id_to_use_same_desc if id_to_use_same_desc != 0 else condition_id)
            if condition_description is None:
                logger.warning('No translation for condition %d, skipping' % condition_id)
                continue

            # The game shows the value divided by 10 when the condition has showDecimal set
            # (ConditionUI.GetConditionValueString), for items and skill talents alike.
            # The app reads {0:1} as divide by 10 and {0:0} as plain.
            result = 1 if condition['showDecimal'] == 1 else 0

            condition_description = condition_description.replace("{0}", "{0:%d}" % result)
            icon = get_icon(condition, textures)
            if icon is not None:
                icon.save('out/conditions/icon/%d.png' % condition_id)
            condition_results[condition_id] = {
                'description': condition_description,
                'isUnique': condition['isUnique'] == 1
            }
            if icon is not None:
                condition_results[condition_id]['hasIcon'] = True

    os.makedirs('out/conditions', exist_ok=True)

    with open('out/conditions/condition-data.json', 'w') as file:
        result_json = json.dumps(condition_results)
        file.write(result_json)
