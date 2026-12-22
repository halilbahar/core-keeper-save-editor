import { TestBed } from '@angular/core/testing';

import { Bag } from '~enums';
import { Character } from '~models';
import { getPetSkin, parseAux } from '~pets';

import { CharacterStore } from './character-store';

const STORAGE_CHARACTER = 'core-keeper-save-editor.character';
const STORAGE_INDEX = 'core-keeper-save-editor.index';
const PET_ID = 1222; // Subterrier, see data/pet-pets.json

function create(): CharacterStore {
  return TestBed.inject(CharacterStore);
}

describe('CharacterStore', () => {
  beforeEach(() => localStorage.clear());

  describe('startup', () => {
    it('loads the default character with a fresh guid when storage is empty', () => {
      const service = create();
      const character = service.$character.value;
      expect(character.characterGuid).toMatch(/^[0-9a-f]{32}$/);
      expect(service.$index.value).toBe(0);
      expect(character.inventory.length).toBeGreaterThan(83);
    });

    it('restores the stored character and index', () => {
      const first = create();
      first.$character.value.coinAmount = 1234;
      first.$index.next(3);
      first.store();

      TestBed.resetTestingModule();
      const second = create();
      expect(second.$character.value.coinAmount).toBe(1234);
      expect(second.$index.value).toBe(3);
    });

    it('generates a different guid for every default character', () => {
      const service = create();
      const before = service.$character.value.characterGuid;
      service.resetToDefaultCharacter();
      expect(service.$character.value.characterGuid).not.toBe(before);
    });
  });

  describe('setCharacter', () => {
    it('pads old saves to the full 130 slots so the pet (83) and pouch slots exist', () => {
      const service = create();
      const character = service.$character.value;
      character.inventory.length = 60;
      service.setCharacter(character, 1);
      expect(character.inventory.length).toBe(130);
      expect(character.inventory[83]).toEqual({
        objectID: 0,
        amount: 0,
        variation: 0,
        variationUpdateCount: 0
      });
    });

    it('creates the 12 skills and talent trees that are missing, sorted by id', () => {
      const service = create();
      const character = service.$character.value;
      character.skills = [{ skillID: 5, value: 10 }];
      character.skillTalentTreeDatas = [];
      service.setCharacter(character, 0);

      expect(character.skills.map(s => s.skillID)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      expect(character.skills[5].value).toBe(10);
      expect(character.skillTalentTreeDatas.map(t => t.skillTreeID)).toEqual(
        character.skills.map(s => s.skillID)
      );
    });

    it('fills partially stored talent points up to 7 entries', () => {
      const service = create();
      const character = service.$character.value;
      character.skillTalentTreeDatas = [{ skillTreeID: 0, points: [2] }];
      service.setCharacter(character, 0);
      expect(character.skillTalentTreeDatas[0].points).toEqual([2, 0, 0, 0, 0, 0, 0]);
    });

    it.each([Bag.JuteBag, Bag.ScholarBag])('recognizes bag %s in slot 58', bag => {
      const service = create();
      const character = service.$character.value;
      character.inventory[58].objectID = bag;
      service.setCharacter(character, 0);
      expect(service.$bag.value).toBe(bag);
    });

    it('derives the bag from slot 58, unknown items count as no bag', () => {
      const service = create();
      const character = service.$character.value;
      character.inventory[58].objectID = Bag.OctarineBag;
      service.setCharacter(character, 0);
      expect(service.$bag.value).toBe(Bag.OctarineBag);

      character.inventory[58].objectID = 1;
      service.setCharacter(character, 0);
      expect(service.$bag.value).toBe(Bag.None);
    });
  });

  describe('characters stored by earlier editor versions', () => {
    const storeOld = () => {
      const old = structuredClone(create().$character.value) as any;
      old.version = 18;
      old.coinAmount = '%Infinity%';
      old.characterCustomizationNew = {
        ...old.characterCustomization,
        body: { m_low: -7443251816652241000, m_high: 0 }
      };
      localStorage.clear();
      localStorage.setItem(STORAGE_CHARACTER, JSON.stringify(old));
      localStorage.setItem(STORAGE_INDEX, '2');
      TestBed.resetTestingModule();
      return create();
    };

    it('are marked as damaged until a file is imported, also after another reload', () => {
      const service = storeOld();
      expect(service.hasRoundedIds()).toBe(true);
      service.store();
      TestBed.resetTestingModule();
      const again = create();
      expect(again.hasRoundedIds()).toBe(true);
      again.setCharacter(again.$character.value, 0);
      again.store();
      TestBed.resetTestingModule();
      expect(create().hasRoundedIds()).toBe(false);
    });

    it('still export Infinity as a number', () => {
      expect(storeOld().saveFileText()).toContain('"coinAmount":Infinity');
    });
  });

  it('moves the whole aux entry, index included', () => {
    const service = create();
    const character = service.$character.value;
    character.inventoryAuxData = [
      { index: 2, data: 'pet' },
      { index: 0, data: '' }
    ];
    service.swapInventoryAux(0, 1);
    expect(character.inventoryAuxData[1]).toEqual({ index: 2, data: 'pet' });
    expect(character.inventoryAuxData[0]).toEqual({ index: 0, data: '' });
    character.inventory[1].objectID = 1;
    service.resetInventoryAux(1);
    expect(character.inventoryAuxData[1]).toEqual({ index: 0, data: '' });
  });

  describe('getBagSize', () => {
    it.each([
      [Bag.None, 0],
      [Bag.CaveBag, 10],
      [Bag.JuteBag, 10],
      [Bag.ExplorerBackpack, 10],
      [Bag.GhormsStomachBag, 12],
      [Bag.ScarletShellBackpack, 15],
      [Bag.MorphasBubbleBag, 20],
      [Bag.OctarineBag, 20],
      [Bag.ScholarBag, 20],
      [999999 as Bag, 0]
    ])('bag %s has %s slots', (bag, size) => {
      expect(create().getBagSize(bag)).toBe(size);
    });
  });

  describe('inventory aux data', () => {
    function withAux(service: CharacterStore, slot: number, data: string) {
      const character = service.$character.value;
      (character.inventoryAuxData ??= [])[slot] = { index: slot, data };
    }

    it('swaps aux data between slots and grows the list when needed', () => {
      const service = create();
      service.$character.value.inventoryAuxData = [];
      withAux(service, 2, 'aux-two');
      service.swapInventoryAux(2, 5);
      const aux = service.$character.value.inventoryAuxData;
      expect(aux[5].data).toBe('aux-two');
      expect(aux[2].data).toBe('');
    });

    it('gives a new pet fresh aux data and clears it for any other item', () => {
      const service = create();
      const character = service.$character.value;
      character.inventory[83].objectID = PET_ID;
      service.resetInventoryAux(83);
      const skin = getPetSkin(parseAux(character.inventoryAuxData[83].data));
      expect(skin).toBeGreaterThanOrEqual(0);
      expect(service.getPetSkin(83)).toBe(skin);

      character.inventory[83].objectID = 1;
      service.resetInventoryAux(83);
      expect(character.inventoryAuxData[83].data).toBe('');
      expect(service.getPetSkin(83)).toBeUndefined();
    });
  });

  describe('removeItemFromInventory', () => {
    it('empties the slot, clears its aux data, persists and notifies', () => {
      const service = create();
      const character = service.$character.value;
      character.inventory[3] = { objectID: 1, amount: 5, variation: 2, variationUpdateCount: 1 };
      const emitted: Character[] = [];
      service.$character.subscribe(c => emitted.push(c));

      service.removeItemFromInventory(3);

      expect(character.inventory[3]).toEqual({
        objectID: 0,
        amount: 0,
        variation: 0,
        variationUpdateCount: 0
      });
      expect(character.inventoryAuxData[3].data).toBe('');
      expect(JSON.parse(localStorage.getItem(STORAGE_CHARACTER)).inventory[3].objectID).toBe(0);
      expect(localStorage.getItem(STORAGE_INDEX)).toBe('0');
      expect(emitted.length).toBe(2); // initial value + notifyChanged
    });

    it('resets the bag when the bag slot is emptied', () => {
      const service = create();
      service.$character.value.inventory[58].objectID = Bag.CaveBag;
      service.$bag.next(Bag.CaveBag);
      service.removeItemFromInventory(58);
      expect(service.$bag.value).toBe(Bag.None);
    });
  });
  describe('pouches', () => {
    const LARGE_SEED = 8459;
    const slot = (objectID: number) => ({
      objectID,
      amount: 1,
      variation: 0,
      variationUpdateCount: 0
    });

    it('pads aux data and locked flags to 130 when the save has them, and leaves absent ones absent', () => {
      const service = create();
      const character = service.$character.value;
      character.inventory.length = 100;
      character.inventoryAuxData = [{ index: 0, data: 'x' }];
      character.lockedObjects = [true];
      service.setCharacter(character, 0);
      expect(character.inventory).toHaveLength(130);
      expect(character.inventoryAuxData).toHaveLength(130);
      expect(character.inventoryAuxData[0].data).toBe('x');
      expect(character.lockedObjects).toHaveLength(130);
      expect(character.lockedObjects[0]).toBe(true);
      expect(character.lockedObjects[129]).toBe(false);

      delete character.lockedObjects;
      service.setCharacter(character, 0);
      expect(character.lockedObjects).toBeUndefined();
    });

    it('keeps locked flags with their items when slots swap', () => {
      const service = create();
      const character = service.$character.value;
      character.lockedObjects = Array(130).fill(false);
      character.lockedObjects[90] = true;
      service.swapInventoryAux(90, 3);
      expect(character.lockedObjects[3]).toBe(true);
      expect(character.lockedObjects[90]).toBe(false);
    });

    it('removing a pouch moves its contents into free main inventory slots', () => {
      const service = create();
      const inv = service.$character.value.inventory;
      inv[86] = slot(LARGE_SEED);
      inv[87] = slot(5);
      inv[96] = slot(6);
      inv[97] = slot(LARGE_SEED);
      inv[98] = slot(7);
      // the default character has free slots at the front of the usable inventory
      const free = inv.slice(0, 30).flatMap((s, i) => (s.objectID === 0 ? [i] : []));
      expect(free.length).toBeGreaterThanOrEqual(2);

      service.removeItemFromInventory(86);

      expect(inv[86].objectID).toBe(0);
      expect(inv[87].objectID).toBe(0);
      expect(inv[96].objectID).toBe(0);
      expect([inv[free[0]].objectID, inv[free[1]].objectID]).toEqual([5, 6]);
      expect(inv[97].objectID).toBe(LARGE_SEED); // other pouches are untouched
      expect(inv[98].objectID).toBe(7);
    });

    it('deletes the contents that have no room when a plan says so', () => {
      const service = create();
      const inv = service.$character.value.inventory;
      for (let i = 0; i < 30; i++) {
        inv[i] = slot(3);
      }
      inv[3] = slot(0);
      inv[86] = slot(LARGE_SEED);
      inv[87] = slot(5);
      inv[88] = slot(6);

      service.removeItemFromInventory(86);

      expect(inv[3].objectID).toBe(5);
      expect([inv[87].objectID, inv[88].objectID]).toEqual([0, 0]);
      expect(inv.slice(0, 30).some(s => s.objectID === 6)).toBe(false);
    });

    it('knows the usable inventory size from the bag', () => {
      const service = create();
      service.$bag.next(Bag.None);
      expect(service.usableInventorySize()).toBe(30);
      service.$bag.next(Bag.OctarineBag);
      expect(service.usableInventorySize()).toBe(50);
    });

    it('moves an item with its aux data and locked flag when a plan is applied', () => {
      const service = create();
      const character = service.$character.value;
      character.inventoryAuxData = Array.from({ length: 130 }, () => ({ index: 0, data: '' }));
      character.lockedObjects = Array(130).fill(false);
      character.inventory[90] = { ...slot(5), amount: 4 };
      character.inventoryAuxData[90].data = 'aux';
      character.lockedObjects[90] = true;
      character.inventory[95] = slot(6);
      character.inventoryAuxData[95].data = 'gone';
      character.lockedObjects[95] = true;

      service.applyPouchPlan({ moves: [{ from: 90, to: 2 }], deleted: [95] });

      expect(character.inventory[2]).toMatchObject({ objectID: 5, amount: 4 });
      expect(character.inventory[90].objectID).toBe(0);
      expect(character.inventoryAuxData[2].data).toBe('aux');
      expect(character.lockedObjects[2]).toBe(true);
      expect(character.inventoryAuxData[90].data).toBe('');
      expect(character.lockedObjects[90]).toBe(false);
      expect(character.inventory[95].objectID).toBe(0);
      expect(character.inventoryAuxData[95].data).toBe('');
      expect(character.lockedObjects[95]).toBe(false);
    });

    it('removing a pouch content item leaves the pouch', () => {
      const service = create();
      const inv = service.$character.value.inventory;
      inv[86] = slot(LARGE_SEED);
      inv[87] = slot(5);
      service.removeItemFromInventory(87);
      expect(inv[86].objectID).toBe(LARGE_SEED);
      expect(inv[87].objectID).toBe(0);
    });
  });
});
