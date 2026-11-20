import { TestBed } from '@angular/core/testing';

import { EquipmentPlaceholder } from '~enums';
import { CharacterStore, SelectedItem } from '~services';

import { Pouches } from './pouches';

describe('Pouches', () => {
  let component: Pouches;
  let character: CharacterStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [Pouches] });
    component = TestBed.inject(Pouches);
    character = TestBed.inject(CharacterStore);
  });

  it('always shows the four pouch slots, whatever is equipped', () => {
    expect(component.slots).toEqual([86, 97, 108, 119]);
    const inv = character.$character.value.inventory;
    expect(component.slot(86)).toBe(inv[86]);
    inv[86].objectID = 8460;
    character.notifyChanged();
    expect(component.slots).toHaveLength(4);
  });

  it('uses the pouch silhouette for empty slots', () => {
    expect(component.placeholder).toBe(EquipmentPlaceholder.Pouch);
    expect(EquipmentPlaceholder.Pouch).toBe(7);
  });

  it('toggles selection on click', () => {
    const selected = TestBed.inject(SelectedItem);
    component.onItemClick(97);
    expect(selected.$selectedItem.value).toBe(97);
    component.onItemClick(97);
    expect(selected.$selectedItem.value).toBe(-1);
  });
});
