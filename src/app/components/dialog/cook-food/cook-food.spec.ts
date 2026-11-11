import { TestBed } from '@angular/core/testing';

import { CharacterStore, DialogRef, FoodCatalog } from '~services';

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
    component.mode.set('effects');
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

  it('starts at the effects choice and only moves on with something chosen', () => {
    expect(component.step()).toBe(1);
    expect(component.mode()).toBe('effects');
    component.goTo(2);
    expect(component.step()).toBe(1);
    component.toggleEffect(component.effectNames()[0]);
    expect(component.canContinue()).toBe(true);
    component.goTo(2);
    expect(component.step()).toBe(2);
    component.goTo(1);
    expect(component.step()).toBe(1);
  });

  it('lists only effects that some matching dish still has', () => {
    const all = component.effectNames();
    // The effects of a dish with many of them: few other dishes share all of these
    const dish = component
      .results()
      .reduce((best, r) =>
        r.versions[0].conditions.length > best.versions[0].conditions.length ? r : best
      );
    const chosen = dish.versions[0].conditions.map(c => component.effectName(c.id));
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

  it('ignores chosen effects while finding by ingredients', () => {
    component.toggleEffect(component.effectNames()[0]);
    component.setMode('ingredients');
    expect(component.results().length).toBe(3160);
    component.toggleIngredient(component.ingredientOptions()[0].id);
    expect(component.results().length).toBeLessThan(3160);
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

  it('selects the single dish of two chosen ingredients', () => {
    component.mode.set('ingredients');
    const [a, b] = component.ingredientOptions();
    component.toggleIngredient(a.id);
    expect(component.recipe()).toBeUndefined();
    component.toggleIngredient(b.id);
    expect(component.results().length).toBe(1);
    expect(component.recipe()).toBe(component.results()[0]);
  });

  it('keeps at most two chosen ingredients, replacing the oldest', () => {
    const [a, b, c] = component.ingredientOptions();
    [a, b, c].forEach(i => component.toggleIngredient(i.id));
    expect(component.chosenIngredients()).toEqual([b.id, c.id]);
  });

  it('filters by effect and shows the dish on the chosen rarity', () => {
    const effect = component.effectNames()[0];
    component.toggleEffect(effect);
    component.setTier(2);
    const recipes = component.results();
    expect(recipes.length).toBeGreaterThan(0);
    expect(recipes.every(r => r.versions[2].conditions.length > 0)).toBe(true);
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

  it('adds nothing without a selected dish', () => {
    const before = JSON.stringify(store.$character.value.inventory);
    component.add();
    expect(JSON.stringify(store.$character.value.inventory)).toBe(before);
  });
});
