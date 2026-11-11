import { TestBed } from '@angular/core/testing';

import { CharacterService, SelectedItemService } from '~services';

import { EquipmentComponent } from './equipment.component';

describe('EquipmentComponent', () => {
  let component: EquipmentComponent;
  let character: CharacterService;
  let selected: SelectedItemService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [EquipmentComponent] });
    component = TestBed.inject(EquipmentComponent);
    character = TestBed.inject(CharacterService);
    selected = TestBed.inject(SelectedItemService);
    component.ngOnInit();
  });

  it('exposes equipment slots 51-58 and the pet slot 83', () => {
    const inv = character.$character.value.inventory;
    expect(component.equipmentSlots).toHaveLength(8);
    expect(component.equipmentSlots[0]).toBe(inv[51]);
    expect(component.equipmentSlots[7]).toBe(inv[58]);
    expect(component.petSlot).toBe(inv[83]);
  });

  it('toggles selection on click', () => {
    component.onItemClick(52);
    expect(selected.$selectedItem.value).toBe(52);
    expect(component.indexToSelect).toBe(52);
    component.onItemClick(52);
    expect(selected.$selectedItem.value).toBe(-1);
  });
});
