import { TestBed } from '@angular/core/testing';

import { EquipmentPlaceholder } from '~enums';
import { CharacterStore, SelectedItem } from '~services';

import { Equipment } from './equipment';

describe('Equipment', () => {
  let component: Equipment;
  let character: CharacterStore;
  let selected: SelectedItem;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [Equipment]
    });
    component = TestBed.inject(Equipment);
    character = TestBed.inject(CharacterStore);
    selected = TestBed.inject(SelectedItem);
  });

  it('exposes equipment slots 51-58 and the pet slot 83', () => {
    const inv = character.$character.value.inventory;
    expect(component.equipmentSlots()).toHaveLength(8);
    expect(component.equipmentSlots()[0]).toBe(inv[51]);
    expect(component.equipmentSlots()[7]).toBe(inv[58]);
    expect(component.petSlot()).toBe(inv[83]);
  });

  it('shows the pet silhouette (8) in the empty pet slot', () => {
    expect(component.petPlaceholder).toBe(EquipmentPlaceholder.Pet);
    expect(EquipmentPlaceholder.Pet).toBe(8);
  });

  it('toggles selection on click', () => {
    component.onItemClick(52);
    expect(selected.$selectedItem.value).toBe(52);
    expect(component.indexToSelect()).toBe(52);
    component.onItemClick(52);
    expect(selected.$selectedItem.value).toBe(-1);
  });
});
