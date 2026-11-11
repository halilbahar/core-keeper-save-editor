import { Service } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Service()
export class SelectedItem {
  $selectedItem = new BehaviorSubject<number>(null);

  constructor() {}

  setSelectedItem(inventorySlotIndex: number) {
    this.$selectedItem.next(inventorySlotIndex);
  }
}
