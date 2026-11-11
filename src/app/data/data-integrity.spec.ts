import {
  ConditionData,
  ItemCategoryData,
  ItemData,
  PetData,
  PetLevelData,
  PetTalentData,
  TalentData
} from '~data';
import { Bag, ItemCategories } from '~enums';

// The generated json files (scripts/*.py) are read by every service, so a broken
// reference here crashes the UI at runtime. These tests catch it after a data update.
const items = ItemData.items as unknown as Record<string, any>;
const setBonuses = ItemData.setBonuses as unknown as Record<string, any>;
const conditions = ConditionData as Record<string, unknown>;

describe('generated game data', () => {
  it('keys every item by its own objectID', () => {
    for (const [key, item] of Object.entries(items)) {
      expect(item.objectID, `item ${key}`).toBe(+key);
    }
  });

  it('only references conditions that exist', () => {
    for (const item of Object.values(items)) {
      for (const condition of item.whenEquipped ?? []) {
        expect(conditions[condition.id], `${item.name}: condition ${condition.id}`).toBeDefined();
      }
    }
    for (const bonus of Object.values(setBonuses)) {
      for (const entry of bonus.data) {
        expect(conditions[entry.conditionData.conditionID]).toBeDefined();
      }
    }
    for (const [skill, talents] of Object.entries(TalentData as Record<string, any[]>)) {
      for (const talent of talents) {
        expect(conditions[talent.conditionId], `skill ${skill}: ${talent.name}`).toBeDefined();
      }
    }
  });

  it('only lists set pieces that are items, and items point to an existing set', () => {
    for (const [id, bonus] of Object.entries(setBonuses)) {
      for (const piece of bonus.pieces) {
        expect(items[piece], `set ${id}: piece ${piece}`).toBeDefined();
      }
    }
    for (const item of Object.values(items)) {
      if (item.setBonusId) {
        expect(setBonuses[item.setBonusId], `${item.name}: set ${item.setBonusId}`).toBeDefined();
      }
    }
  });

  it('has a talent tree for each of the 12 skills', () => {
    expect(Object.keys(TalentData).length).toBe(12);
  });

  it('knows every bag item and every category the app switches on', () => {
    for (const bag of Object.values(Bag).filter(v => typeof v === 'number' && v !== 0)) {
      expect(items[bag as number]?.objectType, `bag ${bag}`).toBe(ItemCategories.Bag);
    }
    expect(Object.keys(ItemCategoryData).length).toBeGreaterThan(0);
  });

  it('has pet items that are in the Pet category and have a usable talent pool', () => {
    const pets = Object.entries(PetData as Record<string, any>);
    expect(pets.length).toBeGreaterThan(0);
    for (const [id, pet] of pets) {
      expect(items[id]?.objectType, `pet ${id}`).toBe(ItemCategories.Pet);
      expect(pet.skinCount).toBeGreaterThan(0);
      expect(pet.talentPool.length).toBeGreaterThan(0);
    }
    expect(Object.keys(PetTalentData).length).toBeGreaterThan(0);
    expect(PetLevelData).toBeDefined();
  });

  it('has cooked food recipes that only reference existing items and conditions', async () => {
    // Lazy json, like the cook dialog loads it.
    const food = (await import('./food-data.json')).default as any;
    expect(food.recipes.length).toBeGreaterThan(0);
    for (const [id, ingredient] of Object.entries<any>(food.ingredients)) {
      expect(items[id], `ingredient ${id}`).toBeDefined();
      expect(ingredient.colors.length, `ingredient ${id} colors`).toBe(4);
    }
    const variations = new Set<number>();
    for (const recipe of food.recipes) {
      expect(variations.has(recipe.variation), `duplicate variation ${recipe.variation}`).toBe(
        false
      );
      variations.add(recipe.variation);
      expect(food.ingredients[recipe.primary], `recipe ${recipe.variation} primary`).toBeDefined();
      expect(
        food.ingredients[recipe.secondary],
        `recipe ${recipe.variation} secondary`
      ).toBeDefined();
      expect(recipe.versions.length).toBeGreaterThan(0);
      for (const version of recipe.versions) {
        expect(items[version.objectID], `dish ${version.objectID}`).toBeDefined();
        expect(food.dishColors[version.objectID]?.length, `dish ${version.objectID} palette`).toBe(
          8
        );
        for (const condition of version.conditions) {
          expect(
            conditions[condition.id],
            `${version.name}: condition ${condition.id}`
          ).toBeDefined();
        }
      }
    }
  }, 30_000);
});
