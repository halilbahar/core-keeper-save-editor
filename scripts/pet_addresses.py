#!/usr/bin/env python3
"""Writes src/app/data/pet-addresses.json: the 128-bit asset IDs current saves use for pet skins and talents.

The game converts older saves with two lists, PetSkinIndexToDataBlockMapping (pet and skin index -> ID) and
PetTalentLegacyIDMapping (talent number -> ID). Both are plain lists in resources.assets, which is only read. The numbers
are the ones pet-pets.json and pet-talents.json use. Halves are written as text because they exceed 2^53.

Usage: pet_addresses.py "<Core Keeper>/CoreKeeper_Data/resources.assets"
"""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / 'src/app/data/pet-addresses.json'


class Reader:
    """Reads the fields behind the name of an asset (Unity writes them little-endian, aligned to 4 bytes)."""

    def __init__(self, data, name):
        key = struct.pack('<I', len(name)) + name.encode()
        if data.count(key) != 1:
            sys.exit('Expected exactly one asset called %s' % name)
        self.data = data
        self.pos = (data.index(key) + len(key) + 3) & ~3

    def read(self, fmt):
        values = struct.unpack_from('<' + fmt, self.data, self.pos)
        self.pos += struct.calcsize('<' + fmt)
        return values

    def count(self):
        count = self.read('i')[0]
        if not 0 <= count <= 1000:
            sys.exit('Unexpected list length %d, the format has changed' % count)
        return count

    def address(self):
        low, high = self.read('qq')
        if low == 0 and high == 0:
            sys.exit('Empty ID, the format has changed')
        return [str(low), str(high)]


def read_tables(data):
    reader = Reader(data, 'PetSkinIndexToDataBlockMapping')
    skins = {}
    for _ in range(reader.count()):
        pet = reader.read('i')[0]
        skins[pet] = [reader.address() for _ in range(reader.count())]
    reader = Reader(data, 'PetTalentLegacyIDMapping')
    talents = {}
    for _ in range(reader.count()):
        talent = reader.read('i')[0]
        talents[talent] = reader.address()
    return skins, talents


def main(source):
    skins, talents = read_tables(source.read_bytes())
    result = {
        'skins': {pet: ids for pet, ids in sorted(skins.items()) if ids},
        'talents': dict(sorted(talents.items())),
    }
    with open(OUTPUT, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(result, f, indent=1)
        f.write('\n')
    print('%d pets, %d talents -> %s' % (len(result['skins']), len(talents), OUTPUT.relative_to(ROOT)))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
