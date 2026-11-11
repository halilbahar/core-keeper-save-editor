"""MCP server exposing the AssetRipper export to Claude. Run from scripts/ (see .mcp.json in the repo root)."""
import os

from mcp.server.fastmcp import FastMCP

import dump
import util

# The dump paths are relative to scripts/
os.chdir(os.path.dirname(os.path.abspath(__file__)))

mcp = FastMCP('core-keeper-dump')


@mcp.tool()
def resolve_guid(guid: str) -> str:
    """Resolve a Unity asset guid (from a `{fileID, guid}` reference) to its exported file path."""
    return dump.resolve(guid) or 'not found'


@mcp.tool()
def sprite_info(guid: str) -> dict:
    """Resolve a sprite guid to its atlas texture guid/path and pixel rect."""
    s = dump.read_sprite(guid)
    if s:
        s['texture_path'] = dump.resolve(s['texture_guid'])
    return s or {'error': 'not a sprite asset'}


@mcp.tool()
def find_prefab(query: str) -> list[str]:
    """Find prefab files by numeric objectID, ObjectID enum name (e.g. 'CopperPickaxe'), or file name substring."""
    return dump.find_prefab(query)


@mcp.tool()
def read_file(path: str, start: int = 1, count: int = 200) -> str:
    """Read `count` lines from an exported asset or decompiled .cs file (path as returned by other tools), with line numbers."""
    return dump.read_lines(path, start, count)


@mcp.tool()
def search(text: str, subdir: str = '', limit: int = 50) -> list[str]:
    """Fixed-string search in exported prefabs/assets/metas. `subdir` limits to e.g. 'GameObject' or 'Resources'."""
    return [f'{p}:{n}: {l}' for p, n, l in dump.search(text, subdir, limit)]


@mcp.tool()
def search_code(text: str, assembly: str = '', limit: int = 50) -> list[str]:
    """Fixed-string search in the decompiled game C# (all Pug* assemblies). `assembly` limits to e.g. 'Pug.Other'. Read hits with read_file."""
    return [f'{p}:{n}: {l}' for p, n, l in dump.search_code(text, assembly, limit)]


@mcp.tool()
def find_class(query: str) -> list[str]:
    """Find decompiled C# files by type name substring (e.g. 'ConditionUI'). Read them with read_file."""
    return dump.find_class(query)


@mcp.tool()
def enum_values(assembly: str, name: str) -> dict:
    """Dump a .NET enum from a game assembly, e.g. assembly 'Pug.Base.dll', name 'ObjectID'."""
    return util.get_enum(assembly, name)


@mcp.tool()
def find_types(assembly: str, query: str) -> list[str]:
    """Find .NET type names in a game assembly by substring."""
    return dump.find_types(assembly, query)


@mcp.tool()
def type_fields(assembly: str, name: str) -> list[str]:
    """List the field names of a .NET type (name without namespace)."""
    return dump.type_fields(assembly, name)


if __name__ == '__main__':
    mcp.run()
