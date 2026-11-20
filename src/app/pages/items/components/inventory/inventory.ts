import { CdkDropList } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import { InventoryView } from '~pipes/inventory-view';
import { POUCH_SLOTS, contentSlots, pouchHint } from '~pouches';
import { CharacterStore, DragAndDrop, SelectedItem } from '~services';

@Component({
  selector: 'app-inventory',
  templateUrl: './inventory.html',
  styleUrls: ['./inventory.css'],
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
  readonly contentPredicate = this.dragNDropService.pouchContentEnterPredicate();
  /** One row per equipped pouch, as many cells as the pouch has; an empty pouch slot has no row. */
  readonly pouchRows = computed(() => {
    const inventory = this.characterService.character().inventory;
    return POUCH_SLOTS.map((slot, i) => ({
      slot,
      number: i + 1,
      contents: contentSlots(inventory, slot),
      hint: pouchHint(inventory[slot].objectID)
    })).filter(row => row.contents.length > 0);
  });
  /** Pet skins by slot, so the pet previews follow changes made on the Pets page. */
  readonly skins = computed(() => {
    this.characterService.character();
    return Array.from({ length: 50 }, (_, slot) => this.characterService.getPetSkin(slot));
  });

  inventorySlot(index: number) {
    return this.characterService.character().inventory[index];
  }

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
    // The overflow dialog is open (the keyboard still reaches the page): don't start a second one
    if (this.dragNDropService.confirming) return;

    const selected = this.indexToSelect();
    if (selected != null && selected !== -1) {
      // A removed pouch moves its contents out; ask first when some of them would be lost
      const plan = this.characterService.planPouchChanges([{ slot: selected, objectID: 0 }]);
      this.dragNDropService.confirmPouchPlan(plan).subscribe(confirmed => {
        if (confirmed) {
          this.characterService.removeItemFromInventory(selected, plan);
          this.selectedItemService.setSelectedItem(-1);
        }
      });
    }
  }
}
