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
    it('pads old saves so the pet slot (83) exists', () => {
      const service = create();
      const character = service.$character.value;
      character.inventory.length = 60;
      service.setCharacter(character, 1);
      expect(character.inventory.length).toBe(84);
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
});
