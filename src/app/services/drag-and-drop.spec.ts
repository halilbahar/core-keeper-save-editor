import { TestBed } from '@angular/core/testing';

import { Bag, ItemCategories } from '~enums';

import { CharacterStore } from './character-store';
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
});
