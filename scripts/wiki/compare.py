#!/usr/bin/env python3
"""Deterministic diff: our committed/generated data vs the wiki's Lua data modules.

Run from scripts/ after wiki/fetch.py:  python3 wiki/compare.py [--ours ../src/app/data]
Writes wiki/report.json (machine readable, input for the agent template) and wiki/report.md (human summary).
Every finding has a stable key so reports can be diffed between runs. Nothing here needs an LLM.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import luadata  # noqa: E402
import blacklist  # noqa: E402  (scripts/blacklist.py: what items.py / conditions.py drop on purpose)

HERE = os.path.dirname(os.path.abspath(__file__))


def game_condition_names() -> dict:
    """ConditionID enum of the game (needs the dump and dnfile, i.e. scripts/venv); {} when unavailable."""
    try:
        sys.path.insert(0, os.path.join(HERE, '..'))
        import util
        cwd = os.getcwd()
        os.chdir(os.path.join(HERE, '..'))
        try:
            return util.get_enum('Pug.Base.dll', 'ConditionID')
        finally:
            os.chdir(cwd)
    except Exception:
        return {}


def load_module(name: str):
    with open(os.path.join(HERE, 'cache', 'Module_%s.lua' % name.replace('/', '_'))) as f:
        return luadata.parse(f.read())


def norm_text(s: str) -> str:
    """Normalise placeholders / markup so wording differences are real ones."""
    s = re.sub(r'\{0(:\d+)?\}', '%s', s or '').replace('%%', '%')
    s = re.sub(r'<[^>]+>|\[\[|\]\]|\'\'+', '', s)
    return re.sub(r'\s+', ' ', s).strip().lower()


# Wiki object types the editor intentionally does not carry (items.py drops creatures, players, ...)
IGNORED_WIKI_TYPES = {'NonObtainable', 'Creature', 'PlayerType', 'NonUsable'}
GAME_TALENTS = os.path.join(HERE, '..', 'dump/CoreKeeper/ExportedProject/Assets/Resources/SkillTalentsTable.asset')


RARITY = {'Poor': -1, 'Common': 0, 'Uncommon': 1, 'Rare': 2, 'Epic': 3, 'Legendary': 4}


def wiki_items(oi: dict) -> dict:
    """objectID -> wiki entry. Variants share the id; prefer one that has a name (some entries, e.g. the
    Rare/Epic foods, have none)."""
    out = {}
    for key, variants in oi.items():
        for v in (variants.values() if isinstance(variants, dict) else []):
            if isinstance(v, dict) and 'id' in v:
                i = int(v['id'])
                if i not in out or ('name' in v and 'name' not in out[i]):
                    out[i] = {**v, '_key': key}
    return out


def compare_items(ours: dict, oi: dict) -> list:
    w = wiki_items(oi)
    mine = {int(k): v for k, v in ours['items'].items()}
    f = []
    for i in sorted(set(mine) - set(w)):
        f.append(dict(area='item', kind='missing_in_wiki', key=str(i), ours=mine[i]['name']))
    for i in sorted(set(w) - set(mine)):
        if w[i].get('type') in IGNORED_WIKI_TYPES or 'Projectile' in w[i].get('categories', []):
            continue  # not expected in the editor
        if i in blacklist.ITEM_BLACKLIST:
            continue  # dropped on purpose by items.py
        if not w[i].get('name'):
            continue  # nameless wiki placeholder, not a real item
        f.append(dict(area='item', kind='missing_in_ours', key=str(i), wiki=w[i]['name'], wiki_type=w[i].get('type')))
    for i in sorted(set(mine) & set(w)):
        m, x = mine[i], w[i]
        if x.get('name') and norm_text(m['name']) != norm_text(x['name']):
            f.append(dict(area='item', kind='name', key=str(i), ours=m['name'], wiki=x['name']))
        if m.get('description') and x.get('description') and norm_text(m['description']) != norm_text(x['description']):
            f.append(dict(area='item', kind='description', key=str(i), ours=m['description'], wiki=x['description']))
        rarity = RARITY.get(x.get('rarity'))
        if rarity is not None and rarity != m['rarity']:
            f.append(dict(area='item', kind='rarity', key=str(i), name=m['name'], ours=m['rarity'], wiki=x['rarity']))
        if x.get('type') != 'NonObtainable' and bool(m['isStackable']) != bool(x.get('stackable', False)):
            f.append(dict(area='item', kind='stackable', key=str(i), name=m['name'],
                          ours=bool(m['isStackable']), wiki=bool(x.get('stackable', False))))
        if isinstance(x.get('durability'), (int, float)) and m['initialAmount'] != x['durability']:
            f.append(dict(area='item', kind='durability', key=str(i), name=m['name'],
                          ours=m['initialAmount'], wiki=x['durability']))
        if x.get('cooldown'):
            rate = round(1 / x['cooldown'], 2)
            if abs(rate - (m.get('cooldown') or 0)) > 0.011:
                f.append(dict(area='item', kind='attack_rate' if m.get('cooldown') else 'attack_rate_missing_in_ours', key=str(i), name=m['name'],
                              ours=m.get('cooldown'), wiki=rate))
        d = m.get('damage')
        if d and sum(d['range']) > 0:
            mid = sum(d['range']) / 2
            lvl = x.get('level')
            tables = [t.get(lvl) for k, t in x.items() if k.endswith('Damage') and isinstance(t, dict) and lvl in t]
            if tables and not any(abs(t - mid) <= max(1, mid * 0.02) for t in tables):
                f.append(dict(area='item', kind='damage', key=str(i), name=m['name'], ours=d['range'],
                              wiki_at_level=tables, level=lvl))
    # object type: map ours (int) to wiki (str) by majority vote, report outliers
    votes = {}
    for i in set(mine) & set(w):
        votes.setdefault(mine[i]['objectType'], Counter())[w[i].get('type')] += 1
    for i in sorted(set(mine) & set(w)):
        t = mine[i]['objectType']
        top = votes[t].most_common(1)[0][0]
        if w[i].get('type') != top:
            f.append(dict(area='item', kind='object_type', key=str(i), name=mine[i]['name'],
                          ours=t, wiki=w[i].get('type'), expected_wiki=top))
    return f


def compare_conditions(ours: dict, ci: dict) -> list:
    w = {int(v['id']): (k, v) for k, v in ci.items() if isinstance(v, dict) and 'id' in v}
    mine = {int(k): v for k, v in ours.items()}
    f = []
    for i in sorted(set(mine) - set(w)):
        f.append(dict(area='condition', kind='missing_in_wiki', key=str(i), ours=mine[i]['description']))
    for i in sorted(set(w) - set(mine) - set(blacklist.CONDITION_BLACKLIST)):
        f.append(dict(area='condition', kind='missing_in_ours', key=str(i), wiki_name=w[i][0],
                      wiki=w[i][1].get('description')))
    names = game_condition_names()
    if not names:
        print('WARNING: ConditionID enum unavailable (run with scripts/venv/bin/python): id_reassigned check skipped', file=sys.stderr)
    for i in sorted(set(mine) & set(w)):
        if names and names.get(i) != w[i][0]:
            # The wiki module maps this id to another condition than the game: report once, skip the rest.
            f.append(dict(area='condition', kind='id_reassigned', key=str(i), wiki_name=w[i][0], game_name=names.get(i)))
            continue
        a, b = norm_text(mine[i]['description']), norm_text(w[i][1].get('description', ''))
        if a != b:
            f.append(dict(area='condition', kind='description', key=str(i), wiki_name=w[i][0],
                          ours=mine[i]['description'], wiki=w[i][1].get('description')))
        if bool(mine[i].get('isUnique')) != bool(w[i][1].get('isUnique')):
            f.append(dict(area='condition', kind='isUnique', key=str(i), wiki_name=w[i][0],
                          ours=mine[i].get('isUnique'), wiki=w[i][1].get('isUnique')))
    return f


def game_talent_table() -> dict:
    """skillID -> [{name, givesCondition, conditionValuePerPoint}] in slot order, from the game's table (needs dump)."""
    text = open(GAME_TALENTS, errors='replace').read()
    table = {}
    for m in re.finditer(r'- skillID: (\d+)\n    skillTalents:\n((?:    - name: .*\n(?:      .*\n)*)+)', text):
        table[int(m.group(1))] = [
            {'name': t[0], 'cond': int(t[1]), 'inc': float(t[2])}
            for t in re.findall(r'- name: (\w+)\n\s+givesCondition: (\d+)\n\s+conditionValuePerPoint: (\S+)', m.group(2))]
    return table


def compare_talents(ours: dict, si: dict, ci: dict) -> list:
    """Per skill slot: wiki talent id vs the game's table, then the condition, increment, name and tier."""
    cond_id = {k: int(v['id']) for k, v in ci.items() if isinstance(v, dict) and 'id' in v}
    skills = {int(s['id']): (name, s) for name, s in si['skills'].items()}
    talents = si['talents']
    game = game_talent_table() if os.path.exists(GAME_TALENTS) else {}
    f = []
    for sid in sorted(set(map(int, ours)) | set(skills) | set(game)):
        name, s = skills.get(sid, (None, {}))
        key = '%d/%s' % (sid, name)
        if sid not in skills:
            f.append(dict(area='talent', kind='skill_missing_in_wiki', key=str(sid)))
            continue
        if str(sid) not in ours:
            f.append(dict(area='talent', kind='skill_missing_in_ours', key=key))
        wt = s.get('talents', {})
        wt = dict(enumerate(wt)) if isinstance(wt, list) else {int(k): v for k, v in wt.items()}
        gt = dict(enumerate(game.get(sid, [])))
        mine = ours.get(str(sid), [])
        if game and len(gt) != len(wt):
            f.append(dict(area='talent', kind='talent_count', key=key, game=len(gt), wiki=len(wt)))
        if len(mine) != len(wt):
            f.append(dict(area='talent', kind='talent_count_ours', key=key, ours=len(mine), wiki=len(wt)))
        for slot in sorted(set(wt) | set(gt)):
            k = '%d/%d' % (sid, slot)
            if game and wt.get(slot) != gt.get(slot, {}).get('name'):
                f.append(dict(area='talent', kind='talent_id', key=k, skill=name,
                              game=gt.get(slot, {}).get('name'), wiki=wt.get(slot)))
            t = talents.get(wt.get(slot))
            if not t:
                continue
            wc = cond_id.get(t.get('condition'))
            o = mine[slot] if slot < len(mine) else None
            g = gt.get(slot)
            if o:
                if wc != o.get('conditionId'):
                    f.append(dict(area='talent', kind='condition', key=k, ours_name=o['name'],
                                  ours=o.get('conditionId'), wiki=wc, wiki_condition=t.get('condition')))
                if t.get('conditionValuePerPoint') != o.get('increment'):
                    f.append(dict(area='talent', kind='increment', key=k, ours_name=o['name'],
                                  ours=o.get('increment'), wiki=t.get('conditionValuePerPoint')))
                if norm_text(t.get('displayName')) != norm_text(o['name']):
                    f.append(dict(area='talent', kind='name', key=k, ours=o['name'], wiki=t.get('displayName')))
            if g and (wc != g['cond'] or t.get('conditionValuePerPoint') != g['inc']):
                f.append(dict(area='talent', kind='wiki_vs_game', key=k, wiki_id=wt[slot],
                              game=[g['cond'], g['inc']], wiki=[wc, t.get('conditionValuePerPoint')]))
    return f


def compare_set_bonuses(ours: dict, sb: dict, ci: dict, oi: dict) -> list:
    """Sets by id: piece lists and per-bonus (required pieces, condition, value)."""
    cond_id = {k: int(v['id']) for k, v in ci.items() if isinstance(v, dict) and 'id' in v}
    key_to_id = {}
    for key, variants in oi.items():
        for v in (variants.values() if isinstance(variants, dict) else []):
            if isinstance(v, dict) and 'id' in v:
                key_to_id.setdefault(key, int(v['id']))
    w = {int(v['id']): (k, v) for k, v in sb['setBonuses'].items()}
    f = []
    for i in sorted(set(map(int, ours)) - set(w)):
        f.append(dict(area='set', kind='missing_in_wiki', key=str(i)))
    for i in sorted(set(w) - set(map(int, ours))):
        f.append(dict(area='set', kind='missing_in_ours', key=str(i), wiki_name=w[i][0]))
    for i in sorted(set(map(int, ours)) & set(w)):
        o, (name, x) = ours[str(i)], w[i]
        pieces = sorted(key_to_id.get(p, -1) for p in x.get('availablePieces', []))
        if pieces != sorted(o['pieces']):
            f.append(dict(area='set', kind='pieces', key=str(i), wiki_name=name, ours=sorted(o['pieces']), wiki=pieces))
        ob = sorted((d['requiredPieces'], d['conditionData']['conditionID'], d['conditionData']['value'])
                    for d in o['data'])
        wb = sorted((b['requiredPieces'], cond_id.get(b['condition']['id'], -1), b['condition'].get('value'))
                    for b in x.get('bonuses', []) if isinstance(b.get('condition'), dict))
        if [b[:2] for b in ob] != [b[:2] for b in wb]:
            f.append(dict(area='set', kind='bonus', key=str(i), wiki_name=name, ours=ob, wiki=wb))
        elif ob != wb:
            f.append(dict(area='set', kind='bonus_value', key=str(i), wiki_name=name, ours=ob, wiki=wb))
    return f


TRIAGED = os.path.join(HERE, 'triaged.json')
ACCEPTED_VERDICTS = ('wiki_stale', 'intended')  # `ours_wrong` and `unknown` always stay open


def fingerprint(x: dict) -> str:
    """Identity of a finding including its values: a triaged finding reopens when ours or the wiki changes."""
    body = {k: v for k, v in x.items() if k not in ('new', 'triaged')}
    return hashlib.sha1(json.dumps(body, sort_keys=True).encode()).hexdigest()[:12]


def finding_id(x: dict) -> str:
    return '%s/%s/%s' % (x['area'], x['kind'], x['key'])


def accept(findings: list, agent_file: str) -> int:
    """Merge verdicts from an agent triage ([{area, kind, key, verdict, evidence}]) into triaged.json."""
    triaged = json.load(open(TRIAGED)) if os.path.exists(TRIAGED) else {}
    by_id = {finding_id(x): x for x in findings}
    by_area_key = {(x['area'], x['key']): x for x in findings if x['kind'] == 'id_reassigned'}
    n = 0
    for v in json.load(open(agent_file)):
        if v['verdict'] not in ACCEPTED_VERDICTS:
            continue
        x = by_id.get('%s/%s/%s' % (v['area'], v['kind'], v['key'])) or by_area_key.get((v['area'], v['key']))
        if x is not None:
            triaged[finding_id(x)] = {'fingerprint': fingerprint(x), 'verdict': v['verdict'], 'reason': v['evidence']}
            n += 1
    json.dump(triaged, open(TRIAGED, 'w'), indent=1, sort_keys=True)
    return n


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--ours', default='../src/app/data')
    p.add_argument('--out', default=HERE, help='where report.json/report.md go')
    p.add_argument('--accept', metavar='TRIAGE.json',
                   help='record wiki_stale/intended verdicts of an agent triage in triaged.json (review the diff, commit it)')
    a = p.parse_args()
    load = lambda n: json.load(open(os.path.join(a.ours, n)))
    findings = (compare_items(load('item-data.json'), load_module('ObjectInfo/data'))
                + compare_conditions(load('condition-data.json'), load_module('ConditionInfo/data'))
                + compare_talents(load('talent-data.json'), load_module('SkillInfo/data'),
                                  load_module('ConditionInfo/data'))
                + compare_set_bonuses(load('item-data.json')['setBonuses'], load_module('SetBonusInfo/data'),
                                      load_module('ConditionInfo/data'), load_module('ObjectInfo/data')))
    if a.accept:
        print('accepted %d verdicts into %s' % (accept(findings, a.accept), os.path.relpath(TRIAGED)))
    manifest = json.load(open(os.path.join(HERE, 'cache', 'manifest.json')))
    triaged = json.load(open(TRIAGED)) if os.path.exists(TRIAGED) else {}
    # `new`: not in the previous run. `triaged`: a human-reviewed verdict still matches this exact finding.
    prev_path = os.path.join(a.out, 'report.json')
    prev = set()
    if os.path.exists(prev_path):
        prev = {(x['area'], x['kind'], x['key']) for x in json.load(open(prev_path))['findings']}
    for x in findings:
        x['new'] = (x['area'], x['kind'], x['key']) not in prev
        t = triaged.get(finding_id(x))
        if t and t['fingerprint'] == fingerprint(x):
            x['triaged'] = {'verdict': t['verdict'], 'reason': t['reason']}
    report = {'wiki_manifest': manifest, 'ours': os.path.abspath(a.ours), 'findings': findings}
    json.dump(report, open(os.path.join(a.out, 'report.json'), 'w'), indent=1)

    open_ = [x for x in findings if 'triaged' not in x]
    counts = {}
    for x in open_:
        counts.setdefault((x['area'], x['kind']), []).append(x)
    new = sum(x['new'] for x in open_)
    lines = ['# Wiki vs ours', '',
             '%d open findings (%d new since the previous run), %d already triaged (wiki/triaged.json).'
             % (len(open_), new, len(findings) - len(open_)), '',
             'Wiki data fetched %s.' % manifest.get('fetched_at'), '',
             '| area | kind | count |', '|---|---|---|']
    lines += ['| %s | %s | %d |' % (k[0], k[1], len(v)) for k, v in sorted(counts.items())]
    for k, v in sorted(counts.items()):
        lines += ['', '## %s / %s (%d)' % (k[0], k[1], len(v))]
        lines += ['- `%s` %s' % (x['key'], {a: b for a, b in x.items() if a not in ('area', 'kind', 'key')})
                  for x in v[:25]]
        if len(v) > 25:
            lines.append('- … %d more in report.json' % (len(v) - 25))
    open(os.path.join(a.out, 'report.md'), 'w').write('\n'.join(lines) + '\n')
    print('\n'.join(lines[:8 + len(counts)]))


if __name__ == '__main__':
    main()
