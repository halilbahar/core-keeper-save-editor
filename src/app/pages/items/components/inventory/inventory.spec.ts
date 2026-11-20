import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';

import { CharacterStore, Dialog, SelectedItem } from '~services';

import { Inventory } from './inventory';

describe('Inventory', () => {
  let component: Inventory;
  let character: CharacterStore;
  let selected: SelectedItem;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [Inventory]
    });
    component = TestBed.inject(Inventory);
    character = TestBed.inject(CharacterStore);
    selected = TestBed.inject(SelectedItem);
  });

  it('splits the inventory into toolbar (10) and backpack (40)', () => {
    expect(component.inventoryToolbar()).toHaveLength(10);
    expect(component.inventory()).toHaveLength(40);
    const inv = character.$character.value.inventory;
    expect(component.inventory()[0]).toBe(inv[10]);
    expect(component.inventory()[39]).toBe(inv[49]);
  });

  it('selects a slot on click and deselects when clicked again', () => {
    component.onItemClick(3);
    expect(selected.$selectedItem.value).toBe(3);
    expect(component.indexToSelect()).toBe(3);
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

  it('shows one row per equipped pouch with as many cells as the pouch has', () => {
    expect(component.pouchRows()).toEqual([]);
    const inv = character.$character.value.inventory;
    inv[97].objectID = 8451; // medium ore pouch in pouch slot 2: 8 slots
    inv[119].objectID = 8460; // large valuable pouch in slot 4: 10 slots
    character.notifyChanged();

    const rows = component.pouchRows();
    expect(rows.map(r => r.number)).toEqual([2, 4]);
    expect(rows[0].contents).toEqual([98, 99, 100, 101, 102, 103, 104, 105]);
    expect(rows[1].contents).toHaveLength(10);
    expect(component.inventorySlot(98)).toBe(inv[98]);

    inv[97].objectID = 0;
    character.notifyChanged();
    expect(component.pouchRows().map(r => r.number)).toEqual([4]);
  });

  describe('deleting a pouch', () => {
    function equipPouch() {
      const inv = character.$character.value.inventory;
      for (let i = 0; i < 30; i++) {
        inv[i] = { objectID: 3, amount: 1, variation: 0, variationUpdateCount: 0 };
      }
      inv[4].objectID = 0;
      inv[86].objectID = 8451;
      inv[87].objectID = 5;
      inv[88].objectID = 6;
      selected.$selectedItem.next(86);
      return inv;
    }

    it('moves the contents out without asking when everything fits', () => {
      const inv = equipPouch();
      inv[5].objectID = 0;
      const open = vi.spyOn(TestBed.inject(Dialog), 'open');

      component.removeSelectedItem();

      expect(open).not.toHaveBeenCalled();
      expect(inv[86].objectID).toBe(0);
      expect([inv[4].objectID, inv[5].objectID]).toEqual([5, 6]);
      expect(selected.$selectedItem.value).toBe(-1);
    });

    it('asks before deleting what has no room; cancel keeps everything', () => {
      const inv = equipPouch();
      vi.spyOn(TestBed.inject(Dialog), 'open').mockReturnValue({
        afterClosed: () => of(false)
      } as any);

      component.removeSelectedItem();

      expect(inv[86].objectID).toBe(8451);
      expect([inv[87].objectID, inv[88].objectID]).toEqual([5, 6]);
      expect(selected.$selectedItem.value).toBe(86);
    });

    it('does not start a second dialog while one is open', () => {
      equipPouch();
      const open = vi
        .spyOn(TestBed.inject(Dialog), 'open')
        .mockReturnValue({ afterClosed: () => new Subject<boolean>() } as any);

      component.removeSelectedItem();
      component.removeSelectedItem();

      expect(open).toHaveBeenCalledTimes(1);
    });

    it('deletes the rest on confirm', () => {
      const inv = equipPouch();
      vi.spyOn(TestBed.inject(Dialog), 'open').mockReturnValue({
        afterClosed: () => of(true)
      } as any);

      component.removeSelectedItem();

      expect(inv[86].objectID).toBe(0);
      expect(inv[4].objectID).toBe(5);
      expect(inv.slice(0, 30).some(s => s.objectID === 6)).toBe(false);
      expect([inv[87].objectID, inv[88].objectID]).toEqual([0, 0]);
    });
  });
});
