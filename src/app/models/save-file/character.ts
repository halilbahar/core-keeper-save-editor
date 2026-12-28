import { CharacterCostomization, CharacterCustomizationNew } from './character-customization';
import { Condition } from './condition';
import { InventorySlot } from './inventory-slot';
import { Server } from './server';
import { Skill } from './skill';
import { SkillTalentTree } from './skill-talent-tree';

export interface Character {
  version: number;
  characterGuid: string;
  characterCustomization: CharacterCostomization;
  characterCustomizationNew?: CharacterCustomizationNew;
  discoveredObjects: [];
  servers: Server[];
  skills: Skill[];
  activatedCrystals: [];
  inventory: InventorySlot[];
  /** The game's internal item name per inventory slot, empty for an empty slot. Older saves do not have it. */
  inventoryObjectNames?: string[];
  /**
   * Per inventory slot. `index` is a handle of the game session that wrote the file: the game ignores it on load and
   * assigns new ones, only `data` matters.
   */
  inventoryAuxData?: { index: number; data: string }[];
  /** One flag per inventory slot, like the aux data. */
  lockedObjects?: boolean[];
  conditionsList: Condition[];
  hasUnlockedSouls: boolean;
  coinAmount: number;
  collectedSouls: number[];
  maxHealth: number;
  serverConnectCount: number;
  skillTalentTreeDatas: SkillTalentTree[];
  characterType: number;
  discoveredBiomes: [];
  discoveredObjects2: Pick<InventorySlot, 'objectID' | 'variation'>[];
  disabledSoulPowers: [];
  /** Hash of the world session the character last played in, all zeros for none. Older saves do not have it. */
  lastActiveSession?: { Value: { x: number; y: number; z: number; w: number } };
}
