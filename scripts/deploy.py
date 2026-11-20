#!/usr/bin/env python3
import os
from os import path
from re import sub
from shutil import copytree, copy2, rmtree

from PIL import Image


# https://stackoverflow.com/a/12514470/11125147
def copy_to(src, src_folder, dst_folder, dst=None):
    if dst is None:
        dst = src

    s = path.join('out', os.path.join(src_folder, src))
    d = path.join(dst_folder, dst)
    if path.isdir(s):
        copytree(s, d, False, None)
    else:
        copy2(s, d)


def copy_to_assets(src, src_folder, dst=None):
    copy_to(src, src_folder, '../src/assets', dst=dst)


def copy_to_data(src, src_folder, dst=None):
    copy_to(src, src_folder, '../src/app/data', dst=dst)


if __name__ == '__main__':
    # Copy items
    if os.path.isdir('out/item'):
        copy_to_data('item-data.json', 'item')
        copy_to_data('item-descriptions.json', 'item')
        copy_to_data('item-categories.json', 'item')
        copy_to_assets('item-spritesheet.webp', 'item')
        # Replace variables
        with open('../src/variables.css', 'r') as file:
            file_data = file.read()
        # Replace the target string
        item_spritesheet = Image.open('out/item/item-spritesheet.webp')
        for name, value in (('columns', item_spritesheet.size[0] // 16), ('rows', item_spritesheet.size[1] // 16)):
            file_data = sub(r'--spritesheet-%s: \d+;' % name, '--spritesheet-%s: %d;' % (name, value), file_data)
        # Write the file out again
        with open('../src/variables.css', 'w') as file:
            file.write(file_data)

    if os.path.isdir('out/talents'):
        copy_to_data('talent-data.json', 'talents')
        # Delete old talents
        rmtree('../src/assets/talents', ignore_errors=True)
        # Copy new talents
        copy_to_assets('image', 'talents', dst='talents')

    if os.path.isdir('out/conditions'):
        copy_to_data('condition-data.json', 'conditions')
        rmtree('../src/assets/conditions', ignore_errors=True)
        copy_to_assets('icon', 'conditions', dst='conditions')

    if os.path.isdir('out/pets'):
        # One json per table, the icons next to the talent icons.
        for name in ('levels', 'talents', 'pets', 'mounts', 'saddles', 'cattle'):
            copy_to_data(name + '.json', 'pets', dst='pet-' + name + '.json')
        rmtree('../src/assets/pets', ignore_errors=True)
        copy_to_assets('image', 'pets', dst='pets')
        copy_to_assets('skins', 'pets', dst='pets/skins')

    if os.path.isdir('out/pouches'):
        copy_to_data('pouch-data.json', 'pouches')

    if os.path.isdir('out/food'):
        # Lazy-loaded by the cook dialog, so it stays out of data/index.ts.
        copy_to_data('food-data.json', 'food')
