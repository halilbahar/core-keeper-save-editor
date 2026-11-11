import { Component, computed, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { PetData, PetLevelData } from '~data';
import { PET_SLOT, PetTable, getPetName, levelFromXp, parseAux } from '~pets';
import { CharacterStore, SelectedItem, TabNavigation } from '~services';

/** Short summary of the selected pet (or the one in the pet slot) with a link to the Pets page. */
@Component({
  selector: 'app-pet-info',
  templateUrl: './pet-info.html',
  styleUrls: ['./pet-info.scss'],
  imports: [Card]
})
export class PetInfo {
  private characterService = inject(CharacterStore);
  private selectedItemService = inject(SelectedItem);
  private tabService = inject(TabNavigation);

  private readonly pets = PetData as unknown as PetTable;

  /** The selected pet, else the one in the pet slot. Null when there is none. */
  private readonly info = computed(() => {
    const character = this.characterService.character();
    if (!character) {
      return null;
    }
    const selected = this.selectedItemService.selectedItem();
    const isPet = (index: number | null): boolean =>
      index != null && character.inventory[index]?.objectID in this.pets;
    const slot = isPet(selected) ? selected : isPet(PET_SLOT) ? PET_SLOT : null;
    if (slot == null) {
      return null;
    }
    const item = character.inventory[slot];
    return {
      slotIndex: slot,
      species: this.pets[item.objectID].text,
      name: getPetName(parseAux(character.inventoryAuxData?.[slot]?.data)),
      level: levelFromXp(item.amount, PetLevelData)
    };
  });

  readonly slotIndex = computed(() => this.info()?.slotIndex ?? null);
  readonly species = computed(() => this.info()?.species ?? '');
  readonly name = computed(() => this.info()?.name ?? '');
  readonly level = computed(() => this.info()?.level ?? 0);

  onConfigure(): void {
    this.selectedItemService.setSelectedItem(this.slotIndex());
    this.tabService.$open.next('Pets');
  }
}
