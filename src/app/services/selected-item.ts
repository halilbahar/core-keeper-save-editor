import { Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject } from 'rxjs';

@Service()
export class SelectedItem {
  $selectedItem = new BehaviorSubject<number>(null);
  readonly selectedItem = toSignal(this.$selectedItem, { requireSync: true });

  constructor() {}

  setSelectedItem(inventorySlotIndex: number) {
    this.$selectedItem.next(inventorySlotIndex);
  }
}
