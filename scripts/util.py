import logging
import os
import pickle
from typing import TypedDict

import dnfile
from unityparser import UnityDocument

CACHE_FOLDER = '.cache'
GAME_ASSEMBLIES = 'dump/CoreKeeper/AuxiliaryFiles/GameAssemblies'
os.makedirs(CACHE_FOLDER, exist_ok=True)

logger = logging.getLogger('util')


class Translation(TypedDict):
    term: str
    value: str


def load_cache(name: str) -> object:
    try:
        with open(os.path.join(CACHE_FOLDER, name), 'rb') as f:
            value = pickle.load(f)
            logger.info('Successfully loaded value from: %s' % name)
            return value
    except:
        logger.error('Failed to loaded value from: %s' % name)


def set_cache(name: str, value) -> None:
    with open(os.path.join(CACHE_FOLDER, name), 'wb') as f:
        try:
            pickle.dump(value, f)
            logger.info('Successfuly dumped value to: %s' % name)
        except:
            logger.error('Failed to dump value to: %s' % name)
            pass


def get_translations() -> [Translation]:
    translations: [Translation] = load_cache('language')
    if translations is not None:
        return translations

    behaviour_ = UnityDocument.load_yaml('dump/CoreKeeper/ExportedProject/Assets/Resources/I2Languages.asset').filter(
        class_names=('MonoBehaviour',)
    )[0]
    m_terms = behaviour_.mSource['mTerms']

    translations = []
    for term in m_terms:
        translations.append({'term': term['Term'], 'value': term['Languages'][0]})

    set_cache('language', translations)
    return translations


def get_enum(assembly: str, name: str) -> dict:
    """Reads the enum `name` from a game assembly (AssetRipper no longer decompiles them to .cs)."""
    metadata = dnfile.dnPE(os.path.join(GAME_ASSEMBLIES, assembly)).net.mdtables
    constants = {(c.Parent.table.name, c.Parent.row_index): c.Value for c in metadata.Constant}
    enum_type = next(t for t in metadata.TypeDef if t.TypeName == name)

    result = {}
    for field in enum_type.FieldList:
        if field.row.Name == 'value__':
            continue
        value = constants[('Field', field.row_index)].value
        result[int.from_bytes(value, 'little', signed=True)] = str(field.row.Name)

    return result


def first_ingredient_is_primary(ingredient1, ingredient2):
    var1 = ingredient1 * 2 + 0x157b9 + ingredient2
    var1 = ((var1 ^ 0x3d0000) >> 0x10 ^ var1) * 9
    var2 = (var1 >> 4 ^ var1) * 0x27d4eb2d
    var2 = var2 >> 0xf ^ var2
    var2 = var2 ^ var2 << 0xd
    var2 = var2 ^ var2 >> 0x11
    var1 = ingredient2 * 2 + 0x157b9 + ingredient1
    var1 = ((var1 ^ 0x3d0000) >> 0x10 ^ var1) * 9
    var1 = (var1 >> 4 ^ var1) * 0x27d4eb2d
    var1 = var1 >> 0xf ^ var1
    var1 = var1 ^ var1 << 0xd
    var1 = var1 ^ var1 >> 0x11
    return ((var1 << 5 ^ var1) >> 9 | 0x3f800000) - 1.0 < ((var2 << 5 ^ var2) >> 9 | 0x3f800000) - 1.0


def get_food(first_object_id, second_object_id):
    first_ingredient_primary = first_ingredient_is_primary(first_object_id, second_object_id)
    if first_ingredient_primary:
        result_ingredient1 = first_object_id
        result_ingredient2 = second_object_id
    else:
        result_ingredient1 = second_object_id
        result_ingredient2 = first_object_id

    return result_ingredient1 * 10000 + result_ingredient2
