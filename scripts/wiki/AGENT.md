# Wiki cross-check: agent subflow template

Goal: decide which differences between our extracted data and the wiki are real, so that a human only reviews
those. **Scripts do the data work; the agent only judges what scripts cannot.** Do not read the wiki or the game
dump by hand to rebuild what `compare.py` already computes.

## Run order (all from `scripts/`)

0. `./update.sh` runs the whole pipeline (download, extract, decompile, data, wiki). Or only the wiki part: `wiki/run.sh`.
1. `wiki/fetch.py` pulls the wiki's Lua data modules into `wiki/cache/` (`manifest.json` records revision ids and
   hashes: cite these, plus each module's header version comment, e.g. ConditionInfo says `1.1.2.1`).
2. `wiki/compare.py` writes `wiki/report.json` / `wiki/report.md`. Findings already judged in `wiki/triaged.json`
   (and unchanged since) are hidden; the summary counts only **open** findings.
3. **Gate:** stop if the summary says `0 open findings`. Otherwise start the agent step on the open findings only.
4. Agent step: use the prompt below. Then `python3 wiki/compare.py --accept <output file>` records its
   `wiki_stale` / `intended` verdicts in `triaged.json` (a finding reopens when ours or the wiki value changes).
   `ours_wrong` and `unknown` stay open: fix the extractor, regenerate, rerun. Review the `triaged.json` diff and
   commit it.

A group of related findings with one root cause is usually a script bug (e.g. 14 missing attack rates were an
`items.py` parsing bug), not 14 data differences: fix the script, do not accept the group.

## Agent prompt (fill the `{{...}}` slots)

> You are triaging differences between Core Keeper save-editor data and the community wiki.
> Working dir `scripts/`; use `venv/bin/python` for any script. Inputs: `wiki/report.json` (open findings: those
> without a `triaged` key), the `core-keeper-dump` MCP server or `venv/bin/python ck.py` (`prefab`, `find`, `read`,
> `code`/`class` for decompiled C#, `enum`), and wiki wikitext via `python3 wiki/fetch.py --page "<title>"`.
> Dump-side lookups: `util.get_enum('Pug.Base.dll', 'ObjectID' | 'ConditionID')` for names,
> `util.get_translations()` for display text. Our data is `../src/app/data` (read-only).
> Game version: {{GAME_VERSION}}. Wiki data revisions: {{MANIFEST_REVIDS}}.
> Classify each finding as exactly one of:
> - `ours_wrong`: the dump disagrees with our data (cite dump file and line);
> - `wiki_stale`: the dump agrees with our data and the wiki is behind or has a typo (cite both);
> - `intended`: we drop it on purpose (creature, projectile, untranslated condition, ...);
> - `unknown`: cannot decide.
> Investigate a few samples per root cause and apply the verdict to the group; state each root cause once.
> Never edit `src/` or scripts. {{OUTPUT}} (default: write `[{area, kind, key, verdict, evidence}]` to
> the given file and reply with a verdict count table plus one line per root cause).

## What the scripts cover today

| area | compared | not covered |
|---|---|---|
| item | id set, name, description, rarity, stackable, durability (`initialAmount`), attack rate, damage (our midpoint vs the wiki's per-level table at the item's level), object type (majority vote) | per-level equipped conditions, sell value, recipes: not in our data |
| condition | id set, description (placeholders normalised), `isUnique`; a wiki id that names another condition than the game's enum is one `id_reassigned` finding | `effect`, divide-by-ten behaviour |
| talent | per slot: talent id vs the game's `SkillTalentsTable`, condition id, increment, name; skill set and counts; wiki vs game values | wiki `tier` (several talents share a tier, so it is not the slot) |
| set | id set, pieces, per-bonus required pieces, condition and value | |

`python3 wiki/selftest.py` corrupts a copy of our data and checks that each of these checks fires: run it after
changing `compare.py`. A clean report only means something while that passes.

## Revise this template when

- the wiki renames or restructures a module (`fetch.py` fails with "page not found", or `luadata.py` raises
  "unsupported Lua syntax": modules must stay plain literals; never execute wiki Lua);
- `report.md` shows a sudden jump in one `kind` (usually a field rename in a module);
- you extend `compare.py` (add the new check to the table above).

Wiki HTML pages return 403 to scripts; use `api.php` only (as `fetch.py` does) with an honest User-Agent.
