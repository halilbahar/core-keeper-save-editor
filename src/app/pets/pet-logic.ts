export const PET_NAME_TYPE = '9923282613123898873';
export const PET_SKIN_TYPE = '13695103918181693450';
export const PET_TALENT_TYPE = '16038764625220822319';

export type PetType = 'Melee' | 'Range' | 'Buff';

export interface PetLevelTable {
  xpForLevel: number[];
  talentPointsForLevel: number[];
}

export interface PetTalentEntry {
  Talent: number;
  Points: number;
}

export interface PetTalentInfo {
  conditionId: number;
  value: number;
  buffValue: number;
  multiplierOverrides: { [petObjectId: string]: number };
}

interface AuxType {
  stableTypeHash: string;
  data: string[];
}

interface AuxPrefab {
  prefabHash?: string;
  types: AuxType[];
}

export interface PetAux {
  prefabs: AuxPrefab[];
}

/** Level from XP: the highest index whose required xp is reached (1-based like the game, so xp 0 is level 0 index -> level 0). */
export function levelFromXp(xp: number, table: PetLevelTable): number {
  let level = 0;
  table.xpForLevel.forEach((needed, index) => {
    if (xp >= needed) {
      level = index;
    }
  });
  return level;
}

export function talentPointsForLevel(level: number, table: PetLevelTable): number {
  return table.talentPointsForLevel[level] ?? Math.floor(level / 2);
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
  // The hashes exceed 2^53, quote them so JSON.parse does not round them.
  const safe = json.replace(/("(?:stableTypeHash|prefabHash)":)(\d+)/g, '$1"$2"');
  const parsed = JSON.parse(safe) as PetAux;
  return parsed.prefabs ? parsed : { prefabs: [] };
}

export function serializeAux(aux: PetAux): string {
  return JSON.stringify(aux).replace(/("(?:stableTypeHash|prefabHash)":)"(\d+)"/g, '$1$2');
}

function findType(aux: PetAux, hash: string): AuxType | undefined {
  for (const prefab of aux.prefabs) {
    for (const type of prefab.types) {
      if (String(type.stableTypeHash) === hash) {
        return type;
      }
    }
  }
  return undefined;
}

export function getPetName(aux: PetAux): string {
  return findType(aux, PET_NAME_TYPE)?.data[0] ?? '';
}

export function getPetTalents(aux: PetAux): PetTalentEntry[] {
  return (findType(aux, PET_TALENT_TYPE)?.data ?? []).map(entry => JSON.parse(entry));
}

/** Returns the aux with the name replaced in place. Other entries stay untouched. */
export function setPetName(aux: PetAux, name: string): PetAux {
  const type = findType(aux, PET_NAME_TYPE);
  if (type) {
    type.data[0] = name;
  }
  return aux;
}

export function setPetTalents(aux: PetAux, entries: PetTalentEntry[]): PetAux {
  const type = findType(aux, PET_TALENT_TYPE);
  if (type) {
    type.data = entries.map(entry => JSON.stringify(entry));
  }
  return aux;
}

/** Toggles Points 0/1 of an entry if allowed. Returns the new entries (input is not modified). */
export function toggleTalent(
  entries: PetTalentEntry[],
  index: number,
  available: number
): PetTalentEntry[] {
  const entry = entries[index];
  if (!entry) {
    return entries;
  }
  const active = entry.Points > 0;
  if (!active && available <= 0) {
    return entries;
  }
  return entries.map((e, i) => (i === index ? { ...e, Points: active ? 0 : 1 } : e));
}

export function resetTalents(entries: PetTalentEntry[]): PetTalentEntry[] {
  return entries.map(entry => ({ ...entry, Points: 0 }));
}
