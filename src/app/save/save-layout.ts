import { ObjectNameData } from '~data';
import { Character, InventorySlot } from '~models';
import { INVENTORY_SIZE } from '~pouches';

/** Save version written by the game this editor was checked against. */
export const CURRENT_SAVE_VERSION = 18;
/** Largest stack the game allows in a slot (`Constants.inventoryMaxAmountPerSlot`). */
export const MAX_STACK = 9999;

const SKILL_COUNT = 12;
const TALENT_COUNT = 7;

const objectNames = ObjectNameData as Record<string, string>;

/** The game's internal name of an object ID, undefined for IDs it does not have (modded items). */
export function objectName(objectID: number): string | undefined {
  return objectNames[objectID];
}

/** What the file looked like before `expandLayout` filled it up for the UI. Undefined: the list did not exist. */
export interface SaveLayout {
  inventory: number;
  names?: number;
  aux?: number;
  locked?: number;
  /** Skill IDs in file order. */
  skills: number[];
  /** Talent trees in file order with the number of points each one lists. */
  trees: { id: number; points: number }[];
}

const emptySlot = (): InventorySlot => ({
  objectID: 0,
  amount: 0,
  variation: 0,
  variationUpdateCount: 0
});
export const emptyAux = () => ({ index: 0, data: '' });

/**
 * Fills a character up to what the UI needs: 130 slots (older saves have fewer), all 12 skills and talent trees sorted
 * like in the game. The save leaves out what was never used. Returns what `collapseLayout` needs to undo this.
 */
export function expandLayout(character: Character): SaveLayout {
  const { inventory, inventoryObjectNames, inventoryAuxData, lockedObjects } = character;
  const layout: SaveLayout = {
    inventory: inventory.length,
    names: inventoryObjectNames?.length,
    aux: inventoryAuxData?.length,
    locked: lockedObjects?.length,
    skills: character.skills.map(skill => skill.skillID),
    trees: character.skillTalentTreeDatas.map(tree => ({
      id: tree.skillTreeID,
      points: tree.points.length
    }))
  };

  // These lists are positional (list index = inventory slot), so they grow together
  fill(inventory, INVENTORY_SIZE, emptySlot);
  fill(inventoryObjectNames, INVENTORY_SIZE, () => '');
  fill(inventoryAuxData, INVENTORY_SIZE, emptyAux);
  fill(lockedObjects, INVENTORY_SIZE, () => false);

  for (let id = 0; id < SKILL_COUNT; id++) {
    if (!character.skills.some(skill => skill.skillID === id)) {
      character.skills.push({ skillID: id, value: 0 });
    }
    let tree = character.skillTalentTreeDatas.find(tree => tree.skillTreeID === id);
    if (!tree) {
      tree = { skillTreeID: id, points: [] };
      character.skillTalentTreeDatas.push(tree);
    }
    fill(tree.points, TALENT_COUNT, () => 0);
  }
  character.skills.sort((a, b) => a.skillID - b.skillID);
  character.skillTalentTreeDatas.sort((a, b) => a.skillTreeID - b.skillTreeID);
  return layout;
}

/**
 * The character as it belongs into the file: without the unused entries `expandLayout` added, in the order of the
 * original file, and with the item names matching the item IDs. The given character is not changed.
 *
 * The last session is cleared: while it matches the one in the world file, the game skips the inventory of the character
 * file and keeps the world's copy, so edits would only show up after overwriting the file a second time.
 */
export function collapseLayout(character: Character, layout: SaveLayout): Character {
  const { inventory, inventoryObjectNames, inventoryAuxData, lockedObjects } = character;
  const usedSlots = Math.max(
    layout.inventory,
    lastIndex(inventory, slot => slot.objectID !== 0) + 1,
    lastIndex(inventoryAuxData, aux => !!aux?.data) + 1
  );
  // The game writes lists of the same length. A list that was shorter only grows as far as it is used
  const length = (original: number | undefined, used: number) =>
    original === undefined || original === layout.inventory ? usedSlots : Math.max(original, used);

  const result: Character = {
    ...character,
    inventory: inventory.slice(0, usedSlots),
    skills: inFileOrder(
      character.skills,
      layout.skills,
      skill => skill.skillID,
      skill => skill.value > 0
    ),
    skillTalentTreeDatas: inFileOrder(
      character.skillTalentTreeDatas,
      layout.trees.map(tree => tree.id),
      tree => tree.skillTreeID,
      tree => tree.points.some(points => points > 0)
    ).map(tree => ({
      ...tree,
      points: tree.points.slice(
        0,
        Math.max(
          layout.trees.find(original => original.id === tree.skillTreeID)?.points ?? 0,
          lastIndex(tree.points, points => points > 0) + 1
        )
      )
    }))
  };

  if (character.lastActiveSession) {
    result.lastActiveSession = { Value: { x: 0, y: 0, z: 0, w: 0 } };
  }
  if (inventoryObjectNames) {
    result.inventoryObjectNames = Array.from(
      { length: Math.max(layout.names ?? 0, usedSlots) },
      (_, slot) => nameForSlot(inventory[slot]?.objectID ?? 0, inventoryObjectNames[slot])
    );
  }
  if (inventoryAuxData) {
    if (layout.aux === undefined && !inventoryAuxData.some(aux => aux?.data)) {
      delete result.inventoryAuxData; // Only created by moving items around
    } else {
      result.inventoryAuxData = Array.from(
        { length: length(layout.aux, lastIndex(inventoryAuxData, aux => !!aux?.data) + 1) },
        (_, slot) => inventoryAuxData[slot] ?? emptyAux()
      );
    }
  }
  if (lockedObjects) {
    result.lockedObjects = Array.from(
      { length: length(layout.locked, lastIndex(lockedObjects, Boolean) + 1) },
      (_, slot) => lockedObjects[slot] ?? false
    );
  }
  return result;
}

/** The game's name wins. For an ID it does not have, the name that came with the item is all there is: keep it. */
function nameForSlot(objectID: number, current: string | undefined): string {
  return objectID === 0 ? '' : (objectName(objectID) ?? current ?? '');
}

/** Entries of the original file first and in its order, then the added ones that are used. */
function inFileOrder<T>(
  entries: T[],
  order: number[],
  id: (entry: T) => number,
  isUsed: (entry: T) => boolean
): T[] {
  const position = (entry: T) => order.indexOf(id(entry));
  return [
    ...entries.filter(e => position(e) >= 0).sort((a, b) => position(a) - position(b)),
    ...entries.filter(e => position(e) < 0 && isUsed(e))
  ];
}

function fill<T>(list: T[] | undefined, length: number, create: () => T): void {
  while (list && list.length < length) {
    list.push(create());
  }
}

function lastIndex<T>(list: T[] | undefined, matches: (entry: T) => boolean): number {
  for (let i = (list?.length ?? 0) - 1; i >= 0; i--) {
    if (matches(list[i])) {
      return i;
    }
  }
  return -1;
}

/** Why `value` can not be edited as a character, null when it can. */
export function characterProblem(value: unknown): string | null {
  const character = value as Partial<Character> | null;
  if (typeof character !== 'object' || character === null || Array.isArray(character)) {
    return 'it does not contain a character';
  }
  for (const key of ['inventory', 'skills', 'skillTalentTreeDatas'] as const) {
    const list: unknown = character[key];
    if (!Array.isArray(list) || list.some(entry => typeof entry !== 'object' || entry === null)) {
      return `its "${key}" list is missing or damaged`;
    }
  }
  if (character.skillTalentTreeDatas.some(tree => !Array.isArray(tree.points))) {
    return 'its "skillTalentTreeDatas" list is missing or damaged';
  }
  for (const key of ['inventoryObjectNames', 'inventoryAuxData', 'lockedObjects'] as const) {
    if (character[key] != null && !Array.isArray(character[key])) {
      return `its "${key}" list is damaged`;
    }
  }
  const customization = character.characterCustomizationNew ?? character.characterCustomization;
  if (!customization?.name?.bytes?.offset0000) {
    return 'its character name is missing';
  }
  return null;
}
