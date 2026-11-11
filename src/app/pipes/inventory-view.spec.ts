import { TestBed } from '@angular/core/testing';

import { Bag } from '~enums';
import { InventorySlot } from '~models';

import { InventoryView } from './inventory-view';

describe('InventoryView', () => {
  let pipe: InventoryView;
  const inventory = Array.from({ length: 100 }, (_, i) => ({ objectID: i })) as InventorySlot[];

  beforeEach(() => {
    localStorage.clear();
    pipe = TestBed.runInInjectionContext(() => new InventoryView());
  });

  it('shows 20 slots without a bag', () => {
    expect(pipe.transform(inventory, Bag.None)).toHaveLength(20);
  });

  it.each([
    [Bag.CaveBag, 30],
    [Bag.JuteBag, 30],
    [Bag.ExplorerBackpack, 30],
    [Bag.GhormsStomachBag, 32],
    [Bag.ScarletShellBackpack, 35],
    [Bag.MorphasBubbleBag, 40],
    [Bag.OctarineBag, 40],
    [Bag.ScholarBag, 40]
  ])('bag %s gives %s slots', (bag, size) => {
    const result = pipe.transform(inventory, bag);
    expect(result).toHaveLength(size);
    expect(result[0]).toBe(inventory[0]);
  });
});
