import { CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';

import { CardComponent } from '~components/card/card.component';
import { Bag } from '~enums';
import { InventorySlot } from '~models';
import { ItemComponent } from '~pages/items/components/item/item.component';
import { InventoryPipe } from '~pipes/inventory.pipe';
import { CharacterService, DragNDropService, SelectedItemService } from '~services';

@UntilDestroy()
@Component({
  selector: 'app-inventory',
  templateUrl: './inventory.component.html',
  styleUrls: ['./inventory.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardComponent, NgTemplateOutlet, ItemComponent, CdkDropList, InventoryPipe]
})
export class InventoryComponent implements OnInit {
  protected characterService = inject(CharacterService);
  private selectedItemService = inject(SelectedItemService);
  dragNDropService = inject(DragNDropService);

  inventory: InventorySlot[];
  inventoryToolbar: InventorySlot[];
  bag: Bag;
  indexToHide: number = -1;
  indexToSelect: number = -1;

  ngOnInit(): void {
    document.addEventListener('keydown', (event: KeyboardEvent) => {
      const { key } = event;
      if (key === 'Backspace' || key === 'Delete') {
        this.removeSelectedItem();
      }
    });

    this.characterService.$bag.pipe(untilDestroyed(this)).subscribe(value => (this.bag = value));
    this.characterService.$character.pipe(untilDestroyed(this)).subscribe(value => {
      // End is exclusive, thats is why we '+ 1'
      this.inventoryToolbar = value.inventory.slice(0, 9 + 1);
      this.inventory = value.inventory.slice(9 + 1, 49 + 1);
    });

    this.dragNDropService.$indexToHide
      .pipe(untilDestroyed(this))
      .subscribe(indexToHide => (this.indexToHide = indexToHide));

    this.selectedItemService.$selectedItem
      .pipe(untilDestroyed(this))
      .subscribe(index => (this.indexToSelect = index));
  }

  /**
   * Event handler for the on click event on items. If the same invetory slot gets clicked again, deselect by sending a value of -1.
   * @param index of the inventory slot
   */
  onItemClick(index: number): void {
    const currentIndex = this.selectedItemService.$selectedItem.value;
    const newIndex = currentIndex === index ? -1 : index;
    this.selectedItemService.$selectedItem.next(newIndex);
  }

  /**
   * Removes the currently selected item from the inventor and clears the selection IF there is no focused input-element
   */
  removeSelectedItem(): void {
    // if there is any input-element that has focus we don't want to remove the item, since pressing Delete or Backspace would be intendet for editing the value of the input
    if (document.activeElement.tagName === 'INPUT') return;

    if (this.indexToSelect != null && this.indexToSelect !== -1) {
      this.characterService.removeItemFromInventory(this.indexToSelect);
      this.selectedItemService.setSelectedItem(-1);
    }
  }
}
