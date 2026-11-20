import { CdkDropList } from '@angular/cdk/drag-drop';
import { Component, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { EquipmentPlaceholder } from '~enums';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import { POUCH_SLOTS } from '~pouches';
import { CharacterStore, DragAndDrop, SelectedItem } from '~services';

/**
 * The four pouch slots as a column of fixed size. What is inside an equipped pouch is shown under the inventory,
 * so equipping a pouch never changes the size of this card.
 */
@Component({
  selector: 'app-pouches',
  templateUrl: './pouches.html',
  imports: [Card, ItemIcon, CdkDropList]
})
export class Pouches {
  private characterService = inject(CharacterStore);
  private selectedItemService = inject(SelectedItem);
  private dragNDropService = inject(DragAndDrop);

  readonly slots = POUCH_SLOTS;
  readonly placeholder = EquipmentPlaceholder.Pouch;
  readonly pouchPredicate = this.dragNDropService.equipmentEnterPredicate();
  readonly onDrop = (event: Parameters<DragAndDrop['onDrop']>[0]) =>
    this.dragNDropService.onDrop(event);
  readonly onEnter = (event: Parameters<DragAndDrop['onEnter']>[0]) =>
    this.dragNDropService.onEnter(event);
  readonly onExit = (event: Parameters<DragAndDrop['onExit']>[0]) =>
    this.dragNDropService.onExit(event);
  readonly indexToHide = this.dragNDropService.indexToHide;
  readonly indexToSelect = this.selectedItemService.selectedItem;

  /** Inventory slot data, read from the current character. */
  slot(index: number) {
    return this.characterService.character().inventory[index];
  }

  /** If the same inventory slot gets clicked again, deselect by sending a value of -1. */
  onItemClick(index: number): void {
    const currentIndex = this.selectedItemService.$selectedItem.value;
    this.selectedItemService.$selectedItem.next(currentIndex === index ? -1 : index);
  }
}
