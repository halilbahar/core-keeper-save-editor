"""Walk the AssetRipper export: guid -> asset path index and sprite resolution.

This is the foundation for the query tool (ck.py / MCP server) as well as items.py.
"""
import os
import re
from glob import iglob

import util

ASSETS = 'dump/CoreKeeper/ExportedProject/Assets'
SOURCE = 'dump/src'  # C# decompiled by decompile.sh
_GUID_RE = re.compile(r'^guid: ([0-9a-f]{32})', re.M)
_guids = None


def guid_index() -> dict:
    """guid -> asset path (relative to cwd) for every .meta in the export. Cached."""
    global _guids
    if _guids is None:
        _guids = util.load_cache('guid_index')
        if _guids is None:
            _guids = {}
            for meta in iglob(os.path.join(ASSETS, '**', '*.meta'), recursive=True):
                with open(meta, 'r', errors='replace') as f:
                    m = _GUID_RE.search(f.read(200))
                if m:
                    _guids[m.group(1)] = meta[:-5]
            util.set_cache('guid_index', _guids)
    return _guids


def resolve(guid: str) -> str | None:
    return guid_index().get(guid)


def read_sprite(guid: str) -> dict | None:
    """Parse a split Sprite asset (AssetRipper 2.0): rect, pixels-per-unit and the guid of its texture."""
    path = resolve(guid)
    if path is None or '/Sprite/' not in path:
        return None
    with open(path, 'r', errors='replace') as f:
        text = f.read()
    rect = re.search(r'm_Rect:.*?x: (\S+)\s+y: (\S+)\s+width: (\S+)\s+height: (\S+)', text, re.S)
    ppu = re.search(r'm_PixelsToUnits: (\S+)', text)
    tex = re.search(r'm_RD:.*?texture: \{fileID: \d+, guid: ([0-9a-f]{32})', text, re.S)
    if not (rect and ppu and tex):
        return None
    x, y, w, h = (float(v) for v in rect.groups())
    return {'rect': {'x': x, 'y': y, 'width': w, 'height': h},
            'pixels_per_unit': float(ppu.group(1)), 'texture_guid': tex.group(1)}


# ---------------------------------------------------------------------------------------------------------------
# Query helpers shared by the ck.py CLI and the MCP server (mcp_server.py)
# ---------------------------------------------------------------------------------------------------------------
import subprocess

import dnfile

_OBJECT_ID_RE = re.compile(r'objectInfo:.*?\n\s+objectID: (\d+)', re.S)
_prefabs = None


def object_index() -> dict:
    """objectID -> [prefab paths]. Prefabs are discovered by their `objectInfo:` field. Cached."""
    global _prefabs
    if _prefabs is None:
        _prefabs = util.load_cache('object_index')
        if _prefabs is None:
            _prefabs = {}
            for path in iglob(os.path.join(ASSETS, 'GameObject', '*.prefab')):
                with open(path, 'r', errors='replace') as f:
                    m = _OBJECT_ID_RE.search(f.read())
                if m:
                    _prefabs.setdefault(int(m.group(1)), []).append(path)
            util.set_cache('object_index', _prefabs)
    return _prefabs


def find_prefab(query: str) -> list:
    """Prefab paths by objectID (digits), ObjectID enum name, or prefab file name substring."""
    if query.isdigit():
        return object_index().get(int(query), [])
    names = {v: k for k, v in util.get_enum('Pug.Base.dll', 'ObjectID').items()}
    if query in names:
        return object_index().get(names[query], [])
    needle = query.lower()
    return sorted(p for p in iglob(os.path.join(ASSETS, '**', '*.prefab'), recursive=True)
                  if needle in os.path.basename(p).lower())


def search(text: str, subdir: str = '', limit: int = 50) -> list:
    """Fixed-string search through the exported assets. Returns [(path, line_no, line)]."""
    root = os.path.join(ASSETS, subdir)
    out = subprocess.run(['grep', '-rnF', '--include=*.prefab', '--include=*.asset', '--include=*.meta',
                          '--include=*.unity', '-m', '3', '--', text, root],
                         capture_output=True, text=True, errors='replace').stdout.splitlines()
    results = []
    for line in out[:limit]:
        path, _, rest = line.partition(':')
        no, _, content = rest.partition(':')
        results.append((path, int(no), content.strip()[:200]))
    return results


def read_lines(path: str, start: int = 1, count: int = 200) -> str:
    """Read part of an exported asset or decompiled source file. Only paths under those two roots are allowed."""
    real = os.path.realpath(path)
    if not any(real.startswith(os.path.realpath(root) + os.sep) for root in (ASSETS, SOURCE)):
        raise ValueError('path must be inside %s or %s' % (ASSETS, SOURCE))
    with open(real, 'r', errors='replace') as f:
        lines = f.readlines()
    return ''.join('%d: %s' % (start + i, l) for i, l in enumerate(lines[start - 1:start - 1 + count]))


def search_code(text: str, assembly: str = '', limit: int = 50) -> list:
    """Fixed-string search through the decompiled C#. Returns [(path, line_no, line)]."""
    out = subprocess.run(['grep', '-rnF', '--include=*.cs', '-m', '5', '--', text, os.path.join(SOURCE, assembly)],
                         capture_output=True, text=True, errors='replace').stdout.splitlines()
    results = []
    for line in out[:limit]:
        path, _, rest = line.partition(':')
        no, _, content = rest.partition(':')
        results.append((path, int(no), content.strip()[:200]))
    return results


def find_class(query: str, limit: int = 50) -> list:
    """Decompiled .cs files whose file name (type name) contains `query` (case-insensitive)."""
    needle = query.lower()
    return sorted(p for p in iglob(os.path.join(SOURCE, '*', '**', '*.cs'), recursive=True)
                  if needle in os.path.basename(p).lower())[:limit]


def _typedefs(assembly: str):
    pe = dnfile.dnPE(os.path.join(util.GAME_ASSEMBLIES, assembly))
    return pe.net.mdtables.TypeDef


def find_types(assembly: str, query: str, limit: int = 50) -> list:
    """Type names in an assembly containing `query` (case-insensitive)."""
    q = query.lower()
    return [f'{t.TypeNamespace}.{t.TypeName}'.lstrip('.') for t in _typedefs(assembly) if q in str(t.TypeName).lower()][:limit]


def type_fields(assembly: str, name: str) -> list:
    """Field names of a .NET type (name without namespace)."""
    t = next((t for t in _typedefs(assembly) if t.TypeName == name), None)
    if t is None:
        raise KeyError('type %s not found in %s' % (name, assembly))
    return [str(f.row.Name) for f in t.FieldList]
