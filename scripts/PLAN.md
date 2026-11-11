# Extraction pipeline: plan

## State (2026-11-11)

Done, uncommitted, in `scripts/`:
- `download.sh`: fetches DepotDownloader 3.4.0 into `.tools/`, downloads the Windows build into `game/` (needs `STEAM_USER`).
- `util.get_enum(assembly, name)`: reads enums (ObjectID, ConditionID) from `dump/.../AuxiliaryFiles/GameAssemblies/*.dll` with `dnfile`. AssetRipper 2.0 no longer decompiles DLLs to `.cs`.
- `items.py`: prefabs now come from `Assets/GameObject/` (was `PrefabInstance/`). PugDatabase.prefab is empty, so every prefab containing `objectInfo:` is a candidate.
- `requirements.txt`: unpinned Pillow/PyYAML, added `dnfile`. `unityparser==2.2.0` pins PyYAML 5.4, which no longer builds. Install it with `pip install --no-deps unityparser==2.2.0` after the others. Still to fix: README and requirements.

AssetRipper 2.0.0 (linux x64) is in `.tools/AssetRipper-2.0.0`. It runs headless and is driven over HTTP:
```
AssetRipper.GUI.Free --headless --port 8765 &
curl -X POST localhost:8765/LoadFolder        --data-urlencode "path=$PWD/game"
curl -X POST localhost:8765/Export/UnityProject --data-urlencode "path=$PWD/dump/CoreKeeper"
```
Export takes a few minutes and produces ~1.8 GB. It worked on Linux. The old README claim "Linux does not extract everything" needs rechecking.

Open results:
- `items.py` ran for 4m17s (3235 YAML prefabs, slow) and then crashed at `items.py:282`: `KeyError: 'df1fa5713168c0c44bb78f3a112ab9ae'`. The icon guid is not in the texture map built from `Texture2D/*.png.meta`, probably because it now points at a Sprite asset (`Sprite/`) instead. No `out/` was written. Also many "Multiple Coolodnw MonoBehaviour" warnings. Not yet verified: output shape, duplicate objectIDs (both `X.prefab` and `XEntity.prefab` exist), translations.
- `conditions.py` and `talents.py` not yet run (paths `Resources/ConditionsTable.asset`, `SkillTalentsTable.asset`, `Texture2D/talent_icons.png` exist).
- `blacklist.py` and the `deploy.py` spritesheet/scss step are untested against new data.

## Plan

1. **Finish verifying the three scripts**: run `items.py`, `conditions.py`, `talents.py`. Diff `out/` against the committed `src/app/data` JSON. Expect mostly additions. Investigate removals and changed IDs.
2. **Automate the AssetRipper step**: add `extract.sh`: starts headless AssetRipper (downloaded to `.tools/` like DepotDownloader), calls LoadFolder + Export, stops it. Then the flow is `download.sh` → `extract.sh` → `items.py && conditions.py && talents.py` → `deploy.py`. Update README and remove the Windows-only instructions.
3. **Fix the Python setup**: one `setup.sh` (or README block) creating the venv and handling the `unityparser --no-deps` quirk. Python 3.10 is what works here.
4. **Add a small query tool instead of ad-hoc scripts** (`scripts/ck.py`, one file, subcommands):
   - `ck prefab <name|objectID>`: prints the parsed prefab (all MonoBehaviours, resolved fields).
   - `ck find <text>`: greps prefabs/assets for a field or value and lists matching files.
   - `ck enum <Assembly> <Type>`: dumps an enum.
   - `ck type <Assembly> <Type>`: lists the fields of a .NET type (dnfile), for finding new fields.
   - `ck guid <guid>`: resolves a guid to its asset via `.meta` files.
   Build a one-time index (guid → path, objectID → prefab) cached in `.cache/`, which removes most of the slowness. Build it on what steps 1 and 2 show is actually needed, not speculatively.
5. **Speed**: replace the per-prefab full `UnityDocument` parse with the cached index plus a prefilter. The current run is minutes long.
6. **Commit** in small pieces: tooling (download/extract), script fixes, regenerated data.

Not in scope: the Cheat Engine skill constants and the Ghidra condition-divisor check (README "How to handle updates"). Those stay manual and need a human check after each game update.

## Pets/mounts: save format findings (from saves.zip, version 16, 2026-11-11)

A pet is an ordinary inventory item (e.g. `PetDog` 1222, `PetBird` 1228, `PetMothEgg` 1248), not a separate top-level save key.
- `inventory[i].amount` of a pet = its XP (seen 99722, 1724; eggs = 1). Level is derived from an XP table -> must extract the table.
- `inventoryAuxData[]` entry `{index: i, data: <json string>}` holds the pet state. Parsed `data` = `{"prefabs":[{prefabHash, types:[{stableTypeHash, data:[...]}]}]}`:
  - prefabHash 2811915185 / type 9923282613123898873: `data[0]` = pet name (string, "" if unnamed, e.g. "Cat").
  - prefabHash 1145011307 / type 13695103918181693450: `data[0]` = number of talent slots/level count ("4"/"5").
  - same prefab / type 16038764625220822319: `data[]` = 9 JSON strings `{"Talent": <id>, "Points": <n>}` = pet skill choices (ids 0-16 seen; duplicates occur, so it is a pool/offer list with chosen points, not a fixed tree).
- Pet items that carry aux data may also sit in the item slot with `variation`/`variationUpdateCount` 0.
- Not in the save: mounts not seen yet (friend had none). Wiki/game data needed.

## Pets/mounts extraction: done (2026-11-11)

`pets.py` -> `out/pets/{levels,talents,pets,mounts,saddles}.json` + `image/<talentId>_<Melee|Range|Buff>.png`. Sources: `PetInfosTable.asset`, entity prefabs, `dump/src/Pug.Other/PetExtensions.cs`. `pet_saves.py <save>...` lists pets in a save (validates the format against the tables).

Corrections to the findings above:
- `inventoryAuxData` is positional (list index == inventory slot). Its `index` field is not the slot (meaning unknown).
- Pet aux `data[]` has 9 `PetTalentBuffer` entries: `Talent` = `PetTalent` enum id (talents.json key), `Points` = 0/1. Total points = floor(level/2); verified: level-10 dog has 5 points set.
- Level from XP: formula in `levels.json` (xp thresholds 0,200,599,...,99718, max level 10); a save XP of 99722 maps to level 10.
- Pet talent pool = the 8 ids per pet in `pets.json` (`talentPool`). Effects: `conditionId` (reuse `out/conditions`), `value`, or `buffValue` for Buff pets; `multiplierOverrides` per pet id scale the value.
- Mounts have NO talents or XP: only speedMultiplier, damage, default saddle (saddles.json has a mountSpeedMultiplier). "Mount skills" in the update seems to be the player-side, if any: still to check.

Resolved later the same day:
- Mounts have no skill system in the game data: a saddled cattle becomes a mount (`cattle.json`, CattleAuthoring) with speed/damage (`mounts.json`) and a saddle that scales speed (`saddles.json`). The mount's saved aux data is `EquippedSaddleSerializedCD {objectID, variation}` (decompiled source; not yet seen in a real save). "Mount skills" in the request seems not to exist; the update's talent changes are in the normal skill trees (talents.py re-extracts them).
- Second pet aux value = `skinIndex` (PetSkinSerializedCD, `pets.json` has `skinCount`); aux `index` = ContainedObjectsBuffer.auxDataIndex.
- `deploy.py` copies out/pets to `src/app/data/pet-*.json` and `src/assets/pets/`; `update.sh` runs `pets.py`. Not yet exported in `src/app/data/index.ts` (frontend step).

Open:
- Verify mount save encoding with a real save containing a mount.
- Skin colours (gradient maps are addressable data blocks; only `skinCount` is exported).
- Re-run talents.py after the game update and check the changed/new talents (e.g. Mental Defense) came through.
