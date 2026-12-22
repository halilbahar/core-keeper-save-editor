import {
  ConditionData,
  ItemCategoryData,
  ItemData,
  ObjectNameData,
  PetAddressData,
  PetData,
  PetLevelData,
  PetTalentData,
  PouchData,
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

  it('has a unique asset ID for every skin and talent of every pet', () => {
    const skins = PetAddressData.skins as Record<string, string[][]>;
    const talents = PetAddressData.talents as Record<string, string[]>;
    for (const [id, pet] of Object.entries(PetData)) {
      expect(skins[id], `skins of ${pet.name}`).toHaveLength(pet.skinCount);
      for (const talent of pet.talentPool) {
        expect(talents[talent], `${pet.name}: talent ${talent}`).toHaveLength(2);
      }
    }
    expect(Object.keys(talents)).toEqual(Object.keys(PetTalentData));
    for (const ids of [Object.values(skins).flat(), Object.values(talents)]) {
      expect(new Set(ids.map(String)).size).toBe(ids.length);
    }
  });

  it('has one unique internal name for every item', () => {
    const names = ObjectNameData as Record<string, string>;
    for (const [id, item] of Object.entries(items)) {
      expect(names[id], `item ${id}: ${item.name}`).toMatch(/^\w+$/);
    }
    expect(new Set(Object.values(names)).size).toBe(Object.keys(names).length);
    expect(names['0']).toBeUndefined();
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

  it('has 18 pouch items of the Pouch category with a size and only known filter tags', () => {
    const pouches = Object.entries(PouchData.pouches as Record<string, any>);
    expect(pouches).toHaveLength(18);
    for (const [id, pouch] of pouches) {
      expect(items[id]?.objectType, `pouch ${id}`).toBe(ItemCategories.Pouch);
      expect([5, 8, 10], `pouch ${id} size`).toContain(pouch.slots);
      expect(pouch.tags.length, `pouch ${id} tags`).toBeGreaterThan(0);
      // The empty slots show the first tag's silhouette on its colour
      expect(
        (PouchData.tagColors as Record<string, string>)[pouch.tags[0]],
        `pouch ${id} colour`
      ).toMatch(/^#[0-9a-f]{6}$/);
      for (const tag of pouch.tags) {
        expect(
          (PouchData.tags as Record<string, string>)[tag],
          `pouch ${id} tag ${tag}`
        ).toBeDefined();
      }
    }
    for (const [id, tags] of Object.entries(PouchData.itemTags as Record<string, number[]>)) {
      expect(items[id], `tagged item ${id}`).toBeDefined();
      for (const tag of tags) {
        expect(
          (PouchData.tags as Record<string, string>)[tag],
          `item ${id} tag ${tag}`
        ).toBeDefined();
      }
    }
    // Every tag a pouch accepts is carried by at least one item, otherwise the filter would be empty
    for (const tag of Object.keys(PouchData.tags)) {
      expect(
        Object.values(PouchData.itemTags as Record<string, number[]>).some(t => t.includes(+tag)),
        `tag ${tag}`
      ).toBe(true);
    }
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
