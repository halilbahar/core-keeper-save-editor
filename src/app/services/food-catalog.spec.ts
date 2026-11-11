import { TestBed } from '@angular/core/testing';

import {
  filterRecipes,
  FoodCatalog,
  FoodData,
  isCookedFoodId,
  recipeFor,
  sortRecipes
} from './food-catalog';

const version = (objectID: number, conditionIds: number[]) => ({
  objectID,
  rarity: 1,
  name: 'dish ' + objectID,
  conditions: conditionIds.map(id => ({ id, value: 1, duration: 0 }))
});

const data: FoodData = {
  ingredients: {
    1: { name: 'Heart Berry', type: 1, colors: [] },
    2: { name: 'Bloat Oat', type: 2, colors: [] },
    3: { name: 'Gold', type: 3, colors: [] }
  },
  dishColors: {},
  recipes: [
    {
      variation: 10,
      primary: 1,
      secondary: 2,
      versions: [version(1, [5]), version(2, [5, 8]), version(3, [8])]
    },
    {
      variation: 20,
      primary: 2,
      secondary: 2,
      versions: [version(1, [8]), version(2, [8]), version(3, [8])]
    },
    {
      variation: 30,
      primary: 3,
      secondary: 1,
      versions: [version(1, []), version(2, []), version(3, [])]
    }
  ]
};

const variations = (filter: Parameters<typeof filterRecipes>[1], tier?: 0 | 1 | 2) =>
  filterRecipes(data, filter, tier).map(r => r.variation);

describe('filterRecipes', () => {
  it('returns everything without a filter', () => {
    expect(variations({})).toEqual([10, 20, 30]);
  });

  it('matches an ingredient as primary or secondary', () => {
    expect(variations({ ingredients: [1] })).toEqual([10, 30]);
    expect(variations({ ingredients: [2] })).toEqual([10, 20]);
  });

  it('requires every chosen ingredient', () => {
    expect(variations({ ingredients: [1, 2] })).toEqual([10]);
    expect(variations({ ingredients: [2, 2] })).toEqual([10, 20]);
  });

  it('matches any chosen ingredient type on either ingredient', () => {
    expect(variations({ types: [3] })).toEqual([30]);
    expect(variations({ types: [3, 2] })).toEqual([10, 20, 30]);
  });

  it('matches conditions on the chosen tier only', () => {
    expect(variations({ conditions: [[5]] }, 0)).toEqual([10]);
    expect(variations({ conditions: [[5]] }, 2)).toEqual([]);
    expect(variations({ conditions: [[8]] }, 1)).toEqual([10, 20]);
  });

  it('requires every effect, each satisfied by any id of its group', () => {
    expect(variations({ conditions: [[5], [8]] }, 1)).toEqual([10]);
    expect(variations({ conditions: [[5, 99], [8]] }, 1)).toEqual([10]);
    expect(variations({ conditions: [[99, 5]] }, 0)).toEqual([10]);
  });

  it('searches dish and ingredient names, ignoring case', () => {
    expect(variations({ text: 'DISH 2' }, 1)).toEqual([10, 20, 30]);
    expect(variations({ text: 'dish 2' }, 0)).toEqual([]);
    expect(variations({ text: 'GOLD' })).toEqual([30]);
    expect(variations({ text: 'berry' })).toEqual([10, 30]);
    expect(variations({ text: '  ' })).toEqual([10, 20, 30]);
  });

  it('combines filters', () => {
    expect(variations({ ingredients: [2], conditions: [[5]] })).toEqual([10]);
  });
});

describe('sortRecipes', () => {
  const valued = (
    variation: number,
    name: string,
    ...conditions: [number, number, number | null][]
  ) => ({
    variation,
    primary: 1,
    secondary: 1,
    versions: [0, 1, 2].map(() => ({
      objectID: variation,
      rarity: 1,
      name,
      conditions: conditions.map(([id, value, duration]) => ({ id, value, duration }))
    }))
  });
  const recipes = [
    valued(1, 'B', [5, 10, 30], [8, 1, 0]),
    valued(2, 'A', [5, 40, 20]),
    valued(3, 'C', [5, 40, null])
  ];
  const order = (
    ...args: Parameters<typeof sortRecipes> extends [unknown, ...infer R] ? R : never
  ) => sortRecipes(recipes, ...args).map(r => r.variation);

  it('sorts by name', () => {
    expect(order('name')).toEqual([2, 1, 3]);
  });

  it('sorts by total value, highest first, ties by name', () => {
    expect(order('value')).toEqual([2, 3, 1]);
  });

  it('sorts by value of the filtered conditions only', () => {
    expect(order('value', 0, [8])).toEqual([1, 2, 3]);
  });

  it('sorts by duration with infinite as longest', () => {
    expect(order('duration')).toEqual([3, 1, 2]);
  });

  it('does not change the input', () => {
    order('name');
    expect(recipes.map(r => r.variation)).toEqual([1, 2, 3]);
  });
});

describe('recipeFor', () => {
  it('finds the recipe of a pair in either order', () => {
    expect(recipeFor(data, 1, 2)?.variation).toBe(10);
    expect(recipeFor(data, 2, 1)?.variation).toBe(10);
    expect(recipeFor(data, 2, 2)?.variation).toBe(20);
    expect(recipeFor(data, 1, 1)).toBeUndefined();
  });

  it('knows the cooked food id range', () => {
    expect(isCookedFoodId(9500)).toBe(true);
    expect(isCookedFoodId(9599)).toBe(true);
    expect(isCookedFoodId(9499)).toBe(false);
  });
});

describe('FoodCatalog', () => {
  it('resolves a saved variation to its recipe', async () => {
    const service = TestBed.inject(FoodCatalog);
    const { recipes } = await service.load();
    const recipe = recipes[0];
    expect(await service.recipeByVariation(recipe.variation)).toBe(recipe);
    expect(await service.recipeByVariation(-1)).toBeUndefined();
  }, 30_000);

  it('describes dish effects with their durations', () => {
    const service = TestBed.inject(FoodCatalog);
    const lines = service.describe([
      { id: 5, value: 28, duration: 20 },
      { id: 8, value: 22, duration: 0 },
      { id: 16, value: 1, duration: null }
    ]);
    expect(lines[0]).toMatch(/\(20s\)$/);
    expect(lines[1]).not.toMatch(/\(/);
    expect(lines[2]).toMatch(/\(permanent\)$/);
  });
});
