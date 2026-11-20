import { PouchData } from '~data';

import {
  POUCH_SLOTS,
  acceptsItem,
  contentSlotAccepts,
  contentSlots,
  isPouch,
  planPouchChange,
  planPouchChanges,
  pouchHint,
  pouchNumber,
  pouchSize,
  pouchSlotOfContent
} from './pouch-logic';

const MEDIUM_ORE = 8451;
const LARGE_SEED = 8459;
const FISH_POUCH = 8456;
const CRITTER_POUCH = 8465;
const COPPER_SHOVEL = 1;

/** First item that carries the given pouch tag (names come from pouch-data.json). */
function itemWithTag(tag: string): number {
  const tagId = Object.entries(PouchData.tags).find(([, name]) => name === tag)[0];
  return +Object.entries(PouchData.itemTags).find(([, tags]) =>
    (tags as number[]).includes(+tagId)
  )[0];
}

describe('pouch logic', () => {
  it('knows the 18 pouches with their sizes', () => {
    expect(Object.keys(PouchData.pouches)).toHaveLength(18);
    expect(pouchSize(MEDIUM_ORE)).toBe(8);
    expect(pouchSize(LARGE_SEED)).toBe(10);
    expect(pouchSize(FISH_POUCH)).toBe(5);
    expect(pouchSize(0)).toBe(0);
    expect(pouchSize(COPPER_SHOVEL)).toBe(0);
    expect(isPouch(CRITTER_POUCH)).toBe(true);
    expect(isPouch(0)).toBe(false);
  });

  it('maps pouch slots and their content slots', () => {
    expect(POUCH_SLOTS.map(pouchNumber)).toEqual([0, 1, 2, 3]);
    expect(pouchNumber(87)).toBe(-1);
    expect(pouchSlotOfContent(87)).toBe(86);
    expect(pouchSlotOfContent(96)).toBe(86);
    expect(pouchSlotOfContent(97)).toBeNull(); // the next pouch slot
    expect(pouchSlotOfContent(98)).toBe(97);
    expect(pouchSlotOfContent(129)).toBe(119);
    expect(pouchSlotOfContent(83)).toBeNull();
    expect(pouchSlotOfContent(86)).toBeNull();
  });

  it('lists as many content slots as the pouch has, none for an empty slot', () => {
    const inventory = Array.from({ length: 130 }, () => ({ objectID: 0 }));
    expect(contentSlots(inventory, 86)).toEqual([]);
    inventory[86].objectID = FISH_POUCH;
    expect(contentSlots(inventory, 86)).toEqual([87, 88, 89, 90, 91]);
    inventory[97].objectID = LARGE_SEED;
    expect(contentSlots(inventory, 97)).toHaveLength(10);
    expect(contentSlots(inventory, 97)[0]).toBe(98);
  });

  describe('filters', () => {
    it('accepts an item carrying any of the pouch tags, and always an empty slot', () => {
      const ore = itemWithTag('Ore');
      const block = itemWithTag('TileBlock');
      const fish = itemWithTag('Fish');
      expect(acceptsItem(MEDIUM_ORE, ore)).toBe(true);
      expect(acceptsItem(MEDIUM_ORE, block)).toBe(true);
      expect(acceptsItem(MEDIUM_ORE, fish)).toBe(false);
      expect(acceptsItem(FISH_POUCH, fish)).toBe(true);
      expect(acceptsItem(LARGE_SEED, itemWithTag('Seed'))).toBe(true);
      expect(acceptsItem(LARGE_SEED, itemWithTag('Plant'))).toBe(true);
      expect(acceptsItem(CRITTER_POUCH, itemWithTag('Critter'))).toBe(true);
      expect(acceptsItem(MEDIUM_ORE, 0)).toBe(true);
    });

    it('rejects untagged items, unknown items and unknown pouches', () => {
      expect(acceptsItem(MEDIUM_ORE, 3)).toBe(false); // Copper Pickaxe
      expect(acceptsItem(MEDIUM_ORE, -5)).toBe(false);
      expect(acceptsItem(0, itemWithTag('Ore'))).toBe(false);
    });

    it('only accepts into content slots the pouch really has', () => {
      const inventory = Array.from({ length: 130 }, () => ({ objectID: 0 }));
      inventory[86].objectID = FISH_POUCH; // 5 slots: 87..91
      const fish = itemWithTag('Fish');
      expect(contentSlotAccepts(inventory, 91, fish)).toBe(true);
      expect(contentSlotAccepts(inventory, 92, fish)).toBe(false);
      expect(contentSlotAccepts(inventory, 87, itemWithTag('Ore'))).toBe(false);
      expect(contentSlotAccepts(inventory, 99, fish)).toBe(false); // pouch 2 is empty
      expect(contentSlotAccepts(inventory, 5, fish)).toBe(true); // not a pouch slot
    });

    it('uses the filter of the pouch that owns the slot', () => {
      const inventory = Array.from({ length: 130 }, () => ({ objectID: 0 }));
      inventory[86].objectID = FISH_POUCH;
      inventory[97].objectID = MEDIUM_ORE;
      expect(contentSlotAccepts(inventory, 87, itemWithTag('Fish'))).toBe(true);
      expect(contentSlotAccepts(inventory, 98, itemWithTag('Fish'))).toBe(false);
      expect(contentSlotAccepts(inventory, 98, itemWithTag('Ore'))).toBe(true);
    });
  });

  describe('planPouchChange', () => {
    const ORE = itemWithTag('Ore');
    const BLOCK = itemWithTag('TileBlock');
    const FISH = itemWithTag('Fish');
    /** Main inventory of 30 usable slots, all full except those in `free`; pouch 1 at 86 with the given contents. */
    function setup(contents: Record<number, number>, free: number[] = [], pouch = MEDIUM_ORE) {
      const ids: number[] = Array.from({ length: 130 }, (_, i) =>
        i < 30 && !free.includes(i) ? 3 : 0
      );
      ids[86] = pouch;
      for (const [position, id] of Object.entries(contents)) {
        ids[87 + +position] = id;
      }
      return ids;
    }

    it('moves everything into the first free slots when taken out and there is room', () => {
      const ids = setup({ 0: ORE, 3: BLOCK }, [4, 9, 12]);
      expect(planPouchChange(ids, 86, 0, 30)).toEqual({
        moves: [
          { from: 87, to: 4 },
          { from: 90, to: 9 }
        ],
        deleted: []
      });
    });

    it('works with exactly enough free slots', () => {
      const ids = setup({ 0: ORE, 1: ORE, 2: ORE }, [28, 29, 5]);
      const plan = planPouchChange(ids, 86, 0, 30);
      expect(plan.moves.map(m => m.to)).toEqual([5, 28, 29]);
      expect(plan.deleted).toEqual([]);
    });

    it('deletes the items without a free slot', () => {
      const ids = setup({ 0: ORE, 1: ORE, 2: ORE }, [7]);
      const plan = planPouchChange(ids, 86, 0, 30);
      expect(plan.moves).toEqual([{ from: 87, to: 7 }]);
      expect(plan.deleted).toEqual([88, 89]);
    });

    it('only uses the usable inventory, free slots beyond it (hidden bag slots) do not count', () => {
      const ids = setup({ 0: ORE }, []);
      expect(ids[30]).toBe(0); // free, but beyond the 30 slots
      expect(planPouchChange(ids, 86, 0, 30).deleted).toEqual([87]);
      expect(planPouchChange(ids, 86, 0, 40).moves).toEqual([{ from: 87, to: 30 }]);
    });

    it('moves out only what the new pouch does not accept, items that fit stay', () => {
      const ids = setup({ 0: ORE, 1: FISH, 2: BLOCK }, [2, 3]);
      // Another ore pouch keeps ore and blocks, only the fish moves out
      expect(planPouchChange(ids, 86, 8458, 30).moves).toEqual([{ from: 88, to: 2 }]);
      ids[88] = 0;
      expect(planPouchChange(ids, 86, 8458, 30)).toEqual({ moves: [], deleted: [] });
      ids[88] = FISH;
      // A fish pouch only keeps the fish
      const plan = planPouchChange(ids, 86, FISH_POUCH, 30);
      expect(plan.moves).toEqual([
        { from: 87, to: 2 },
        { from: 89, to: 3 }
      ]);
    });

    it('moves out what is beyond the size of a smaller pouch', () => {
      const ids = setup({ 0: ORE, 4: ORE, 5: ORE, 7: ORE }, [1, 2, 3]);
      const plan = planPouchChange(ids, 86, 8450, 30); // small ore pouch: 5 slots
      expect(plan.moves).toEqual([
        { from: 92, to: 1 },
        { from: 94, to: 2 }
      ]);
      expect(plan.deleted).toEqual([]);
    });

    it('does nothing for an empty pouch', () => {
      expect(planPouchChange(setup({}, [1]), 86, 0, 30)).toEqual({ moves: [], deleted: [] });
      expect(planPouchChange(setup({}, [1]), 86, FISH_POUCH, 30)).toEqual({
        moves: [],
        deleted: []
      });
    });

    it('does not change the input', () => {
      const ids = setup({ 0: ORE }, [4]);
      const copy = [...ids];
      planPouchChange(ids, 86, 0, 30);
      expect(ids).toEqual(copy);
    });
  });

  describe('planPouchChanges', () => {
    const ORE = itemWithTag('Ore');
    const FISH = itemWithTag('Fish');

    it('treats the slot a pouch moves to as taken and plans against the incoming pouch', () => {
      const ids: number[] = Array.from({ length: 130 }, (_, i) => (i < 30 ? 3 : 0));
      ids[10] = 0; // the pouch is dragged into this slot
      ids[11] = 0;
      ids[86] = MEDIUM_ORE;
      ids[87] = ORE;
      // pouch slot 86 -> empty, pouch item -> slot 10: contents go to slot 11 (not 10)
      const plan = planPouchChanges(
        ids,
        [
          { slot: 10, objectID: MEDIUM_ORE },
          { slot: 86, objectID: 0 }
        ],
        30
      );
      expect(plan).toEqual({ moves: [{ from: 87, to: 11 }], deleted: [] });
    });

    it('sorts out both pouches of a swap and shares the free slots', () => {
      const ids: number[] = Array.from({ length: 130 }, (_, i) => (i < 30 ? 3 : 0));
      ids[1] = 0;
      ids[86] = MEDIUM_ORE;
      ids[87] = ORE;
      ids[97] = MEDIUM_ORE;
      ids[98] = ORE;
      // Both pouches become fish pouches: two ore items out, one free slot
      const plan = planPouchChanges(
        ids,
        [
          { slot: 86, objectID: FISH_POUCH },
          { slot: 97, objectID: FISH_POUCH }
        ],
        30
      );
      expect(plan.moves).toEqual([{ from: 87, to: 1 }]);
      expect(plan.deleted).toEqual([98]);
      expect(FISH).toBeDefined();
    });

    it('ignores edits of slots that are not pouch slots', () => {
      const ids = Array.from({ length: 130 }, () => 0);
      expect(planPouchChanges(ids, [{ slot: 5, objectID: 1 }], 30)).toEqual({
        moves: [],
        deleted: []
      });
    });
  });

  describe('pouchHint', () => {
    it('uses the first tag of the pouch, in game order, with its background colour', () => {
      expect(pouchHint(MEDIUM_ORE)).toEqual({ tag: 11, color: '#462213' }); // Ore before TileBlock
      expect(pouchHint(LARGE_SEED)).toEqual({ tag: 16, color: '#0c2e0c' }); // Seed before Plant
      expect(pouchHint(FISH_POUCH)?.tag).toBe(22);
      expect(pouchHint(CRITTER_POUCH)?.tag).toBe(31);
    });

    it('is null for anything that is not a pouch', () => {
      expect(pouchHint(0)).toBeNull();
      expect(pouchHint(COPPER_SHOVEL)).toBeNull();
    });
  });
});
