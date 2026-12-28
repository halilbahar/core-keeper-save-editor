import { CharacterName } from './character-name';

import type { SaveNumber } from '~save';

export interface CharacterCostomization {
  name: CharacterName;
  gender: number;
  skinColor: number;
  hair: number;
  hairColor: number;
  eyes: number;
  eyesColor: number;
  shirtColor: number;
  shirtSkin: number;
  pantsColor: number;
  pantsSkin: number;
  helm: number;
  breastArmor: number;
  pantsArmor: number;
  role: number;
}

/** 128-bit ID of a game asset. The halves are signed 64-bit integers, mostly too large for a plain number. */
export interface DataBlockAddress {
  m_low: SaveNumber;
  m_high: SaveNumber;
}

/** Replaces `CharacterCostomization` since save version 14. The old block is still written, but all zeros. */
export interface CharacterCustomizationNew {
  name: CharacterName;
  body: DataBlockAddress;
  skinColor: DataBlockAddress;
  hair: DataBlockAddress;
  hairColor: DataBlockAddress;
  hairShadeColor: DataBlockAddress;
  eyes: DataBlockAddress;
  eyesColor: DataBlockAddress;
  shirtColor: DataBlockAddress;
  shirtSkin: DataBlockAddress;
  pantsColor: DataBlockAddress;
  pantsSkin: DataBlockAddress;
  helm: DataBlockAddress;
  breastArmor: DataBlockAddress;
  pantsArmor: DataBlockAddress;
  role: number;
}
