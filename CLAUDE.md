# Core Keeper Save Editor

Angular 22 app, tested with Vitest through the Angular CLI (`@angular/build:unit-test`, jsdom).

## Testing

- Run all tests once: `npx ng test --no-watch`
- Run one file: `npx ng test --no-watch --include src/app/pets/pet-logic.spec.ts`
- Specs live next to the code as `*.spec.ts`. Vitest globals (`describe`, `it`, `expect`, `vi`) need no import.
- When you change logic, add or update a spec and run it before reporting the work done. Prefer testing pure logic (see `src/app/pets/pet-logic.spec.ts`) over component rendering.
- Existing coverage (use it as regression safety): pet logic, `CharacterService` (load/store, slot padding, skills, bags, aux data), drag and drop (swap, aux data, bag, slot predicates), item sets, condition labels, skill XP maths, and `src/app/data/data-integrity.spec.ts`, which checks the generated game JSON for broken references (run it after regenerating data with `scripts/`).
- Services are `providedIn: 'root'`: use `TestBed.inject(...)` and `localStorage.clear()` in `beforeEach` (see `character.service.spec.ts`).
- Also run `npx ng build` and `npx ng lint` for changes that touch templates or types.
- Save data goes through `~save`: read and write it with `parseSave`/`stringifySave`, never `JSON.parse`/`JSON.stringify`, which round the game's 64-bit IDs. `collapseLayout` builds the exported file.
- Component specs build the component with `new` and real services. Components are standalone, so rendering one through `TestBed` needs no extra setup.
- Test plan, coverage and known bugs: `docs/TEST_PLAN.md`. Bugs found by tests are written as `it.skip` or `it.fails` with a comment instead of changing the source.

## Modern Angular rules

@docs/angular-best-practices.md

Official Angular rules (from angular.dev/ai) are imported above. They apply to all new and touched code. Our code is partly legacy, so do not copy patterns from existing files; follow the rules and migrate what you touch:

- Retire `app.module`: new code is standalone, and only add to `AppModule` if there is no other way. Move routes to lazy `loadComponent`.
- Use `input()`, `output()`, `model()`, `viewChild()` and `@if`/`@for` instead of decorators and structural directives. When editing a legacy component, convert its decorators and `*ngIf`/`*ngFor` in the same change.
- Naming: new files and classes follow the current Angular style guide (see `.claude/skills/angular-developer/references/naming-conventions.md`), not the old `.component.ts`/`.service.ts` suffixes. Rename legacy files only as part of a dedicated, behaviour-preserving commit.
- Prefer the `angular-cli` MCP tools (`run_target`, `devserver_*`, `search_documentation`) and the `angular-developer` skill. Verify with the commands in the Testing section; never report done on a red build, lint or test.
