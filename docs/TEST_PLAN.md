# Test plan

Run: `npx ng test --no-watch` (see CLAUDE.md). Specs sit next to the code as `*.spec.ts`.

## Covered

| Area | Spec |
|---|---|
| Pet maths, aux (de)serialisation, talents | `pets/pet-logic.spec.ts` |
| CharacterService | `services/character.service.spec.ts` |
| DragNDropService | `services/drag-n-drop.service.spec.ts` |
| ItemSetService | `services/item-set.service.spec.ts` |
| ConditionDataService | `services/condition-data.service.spec.ts` |
| SkillTalentService | `services/skill-talent.service.spec.ts` |
| Generated JSON references | `data/data-integrity.spec.ts` |
| Lossless save codec, file layout (names, padding) | `save/save-codec.spec.ts`, `save/save-layout.spec.ts` |
| Import, edit, reload and export of real saves | `components/tab-group/save-file.spec.ts` (skipped without `local-fixtures/`, which holds private saves) |

## Also covered (second pass)
Items page components, `InventoryPipe`, `ItemDataService`, `SelectedItemService`, pets page, skill page components, `TalentDataService`, character page, level stepper, tab group (import/export), tooltips, dialogs. Component specs mostly construct the component with `new` plus real services instead of rendering templates.

## Known issues
- `skill-talent.service.ts`: `getXpForLevel(_, 0)` returns -0; `getLevelByXp` returns NaN above the skill's max xp. Minor, not fixed.

## Not covered
- Tooltip directives (overlay and mouse events), `AppComponent`/routing, template rendering and styling, `aes.service.ts` (dead code).

## Rules
- Test behaviour that writes into the character (the save file) first, display text second.
- Prefer service/class-level tests; use TestBed component tests only where logic lives in the component.
- Never edit non-spec source to make a test pass. A real bug goes in the final report instead.
