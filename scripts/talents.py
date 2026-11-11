#!/usr/bin/env python3

import json
import os

import yaml
from PIL import Image
from unityparser import UnityDocument

import dump
import util

divide_by_ten = [
    [0, 0, 0, 0, 1, 0, 0, 1],
    [0, 0, 1, 1, 0, 1, 1, 1],
    [1, 0, 0, 0, 1, 0, 0, 0],
    [0, 1, 1, 1, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 1, 0, 0, 1, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 1, 0, 1, 0, 1],
    # Magic, summoning, explosives: committed data has no divided conditions for these
    [0] * 8,
    [0] * 8,
    [0] * 8,
]


if __name__ == '__main__':
    translations = util.get_translations()
    skill_talent_name_to_translation = {}

    # Find all the translations that start with SkillTalents/' After that split them:
    # 'SkillTalents/ChanceForExtraOre' is split into _ = 'SkillTalents' and condition_name = 'ChanceForExtraOre'.
    # Use the condition_name to get the id of that condition
    for translation in translations:
        term = translation['term']
        translation_value = translation['value']
        if term.startswith('SkillTalents/'):
            _, skill_talent_name = term.split('/')
            skill_talent_name_to_translation[skill_talent_name] = translation_value

    # Create out/talents folder if it does not exist
    os.makedirs('out/talents/image', exist_ok=True)
    talent_data = {}
    # Init data with one array per skill. We group the data by their skillID, so we access the talents by skill
    for i in range(len(divide_by_ten)):
        talent_data[i] = []
    icons_image = Image.open('./dump/CoreKeeper/ExportedProject/Assets/Texture2D/talent_icons.png')

    doc = UnityDocument.load_yaml('./dump/CoreKeeper/ExportedProject/Assets/Resources/SkillTalentsTable.asset')
    mono_behaviour = doc.get(class_name='MonoBehaviour')
    icon_index = 0
    for skill_talent_tree in mono_behaviour.skillTalentTrees:
        skill_id = skill_talent_tree['skillID']
        for talent in skill_talent_tree['skillTalents']:
            name = skill_talent_name_to_translation[talent['name']]
            increment = talent['conditionValuePerPoint']
            conditoin_id = talent['givesCondition']
            tenth = divide_by_ten[skill_id][len(talent_data[skill_id])] == 1
            talent_data[skill_id].append({
                'name': name,
                'increment': increment,
                'conditionId': conditoin_id,
                'tenth': tenth,
                'iconIndex': icon_index
            })

            # AssetRipper 2.0 exports each sprite as its own asset; resolve it via its guid
            icon_x_y = dump.read_sprite(talent['icon']['guid'])['rect']
            x = icon_x_y['x']
            y = icon_x_y['y']

            cropped_x = x
            cropped_y = icons_image.height - y - 16
            cropped_x2 = x + 16
            cropped_y2 = icons_image.height - y

            area = (cropped_x, cropped_y, cropped_x2, cropped_y2)
            cropped_image = icons_image.crop(area)
            cropped_image.save(os.path.join('out/talents/image/', str(icon_index) + '.png'))
            icon_index += 1

    # Create json
    with open('out/talents/talent-data.json', 'w') as file:
        file.write(json.dumps(talent_data))
