import { CdkDropList } from '@angular/cdk/drag-drop';
import { Component, computed, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { EquipmentPlaceholder } from '~enums';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import { CharacterStore, DragAndDrop, SelectedItem } from '~services';

@Component({
  selector: 'app-equipment',
  templateUrl: './equipment.html',
  styleUrls: ['./equipment.css'],
  imports: [Card, ItemIcon, CdkDropList]
})
export class Equipment {
  protected characterService = inject(CharacterStore);
  private selectedItemService = inject(SelectedItem);
  dragNDropService = inject(DragAndDrop);

  readonly petSlotIndex = 83;
  readonly petPlaceholder = EquipmentPlaceholder.Pet;
  readonly placeholder = [0, 1, 2, 3, 4, 4, 5, 6];

  readonly equipmentSlots = computed(() =>
    this.characterService.character().inventory.slice(51, 58 + 1)
  );
  readonly petSlot = computed(() => this.characterService.character().inventory[this.petSlotIndex]);
  readonly petSkin = computed(() => {
    this.characterService.character();
    return this.characterService.getPetSkin(this.petSlotIndex);
  });
  readonly indexToHide = this.dragNDropService.indexToHide;
  readonly indexToSelect = this.selectedItemService.selectedItem;

  /**
   * Event handler for the on click event on items. If the same inventory slot gets clicked again, deselect by sending a value of -1.
   * @param index of the inventory slot
   */
  onItemClick(index: number): void {
    const currentIndex = this.selectedItemService.$selectedItem.value;
    const newIndex = currentIndex === index ? -1 : index;
    this.selectedItemService.$selectedItem.next(newIndex);
  }
}
