import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CharacterStore, SelectedItem, TabNavigation } from '~services';

import { PetInfo } from './pet-info';

const PET_ID = 1222;

describe('PetInfo', () => {
  let component: PetInfo;
  let character: CharacterStore;
  let selected: SelectedItem;
  let tabs: TabNavigation;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [{ provide: ChangeDetectorRef, useValue: { markForCheck: () => {} } }, PetInfo]
    });
    component = TestBed.inject(PetInfo);
    character = TestBed.inject(CharacterStore);
    selected = TestBed.inject(SelectedItem);
    tabs = TestBed.inject(TabNavigation);
  });

  const placePet = (slot: number) => {
    character.$character.value.inventory[slot].objectID = PET_ID;
    character.resetInventoryAux(slot);
  };

  it('shows nothing without a pet', () => {
    component.ngOnInit();
    expect(component.slotIndex).toBeNull();
  });

  it('falls back to the pet slot when nothing pet-like is selected', () => {
    placePet(83);
    component.ngOnInit();
    expect(component.slotIndex).toBe(83);
    expect(component.species).not.toBe('');
    selected.setSelectedItem(0); // empty slot
    expect(component.slotIndex).toBe(83);
  });

  it('prefers the selected pet over the pet slot', () => {
    placePet(83);
    placePet(12);
    component.ngOnInit();
    selected.setSelectedItem(12);
    expect(component.slotIndex).toBe(12);
  });

  it('derives the level from the slot amount', () => {
    placePet(83);
    character.$character.value.inventory[83].amount = 0;
    component.ngOnInit();
    const low = component.level;
    character.$character.value.inventory[83].amount = 10_000_000;
    selected.setSelectedItem(83);
    expect(component.level).toBeGreaterThan(low);
  });

  it('onConfigure selects the pet and opens the Pets tab', () => {
    placePet(12);
    component.ngOnInit();
    selected.setSelectedItem(12);
    const seen: string[] = [];
    tabs.$open.subscribe(t => seen.push(t as string));
    component.onConfigure();
    expect(selected.$selectedItem.value).toBe(12);
    expect(seen).toContain('Pets');
  });
});
