import {
  SaveNumber,
  parseSave,
  saveNumberText,
  saveStringText,
  stringifySave,
  toSaveNumber,
  toSaveString
} from '~save';

export const PET_NAME_TYPE = '9923282613123898873';
/** Skin and talents of saves before version 17 and 18: numbers the editor knows (data/pet-*.json). */
export const PET_SKIN_TYPE = '13695103918181693450';
export const PET_TALENT_TYPE = '16038764625220822319';
/**
 * Skin and talents of current saves. They refer to game assets by 128-bit IDs. The editor has no list of these, so it can
 * keep them and change the points, but not tell which skin or talent they are.
 */
export const PET_SKIN_ADDRESS_TYPE = '3595814863308092300';
export const PET_TALENT_ADDRESS_TYPE = '9074756815463791098';

/** First save version with skins as asset IDs (talents followed in 18). The game only converts pets of older saves. */
const PET_ADDRESS_VERSION = 17;

/** Inventory slot the game stores the active pet in. */
export const PET_SLOT = 83;

export type PetType = 'Melee' | 'Range' | 'Buff';

export interface PetLevelTable {
  xpForLevel: number[];
  talentPointsForLevel: number[];
}

export interface PetTalentEntry {
  /** Talent ID, only in the old format. */
  Talent?: number;
  /** Asset ID of the talent, only in the current format. */
  petTalentID?: { m_low: SaveNumber; m_high: SaveNumber };
  Points: number;
}

export type PetTable = {
  [objectId: string]: {
    name: string;
    text: string;
    petType: PetType;
    talentPool: number[];
    skinCount: number;
  };
};

export type TalentTable = {
  [id: string]: PetTalentInfo & {
    name: string;
    text: { [type: string]: string | null };
    icons: { [type: string]: string };
  };
};

export interface PetTalentInfo {
  conditionId: number;
  value: number;
  buffValue: number;
  multiplierOverrides: { [petObjectId: string]: number };
}

interface AuxType {
  stableTypeHash: SaveNumber;
  data: string[];
}

interface AuxPrefab {
  prefabHash?: SaveNumber;
  types: AuxType[];
}

export interface PetAux {
  prefabs: AuxPrefab[];
}

/** Game level (1 to max) of an XP value. The tables list one entry per level, so the first entry is level 1. */
export function levelFromXp(xp: number, table: PetLevelTable): number {
  let level = 1;
  table.xpForLevel.forEach((needed, index) => {
    if (xp >= needed) {
      level = index + 1;
    }
  });
  return level;
}

/** Lowest XP of a level, used when the user picks a level. */
export function xpForLevel(level: number, table: PetLevelTable): number {
  return table.xpForLevel[level - 1];
}

export function talentPointsForLevel(level: number, table: PetLevelTable): number {
  return table.talentPointsForLevel[level - 1] ?? Math.floor(level / 2);
}

export function spentPoints(entries: PetTalentEntry[]): number {
  return entries.reduce((sum, entry) => sum + (entry.Points > 0 ? entry.Points : 0), 0);
}

export function availablePoints(xp: number, entries: PetTalentEntry[], table: PetLevelTable) {
  const total = talentPointsForLevel(levelFromXp(xp, table), table);
  return Math.max(0, total - spentPoints(entries));
}

/** Effect value of a talent: the buffs-owner pet uses buffValue, the others value; times the per pet multiplier. */
export function talentEffectValue(
  talent: PetTalentInfo,
  petType: PetType,
  petObjectId: number
): number {
  const base = petType === 'Buff' ? talent.buffValue : talent.value;
  const multiplier = talent.multiplierOverrides?.[petObjectId] ?? 1;
  return Math.round(base * multiplier);
}

export function parseAux(json: string | null | undefined): PetAux {
  if (!json) {
    return { prefabs: [] };
  }
  const parsed = parseSave<PetAux>(json);
  return parsed.prefabs ? parsed : { prefabs: [] };
}

export function serializeAux(aux: PetAux): string {
  return stringifySave(aux);
}

function findType(aux: PetAux, hash: string): AuxType | undefined {
  for (const prefab of aux.prefabs) {
    for (const type of prefab.types) {
      if (saveNumberText(type.stableTypeHash) === hash) {
        return type;
      }
    }
  }
  return undefined;
}

/** Whether a save of this version may get pet data in the old format, which the game converts when it loads the save. */
export function supportsLegacyPets(version: number): boolean {
  return version < PET_ADDRESS_VERSION;
}

/** The talents, in whichever format the pet has them. */
function findTalents(aux: PetAux): AuxType | undefined {
  return findType(aux, PET_TALENT_ADDRESS_TYPE) ?? findType(aux, PET_TALENT_TYPE);
}

/** Whether the pet has a place to store a name in. */
export function hasPetName(aux: PetAux): boolean {
  return findType(aux, PET_NAME_TYPE) !== undefined;
}

export function getPetName(aux: PetAux): string {
  return saveStringText(findType(aux, PET_NAME_TYPE)?.data[0] ?? '');
}

export function getPetTalents(aux: PetAux): PetTalentEntry[] {
  return (findTalents(aux)?.data ?? []).map(entry => parseSave<PetTalentEntry>(entry));
}

/** Returns the aux with the name replaced in place. Other entries stay untouched. */
export function setPetName(aux: PetAux, name: string): PetAux {
  const type = findType(aux, PET_NAME_TYPE);
  if (type) {
    type.data[0] = toSaveString(name);
  }
  return aux;
}

/** Index of the skin, undefined when it is an asset ID the editor can not tell the skin of. */
export function getPetSkin(aux: PetAux): number | undefined {
  if (findType(aux, PET_SKIN_ADDRESS_TYPE)) {
    return undefined;
  }
  return Number(saveNumberText(findType(aux, PET_SKIN_TYPE)?.data[0] ?? 0));
}

export function setPetSkin(aux: PetAux, skin: number): PetAux {
  const type = findType(aux, PET_SKIN_TYPE);
  if (type) {
    type.data[0] = String(skin);
  }
  return aux;
}

/** Replaces the talent of one slot. Spent points stay, the game never changes a slot after the roll so this is not normal gameplay. */
export function setTalent(
  entries: PetTalentEntry[],
  index: number,
  talentId: number
): PetTalentEntry[] {
  return entries.map((e, i) => (i === index ? { ...e, Talent: talentId } : e));
}

export function setPetTalents(aux: PetAux, entries: PetTalentEntry[]): PetAux {
  const type = findTalents(aux);
  if (type) {
    type.data = entries.map(entry => stringifySave(entry));
  }
  return aux;
}

/** Row of the 3x3 talent grid a slot sits in. Row n unlocks once n points are spent anywhere, not necessarily in the row above. */
const TALENT_ROW_SIZE = 3;

/** True if every spent point could have been spent in order: the k-th point (rows ascending) needs a row number <= k. */
function isValidSpend(entries: PetTalentEntry[]): boolean {
  const rows = entries
    .map((entry, index) => (entry.Points > 0 ? Math.floor(index / TALENT_ROW_SIZE) : -1))
    .filter(row => row >= 0)
    .sort((a, b) => a - b);
  return rows.every((row, k) => row <= k);
}

function withPoints(entries: PetTalentEntry[], index: number, points: number): PetTalentEntry[] {
  return entries.map((e, i) => (i === index ? { ...e, Points: points } : e));
}

/** Whether clicking a slot changes it: activating needs a free point and an unlocked row, deactivating must not lock a spent point in a higher row. */
export function canToggleTalent(
  entries: PetTalentEntry[],
  index: number,
  available: number
): boolean {
  const entry = entries[index];
  if (!entry) {
    return false;
  }
  if (entry.Points > 0) {
    return isValidSpend(withPoints(entries, index, 0));
  }
  return available > 0 && isValidSpend(withPoints(entries, index, 1));
}

/** Toggles Points 0/1 of an entry if allowed. Returns the new entries (input is not modified). */
export function toggleTalent(
  entries: PetTalentEntry[],
  index: number,
  available: number
): PetTalentEntry[] {
  if (!canToggleTalent(entries, index, available)) {
    return entries;
  }
  return withPoints(entries, index, entries[index].Points > 0 ? 0 : 1);
}

export function resetTalents(entries: PetTalentEntry[]): PetTalentEntry[] {
  return entries.map(entry => ({ ...entry, Points: 0 }));
}

const PET_NAME_PREFAB = 2811915185;
const PET_DATA_PREFAB = 1145011307;
const TALENT_ENTRY_COUNT = 9;

/** Aux data (in the old format, see `supportsLegacyPets`) of a fresh pet like the game's PetInitSystem makes it: no name, a random skin and 9 talent entries rolled from the pet's pool like the game does. */
export function createDefaultAux(
  talentPool: number[],
  skinCount: number,
  random: () => number = Math.random
): PetAux {
  const entries: PetTalentEntry[] = Array.from({ length: TALENT_ENTRY_COUNT }, () => ({
    Talent: talentPool[Math.floor(random() * talentPool.length)],
    Points: 0
  }));
  return {
    prefabs: [
      {
        prefabHash: PET_NAME_PREFAB,
        types: [{ stableTypeHash: toSaveNumber(PET_NAME_TYPE), data: [''] }]
      },
      {
        prefabHash: PET_DATA_PREFAB,
        types: [
          {
            stableTypeHash: toSaveNumber(PET_SKIN_TYPE),
            data: [String(Math.floor(random() * skinCount))]
          },
          {
            stableTypeHash: toSaveNumber(PET_TALENT_TYPE),
            data: entries.map(entry => JSON.stringify(entry))
          }
        ]
      }
    ]
  };
}
