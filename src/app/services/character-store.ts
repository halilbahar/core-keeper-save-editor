import { Service, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject } from 'rxjs';

import { PetData } from '~data';
import { Bag } from '~enums';
import { Character, InventorySlot } from '~models';
import {
  PetTable,
  createDefaultAux,
  getPetSkin,
  parseAux,
  serializeAux,
  supportsLegacyPets
} from '~pets';
import { POUCH_CONTENT_CAPACITY, PouchPlan, planPouchChanges, pouchNumber } from '~pouches';
import {
  SaveLayout,
  collapseLayout,
  emptyAux,
  expandLayout,
  parseSave,
  stringifySave
} from '~save';

// eslint-disable-next-line no-restricted-imports
import DefaultCharacter from '../../assets/default_character.json';

export interface InventorySnapshot {
  inventory: InventorySlot[];
  inventoryAuxData?: { index: number; data: string }[];
  inventoryObjectNames?: string[];
  lockedObjects?: boolean[];
  bag: Bag;
}

const STORAGE_CHARACTER = 'core-keeper-save-editor.character';
const STORAGE_INDEX = 'core-keeper-save-editor.index';
/** Marks a stored character as lossless. Earlier editor versions rounded large numbers and did not set it. */
const STORAGE_FORMAT = 'core-keeper-save-editor.format';
const LOSSLESS_FORMAT = '2';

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

  /** The character comes from an editor version that rounded its IDs; only a new import can bring them back. */
  readonly hasRoundedIds = signal(false);

  /** Shape of the file the character came from, so an export only contains what was really changed. */
  private layout: SaveLayout;

  constructor() {
    const characerJsonInStorage = localStorage.getItem(STORAGE_CHARACTER);
    const characterIndexInStorage = localStorage.getItem(STORAGE_INDEX);
    if (characerJsonInStorage != null && characterIndexInStorage != null) {
      const isLossless = localStorage.getItem(STORAGE_FORMAT) === LOSSLESS_FORMAT;
      // Earlier versions stored Infinity as this string
      const text = isLossless
        ? characerJsonInStorage
        : characerJsonInStorage.replace(/"%Infinity%"/g, 'Infinity');
      const character = parseSave<Character>(text);
      this.setCharacter(character, +characterIndexInStorage);
      // Only the new customization block has IDs large enough to be rounded
      this.hasRoundedIds.set(!isLossless && character.characterCustomizationNew != null);
    } else {
      this.setCharacter(this.getDefaultCharacterWithRandomGUID(), 0);
    }
  }

  /**
   * Set the current Character which the application will edit and the index how the file was encrypted
   */
  setCharacter(character: Character, index: number): void {
    this.layout = expandLayout(character);
    this.hasRoundedIds.set(false);
    this.$character.next(character);
    this.$index.next(index);
    const objectID = character.inventory[58].objectID;
    const bag = objectID in Bag ? objectID : Bag.None;
    this.$bag.next(bag);
  }

  /**
   * Save the current character into local storage.
   * This value will be loaded when you load the site again (constructor of this service)
   */
  store(): void {
    localStorage.setItem(STORAGE_CHARACTER, this.saveFileText());
    localStorage.setItem(STORAGE_INDEX, this.$index.value + '');
    if (this.hasRoundedIds()) {
      localStorage.removeItem(STORAGE_FORMAT);
    } else {
      localStorage.setItem(STORAGE_FORMAT, LOSSLESS_FORMAT);
    }
  }

  /** The current character as the content of a save file. */
  saveFileText(): string {
    return stringifySave(collapseLayout(this.$character.value, this.layout));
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
   * inventoryAuxData, inventoryObjectNames and lockedObjects are positional (list index = inventory slot). Moves them along with the
   * items when two slots swap.
   */
  swapInventoryAux(a: number, b: number): void {
    const aux = this.auxAt(Math.max(a, b));
    [aux[a], aux[b]] = [aux[b], aux[a]];
    const { inventoryObjectNames: names, lockedObjects: locked } = this.$character.value;
    if (names) {
      [names[a], names[b]] = [names[b], names[a]];
    }
    if (locked) {
      [locked[a], locked[b]] = [!!locked[b], !!locked[a]];
    }
  }

  /**
   * Sets the aux data of a slot whose item was replaced. A new pet gets the aux data of a fresh pet, anything else gets
   * none. The name of the old item goes too, `collapseLayout` fills in the new one.
   */
  resetInventoryAux(slot: number): void {
    const objectID = this.$character.value.inventory[slot].objectID;
    const pet = (PetData as unknown as PetTable)[objectID];
    this.auxAt(slot)[slot] = {
      index: 0,
      data:
        pet && this.canCreatePets()
          ? serializeAux(createDefaultAux(pet.talentPool, pet.skinCount))
          : ''
    };
    const { inventoryObjectNames: names, lockedObjects: locked } = this.$character.value;
    if (names) {
      names[slot] = '';
    }
    if (locked) {
      locked[slot] = false;
    }
  }

  /** Whether the editor can write the data of a new pet in the format of the current save. */
  canCreatePets(): boolean {
    return supportsLegacyPets(this.$character.value.version);
  }

  private auxAt(slot: number): { index: number; data: string }[] {
    const character = this.$character.value;
    const aux = (character.inventoryAuxData ??= []);
    while (aux.length <= slot) {
      aux.push(emptyAux());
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
    const { inventory, inventoryAuxData, inventoryObjectNames, lockedObjects } =
      this.$character.value;
    return structuredClone({
      inventory,
      inventoryAuxData,
      inventoryObjectNames,
      lockedObjects,
      bag: this.$bag.value
    });
  }

  /** Puts a snapshot back (in place, so slot objects held by the UI stay valid), stores and notifies. */
  restore(snapshot: InventorySnapshot): void {
    const character = this.$character.value;
    const saved = structuredClone(snapshot);
    saved.inventory.forEach((slot, i) => Object.assign(character.inventory[i], slot));
    character.inventoryAuxData = saved.inventoryAuxData;
    character.lockedObjects = saved.lockedObjects;
    if (saved.inventoryObjectNames) {
      character.inventoryObjectNames = saved.inventoryObjectNames;
    }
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
    const defaultCharacter = structuredClone(DefaultCharacter) as unknown as Character;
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
