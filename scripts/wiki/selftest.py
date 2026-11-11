#!/usr/bin/env python3
"""Proves compare.py is not vacuously clean: corrupt a copy of our data and check every check fires.
Run from scripts/ after wiki/fetch.py:  python3 wiki/selftest.py
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = '../src/app/data'


def main():
    tmp = tempfile.mkdtemp()
    try:
        data = {n: json.load(open(os.path.join(SRC, n))) for n in ('item-data.json', 'condition-data.json', 'talent-data.json')}
        items = data['item-data.json']['items']
        weapon = next(k for k, v in items.items() if v.get('damage') and v['damage']['range'][0] > 10 and v.get('cooldown'))
        items[weapon]['damage']['range'] = [1, 2]
        items[weapon]['cooldown'] += 5
        items[weapon]['rarity'] = 4 if items[weapon]['rarity'] != 4 else 0
        items[weapon]['name'] += ' X'
        data['condition-data.json'][next(iter(data['condition-data.json']))]['description'] += ' X'
        data['talent-data.json']['0'][0]['increment'] += 7
        data['talent-data.json']['0'][1]['conditionId'] += 1
        sets = data['item-data.json']['setBonuses']
        first = next(iter(sets))
        sets[first]['pieces'] = sets[first]['pieces'][:-1]
        for n, d in data.items():
            json.dump(d, open(os.path.join(tmp, n), 'w'))
        subprocess.run([sys.executable, os.path.join(HERE, 'compare.py'), '--ours', tmp, '--out', tmp], check=True,
                       stdout=subprocess.DEVNULL)
        found = {(x['area'], x['kind'], x['key']) for x in json.load(open(os.path.join(tmp, 'report.json')))['findings']}
        expect = [('item', 'damage', weapon), ('item', 'attack_rate', weapon), ('item', 'rarity', weapon),
                  ('item', 'name', weapon), ('talent', 'increment', '0/0'), ('talent', 'condition', '0/1'),
                  ('set', 'pieces', first)]
        missing = [e for e in expect if e not in found]
        cond = [x for x in found if x[:2] == ('condition', 'description')]
        if missing or not cond:
            print('SELFTEST FAILED, checks that did not fire:', missing, '' if cond else 'condition description')
            sys.exit(1)
        print('selftest ok: all %d injected differences detected' % (len(expect) + 1))
    finally:
        shutil.rmtree(tmp)


if __name__ == '__main__':
    main()
