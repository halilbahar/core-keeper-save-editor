import { TestBed } from '@angular/core/testing';

import { Bag } from '~enums';
import { CharacterStore, DialogRef, FoodCatalog, FoodRecipe } from '~services';

import { CookFood, effectName } from './cook-food';

describe('effectName', () => {
  it('drops the value placeholders', () => {
    expect(effectName('+{0:2} Melee Damage')).toBe('Melee Damage');
    expect(effectName('{0:1}% Movement Speed')).toBe('Movement Speed');
    expect(effectName('Cannot be hit')).toBe('Cannot be hit');
  });
});

describe('CookFood', () => {
  let component: CookFood;

  /** The effects of a dish that can be filtered by (not the food bar every dish has). */
  const effectsOf = (dish: FoodRecipe): string[] =>
    dish.versions[0].conditions
      .map(c => component.effectName(c.id))
      .filter(name => component.effectOptions().some(e => e.name === name));

  /** Chooses all effects of the dish that has the most, which few other dishes share. */
  const narrowFilter = (): void => {
    const dish = component
      .results()
      .reduce((best, r) =>
        r.versions[0].conditions.length > best.versions[0].conditions.length ? r : best
      );
    component.chosenEffects.set(effectsOf(dish));
  };
  let store: CharacterStore;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [{ provide: DialogRef, useValue: { close: vi.fn() } }]
    });
    store = TestBed.inject(CharacterStore);
    await TestBed.inject(FoodCatalog).load();
    component = TestBed.runInInjectionContext(() => new CookFood());
    await TestBed.inject(FoodCatalog).load();
    await Promise.resolve();
  }, 30_000);

  it('counts every dish but shows only the best few', () => {
    expect(component.results().length).toBe(3160);
    expect(component.shown().length).toBe(12);
    component.showMore();
    expect(component.shown().length).toBe(24);
  });

  it('starts over with one page when a filter changes', () => {
    component.showMore();
    component.text.set('steak');
    expect(component.shown().length).toBeLessThanOrEqual(12);
  });

  it('starts with every dish possible and no dish selected', () => {
    expect(component.results().length).toBe(3160);
    expect(component.recipe()).toBeUndefined();
  });

  it('narrows the dishes live as effects are chosen', () => {
    const before = component.results().length;
    const dish = component.results()[0];
    component.chosenEffects.set(effectsOf(dish));
    expect(component.results().length).toBeLessThan(before);
    expect(component.results()).toContain(dish);
  });

  it('lists only effects that some matching dish still has', () => {
    const all = component.effectNames();
    // The effects of a dish with many of them: few other dishes share all of these
    const dish = component
      .results()
      .reduce((best, r) =>
        r.versions[0].conditions.length > best.versions[0].conditions.length ? r : best
      );
    const chosen = effectsOf(dish);
    component.chosenEffects.set(chosen);
    const possible = component.effectNames();
    chosen.forEach(name => expect(possible).toContain(name));
    expect(possible.length).toBeLessThan(all.length);
    expect(component.results()).toContain(dish);
  });

  it('gives every effect its status icon when the game has one', () => {
    const options = component.effectOptions();
    expect(options.some(e => e.icon)).toBe(true);
    expect(
      options.filter(e => e.icon).every(e => /^assets\/conditions\/\d+\.png$/.test(e.icon!))
    ).toBe(true);
  });

  it('does not offer the food bar as an effect, since every dish has it', () => {
    expect(component.effectOptions().map(e => e.name)).not.toContain('food');
    expect(component.effectOptions().length).toBeGreaterThan(0);
  });

  it('lists every effect label once', () => {
    const labels = component.effectNames();
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('keeps matching dishes only for all chosen effects', () => {
    const [first] = component.effectNames();
    component.toggleEffect(first);
    const withOne = component.results().length;
    component.toggleEffect(component.effectNames().find(e => e !== first)!);
    expect(component.results().length).toBeLessThan(withOne);
    expect(component.results().length).toBeGreaterThan(0);
  });

  it('lists only ingredients of the chosen types', () => {
    component.toggleType(2);
    const options = component.ingredientOptions();
    expect(options.length).toBeGreaterThan(0);
    expect(options.every(i => i.type === 2)).toBe(true);
  });

  it('ranks by effect value, highest first, by default', () => {
    const values = component
      .shown()
      .map(r => r.versions[0].conditions.reduce((sum, c) => sum + c.value, 0));
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });

  it('has no selected dish at first', () => {
    expect(component.recipe()).toBeUndefined();
  });

  it('selects the dish of two chosen ingredients, in either slot order', () => {
    const [a, b] = component.ingredientOptions();
    component.startPicking(0);
    component.pick(a.id);
    expect(component.picking()).toBe(1);
    expect(component.recipe()).toBeUndefined();
    component.pick(b.id);
    expect(component.picking()).toBeUndefined();
    const recipe = component.recipe()!;
    expect([recipe.primary, recipe.secondary].sort()).toEqual([a.id, b.id].sort());
  });

  it('fills both ingredient slots when a dish is selected', () => {
    const recipe = component.results()[0];
    component.select(recipe);
    expect(component.slots()).toEqual([recipe.primary, recipe.secondary]);
    expect(component.recipe()).toBe(recipe);
  });

  it('keeps the dish when an ingredient is swapped, even if it does not match the filters', () => {
    const [first] = component.effectNames();
    component.toggleEffect(first);
    component.select(component.results()[0]);
    const other = component.ingredientOptions().find(i => !i.possible);
    if (other) {
      component.startPicking(1);
      component.pick(other.id);
      expect(component.recipe()).toBeDefined();
    }
  });

  it('dims ingredients that no matching dish uses', () => {
    narrowFilter();
    component.startPicking(0);
    const options = component.ingredientOptions();
    expect(options.some(i => i.possible)).toBe(true);
    expect(options.some(i => !i.possible)).toBe(true);
  });

  it('offers only partners that make a matching dish with the other slot', () => {
    narrowFilter();
    const recipe = component.results()[0];
    component.slots.set([recipe.primary, undefined]);
    component.startPicking(1);
    const partners = component.ingredientOptions().filter(i => i.possible);
    expect(partners.map(i => i.id)).toContain(recipe.secondary);
    expect(partners.length).toBeLessThan(component.ingredientOptions().length);
  });

  it('keeps every effect listed in a fixed order, marking impossible ones', () => {
    const all = component.effectOptions().map(e => e.name);
    narrowFilter();
    expect(component.effectOptions().map(e => e.name)).toEqual(all);
    expect(component.effectOptions().some(e => !e.possible)).toBe(true);
  });

  it('filters by effect and shows the dish on the chosen rarity', () => {
    const effect = component.effectNames()[0];
    component.toggleEffect(effect);
    component.setTier(2);
    const recipes = component.results();
    expect(recipes.length).toBeGreaterThan(0);
    expect(recipes.every(r => r.versions[2].conditions.length > 0)).toBe(true);
  });

  it('limits the amount of an added dish to the 9999 of the game', () => {
    component.select(component.results()[0]);
    component.amount.set(50000);
    const inventory = store.$character.value.inventory;
    const slot = inventory.findIndex(s => s.objectID === 0);

    component.add();

    expect(inventory[slot].amount).toBe(9999);
  });

  it('puts the selected dish with its variation into the first empty slot', () => {
    const recipe = component.results()[0];
    component.select(recipe);
    component.setTier(1);
    component.amount.set(3);
    const inventory = store.$character.value.inventory;
    const slot = inventory.findIndex(s => s.objectID === 0);

    component.add();

    expect(inventory[slot]).toEqual({
      objectID: recipe.versions[1].objectID,
      amount: 3,
      variation: recipe.variation,
      variationUpdateCount: 0
    });
    expect(component.message()).toContain(`slot ${slot + 1}`);
  });

  it('does not use slots hidden by a missing bag', () => {
    const inventory = store.$character.value.inventory;
    for (let i = 0; i < 30; i++) {
      inventory[i] = { objectID: 1, amount: 1, variation: 0, variationUpdateCount: 0 };
    }
    component.select(component.results()[0]);

    component.add();

    expect(component.message()).toBe('The inventory is full.');
    expect(inventory.slice(30).every(s => s.objectID === 0)).toBe(true);
  });

  it('uses the slots of the equipped bag', () => {
    const inventory = store.$character.value.inventory;
    for (let i = 0; i < 30; i++) {
      inventory[i] = { objectID: 1, amount: 1, variation: 0, variationUpdateCount: 0 };
    }
    store.$bag.next(Bag.CaveBag);
    component.select(component.results()[0]);

    component.add();

    expect(inventory[30].objectID).not.toBe(0);
    expect(inventory[40].objectID).toBe(0);
  });

  it('adds nothing without a selected dish', () => {
    const before = JSON.stringify(store.$character.value.inventory);
    component.add();
    expect(JSON.stringify(store.$character.value.inventory)).toBe(before);
  });
});
