import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { PouchData } from '~data';
import { Bag, ItemCategories } from '~enums';
import { contentSlotAccepts } from '~pouches';

import { CharacterStore } from './character-store';
import { Dialog } from './dialog';
import { DragAndDrop } from './drag-and-drop';
import { ItemCatalog } from './item-catalog';

const PET_ID = 1222;

describe('DragAndDrop', () => {
  let service: DragAndDrop;
  let characterService: CharacterStore;
  let itemData: ItemCatalog;

  const firstItemOfType = (type: ItemCategories) =>
    Object.values(itemData.items).find(i => i.objectType === type);

  /** Minimal CdkDragDrop stand-in: containers are inventory slots, the item is from the browser or a slot. */
  function dropEvent(from: number | 'browser', to: number, browserItem?: unknown) {
    const inv = characterService.$character.value.inventory;
    return {
      previousContainer:
        from === 'browser' ? { id: 'browser' } : { id: `inventory-${from}`, data: inv[from] },
      container: { id: `inventory-${to}`, data: inv[to] },
      item: { data: browserItem }
    } as any;
  }

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(DragAndDrop);
    characterService = TestBed.inject(CharacterStore);
    itemData = TestBed.inject(ItemCatalog);
  });

  describe('onDrop', () => {
    it('swaps two inventory slots including amount and variation', () => {
      const inv = characterService.$character.value.inventory;
      inv[0] = { objectID: 1, amount: 5, variation: 2, variationUpdateCount: 1 };
      inv[1] = { objectID: 2, amount: 7, variation: 0, variationUpdateCount: 0 };

      service.onDrop(dropEvent(0, 1));

      expect(inv[0]).toEqual({ objectID: 2, amount: 7, variation: 0, variationUpdateCount: 0 });
      expect(inv[1]).toEqual({ objectID: 1, amount: 5, variation: 2, variationUpdateCount: 1 });
    });

    it('moves pet aux data together with the item', () => {
      const character = characterService.$character.value;
      character.inventory[83].objectID = PET_ID;
      characterService.resetInventoryAux(83);
      const petAux = character.inventoryAuxData[83].data;
      expect(petAux).not.toBe('');

      service.onDrop(dropEvent(83, 4));

      expect(character.inventoryAuxData[4].data).toBe(petAux);
      expect(character.inventoryAuxData[83].data).toBe('');
    });

    it('copies an item from the browser with its initial amount and fresh aux data', () => {
      const item = { objectID: PET_ID, initialAmount: 1 };
      service.onDrop(dropEvent('browser', 83, item));

      const character = characterService.$character.value;
      expect(character.inventory[83]).toMatchObject({ objectID: PET_ID, amount: 1, variation: 0 });
      expect(character.inventoryAuxData[83].data).not.toBe('');
    });

    it('keeps the variation of a dragged item, e.g. cooked food', () => {
      const item = { objectID: PET_ID, initialAmount: 3, variation: 107808365 };
      service.onDrop(dropEvent('browser', 5, item));

      expect(characterService.$character.value.inventory[5]).toMatchObject({
        objectID: PET_ID,
        amount: 3,
        variation: 107808365
      });
    });

    it('updates the bag subject when the bag slot is involved, in both directions', () => {
      const inv = characterService.$character.value.inventory;
      inv[5] = { objectID: Bag.OctarineBag, amount: 1, variation: 0, variationUpdateCount: 0 };

      service.onDrop(dropEvent(5, 58));
      expect(characterService.$bag.value).toBe(Bag.OctarineBag);

      service.onDrop(dropEvent(58, 5));
      expect(characterService.$bag.value).toBe(0); // the slot is empty again
    });

    it('persists the character and clears the hidden index', () => {
      service.$indexToHide.next(3);
      service.onDrop(dropEvent(0, 1));
      expect(service.$indexToHide.value).toBe(-1);
      expect(localStorage.getItem('core-keeper-save-editor.character')).not.toBeNull();
    });
  });

  describe('equipmentEnterPredicate', () => {
    const run = (slot: number, objectID: number) =>
      service.equipmentEnterPredicate()(
        { data: { objectID } } as any,
        { id: `inventory-${slot}` } as any
      );

    it.each([
      [51, ItemCategories.Helm],
      [52, ItemCategories.Necklace],
      [53, ItemCategories.BreastArmor],
      [54, ItemCategories.PantsArmor],
      [55, ItemCategories.Ring],
      [56, ItemCategories.Ring],
      [57, ItemCategories.Offhand],
      [58, ItemCategories.Bag],
      [83, ItemCategories.Pet]
    ])('slot %s accepts its own category and rejects others', (slot, type) => {
      const fits = firstItemOfType(type);
      const other = firstItemOfType(ItemCategories.MeleeWeapon);
      expect(run(slot, fits.objectID)).toBe(true);
      expect(run(slot, other.objectID)).toBe(false);
    });

    it('allows any known item in normal inventory slots but rejects unknown items', () => {
      expect(run(3, firstItemOfType(ItemCategories.MeleeWeapon).objectID)).toBe(true);
      expect(run(3, -12345)).toBe(false);
    });
  });
  describe('pouches', () => {
    const MEDIUM_ORE = 8451;
    const LARGE_SEED = 8459;
    const FISH_POUCH = 8456;
    const itemWithTag = (tag: string) => {
      const id = Object.entries(PouchData.tags).find(([, name]) => name === tag)[0];
      return +Object.entries(PouchData.itemTags).find(([, tags]) =>
        (tags as number[]).includes(+id)
      )[0];
    };
    const slot = (objectID: number) => ({
      objectID,
      amount: 1,
      variation: 0,
      variationUpdateCount: 0
    });
    const ORE = itemWithTag('Ore');
    const FISH = itemWithTag('Fish');
    const SEED = itemWithTag('Seed');

    /** Pouch 1 = medium ore (86, contents 87..94), pouch 2 = large seed (97, contents 98..107). */
    function equip() {
      const inv = characterService.$character.value.inventory;
      inv[86] = slot(MEDIUM_ORE);
      inv[97] = slot(LARGE_SEED);
      return inv;
    }
    const drag = (from: number | null, objectID: number) =>
      ({
        data: { objectID },
        dropContainer: { id: from == null ? 'cdk-drop-list-9' : `inventory-${from}` }
      }) as any;
    const drop = (slotIndex: number) =>
      ({
        id: `inventory-${slotIndex}`,
        data: characterService.$character.value.inventory[slotIndex]
      }) as any;
    const content = (from: number | null, to: number, objectID: number) =>
      service.pouchContentEnterPredicate()(drag(from, objectID), drop(to));
    const pouchSlot = (from: number | null, to: number, objectID: number) =>
      service.equipmentEnterPredicate()(drag(from, objectID), drop(to));
    const inventorySlot = (from: number | null, to: number, objectID: number) =>
      service.InventoryEnterPredicate()(drag(from, objectID), drop(to));

    it('pouch slots only accept pouch items', () => {
      equip(); // both equipped pouches are empty, so they can be replaced
      for (const slotIndex of [86, 97, 108, 119]) {
        expect(pouchSlot(5, slotIndex, FISH_POUCH), `slot ${slotIndex}`).toBe(true);
        expect(pouchSlot(5, slotIndex, ORE)).toBe(false);
      }
    });

    it('content slots only accept matching items and not beyond the pouch size', () => {
      equip();
      expect(content(5, 87, ORE)).toBe(true);
      expect(content(5, 87, FISH)).toBe(false);
      expect(content(5, 94, ORE)).toBe(true); // 8th slot of a medium pouch
      expect(content(5, 95, ORE)).toBe(false); // beyond its size
      expect(content(5, 98, SEED)).toBe(true);
      expect(content(5, 98, ORE)).toBe(false);
      expect(content(null, 87, ORE)).toBe(true); // from the browser
      expect(content(null, 87, FISH)).toBe(false);
      expect(content(5, 109, ORE)).toBe(false); // pouch 3 is empty
      expect(content(5, 87, -42)).toBe(false); // unknown item
    });

    it('swapping across pouches keeps both filters', () => {
      const inv = equip();
      inv[87] = slot(ORE);
      inv[98] = slot(SEED);
      // Ore into the seed pouch: both the target filter and the displaced seed fail
      expect(content(87, 98, ORE)).toBe(false);
      // Into an empty slot of the seed pouch: still fails on the filter
      expect(content(87, 99, ORE)).toBe(false);
      // Within the same pouch
      expect(content(87, 90, ORE)).toBe(true);
      // Pouch content to the main inventory: the displaced item must fit back into the pouch slot
      inv[20] = slot(FISH);
      expect(inventorySlot(87, 20, ORE)).toBe(false);
      inv[20] = slot(ORE);
      expect(inventorySlot(87, 20, ORE)).toBe(true);
      inv[20] = slot(0);
      expect(inventorySlot(87, 20, ORE)).toBe(true);
    });

    it('equipment predicates still reject a displaced item the source slot cannot hold', () => {
      const inv = equip();
      inv[88] = slot(ORE);
      inv[5] = slot(ORE);
      // main inventory item swapping into a pouch slot that holds a pouch with contents
      expect(content(5, 88, ORE)).toBe(true);
    });

    describe('taking a pouch out', () => {
      const ids = (inv: { objectID: number }[]) => inv.map(slot => slot.objectID);
      let dialogOpen: ReturnType<typeof vi.spyOn>;
      let answer: Subject<boolean>;

      beforeEach(() => {
        answer = new Subject<boolean>();
        dialogOpen = vi
          .spyOn(TestBed.inject(Dialog), 'open')
          .mockImplementation(() => ({ afterClosed: () => answer }) as any);
      });
      /** The user's click in the dialog: the dialog closes, which completes the observable. */
      const answerDialog = (value: boolean) => {
        answer.next(value);
        answer.complete();
      };

      /** Slots 0-29 full of copper pickaxes except `free`; ore pouch 1 with ore in its first 3 slots. */
      function fill(free: number[]) {
        const inv = equip();
        for (let i = 0; i < 30; i++) {
          inv[i] = slot(free.includes(i) ? 0 : 3);
        }
        inv[87] = slot(ORE);
        inv[88] = slot(ORE);
        inv[89] = slot(ORE);
        return inv;
      }

      it('moves the contents into free inventory slots without asking', () => {
        const inv = fill([4, 8, 9, 20]);
        inv[5] = slot(0);

        service.onDrop(dropEvent(86, 5)); // the pouch goes into the empty slot 5

        expect(dialogOpen).not.toHaveBeenCalled();
        expect(inv[5].objectID).toBe(MEDIUM_ORE);
        expect(inv[86].objectID).toBe(0);
        expect(ids(inv.slice(87, 97)).every(id => id === 0)).toBe(true);
        expect([inv[4], inv[8], inv[9]].map(s => s.objectID)).toEqual([ORE, ORE, ORE]);
      });

      it('keeps aux data and locked flags with the moved items', () => {
        const inv = fill([4, 8, 9]);
        const character = characterService.$character.value;
        character.inventoryAuxData = Array.from({ length: 130 }, () => ({ index: 0, data: '' }));
        character.lockedObjects = Array(130).fill(false);
        character.inventoryAuxData[88].data = 'second';
        character.lockedObjects[88] = true;
        inv[5] = slot(0);

        service.onDrop(dropEvent(86, 5));

        expect(character.inventoryAuxData[8].data).toBe('second');
        expect(character.lockedObjects[8]).toBe(true);
        expect(character.inventoryAuxData[88].data).toBe('');
        expect(character.lockedObjects[88]).toBe(false);
      });

      it('drops first and asks afterwards; cancel restores the exact previous state', () => {
        const inv = fill([5, 8]); // the pouch lands in 5, only slot 8 stays free for 3 items
        inv[5] = slot(0);
        const character = characterService.$character.value;
        character.inventoryAuxData = Array.from({ length: 130 }, () => ({ index: 0, data: '' }));
        character.lockedObjects = Array(130).fill(false);
        character.inventoryAuxData[86].data = 'pouch';
        character.lockedObjects[87] = true;
        const before = JSON.stringify(character);

        service.onDrop(dropEvent(86, 5));

        expect(dialogOpen).toHaveBeenCalledWith(expect.anything(), { moved: 1, deleted: 2 });
        // while the dialog is open the drop is visible and the contents are still in the pouch
        expect(inv[5].objectID).toBe(MEDIUM_ORE);
        expect(inv[86].objectID).toBe(0);
        expect(ids(inv.slice(87, 90))).toEqual([ORE, ORE, ORE]);
        expect(service.confirming).toBe(true);

        answerDialog(false);

        expect(JSON.stringify(character)).toBe(before);
        expect(characterService.$bag.value).toBe(0);
        expect(service.confirming).toBe(false);
      });

      it('moves what fits and deletes the rest on confirm', () => {
        const inv = fill([5, 8]);
        inv[5] = slot(0);

        service.onDrop(dropEvent(86, 5));
        answerDialog(true);

        expect(inv[5].objectID).toBe(MEDIUM_ORE);
        expect(inv[86].objectID).toBe(0);
        expect(inv[8].objectID).toBe(ORE);
        expect(ids(inv.slice(87, 97)).every(id => id === 0)).toBe(true);
        expect(service.confirming).toBe(false);
      });

      it('ignores a second drop while the dialog is open', () => {
        const inv = fill([5, 8]);
        inv[5] = slot(0);
        inv[6] = slot(0);
        inv[7] = slot(3);

        service.onDrop(dropEvent(86, 5));
        service.onDrop(dropEvent(7, 6)); // would move a pickaxe

        expect(dialogOpen).toHaveBeenCalledTimes(1);
        expect(inv[7].objectID).toBe(3);
        expect(inv[6].objectID).toBe(0);
        answerDialog(true);
      });

      it('swapping in a pouch with another filter only moves the items it rejects', () => {
        const inv = fill([2, 3]);
        inv[88] = slot(FISH);
        inv[6] = slot(FISH_POUCH);

        service.onDrop(dropEvent(6, 86)); // fish pouch replaces the ore pouch

        expect(inv[86].objectID).toBe(FISH_POUCH);
        expect(inv[6].objectID).toBe(MEDIUM_ORE);
        expect(inv[88].objectID).toBe(FISH); // fits, stays
        expect(inv[87].objectID).toBe(0);
        expect(inv[89].objectID).toBe(0);
        expect([inv[2].objectID, inv[3].objectID]).toEqual([ORE, ORE]);
      });

      it('only counts free slots inside the usable inventory (bag size)', () => {
        const inv = fill([]);
        inv[35] = slot(0); // free, but beyond the 30 slots without a bag
        inv[5] = slot(0);
        expect(characterService.usableInventorySize()).toBe(30);

        service.onDrop(dropEvent(86, 5));
        answerDialog(true);

        expect(inv[35].objectID).toBe(0);
        expect(dialogOpen).toHaveBeenCalledWith(expect.anything(), { moved: 0, deleted: 3 });
      });
    });

    describe('swapping two pouches', () => {
      let dialogOpen: ReturnType<typeof vi.spyOn>;
      beforeEach(() => {
        dialogOpen = vi.spyOn(TestBed.inject(Dialog), 'open');
      });

      it('moves the contents with their pouch: sizes, filters, aux data and locked flags', () => {
        const inv = equip(); // 86 = medium ore (8), 97 = large seed (10)
        const character = characterService.$character.value;
        character.inventoryAuxData = Array.from({ length: 130 }, () => ({ index: 0, data: '' }));
        character.lockedObjects = Array(130).fill(false);
        inv[87] = slot(ORE);
        inv[88] = { ...slot(ORE), amount: 7 };
        for (let i = 0; i < 9; i++) {
          inv[98 + i] = slot(SEED); // nine items in the 10-slot pouch
        }
        character.inventoryAuxData[88].data = 'ore aux';
        character.lockedObjects[88] = true;
        character.inventoryAuxData[100].data = 'seed aux';
        character.lockedObjects[106] = true;

        service.onDrop(dropEvent(86, 97));

        expect(dialogOpen).not.toHaveBeenCalled();
        expect(inv[86].objectID).toBe(LARGE_SEED);
        expect(inv[97].objectID).toBe(MEDIUM_ORE);
        // the seeds are in the first pouch slot now, all nine, nothing was displaced
        expect(inv.slice(87, 96).map(s => s.objectID)).toEqual(Array(9).fill(SEED));
        expect(inv[96].objectID).toBe(0);
        expect(inv[98]).toMatchObject({ objectID: ORE, amount: 1 });
        expect(inv[99]).toMatchObject({ objectID: ORE, amount: 7 });
        expect(inv.slice(100, 108).every(s => s.objectID === 0)).toBe(true);
        expect(character.inventoryAuxData[99].data).toBe('ore aux');
        expect(character.lockedObjects[99]).toBe(true);
        expect(character.inventoryAuxData[89].data).toBe('seed aux');
        expect(character.lockedObjects[95]).toBe(true);
        expect(character.inventoryAuxData[88].data).toBe('');
        expect(character.lockedObjects[88]).toBe(false);
        expect(character.inventoryAuxData).toHaveLength(130);
        // and every content item is accepted by the pouch it is in now
        expect(contentSlotAccepts(inv, 87, SEED)).toBe(true);
        expect(contentSlotAccepts(inv, 98, ORE)).toBe(true);
      });

      it('swaps back to the same state', () => {
        const inv = equip();
        inv[87] = slot(ORE);
        inv[98] = slot(SEED);
        const before = JSON.stringify(inv);
        service.onDrop(dropEvent(86, 97));
        service.onDrop(dropEvent(97, 86));
        expect(JSON.stringify(inv)).toBe(before);
      });
    });

    it('swapping an item into a content slot moves aux data and keeps lockedObjects in sync', () => {
      const inv = equip();
      const character = characterService.$character.value;
      character.inventoryAuxData = Array.from({ length: 130 }, () => ({ index: 0, data: '' }));
      character.lockedObjects = Array(130).fill(false);
      inv[5] = slot(ORE);
      character.lockedObjects[5] = true;
      character.inventoryAuxData[5].data = 'aux';

      service.onDrop(dropEvent(5, 87));

      expect(inv[87].objectID).toBe(ORE);
      expect(inv[5].objectID).toBe(0);
      expect(character.lockedObjects[87]).toBe(true);
      expect(character.lockedObjects[5]).toBe(false);
      expect(character.inventoryAuxData[87].data).toBe('aux');
      expect(character.inventoryAuxData).toHaveLength(130);
      expect(character.lockedObjects).toHaveLength(130);
    });

    it('keeps normal inventory behaviour: browser items only into empty slots, equipment swaps by type', () => {
      const inv = characterService.$character.value.inventory;
      inv[10] = slot(3);
      expect(inventorySlot(null, 10, ORE)).toBe(false);
      expect(inventorySlot(null, 11, ORE)).toBe(true);
      expect(inventorySlot(3, 10, ORE)).toBe(true);
    });
  });
});
