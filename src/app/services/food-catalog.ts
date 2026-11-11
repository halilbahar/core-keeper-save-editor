import { inject, Service } from '@angular/core';

import { ConditionCatalog } from './condition-catalog';

/** A condition a dish gives when eaten, already scaled by the dish's rarity. */
export interface FoodCondition {
  id: number;
  value: number;
  /** Seconds, 0 for instant effects, null when it never runs out. */
  duration: number | null;
}

export interface FoodVersion {
  objectID: number;
  rarity: number;
  name: string;
  conditions: FoodCondition[];
}

/** Two ingredients cooked together. `versions` is the common, rare and epic dish, in this order. */
export interface FoodRecipe {
  variation: number;
  primary: number;
  secondary: number;
  versions: FoodVersion[];
}

export interface FoodIngredient {
  name: string;
  type: number;
  /** Hex colors, brightest first. */
  colors: string[];
}

export interface FoodData {
  ingredients: { [objectID: number]: FoodIngredient };
  /** The 8 palette colors of every dish icon (4 for each ingredient) before recoloring. */
  dishColors: { [objectID: number]: string[] };
  recipes: FoodRecipe[];
}

export interface FoodFilter {
  /** Case-insensitive; matches the dish name or the name of either ingredient. */
  text?: string;
  /** Recipes that use all of these ingredients (at most two are meaningful). */
  ingredients?: number[];
  /** Recipes where at least one ingredient has one of these types. */
  types?: number[];
  /**
   * Effects the dish must all give on the chosen rarity tier. An effect is a group of
   * condition ids (the game has several ids with the same label); one id of the group is enough.
   */
  conditions?: number[][];
}

/** Index into `FoodRecipe.versions`. */
export type FoodTier = 0 | 1 | 2;

export type FoodSort = 'name' | 'value' | 'duration';

/** Recipes matching all given filters, for the dish at `tier`. */
export function filterRecipes(
  data: FoodData,
  filter: FoodFilter,
  tier: FoodTier = 0
): FoodRecipe[] {
  const text = filter.text?.trim().toLowerCase();
  const { ingredients = [], types = [], conditions = [] } = filter;
  return data.recipes.filter(recipe => {
    const ids = [recipe.primary, recipe.secondary];
    if (!ingredients.every(id => ids.includes(id))) {
      return false;
    }
    if (types.length && !ids.some(id => types.includes(data.ingredients[id].type))) {
      return false;
    }
    const version = recipe.versions[tier];
    if (!conditions.every(group => version.conditions.some(c => group.includes(c.id)))) {
      return false;
    }
    return (
      !text ||
      [version.name, ...ids.map(id => data.ingredients[id].name)].some(name =>
        name.toLowerCase().includes(text)
      )
    );
  });
}

/** The conditions that count for ordering: the filtered ones if any, otherwise all of them. */
const relevant = (version: FoodVersion, conditions: number[]) =>
  conditions.length
    ? version.conditions.filter(c => conditions.includes(c.id))
    : version.conditions;

/**
 * Sorted copy. `value` and `duration` order highest first, over the filtered conditions
 * (or all of them); a dish without a duration limit (`null`) counts as the longest.
 */
export function sortRecipes(
  recipes: FoodRecipe[],
  sort: FoodSort,
  tier: FoodTier = 0,
  conditions: number[] = []
): FoodRecipe[] {
  const score = (recipe: FoodRecipe) => {
    const list = relevant(recipe.versions[tier], conditions);
    return sort === 'value'
      ? list.reduce((sum, c) => sum + c.value, 0)
      : Math.max(0, ...list.map(c => c.duration ?? Infinity));
  };
  const name = (recipe: FoodRecipe) => recipe.versions[tier].name;
  return [...recipes].sort((a, b) => {
    if (sort === 'name') {
      return name(a).localeCompare(name(b));
    }
    const sa = score(a);
    const sb = score(b);
    return sa === sb ? name(a).localeCompare(name(b)) : sa > sb ? -1 : 1;
  });
}

/** Cooked dishes (all rarities) live in this object id range; they only exist as the result of a recipe. */
export const isCookedFoodId = (objectID: number): boolean => objectID >= 9500 && objectID <= 9599;

/** The recipe of two ingredients, in any order. There is exactly one per unordered pair. */
export function recipeFor(data: FoodData, a: number, b: number): FoodRecipe | undefined {
  return data.recipes.find(
    r => (r.primary === a && r.secondary === b) || (r.primary === b && r.secondary === a)
  );
}

/** Loads the generated food data on first use; it is large and only the cook dialog needs it. */
@Service()
export class FoodCatalog {
  private conditionCatalog = inject(ConditionCatalog);
  private data?: Promise<FoodData>;
  private byVariation?: Map<number, FoodRecipe>;

  load(): Promise<FoodData> {
    this.data ??= import('../data/food-data.json').then(module => {
      const data = module.default as unknown as FoodData;
      this.byVariation = new Map(data.recipes.map(recipe => [recipe.variation, recipe]));
      return data;
    });
    return this.data;
  }

  /** The recipe behind a saved `variation`. Resolves undefined if it is not a known pair. */
  async recipeByVariation(variation: number): Promise<FoodRecipe | undefined> {
    await this.load();
    return this.byVariation!.get(variation);
  }

  /** The effects of a dish as `label (duration)` lines. */
  describe(conditions: FoodCondition[]): string[] {
    return this.conditionCatalog
      .transformConditionIdsToLabel(conditions, 'item')
      .map(([label], i) => {
        const duration = conditions[i].duration;
        if (duration === null) {
          return `${label} (permanent)`;
        }
        return duration > 0 ? `${label} (${duration}s)` : label;
      });
  }
}
