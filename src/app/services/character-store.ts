import { Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject } from 'rxjs';

import { PetData } from '~data';
import { Bag } from '~enums';
import { Character } from '~models';
import { PetTable, createDefaultAux, getPetSkin, parseAux, serializeAux } from '~pets';

// eslint-disable-next-line no-restricted-imports
import DefaultCharacter from '../../assets/default_character.json';

const PET_SLOT_INDEX = 83;

@Service()
export class CharacterStore {
  $character: BehaviorSubject<Character> = new BehaviorSubject(null);
  $index: BehaviorSubject<number> = new BehaviorSubject(null);
  $bag: BehaviorSubject<Bag> = new BehaviorSubject(null);

  /** Signal views of the subjects. `character` also fires when the character was changed in place (`notifyChanged`). */
  readonly character = toSignal(this.$character, { requireSync: true, equal: () => false });
  readonly index = toSignal(this.$index, { requireSync: true });
  readonly bag = toSignal(this.$bag, { requireSync: true });

  constructor() {
    const characerJsonInStorage = localStorage.getItem('core-keeper-save-editor.character');
    const characterIndexInStorage = localStorage.getItem('core-keeper-save-editor.index');
    if (characerJsonInStorage != null && characterIndexInStorage != null) {
      const character = JSON.parse(characerJsonInStorage) as Character;
      this.setCharacter(character, +characterIndexInStorage);
    } else {
      this.setCharacter(this.getDefaultCharacterWithRandomGUID(), 0);
    }
  }

  /**
   * Set the current Character which the application will edit and the index how the file was encrypted
   */
  setCharacter(character: Character, index: number): void {
    // Older saves and the default character have fewer slots than the pet slot (83) needs
    while (character.inventory.length <= PET_SLOT_INDEX) {
      character.inventory.push({ objectID: 0, amount: 0, variation: 0, variationUpdateCount: 0 });
    }
    this.$character.next(character);
    this.$index.next(index);
    const objectID = character.inventory[58].objectID;
    const bag = objectID in Bag ? objectID : Bag.None;
    this.$bag.next(bag);

    // Skill are added later to the file, when earned the first xp
    // Create them if they dont exist
    for (let i = 0; i < 12; i++) {
      const skill = character.skills.find(skill => skill.skillID === i);
      if (skill == null) {
        character.skills.push({ skillID: i, value: 0 });
        character.skillTalentTreeDatas.push({
          skillTreeID: i,
          points: [0, 0, 0, 0, 0, 0, 0]
        });
      } else {
        const skillTree = character.skillTalentTreeDatas.find(talent => talent.skillTreeID === i);
        // If nothing was skilled, the skillTree is not initialized so we create one
        if (skillTree == null) {
          character.skillTalentTreeDatas.push({
            skillTreeID: i,
            points: [0, 0, 0, 0, 0, 0, 0]
          });
        } else {
          // If you only level up the first talent, the other ones are not created, fill them up
          for (let i = skillTree.points.length; i < 7; i++) {
            skillTree.points[i] = 0;
          }
        }
      }
    }

    // And afterwards sort them so it looks like the game ui when rendering them in a loop
    character.skills.sort((a, b) => a.skillID - b.skillID);
    character.skillTalentTreeDatas.sort((a, b) => a.skillTreeID - b.skillTreeID);
  }

  /**
   * Save the current character into local storage.
   * This value will be loaded when you load the site again (constructor of this service)
   */
  store(): void {
    const character = this.$character.value;
    const characterJson = JSON.stringify(character);
    const characterIndex = this.$index.value;
    localStorage.setItem('core-keeper-save-editor.character', characterJson);
    localStorage.setItem('core-keeper-save-editor.index', characterIndex + '');
  }

  /** Tells subscribers (inventory, pets page...) that the character was changed in place. */
  notifyChanged(): void {
    this.$character.next(this.$character.value);
  }

  /**
   * Load the default character and update localstorage
   */
  resetToDefaultCharacter() {
    const defaultCharacter = this.getDefaultCharacterWithRandomGUID();
    this.setCharacter(defaultCharacter, 0);
  }

  /** Skin index of the pet in an inventory slot, undefined when the slot holds no pet or has no pet data yet. */
  getPetSkin(slot: number): number | undefined {
    const character = this.$character.value;
    const data = character?.inventoryAuxData?.[slot]?.data;
    if (!data || !(character.inventory[slot]?.objectID in PetData)) {
      return undefined;
    }
    return getPetSkin(parseAux(data));
  }

  /**
   * inventoryAuxData is positional (list index = inventory slot). Moves the aux data along with the items when two slots swap.
   */
  swapInventoryAux(a: number, b: number): void {
    const aux = this.auxAt(Math.max(a, b));
    [aux[a].data, aux[b].data] = [aux[b].data, aux[a].data];
  }

  /** Sets the aux data of a slot. A new pet gets the aux data of a fresh pet, anything else gets none. */
  resetInventoryAux(slot: number): void {
    const objectID = this.$character.value.inventory[slot].objectID;
    const pet = (PetData as unknown as PetTable)[objectID];
    this.auxAt(slot)[slot].data = pet
      ? serializeAux(createDefaultAux(pet.talentPool, pet.skinCount))
      : '';
  }

  private auxAt(slot: number): { index: number; data: string }[] {
    const character = this.$character.value;
    const aux = (character.inventoryAuxData ??= []);
    while (aux.length <= slot) {
      aux.push({ index: 0, data: '' });
    }
    return aux;
  }

  /**
   * The game derives a bag's size from its item level (ExtraInventorySizeAuthoring.GetSizeFromLevel).
   * @param bag
   * @returns how many slot the given bag has.
   */
  getBagSize(bag: Bag): number {
    if (!Object.values(Bag).includes(bag) || bag === Bag.None) {
      return 0;
    }

    switch (bag) {
      case Bag.CaveBag:
      case Bag.JuteBag:
      case Bag.ExplorerBackpack:
        return 10;
      case Bag.GhormsStomachBag:
        return 12;
      case Bag.ScarletShellBackpack:
        return 15;
      case Bag.MorphasBubbleBag:
      case Bag.OctarineBag:
      case Bag.ScholarBag:
        return 20;
    }
  }

  /**
   * Removes the item at the specified index from the inventory
   */
  removeItemFromInventory(index: number): void {
    const inventory = this.$character.value.inventory;
    inventory[index].objectID = 0;
    inventory[index].amount = 0;
    inventory[index].variation = 0;
    inventory[index].variationUpdateCount = 0;
    this.resetInventoryAux(index);
    // Reset bag so the inventory resizes
    if (index === 58) {
      this.$bag.next(Bag.None);
    }
    this.store();
    this.notifyChanged();
  }

  /**
   * @returns default character with random guid
   */
  private getDefaultCharacterWithRandomGUID(): Character {
    const defaultCharacter = JSON.parse(JSON.stringify(DefaultCharacter)) as Character;
    // defaultCharacter.characterGuid = crypto.randomUUID().replace(/-/g, '');
    defaultCharacter.characterGuid = this.uuidv4().replace(/-/g, '');
    return defaultCharacter;
  }

  /**
   * Generate a random uuid v4. https://stackoverflow.com/a/2117523/11125147
   * @returns random uuid v4
   */
  private uuidv4() {
    // @ts-ignore
    return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
      (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
    );
  }
}
