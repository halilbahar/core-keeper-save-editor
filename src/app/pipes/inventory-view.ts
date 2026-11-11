import { Pipe, PipeTransform, inject } from '@angular/core';

import { Bag } from '~enums';
import { InventorySlot } from '~models';
import { CharacterStore } from '~services';

@Pipe({ name: 'inventory' })
export class InventoryView implements PipeTransform {
  private characterService = inject(CharacterStore);

  transform(inventory: InventorySlot[], bag: Bag): InventorySlot[] {
    // Get the bagSize and show the inventory based on the bag size.
    const bagSize = this.characterService.getBagSize(bag);
    // The inventory variable does not include the toolbar (the first 10 items)
    // So we need to take the base size (30) and extract the toolbar
    // After that we add the bagSize and have our inventory size
    return inventory.slice(0, 30 - 10 + bagSize);
  }
}
