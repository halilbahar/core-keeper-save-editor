import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { combineLatest } from 'rxjs';

import { Card } from '~components/card/card';
import { PetData, PetLevelData } from '~data';
import { PET_SLOT, PetTable, getPetName, levelFromXp, parseAux } from '~pets';
import { CharacterStore, SelectedItem, TabNavigation } from '~services';

/** Short summary of the selected pet (or the one in the pet slot) with a link to the Pets page. */
@UntilDestroy()
@Component({
  selector: 'app-pet-info',
  templateUrl: './pet-info.html',
  styleUrls: ['./pet-info.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [Card]
})
export class PetInfo implements OnInit {
  private characterService = inject(CharacterStore);
  private selectedItemService = inject(SelectedItem);
  private tabService = inject(TabNavigation);

  private readonly pets = PetData as unknown as PetTable;

  slotIndex: number | null = null;
  species = '';
  name = '';
  level = 0;

  ngOnInit(): void {
    combineLatest([this.characterService.$character, this.selectedItemService.$selectedItem])
      .pipe(untilDestroyed(this))
      .subscribe(() => this.load());
  }

  onConfigure(): void {
    this.selectedItemService.setSelectedItem(this.slotIndex);
    this.tabService.$open.next('Pets');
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
    if (slot == null) {
      return;
    }
    this.slotIndex = slot;
    const pet = this.pets[character.inventory[slot].objectID];
    this.species = pet.text;
    this.name = getPetName(parseAux(character.inventoryAuxData?.[slot]?.data));
    this.level = levelFromXp(character.inventory[slot].amount, PetLevelData);
  }
}
