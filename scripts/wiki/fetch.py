#!/usr/bin/env python3
"""Fetch the wiki's Lua data modules through the MediaWiki API into wiki/cache/ (traceable via manifest.json).

The wiki's HTML pages are blocked for bots (403) but api.php works. The Module:*/data pages are the wiki's
machine-readable source for its infoboxes, so we diff against those instead of scraping pages.
Usage: python3 wiki/fetch.py [--page "Page title" ...]   (run from scripts/)
"""
import argparse
import hashlib
import json
import os
import time
import urllib.parse
import urllib.request

API = 'https://core-keeper.fandom.com/api.php'
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache')
# Revise when the wiki restructures its modules (see wiki/README.md)
MODULES = ['ObjectInfo/data', 'ConditionInfo/data', 'SkillInfo/data', 'SetBonusInfo/data', 'VersionInfo/data']


def api(**params):
    url = API + '?' + urllib.parse.urlencode({'format': 'json', **params})
    req = urllib.request.Request(url, headers={'User-Agent': 'ck-save-editor-wiki-sync/0.1'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def fetch_titles(titles: list[str], ext: str) -> dict:
    manifest = {}
    for title in titles:
        page = next(iter(api(action='query', prop='revisions', rvprop='content|ids|timestamp', rvslots='main',
                             titles=title)['query']['pages'].values()))
        if 'revisions' not in page:
            raise SystemExit('page not found on wiki: %s' % title)
        rev = page['revisions'][0]
        content = rev['slots']['main']['*']
        name = title.replace(':', '_').replace('/', '_').replace(' ', '_') + ext
        with open(os.path.join(CACHE, name), 'w') as f:
            f.write(content)
        manifest[name] = {'title': title, 'revid': rev['revid'], 'wiki_timestamp': rev['timestamp'],
                          'sha256': hashlib.sha256(content.encode()).hexdigest(), 'bytes': len(content)}
        print('%-40s rev %s  %s  %d bytes' % (title, rev['revid'], rev['timestamp'], len(content)))
    return manifest


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--page', action='append', default=[], help='extra page to fetch as wikitext (e.g. a patch note)')
    a = p.parse_args()
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, 'manifest.json')
    manifest = json.load(open(path)) if os.path.exists(path) else {'files': {}}
    manifest['files'].update(fetch_titles(['Module:' + m for m in MODULES], '.lua'))
    manifest['files'].update(fetch_titles(a.page, '.wiki'))
    manifest['fetched_at'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    json.dump(manifest, open(path, 'w'), indent=1)
