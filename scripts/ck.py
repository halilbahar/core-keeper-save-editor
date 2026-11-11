"""Query tool for the AssetRipper export (run from scripts/): venv/bin/python ck.py <command> ..."""
import argparse
import json

import dump
import util


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest='cmd', required=True)
    sub.add_parser('guid', help='resolve a guid to its asset path').add_argument('guid')
    s = sub.add_parser('prefab', help='find prefabs by objectID, ObjectID name or file name substring')
    s.add_argument('query')
    s.add_argument('--show', action='store_true', help='print the first match')
    s = sub.add_parser('find', help='fixed-string search in the export')
    s.add_argument('text')
    s.add_argument('--dir', default='', help='subdirectory of Assets, e.g. GameObject')
    s = sub.add_parser('code', help='fixed-string search in the decompiled C#')
    s.add_argument('text')
    s.add_argument('--assembly', default='', help='e.g. Pug.Other')
    s = sub.add_parser('class', help='find decompiled .cs files by type name substring')
    s.add_argument('query')
    s = sub.add_parser('read', help='print lines of an exported file or decompiled .cs')
    s.add_argument('path')
    s.add_argument('--start', type=int, default=1)
    s.add_argument('--count', type=int, default=200)
    s = sub.add_parser('enum', help='dump an enum')
    s.add_argument('assembly')
    s.add_argument('name')
    s = sub.add_parser('types', help='find types in an assembly')
    s.add_argument('assembly')
    s.add_argument('query')
    s = sub.add_parser('fields', help='list fields of a type')
    s.add_argument('assembly')
    s.add_argument('name')
    s = sub.add_parser('sprite', help='resolve a sprite guid to texture + rect')
    s.add_argument('guid')
    a = p.parse_args()

    if a.cmd == 'guid':
        print(dump.resolve(a.guid))
    elif a.cmd == 'prefab':
        paths = dump.find_prefab(a.query)
        print('\n'.join(paths) or 'no match')
        if a.show and paths:
            print(dump.read_lines(paths[0], 1, 100000))
    elif a.cmd == 'find':
        for path, no, line in dump.search(a.text, a.dir):
            print(f'{path}:{no}: {line}')
    elif a.cmd == 'code':
        for path, no, line in dump.search_code(a.text, a.assembly):
            print(f'{path}:{no}: {line}')
    elif a.cmd == 'class':
        print('\n'.join(dump.find_class(a.query)) or 'no match')
    elif a.cmd == 'read':
        print(dump.read_lines(a.path, a.start, a.count))
    elif a.cmd == 'enum':
        print(json.dumps(util.get_enum(a.assembly, a.name), indent=1))
    elif a.cmd == 'types':
        print('\n'.join(dump.find_types(a.assembly, a.query)))
    elif a.cmd == 'fields':
        print('\n'.join(dump.type_fields(a.assembly, a.name)))
    elif a.cmd == 'sprite':
        print(json.dumps(dump.read_sprite(a.guid), indent=1))


if __name__ == '__main__':
    main()
