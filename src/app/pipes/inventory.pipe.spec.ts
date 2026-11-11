import { TestBed } from '@angular/core/testing';

import { Bag } from '~enums';
import { InventorySlot } from '~models';
import { CharacterService } from '~services';

import { InventoryPipe } from './inventory.pipe';

describe('InventoryPipe', () => {
  let pipe: InventoryPipe;
  const inventory = Array.from({ length: 100 }, (_, i) => ({ objectID: i })) as InventorySlot[];

  beforeEach(() => {
    localStorage.clear();
    pipe = new InventoryPipe(TestBed.inject(CharacterService));
  });

  it('shows 20 slots without a bag', () => {
    expect(pipe.transform(inventory, Bag.None)).toHaveLength(20);
  });

  it.each([
    [Bag.CavePouch, 25],
    [Bag.ExplorerBackpack, 30],
    [Bag.GhormsStomachBag, 32],
    [Bag.ScarletShellBackpack, 35],
    [Bag.MorphasBubbleBag, 40],
    [Bag.OctarineBag, 40]
  ])('bag %s gives %s slots', (bag, size) => {
    const result = pipe.transform(inventory, bag);
    expect(result).toHaveLength(size);
    expect(result[0]).toBe(inventory[0]);
  });
});
