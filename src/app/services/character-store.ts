import { Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject } from 'rxjs';

import { PetData } from '~data';
import { Bag } from '~enums';
import { Character, InventorySlot } from '~models';
import { PetTable, createDefaultAux, getPetSkin, parseAux, serializeAux } from '~pets';
import {
  INVENTORY_SIZE,
  POUCH_CONTENT_CAPACITY,
  PouchPlan,
  planPouchChanges,
  pouchNumber
} from '~pouches';

// eslint-disable-next-line no-restricted-imports
import DefaultCharacter from '../../assets/default_character.json';

export interface InventorySnapshot {
  inventory: InventorySlot[];
  inventoryAuxData?: { index: number; data: string }[];
  lockedObjects?: boolean[];
  bag: Bag;
}

const EMPTY_SLOT = { objectID: 0, amount: 0, variation: 0, variationUpdateCount: 0 };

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
    // Older saves and the default character have fewer slots than the pet (83) and pouch (up to 129) slots need.
    // The aux data and locked flags are positional, so they grow with the inventory when the save has them.
    while (character.inventory.length < INVENTORY_SIZE) {
      character.inventory.push({ objectID: 0, amount: 0, variation: 0, variationUpdateCount: 0 });
    }
    while (character.inventoryAuxData && character.inventoryAuxData.length < INVENTORY_SIZE) {
      character.inventoryAuxData.push({ index: 0, data: '' });
    }
    while (character.lockedObjects && character.lockedObjects.length < INVENTORY_SIZE) {
      character.lockedObjects.push(false);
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
   * inventoryAuxData and lockedObjects are positional (list index = inventory slot). Moves them along with the items when two slots swap.
   */
  swapInventoryAux(a: number, b: number): void {
    const aux = this.auxAt(Math.max(a, b));
    [aux[a].data, aux[b].data] = [aux[b].data, aux[a].data];
    const locked = this.$character.value.lockedObjects;
    if (locked) {
      [locked[a], locked[b]] = [!!locked[b], !!locked[a]];
    }
  }

  /** Sets the aux data of a slot. A new pet gets the aux data of a fresh pet, anything else gets none. */
  resetInventoryAux(slot: number): void {
    const objectID = this.$character.value.inventory[slot].objectID;
    const pet = (PetData as unknown as PetTable)[objectID];
    this.auxAt(slot)[slot].data = pet
      ? serializeAux(createDefaultAux(pet.talentPool, pet.skinCount))
      : '';
    const locked = this.$character.value.lockedObjects;
    if (locked) {
      locked[slot] = false;
    }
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

  /** Swaps the contents of two pouch slots (all reserved slots, with aux data and locked flags): they travel with their pouch. */
  swapPouchContents(a: number, b: number): void {
    const inventory = this.$character.value.inventory;
    for (let k = 1; k <= POUCH_CONTENT_CAPACITY; k++) {
      const first = { ...inventory[a + k] };
      Object.assign(inventory[a + k], inventory[b + k]);
      Object.assign(inventory[b + k], first);
      this.swapInventoryAux(a + k, b + k);
    }
  }

  /** Copy of everything a drop can change, for `restore`. */
  snapshot(): InventorySnapshot {
    const { inventory, inventoryAuxData, lockedObjects } = this.$character.value;
    return structuredClone({ inventory, inventoryAuxData, lockedObjects, bag: this.$bag.value });
  }

  /** Puts a snapshot back (in place, so slot objects held by the UI stay valid), stores and notifies. */
  restore(snapshot: InventorySnapshot): void {
    const character = this.$character.value;
    const saved = structuredClone(snapshot);
    saved.inventory.forEach((slot, i) => Object.assign(character.inventory[i], slot));
    character.inventoryAuxData = saved.inventoryAuxData;
    character.lockedObjects = saved.lockedObjects;
    if (saved.inventoryAuxData === undefined) {
      delete character.inventoryAuxData;
    }
    if (saved.lockedObjects === undefined) {
      delete character.lockedObjects;
    }
    this.$bag.next(saved.bag);
    this.store();
    this.notifyChanged();
  }

  /** Slots of the main inventory that can hold items: 30, plus what the equipped bag adds. */
  usableInventorySize(): number {
    return 30 + this.getBagSize(this.$bag.value);
  }

  /**
   * What happens to pouch contents when the given slots get another item (see `planPouchChanges`), judged against
   * the current character. Nothing is changed.
   */
  planPouchChanges(edits: { slot: number; objectID: number }[]): PouchPlan {
    const ids = this.$character.value.inventory.map(slot => slot.objectID);
    return planPouchChanges(ids, edits, this.usableInventorySize());
  }

  /**
   * Carries out a plan once the pouch slots hold their new items: moves the items (with aux data and locked flag)
   * and deletes the ones without room. Does not store or notify.
   */
  applyPouchPlan(plan: PouchPlan): void {
    const inventory = this.$character.value.inventory;
    for (const { from, to } of plan.moves) {
      Object.assign(inventory[to], inventory[from]);
      Object.assign(inventory[from], EMPTY_SLOT);
      this.swapInventoryAux(from, to);
    }
    for (const slot of plan.deleted) {
      Object.assign(inventory[slot], EMPTY_SLOT);
      this.resetInventoryAux(slot);
    }
  }

  /**
   * Removes the item at the specified index from the inventory. Removing a pouch moves its contents out, `plan` is
   * what `planPouchChanges` returned (the user may have been asked about it), computed here when omitted.
   */
  removeItemFromInventory(index: number, plan?: PouchPlan): void {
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
    // What was inside the pouch moves into the main inventory (the rest is lost), like in the game
    if (pouchNumber(index) >= 0) {
      this.applyPouchPlan(plan ?? this.planPouchChanges([{ slot: index, objectID: 0 }]));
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
    // @ts-expect-error number-array coerces to string for the uuid template trick
    return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
      (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
    );
  }
}
