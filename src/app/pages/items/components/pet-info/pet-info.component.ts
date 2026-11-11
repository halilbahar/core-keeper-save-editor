import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { combineLatest } from 'rxjs';

import { PetData, PetLevelData, PetTalentData } from '~data';
import {
  PetAux,
  PetTalentEntry,
  PetType,
  availablePoints,
  getPetName,
  getPetTalents,
  parseAux,
  resetTalents,
  serializeAux,
  setPetName,
  setPetTalents,
  talentEffectValue,
  toggleTalent
} from '~pets';
import { CharacterService, ConditionDataService, SelectedItemService } from '~services';

type PetTable = {
  [objectId: string]: { name: string; text: string; petType: PetType };
};
type TalentTable = {
  [id: string]: {
    name: string;
    text: { [type: string]: string | null };
    conditionId: number;
    value: number;
    buffValue: number;
    multiplierOverrides: { [petObjectId: string]: number };
    icons: { [type: string]: string };
  };
};

/** Inventory slot the game stores the active pet in. */
const PET_SLOT = 83;
const RESET_COST_ITEM_ID = 2021;

@UntilDestroy()
@Component({
  selector: 'app-pet-info',
  templateUrl: './pet-info.component.html',
  styleUrls: ['./pet-info.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class PetInfoComponent implements OnInit {
  readonly coinId = RESET_COST_ITEM_ID;
  private readonly pets = PetData as unknown as PetTable;
  private readonly talentTable = PetTalentData as unknown as TalentTable;

  slotIndex: number | null = null;
  petId: number;
  petType: PetType;
  name = '';
  points = 0;
  entries: PetTalentEntry[] = [];
  slots: { icon: string; active: boolean; tooltip: { name: string; description: string } }[] = [];

  private aux: PetAux;

  constructor(
    private characterService: CharacterService,
    private selectedItemService: SelectedItemService,
    private conditionDataService: ConditionDataService
  ) {}

  ngOnInit(): void {
    combineLatest([this.characterService.$character, this.selectedItemService.$selectedItem])
      .pipe(untilDestroyed(this))
      .subscribe(() => this.load());
  }

  get hasSpent(): boolean {
    return this.entries.some(entry => entry.Points > 0);
  }

  onNameChange(event: Event): void {
    this.name = (event.target as HTMLInputElement).value;
    setPetName(this.aux, this.name);
    this.save();
  }

  onToggle(index: number): void {
    this.entries = toggleTalent(this.entries, index, this.points);
    setPetTalents(this.aux, this.entries);
    this.save();
    this.refresh();
  }

  onReset(): void {
    this.entries = resetTalents(this.entries);
    setPetTalents(this.aux, this.entries);
    this.save();
    this.refresh();
  }

  private load(): void {
    this.slotIndex = null;
    const character = this.characterService.$character.value;
    if (!character) {
      return;
    }
    const selected = this.selectedItemService.$selectedItem.value;
    const isPet = (index: number | null): boolean =>
      index != null && character.inventory[index]?.objectID in this.pets;
    const slot = isPet(selected) ? selected : isPet(PET_SLOT) ? PET_SLOT : null;
    const auxSlot = slot == null ? null : character.inventoryAuxData?.[slot];
    if (slot == null || !auxSlot) {
      return;
    }

    this.slotIndex = slot;
    this.petId = character.inventory[slot].objectID;
    this.petType = this.pets[this.petId].petType;
    this.aux = parseAux(auxSlot.data);
    this.name = getPetName(this.aux);
    this.entries = getPetTalents(this.aux);
    this.refresh();
  }

  private refresh(): void {
    const xp = this.characterService.$character.value.inventory[this.slotIndex].amount;
    this.points = availablePoints(xp, this.entries, PetLevelData);
    this.slots = this.entries.map(entry => {
      const talent = this.talentTable[entry.Talent];
      if (!talent) {
        return { icon: null, active: entry.Points > 0, tooltip: { name: '?', description: '' } };
      }
      const value = talentEffectValue(talent, this.petType, this.petId);
      const description = talent.conditionId
        ? this.conditionDataService.transformConditionIdsToLabel(
            [{ id: talent.conditionId, value }],
            'item'
          )[0][0]
        : '';
      return {
        icon: 'assets/pets/' + talent.icons[this.petType],
        active: entry.Points > 0,
        tooltip: { name: talent.text[this.petType] ?? talent.name, description }
      };
    });
  }

  private save(): void {
    const character = this.characterService.$character.value;
    character.inventoryAuxData[this.slotIndex].data = serializeAux(this.aux);
    this.characterService.store();
  }
}
