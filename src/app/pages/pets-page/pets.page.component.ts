import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { combineLatest } from 'rxjs';

import { CardComponent } from '~components/card/card.component';
import { LevelStepperComponent } from '~components/level-stepper/level-stepper.component';
import { PetData, PetLevelData, PetTalentData } from '~data';
import { TalentTooltipDirective } from '~directives/talent-tooltip.directive';
import { ItemComponent } from '~pages/items/components/item/item.component';
import {
  PET_SLOT,
  PetAux,
  PetTable,
  PetTalentEntry,
  PetType,
  TalentTable,
  availablePoints,
  canToggleTalent,
  createDefaultAux,
  getPetName,
  getPetSkin,
  getPetTalents,
  levelFromXp,
  parseAux,
  resetTalents,
  serializeAux,
  setPetName,
  setPetSkin,
  setPetTalents,
  setTalent,
  talentEffectValue,
  toggleTalent,
  xpForLevel
} from '~pets';
import { CharacterService, ConditionDataService, SelectedItemService } from '~services';

interface TalentView {
  id: number;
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

@UntilDestroy()
@Component({
  selector: 'app-pets-page',
  templateUrl: './pets.page.component.html',
  styleUrls: ['./pets.page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardComponent, ItemComponent, LevelStepperComponent, TalentTooltipDirective]
})
export class PetsPageComponent implements OnInit {
  private characterService = inject(CharacterService);
  private selectedItemService = inject(SelectedItemService);
  private conditionDataService = inject(ConditionDataService);

  readonly maxLevel = PetLevelData.maxLevel;
  private readonly pets = PetData as unknown as PetTable;
  private readonly talentTable = PetTalentData as unknown as TalentTable;

  list: PetListEntry[] = [];
  slotIndex: number | null = null;
  petId: number;
  petType: PetType;
  species = '';
  skins: number[] = [];
  name = '';
  level = 0;
  skin = 0;
  points = 0;
  entries: PetTalentEntry[] = [];
  slots: TalentView[] = [];
  /** Talent slot being replaced, null while the grid only toggles points. */
  editing: number | null = null;
  pool: TalentView[] = [];

  private aux: PetAux;

  ngOnInit(): void {
    combineLatest([this.characterService.$character, this.selectedItemService.$selectedItem])
      .pipe(untilDestroyed(this))
      .subscribe(() => this.load());
  }

  get hasSpent(): boolean {
    return this.entries.some(entry => entry.Points > 0);
  }

  onSelect(slot: number): void {
    this.selectedItemService.setSelectedItem(slot);
  }

  onNameChange(event: Event): void {
    this.name = (event.target as HTMLInputElement).value;
    setPetName(this.aux, this.name);
    this.save();
    this.refreshList();
  }

  onLevelChange(level: number): void {
    this.characterService.$character.value.inventory[this.slotIndex].amount = xpForLevel(
      level,
      PetLevelData
    );
    this.characterService.store();
    this.refresh();
    this.refreshList();
  }

  onSkinSelect(skin: number): void {
    this.skin = skin;
    setPetSkin(this.aux, skin);
    this.save();
    this.refreshList();
  }

  onSlotClick(index: number): void {
    if (this.editing != null) {
      this.editing = this.editing === index ? null : index;
      this.refresh();
      return;
    }
    this.entries = toggleTalent(this.entries, index, this.points);
    this.commitTalents();
  }

  onToggleEdit(): void {
    this.editing = this.editing == null ? 0 : null;
    this.refresh();
  }

  onPick(talentId: number): void {
    this.entries = setTalent(this.entries, this.editing, talentId);
    this.commitTalents();
  }

  onReset(): void {
    this.entries = resetTalents(this.entries);
    this.commitTalents();
  }

  private commitTalents(): void {
    setPetTalents(this.aux, this.entries);
    this.save();
    this.refresh();
  }

  private load(): void {
    this.slotIndex = null;
    this.editing = null;
    const character = this.characterService.$character.value;
    if (!character) {
      this.list = [];
      return;
    }
    this.refreshList();
    const selected = this.selectedItemService.$selectedItem.value;
    const slot = [selected, PET_SLOT, this.list[0]?.slot].find(
      index => index != null && this.list.some(pet => pet.slot === index)
    );
    if (slot == null) {
      return;
    }

    this.slotIndex = slot;
    this.petId = character.inventory[slot].objectID;
    const pet = this.pets[this.petId];
    this.petType = pet.petType;
    this.species = pet.text;
    this.skins = Array.from({ length: pet.skinCount }, (_, i) => i);
    this.aux = parseAux(character.inventoryAuxData?.[slot]?.data);
    // Pets added from the item list have no (or empty) aux data. Store it right away so the rolled talents stay stable.
    if (getPetTalents(this.aux).length === 0) {
      this.aux = createDefaultAux(pet.talentPool, pet.skinCount);
      this.save();
    }
    this.name = getPetName(this.aux);
    this.skin = getPetSkin(this.aux);
    this.entries = getPetTalents(this.aux);
    this.refresh();
  }

  private refreshList(): void {
    const { inventory, inventoryAuxData } = this.characterService.$character.value;
    this.list = inventory.flatMap((item, slot) =>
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
  }

  private refresh(): void {
    const xp = this.characterService.$character.value.inventory[this.slotIndex].amount;
    this.level = levelFromXp(xp, PetLevelData);
    this.points = availablePoints(xp, this.entries, PetLevelData);
    this.slots = this.entries.map((entry, i) => ({
      ...this.talentView(entry.Talent),
      active: entry.Points > 0,
      // Row still locked: not clickable even with points left
      locked: this.editing == null && entry.Points === 0 && !canToggleTalent(this.entries, i, 1)
    }));
    this.pool =
      this.editing == null ? [] : this.pets[this.petId].talentPool.map(id => this.talentView(id));
  }

  private talentView(id: number): TalentView {
    const talent = this.talentTable[id];
    if (!talent) {
      return { id, icon: null, active: false, tooltip: { name: '?', description: '' } };
    }
    const value = talentEffectValue(talent, this.petType, this.petId);
    const description = talent.conditionId
      ? this.conditionDataService.transformConditionIdsToLabel(
          [{ id: talent.conditionId, value }],
          'item'
        )[0][0]
      : '';
    return {
      id,
      icon: 'assets/pets/' + talent.icons[this.petType],
      active: false,
      tooltip: { name: talent.text[this.petType] ?? talent.name, description }
    };
  }

  private save(): void {
    const character = this.characterService.$character.value;
    const auxData = (character.inventoryAuxData ??= []);
    // inventoryAuxData is positional, fill the gaps up to this slot
    while (auxData.length <= this.slotIndex) {
      auxData.push({ index: 0, data: '' });
    }
    auxData[this.slotIndex].data = serializeAux(this.aux);
    this.characterService.store();
  }
}
