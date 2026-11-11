import { CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { tap } from 'rxjs';

import { Card } from '~components/card/card';
import { Bag } from '~enums';
import { InventorySlot } from '~models';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import { InventoryView } from '~pipes/inventory-view';
import { CharacterStore, DragAndDrop, SelectedItem } from '~services';

@UntilDestroy()
@Component({
  selector: 'app-inventory',
  templateUrl: './inventory.html',
  styleUrls: ['./inventory.scss'],
  imports: [Card, NgTemplateOutlet, ItemIcon, CdkDropList, InventoryView]
})
export class Inventory implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  protected characterService = inject(CharacterStore);
  private selectedItemService = inject(SelectedItem);
  dragNDropService = inject(DragAndDrop);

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

    this.characterService.$bag
      .pipe(
        untilDestroyed(this),
        tap(() => this.cdr.markForCheck())
      )
      .subscribe(value => (this.bag = value));
    this.characterService.$character
      .pipe(
        untilDestroyed(this),
        tap(() => this.cdr.markForCheck())
      )
      .subscribe(value => {
        // End is exclusive, thats is why we '+ 1'
        this.inventoryToolbar = value.inventory.slice(0, 9 + 1);
        this.inventory = value.inventory.slice(9 + 1, 49 + 1);
      });

    this.dragNDropService.$indexToHide
      .pipe(
        untilDestroyed(this),
        tap(() => this.cdr.markForCheck())
      )
      .subscribe(indexToHide => (this.indexToHide = indexToHide));

    this.selectedItemService.$selectedItem
      .pipe(
        untilDestroyed(this),
        tap(() => this.cdr.markForCheck())
      )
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
