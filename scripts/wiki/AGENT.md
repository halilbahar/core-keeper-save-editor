# Wiki cross-check: agent subflow template

Goal: decide which differences between our extracted data and the wiki are real, so that a human only reviews
those. **Scripts do the data work; the agent only judges what scripts cannot.** Do not read the wiki or the game
dump by hand to rebuild what `compare.py` already computes.

## Run order (all from `scripts/`)

0. Or run steps 1 and 2 together with `wiki/run.sh`.
1. `python3 wiki/fetch.py` pulls the wiki's Lua data modules into `wiki/cache/` (`manifest.json` records revision ids
   and hashes: cite these in any conclusion).
2. `python3 wiki/compare.py` writes `wiki/report.json` / `wiki/report.md`. Each finding has `area`, `kind`, `key`,
   and `new` (not in the previous run).
3. **Gate:** stop here if the summary says `0 new`. Only start the agent step when something new appeared, or after
   a big game update (the wiki's patch notes are where big changes are written down).
4. Agent step: use the prompt below on the `new` findings only.

## Agent prompt (fill the `{{...}}` slots)

> You are triaging differences between Core Keeper save-editor data and the community wiki.
> Inputs: `scripts/wiki/report.json` (findings with `new: true`), game dump tools via the `core-keeper-dump` MCP
> server (`find_prefab`, `read_file`, `search`, `enum_values`), and wiki wikitext fetched with
> `python3 wiki/fetch.py --page "<title>"` (cached in `wiki/cache/*.wiki`).
> Game version: {{GAME_VERSION}}. Wiki data revisions: {{MANIFEST_REVIDS}}.
> For each new finding, classify it as exactly one of:
> - `ours_wrong`: the game dump disagrees with our data (cite the dump file and line);
> - `wiki_stale`: the dump agrees with our data and the wiki is behind or has a typo (cite both);
> - `intended`: we drop it on purpose (creature, projectile, untranslated condition, ...);
> - `unknown`: cannot decide from the dump and the wiki.
> Output a JSON array `[{area, kind, key, verdict, evidence}]` and nothing else. Never edit `src/`.
> Resolve `{{FINDING_FILTER}}` (default: `new == true`) before reading anything else; do not re-derive the diff.

## What the scripts cover today

| area | compared | not covered |
|---|---|---|
| item | id set, name, description, rarity, stackable, durability (`initialAmount`), attack rate, damage (our midpoint vs the wiki's per-level table at the item's level), object type (majority vote) | per-level equipped conditions, sell value, recipes: not in our data |
| condition | id set, description (placeholders normalised), `isUnique` | `effect`, divide-by-ten behaviour |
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
