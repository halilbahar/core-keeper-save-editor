import { Service } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Service()
export class SelectedItemService {
  $selectedItem = new BehaviorSubject<number>(null);

  constructor() {}

  setSelectedItem(inventorySlotIndex: number) {
    this.$selectedItem.next(inventorySlotIndex);
  }
}
