#!/usr/bin/env python3
"""Every food the cooking pot can make: name, effects and a recoloured icon per ingredient pair.

The pot does not store recipes. A dish is the pair of ingredients that went into it, packed into the item's
`variation` (primary << 16 | secondary), and everything else is derived from the two ingredients. This script
ports that derivation from the decompiled game, so it is the place to look when a game update changes it:

* which ingredient is primary:  CookedFoodCD.GetPrimaryIngredient / FirstIngredientIsPrimary
* the dish and its icon:        the primary ingredient's `turnsIntoFood`; ColorReplacer swaps the dish's 8 palette
                                colors for the primary's 4 (first) and the secondary's 4 ingredient colors
* the effects:                  ConditionUIExtensions.GetConditionsOnConsume (dish + both ingredients, "when cooked")
* the name:                     PlayerController.GetObjectName: foodFormat(adjective of secondary, noun of primary, dish)

Output: out/food/food-data.json and out/food/image/<dish objectID>/<variation>.png
"""
import json
import logging
import math
import os
import struct

from PIL import Image
from unityparser import UnityDocument

import items
import util

logger = logging.getLogger('food')

OUT = 'out/food'
CONDITIONS_TABLE = 'dump/CoreKeeper/ExportedProject/Assets/Resources/ConditionsTable.asset'

RARE, EPIC = 2, 3
# Constants.rareCookedFoodStatsMultiplier / epicCookedFoodStatsMultiplier
RARITY_MULTIPLIER = {RARE: 1.25, EPIC: 1.5}
# Bonus when both ingredients are "must be primary" ones (golden plants, Starlight Nautilus)
PRIMARY_ONLY_BONUS = 1.15
SEED = 87931
INGREDIENT_ENCODING_SHIFT = 16
INCREASED_MAX_HEALTH_PERMANENT = 16
GOLDEN_PLANTS = range(8100, 8150)  # ObjectIDExtensions.IsGoldenPlant

# CookedFoodCD.IsIngredientObsolete (by enum name; the '2' variants are the live ones)
OBSOLETE_INGREDIENT_NAMES = ('GiantMushroom', 'AmberLarva')
# PlayerController.GetAnyObjectIDReplaceForNameAndDesc
NAME_REPLACEMENTS = {'GiantMushroom2': 'GiantMushroom', 'AmberLarva2': 'AmberLarva'}


def f32(x: float) -> float:
    """Rounds to float32 like the game's float maths."""
    return struct.unpack('f', struct.pack('f', x))[0]


def _wang_hash(x: int) -> int:
    x = ((x ^ 61) ^ (x >> 16)) & 0xFFFFFFFF
    x = (x * 9) & 0xFFFFFFFF
    x = (x ^ (x >> 4)) & 0xFFFFFFFF
    x = (x * 0x27d4eb2d) & 0xFFFFFFFF
    return (x ^ (x >> 15)) & 0xFFFFFFFF


def _first_random_float_bits(index: int) -> int:
    """Mantissa bits of `Unity.Mathematics.Random.CreateFromIndex(index).NextFloat()`.

    CreateFromIndex hashes `index + 62`, the constructor advances the xorshift state once and NextFloat then
    returns that state's top 23 bits as the fraction. The fractions are only ever compared, so the bits will do.
    """
    state = _wang_hash((index + 62) & 0xFFFFFFFF)
    state ^= (state << 13) & 0xFFFFFFFF
    state ^= state >> 17
    state ^= (state << 5) & 0xFFFFFFFF
    return state >> 9


class Pot:
    def __init__(self, object_names: dict):
        self.starlight_nautilus = next(k for k, v in object_names.items() if v == 'StarlightNautilus')

    def must_be_primary(self, ingredient: int) -> bool:
        return ingredient in GOLDEN_PLANTS or ingredient == self.starlight_nautilus

    def primary_and_secondary(self, a: int, b: int) -> tuple:
        if self.must_be_primary(a) != self.must_be_primary(b):
            return (a, b) if self.must_be_primary(a) else (b, a)
        first_is_primary = _first_random_float_bits(a * 2 + b + SEED) > _first_random_float_bits(b * 2 + a + SEED)
        return (a, b) if first_is_primary else (b, a)

    def variation(self, a: int, b: int) -> int:
        primary, secondary = self.primary_and_secondary(a, b)
        return primary << INGREDIENT_ENCODING_SHIFT | secondary


def hex_color(color) -> str:
    return '#%02x%02x%02x' % rgb(color)


def rgb(color) -> tuple:
    return tuple(round(color[c] * 255) for c in 'rgb')


def get_permanent_conditions() -> set:
    """Condition ids whose value is not scaled by the dish's rarity."""
    table = UnityDocument.load_yaml(CONDITIONS_TABLE).data[0]
    return {c['Id'] for category in table.conditionCategories for c in category['conditions']
            if c['isPermanent'] == 1}


def merge_conditions(sources: list, factor: float, permanent: set) -> list:
    """GetConditionsOnConsume without the player's own skills: the dish and both ingredients, merged by id."""
    merged = {}
    for source in sources:
        for entry in source['values']:
            data = entry['conditionDataWhenCooked']
            condition_id = data['conditionID']
            if condition_id == 0:
                continue
            value = data['value'] if condition_id in permanent else round(f32(data['value'] * factor))
            current = merged.get(condition_id)
            if current is None or (condition_id != INCREASED_MAX_HEALTH_PERMANENT and current['value'] < value):
                merged[condition_id] = {'id': condition_id, 'value': value, 'duration': data['duration']}
            elif condition_id == INCREASED_MAX_HEALTH_PERMANENT:
                current['value'] += value
    return [{'id': c['id'], 'value': c['value'], 'duration': duration_seconds(c['duration'])}
            for _, c in sorted(merged.items())]


def duration_seconds(duration):
    """YAML keeps an infinite duration as the string 'Infinity'; None means it never runs out."""
    return None if math.isinf(float(duration)) else duration


def recolor(icon: Image.Image, source: list, target: list) -> Image.Image:
    """ColorReplacer: exact source colors become the target colors, everything else stays."""
    mapping = dict(zip(source, target))
    result = icon.convert('RGBA')
    pixels = result.load()
    for x in range(result.width):
        for y in range(result.height):
            r, g, b, a = pixels[x, y]
            if a and (r, g, b) in mapping:
                pixels[x, y] = mapping[(r, g, b)] + (a,)
    return result


def strip_rarity(name: str) -> str:
    return name[:-4] if name.endswith(('Rare', 'Epic')) else name


def main():
    infos = {i['objectID']: i for i in items.get_objectinfo_monobehaviour()}
    object_names = util.get_enum('Pug.Base.dll', 'ObjectID')
    translations = {t['term']: t['value'] for t in util.get_translations()}
    textures = items.get_textures()
    permanent = get_permanent_conditions()
    pot = Pot(object_names)

    def name_of(object_id: int) -> str:
        name = object_names[object_id]
        return NAME_REPLACEMENTS.get(name, name)

    def translate(term: str) -> str:
        if term not in translations:
            raise KeyError('missing translation: ' + term)
        return translations[term]

    ingredients = {i: info for i, info in infos.items()
                   if 'ingredient' in info and object_names[i] not in OBSOLETE_INGREDIENT_NAMES}
    dishes = {i: info for i, info in infos.items() if 'cookedFood' in info}
    ids = sorted(ingredients)

    def dish_versions(dish_id: int) -> list:
        """The dish and the rare/epic versions the pot can upgrade it to (same variation)."""
        chain, current = [dish_id], dishes[dish_id]['cookedFood']
        for nxt in (current['rareVersion'], current['epicVersion']):
            if nxt and nxt in dishes:
                chain.append(nxt)
        return chain

    icons = {}
    for dish_id in dishes:
        icons[dish_id] = items.get_icon(dishes[dish_id], textures)
        if icons[dish_id] is None:
            raise RuntimeError('no icon for dish %d' % dish_id)

    recipes = {}
    for a in ids:
        for b in ids:
            variation = pot.variation(a, b)
            if variation in recipes:
                continue
            primary, secondary = pot.primary_and_secondary(a, b)
            dish_id = ingredients[primary]['ingredient']['turnsIntoFood']
            noun = strip_rarity(name_of(primary))
            adjective = strip_rarity(name_of(secondary))
            both_primary_only = pot.must_be_primary(primary) and pot.must_be_primary(secondary)
            palette = [rgb(c) for c in ingredient_colors(ingredients[primary])
                       ] + [rgb(c) for c in ingredient_colors(ingredients[secondary])]

            versions = []
            for version_id in dish_versions(dish_id):
                info = dishes[version_id]
                rarity = info['rarity']
                factor = f32(f32(RARITY_MULTIPLIER.get(rarity, 1.0)) * (PRIMARY_ONLY_BONUS if both_primary_only else 1.0))
                dish_name = translate('Items/' + strip_rarity(name_of(version_id)))
                name = translate('foodFormat').format(
                    translate('FoodAdjectives/' + adjective), translate('FoodNouns/' + noun), dish_name)
                if rarity in RARITY_MULTIPLIER:
                    name = translate('rareItemFormat').format(translate('Rarity/' + ('Rare' if rarity == RARE else 'Epic')), name)
                versions.append({
                    'objectID': version_id,
                    'rarity': rarity,
                    'name': name,
                    'conditions': merge_conditions(
                        [info['cookedFood'], ingredients[primary]['ingredient'], ingredients[secondary]['ingredient']],
                        factor, permanent),
                })
                folder = os.path.join(OUT, 'image', str(version_id))
                os.makedirs(folder, exist_ok=True)
                source = [rgb(c) for c in info['cookedFood']['colors']]
                recolor(icons[version_id], source, palette).save(os.path.join(folder, '%d.png' % variation))

            recipes[variation] = {'variation': variation, 'primary': primary, 'secondary': secondary,
                                  'versions': versions}

    result = {
        'ingredients': {i: {'name': translate('Items/' + name_of(i)),
                            'type': info['ingredient']['ingredientType'],
                            'colors': [hex_color(c) for c in ingredient_colors(info)]}
                        for i, info in ingredients.items()},
        'dishColors': {i: [hex_color(c) for c in info['cookedFood']['colors']] for i, info in dishes.items()},
        'recipes': [recipes[v] for v in sorted(recipes)],
    }
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'food-data.json'), 'w') as file:
        json.dump(result, file)
    logger.warning('%d ingredients, %d recipes', len(ingredients), len(recipes))


def ingredient_colors(info: dict) -> list:
    ingredient = info['ingredient']
    return [ingredient[k] for k in ('brightestColor', 'brightColor', 'darkColor', 'darkestColor')]


if __name__ == '__main__':
    logging.basicConfig()
    main()
