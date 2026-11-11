import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CharacterStore, SelectedItem } from '~services';

import { Inventory } from './inventory';

describe('Inventory', () => {
  let component: Inventory;
  let character: CharacterStore;
  let selected: SelectedItem;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [{ provide: ChangeDetectorRef, useValue: { markForCheck: () => {} } }, Inventory]
    });
    component = TestBed.inject(Inventory);
    character = TestBed.inject(CharacterStore);
    selected = TestBed.inject(SelectedItem);
    component.ngOnInit();
  });

  it('splits the inventory into toolbar (10) and backpack (40)', () => {
    expect(component.inventoryToolbar).toHaveLength(10);
    expect(component.inventory).toHaveLength(40);
    const inv = character.$character.value.inventory;
    expect(component.inventory[0]).toBe(inv[10]);
    expect(component.inventory[39]).toBe(inv[49]);
  });

  it('selects a slot on click and deselects when clicked again', () => {
    component.onItemClick(3);
    expect(selected.$selectedItem.value).toBe(3);
    expect(component.indexToSelect).toBe(3);
    component.onItemClick(3);
    expect(selected.$selectedItem.value).toBe(-1);
    component.onItemClick(4);
    expect(selected.$selectedItem.value).toBe(4);
  });

  it('removes the selected item and clears the selection', () => {
    const inv = character.$character.value.inventory;
    inv[3] = { objectID: 5, amount: 4, variation: 1, variationUpdateCount: 1 };
    selected.setSelectedItem(3);
    component.removeSelectedItem();
    expect(inv[3]).toEqual({ objectID: 0, amount: 0, variation: 0, variationUpdateCount: 0 });
    expect(selected.$selectedItem.value).toBe(-1);
  });

  it('does nothing without a selection', () => {
    const spy = vi.spyOn(character, 'removeItemFromInventory');
    component.removeSelectedItem();
    expect(spy).not.toHaveBeenCalled();
  });

  it('does not remove the item while an input has focus', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    const spy = vi.spyOn(character, 'removeItemFromInventory');
    selected.setSelectedItem(3);
    component.removeSelectedItem();
    expect(spy).not.toHaveBeenCalled();
    expect(selected.$selectedItem.value).toBe(3);
    input.remove();
  });
});
