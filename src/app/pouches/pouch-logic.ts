import { PouchData } from '~data';

/**
 * Pouches are the four equippable extra inventories. The save stores them behind the bag: the lantern (84), the
 * upgrade slot (85), then four blocks of one pouch slot followed by 10 content slots (86, 97, 108, 119).
 * The pouch's size (5/8/10) uses the first `size` content slots, the rest stay empty but must be kept.
 */
export const LANTERN_SLOT = 84;
export const UPGRADE_SLOT = 85;
export const POUCH_SLOTS = [86, 97, 108, 119] as const;
/** Content slots reserved after each pouch slot. */
export const POUCH_CONTENT_CAPACITY = 10;
/** Length of the inventory with all pouches. Shorter (older) saves are padded to it. */
export const INVENTORY_SIZE = 130;

interface PouchEntry {
  name: string;
  slots: number;
  tags: number[];
}

const pouches = PouchData.pouches as unknown as Record<string, PouchEntry>;
const tagColors = PouchData.tagColors as unknown as Record<string, string>;
const itemTags = PouchData.itemTags as unknown as Record<string, number[]>;

export interface ObjectSlot {
  objectID: number;
}

export function isPouch(objectID: number): boolean {
  return objectID in pouches;
}

/** Slots of the pouch item, 0 when the item is not a pouch (an empty pouch slot has no contents). */
export function pouchSize(objectID: number): number {
  return pouches[objectID]?.slots ?? 0;
}

/** Position (0-3) of a pouch slot, -1 when `slot` is not one. */
export function pouchNumber(slot: number): number {
  return (POUCH_SLOTS as readonly number[]).indexOf(slot);
}

/** The pouch slot that owns a content slot, null when `slot` is not a pouch content slot. */
export function pouchSlotOfContent(slot: number): number | null {
  for (const pouchSlot of POUCH_SLOTS) {
    if (slot > pouchSlot && slot <= pouchSlot + POUCH_CONTENT_CAPACITY) {
      return pouchSlot;
    }
  }
  return null;
}

/** Inventory indices of the contents of the pouch in `pouchSlot`, as many as the pouch has. */
export function contentSlots(inventory: ObjectSlot[], pouchSlot: number): number[] {
  const size = pouchSize(inventory[pouchSlot]?.objectID);
  return Array.from({ length: size }, (_, i) => pouchSlot + 1 + i);
}

/**
 * Whether an item may be put into a pouch. The game accepts it when the item has ANY of the pouch's category tags.
 * An empty slot (objectID 0) always fits.
 */
export function acceptsItem(pouchID: number, itemID: number): boolean {
  if (itemID === 0) {
    return true;
  }
  const accepted = pouches[pouchID]?.tags;
  const tags = itemTags[itemID];
  return !!accepted && !!tags && tags.some(tag => accepted.includes(tag));
}

/** Whether content slot `slot` may hold `itemID` given the pouch currently equipped in its pouch slot. */
export function contentSlotAccepts(inventory: ObjectSlot[], slot: number, itemID: number): boolean {
  const pouchSlot = pouchSlotOfContent(slot);
  if (pouchSlot == null) {
    return true;
  }
  if (itemID === 0) {
    return true;
  }
  const pouchID = inventory[pouchSlot]?.objectID ?? 0;
  return slot - pouchSlot <= pouchSize(pouchID) && acceptsItem(pouchID, itemID);
}

/** Where an item of a pouch goes when it no longer fits: `to` is a free main inventory slot. */
export interface PouchMove {
  from: number;
  to: number;
}

/** What changing a pouch does to its contents: items that move to free slots and items with no room left. */
export interface PouchPlan {
  moves: PouchMove[];
  /** Slots whose items are lost because the main inventory has no free slot left. */
  deleted: number[];
}

/**
 * Plans what happens to the contents of the pouch in `pouchSlot` when it becomes `newPouchID` (0 = taken out).
 * Items that still fit (inside the new size and accepted by the new filter) stay. The others move to the first free
 * slots of the usable main inventory (`ids[0 .. usableSize)`, in order), the ones without room are deleted.
 * `ids` is the objectID of every inventory slot; it is not changed.
 */
export function planPouchChange(
  ids: number[],
  pouchSlot: number,
  newPouchID: number,
  usableSize: number
): PouchPlan {
  const size = pouchSize(newPouchID);
  const free: number[] = [];
  for (let slot = 0; slot < Math.min(usableSize, ids.length); slot++) {
    if (ids[slot] === 0) {
      free.push(slot);
    }
  }
  const plan: PouchPlan = { moves: [], deleted: [] };
  for (let i = 0; i < POUCH_CONTENT_CAPACITY; i++) {
    const from = pouchSlot + 1 + i;
    const itemID = ids[from] ?? 0;
    if (itemID === 0 || (i < size && acceptsItem(newPouchID, itemID))) {
      continue;
    }
    if (free.length === 0) {
      plan.deleted.push(from);
    } else {
      plan.moves.push({ from, to: free.shift() });
    }
  }
  return plan;
}

/**
 * Plans several slots changing at once (a swap changes two). `edits` lists the slots that get a new item;
 * the contents of every pouch slot among them are sorted out against the pouch it will hold.
 * The edits are applied to a copy of `ids`, so slots that receive an item count as taken.
 */
export function planPouchChanges(
  ids: number[],
  edits: { slot: number; objectID: number }[],
  usableSize: number
): PouchPlan {
  const after = [...ids];
  for (const { slot, objectID } of edits) {
    after[slot] = objectID;
  }
  const plan: PouchPlan = { moves: [], deleted: [] };
  for (const { slot } of edits) {
    if (pouchNumber(slot) < 0) {
      continue;
    }
    const part = planPouchChange(after, slot, after[slot], usableSize);
    for (const move of part.moves) {
      after[move.to] = after[move.from];
      after[move.from] = 0;
    }
    for (const gone of part.deleted) {
      after[gone] = 0;
    }
    plan.moves.push(...part.moves);
    plan.deleted.push(...part.deleted);
  }
  return plan;
}

/**
 * What an empty slot of the pouch shows, like the game: the sprite of the pouch's FIRST tag (assets/pouch-hint/<tag>.png)
 * on that tag's background colour. Null for anything that is not a pouch.
 */
export function pouchHint(pouchID: number): { tag: number; color: string } | null {
  const tag = pouches[pouchID]?.tags[0];
  return tag == null ? null : { tag, color: tagColors[tag] };
}
