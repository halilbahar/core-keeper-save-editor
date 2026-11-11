import { CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import { InventoryView } from '~pipes/inventory-view';
import { CharacterStore, DragAndDrop, SelectedItem } from '~services';

@Component({
  selector: 'app-inventory',
  templateUrl: './inventory.html',
  styleUrls: ['./inventory.scss'],
  host: { '(document:keydown)': 'onKeydown($event)' },
  imports: [Card, NgTemplateOutlet, ItemIcon, CdkDropList, InventoryView]
})
export class Inventory {
  protected characterService = inject(CharacterStore);
  private selectedItemService = inject(SelectedItem);
  dragNDropService = inject(DragAndDrop);

  readonly bag = this.characterService.bag;
  readonly indexToHide = this.dragNDropService.indexToHide;
  readonly indexToSelect = this.selectedItemService.selectedItem;

  // End is exclusive, thats is why we '+ 1'
  readonly inventoryToolbar = computed(() =>
    this.characterService.character().inventory.slice(0, 9 + 1)
  );
  readonly inventory = computed(() =>
    this.characterService.character().inventory.slice(9 + 1, 49 + 1)
  );
  /** Pet skins by slot, so the pet previews follow changes made on the Pets page. */
  readonly skins = computed(() => {
    this.characterService.character();
    return Array.from({ length: 50 }, (_, slot) => this.characterService.getPetSkin(slot));
  });

  onKeydown({ key }: KeyboardEvent): void {
    if (key === 'Backspace' || key === 'Delete') {
      this.removeSelectedItem();
    }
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

    const selected = this.indexToSelect();
    if (selected != null && selected !== -1) {
      this.characterService.removeItemFromInventory(selected);
      this.selectedItemService.setSelectedItem(-1);
    }
  }
}
