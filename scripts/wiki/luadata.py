"""Parse Lua *data* modules (`return { ... }` of literals) into Python without executing any Lua.

Supports: tables ({a=1, [0]=2, "x", nested}), strings (quoted, escapes), numbers, true/false/nil, comments.
Raises ValueError on anything else (function calls, variables, operators) so code in a module is never
silently misread. Tables with only positional entries become lists; tables with explicit integer keys
become dicts keyed by int; otherwise dicts keyed by str.
"""
import re

_TOKEN = re.compile(r'''
    (?P<ws>\s+)
  | (?P<lcomment>--\[(?P<eq>=*)\[.*?\](?P=eq)\])
  | (?P<comment>--[^\n]*)
  | (?P<lstring>\[(?P<seq>=*)\[.*?\](?P=seq)\])
  | (?P<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')
  | (?P<number>-?(?:0[xX][0-9a-fA-F]+|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+))
  | (?P<name>[A-Za-z_][A-Za-z0-9_]*)
  | (?P<punct>[{}\[\]=,;])
''', re.X | re.S)

_ESC = {'n': '\n', 't': '\t', 'r': '\r', '\\': '\\', '"': '"', "'": "'", '0': '\0'}


def _unescape(s: str) -> str:
    return re.sub(r'\\(.)', lambda m: _ESC.get(m.group(1), m.group(1)), s[1:-1])


def _tokens(src: str):
    pos = 0
    while pos < len(src):
        m = _TOKEN.match(src, pos)
        if not m:
            raise ValueError('unsupported Lua syntax at offset %d: %r' % (pos, src[pos:pos + 40]))
        pos = m.end()
        kind = m.lastgroup
        if kind in ('ws', 'comment', 'lcomment', 'eq', 'seq'):
            continue
        text = m.group()
        if m.group('lstring') is not None:
            yield 'string', re.sub(r'^\[=*\[\n?|\]=*\]$', '', text)
        elif m.group('string') is not None:
            yield 'string', _unescape(text)
        elif m.group('number') is not None:
            yield 'number', float(int(text, 16)) if text.lower().startswith(('0x', '-0x')) else float(text)
        else:
            yield kind, text


def parse(src: str):
    toks = list(_tokens(src))
    i = 0
    # skip everything up to the first `return`
    while i < len(toks) and toks[i] != ('name', 'return'):
        i += 1
    if i == len(toks):
        raise ValueError('no `return` found')
    i += 1

    def value(i):
        kind, text = toks[i]
        if kind == 'punct' and text == '{':
            return table(i + 1)
        if kind in ('string', 'number'):
            if kind == 'number' and text == int(text):
                text = int(text)
            return text, i + 1
        if kind == 'name' and text in ('true', 'false', 'nil'):
            return {'true': True, 'false': False, 'nil': None}[text], i + 1
        raise ValueError('unsupported value %r (not a literal)' % (text,))

    def table(i):
        positional, keyed = [], {}
        while True:
            kind, text = toks[i]
            if (kind, text) == ('punct', '}'):
                i += 1
                break
            if (kind, text) in (('punct', ','), ('punct', ';')):
                i += 1
                continue
            if (kind, text) == ('punct', '['):
                key, i = value(i + 1)
                if toks[i] != ('punct', ']'):
                    raise ValueError('expected ]')
                if toks[i + 1] != ('punct', '='):
                    raise ValueError('expected =')
                keyed[key], i = value(i + 2)
            elif kind == 'name' and toks[i + 1] == ('punct', '=') and text not in ('true', 'false', 'nil'):
                keyed[text], i = value(i + 2)
            else:
                v, i = value(i)
                positional.append(v)
        if positional and not keyed:
            return positional, i
        if positional:
            keyed.update({k + 1: v for k, v in enumerate(positional)})
        return keyed, i

    result, i = value(i)
    # Anything after the returned table (e.g. helper code) is ignored only if it is not part of the value
    return result
