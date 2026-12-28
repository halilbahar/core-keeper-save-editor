import { Component, computed, effect, inject, linkedSignal, untracked } from '@angular/core';

import { Card } from '~components/card/card';
import { LevelStepper } from '~components/level-stepper/level-stepper';
import { PetData, PetLevelData, PetTalentData } from '~data';
import { TalentTooltipTrigger } from '~directives/talent-tooltip-trigger';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import {
  PET_SLOT,
  PetAux,
  PetTable,
  PetTalentEntry,
  PetType,
  TalentTable,
  availablePoints,
  canToggleTalent,
  createPetAux,
  getPetName,
  getPetSkin,
  getPetTalents,
  hasPetName,
  levelFromXp,
  parseAux,
  resetTalents,
  serializeAux,
  setPetName,
  setPetSkin,
  setPetTalents,
  setTalent,
  supportsLegacyPets,
  talentEffectValue,
  talentId,
  toggleTalent,
  usesPetAddresses,
  xpForLevel
} from '~pets';
import { CharacterStore, ConditionCatalog, SelectedItem } from '~services';

interface TalentView {
  /** Undefined for a talent the editor does not know. */
  id?: number;
  icon: string | null;
  active: boolean;
  locked?: boolean;
  tooltip: { name: string; description: string };
}

interface PetListEntry {
  slot: number;
  objectID: number;
  label: string;
  level: number;
  skin?: number;
}

@Component({
  selector: 'app-pets-page',
  templateUrl: './pets-page.html',
  styleUrls: ['./pets-page.css'],
  imports: [Card, ItemIcon, LevelStepper, TalentTooltipTrigger]
})
export class PetsPage {
  private characterService = inject(CharacterStore);
  private selectedItemService = inject(SelectedItem);
  private conditionDataService = inject(ConditionCatalog);

  readonly maxLevel = PetLevelData.maxLevel;
  private readonly pets = PetData as unknown as PetTable;
  private readonly talentTable = PetTalentData as unknown as TalentTable;

  /** Every pet in the inventory, in slot order. */
  readonly list = computed<PetListEntry[]>(() => {
    const { inventory, inventoryAuxData } = this.characterService.character() ?? {
      inventory: [],
      inventoryAuxData: []
    };
    return inventory.flatMap((item, slot) =>
      item?.objectID in this.pets
        ? [
            {
              slot,
              objectID: item.objectID,
              label:
                getPetName(parseAux(inventoryAuxData?.[slot]?.data)) ||
                this.pets[item.objectID].text,
              level: levelFromXp(item.amount, PetLevelData),
              skin: this.characterService.getPetSkin(slot)
            }
          ]
        : []
    );
  });

  /** Edited pet: the selected one, else the pet slot, else the first pet. */
  readonly slotIndex = computed<number | null>(() => {
    const selected = this.selectedItemService.selectedItem();
    const list = this.list();
    return (
      [selected, PET_SLOT, list[0]?.slot].find(
        index => index != null && list.some(pet => pet.slot === index)
      ) ?? null
    );
  });

  /** Talent slot being replaced, null while the grid only toggles points. Resets when another pet is edited. */
  readonly editing = linkedSignal<number | null, number | null>({
    source: this.slotIndex,
    computation: () => null
  });

  private readonly pet = computed(() => {
    const slot = this.slotIndex();
    return slot == null
      ? null
      : this.pets[this.characterService.character().inventory[slot].objectID];
  });
  readonly petId = computed(() => {
    const slot = this.slotIndex();
    return slot == null ? undefined : this.characterService.character().inventory[slot].objectID;
  });
  readonly petType = computed<PetType | undefined>(() => this.pet()?.petType);
  readonly species = computed(() => this.pet()?.text ?? '');
  readonly skins = computed(() => Array.from({ length: this.pet()?.skinCount ?? 0 }, (_, i) => i));

  /** Parsed aux data of the edited pet. Parsed again after every change of the character. */
  private readonly aux = computed(() => {
    const slot = this.slotIndex();
    return parseAux(
      slot == null ? null : this.characterService.character().inventoryAuxData?.[slot]?.data
    );
  });
  readonly name = computed(() => getPetName(this.aux()));
  readonly skin = computed(() => getPetSkin(this.aux()));
  readonly entries = computed(() => getPetTalents(this.aux()));

  readonly canRename = computed(() => hasPetName(this.aux()));
  /** False for a pet in the old format in a save the game does not convert any more: changing it would not help. */
  private readonly isUsableFormat = computed(
    () =>
      usesPetAddresses(this.aux()) || supportsLegacyPets(this.characterService.character().version)
  );
  /** An unknown skin (new in the game or modded) is kept, it could not be chosen again. */
  readonly canChooseSkin = computed(() => this.isUsableFormat() && this.skin() !== undefined);
  readonly canReplaceTalents = computed(() => this.isUsableFormat() && this.entries().length > 0);

  readonly level = computed(() => levelFromXp(this.xp(), PetLevelData));
  readonly points = computed(() => availablePoints(this.xp(), this.entries(), PetLevelData));
  readonly hasSpent = computed(() => this.entries().some(entry => entry.Points > 0));

  readonly slots = computed<TalentView[]>(() => {
    const entries = this.entries();
    const editing = this.editing();
    return entries.map((entry, i) => ({
      ...this.entryView(entry, i),
      active: entry.Points > 0,
      // Row still locked: not clickable even with points left
      locked: editing == null && entry.Points === 0 && !canToggleTalent(entries, i, 1)
    }));
  });
  readonly pool = computed<TalentView[]>(() =>
    this.editing() == null ? [] : this.pet().talentPool.map(id => this.talentView(id))
  );

  private readonly xp = computed(() => {
    const slot = this.slotIndex();
    return slot == null ? 0 : this.characterService.character().inventory[slot].amount;
  });

  constructor() {
    // Pets added from the item list have no (or empty) aux data. Store it right away so the rolled talents stay stable.
    // Not in current saves: pets get their data when they are added, and looking at a save must not change it.
    effect(() => {
      const slot = this.slotIndex();
      if (
        slot == null ||
        this.entries().length > 0 ||
        !supportsLegacyPets(this.characterService.character().version)
      ) {
        return;
      }
      untracked(() => {
        const { version } = this.characterService.character();
        this.save(createPetAux(this.petId(), this.pet(), version));
      });
    });
  }

  onSelect(slot: number): void {
    this.selectedItemService.setSelectedItem(slot);
  }

  onNameChange(event: Event): void {
    if (!this.canRename()) {
      return;
    }
    const aux = this.aux();
    setPetName(aux, (event.target as HTMLInputElement).value);
    this.save(aux);
  }

  onLevelChange(level: number): void {
    this.characterService.character().inventory[this.slotIndex()].amount = xpForLevel(
      level,
      PetLevelData
    );
    this.characterService.store();
    this.characterService.notifyChanged();
  }

  onSkinSelect(skin: number): void {
    if (!this.canChooseSkin()) {
      return;
    }
    const aux = this.aux();
    setPetSkin(aux, skin, this.petId());
    this.save(aux);
  }

  onSlotClick(index: number): void {
    if (this.editing() != null) {
      this.editing.set(this.editing() === index ? null : index);
      return;
    }
    this.commitTalents(toggleTalent(this.entries(), index, this.points()));
  }

  onToggleEdit(): void {
    if (!this.canReplaceTalents()) {
      return;
    }
    this.editing.set(this.editing() == null ? 0 : null);
  }

  onPick(id: number): void {
    if (!this.canReplaceTalents()) {
      return;
    }
    this.commitTalents(setTalent(this.entries(), this.editing(), id));
  }

  onReset(): void {
    this.commitTalents(resetTalents(this.entries()));
  }

  private commitTalents(entries: PetTalentEntry[]): void {
    const aux = this.aux();
    setPetTalents(aux, entries);
    this.save(aux);
  }

  private entryView(entry: PetTalentEntry, index: number): TalentView {
    const id = talentId(entry);
    if (id !== undefined) {
      return this.talentView(id);
    }
    return {
      icon: null,
      active: false,
      tooltip: {
        name: `Talent ${index + 1}`,
        description: 'The editor does not know this talent.'
      }
    };
  }

  private talentView(id: number): TalentView {
    const petType = this.petType();
    const petId = this.petId();
    const talent = this.talentTable[id];
    if (!talent) {
      return { id, icon: null, active: false, tooltip: { name: '?', description: '' } };
    }
    const value = talentEffectValue(talent, petType, petId);
    const description = talent.conditionId
      ? this.conditionDataService.transformConditionIdsToLabel(
          [{ id: talent.conditionId, value }],
          'item'
        )[0][0]
      : '';
    return {
      id,
      icon: 'assets/pets/' + talent.icons[petType],
      active: false,
      tooltip: { name: talent.text[petType] ?? talent.name, description }
    };
  }

  /** Writes the aux data into the edited slot and tells every view that the character changed. */
  private save(aux: PetAux): void {
    const slot = this.slotIndex();
    const character = this.characterService.character();
    const auxData = (character.inventoryAuxData ??= []);
    // inventoryAuxData is positional, fill the gaps up to this slot
    while (auxData.length <= slot) {
      auxData.push({ index: 0, data: '' });
    }
    auxData[slot].data = serializeAux(aux);
    this.characterService.store();
    this.characterService.notifyChanged();
  }
}
