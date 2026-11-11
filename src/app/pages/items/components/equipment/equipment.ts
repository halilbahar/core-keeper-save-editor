import { CdkDropList } from '@angular/cdk/drag-drop';
import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';

import { Card } from '~components/card/card';
import { InventorySlot } from '~models';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import { CharacterStore, DragAndDrop, SelectedItem } from '~services';

@UntilDestroy()
@Component({
  selector: 'app-equipment',
  templateUrl: './equipment.html',
  styleUrls: ['./equipment.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [Card, ItemIcon, CdkDropList]
})
export class Equipment implements OnInit {
  protected characterService = inject(CharacterStore);
  private selectedItemService = inject(SelectedItem);
  dragNDropService = inject(DragAndDrop);

  equipmentSlots: InventorySlot[];
  petSlot: InventorySlot;
  readonly petSlotIndex = 83;
  indexToHide: number = -1;
  indexToSelect: number = -1;
  placeholder = [0, 1, 2, 3, 4, 4, 5, 6];

  ngOnInit(): void {
    this.characterService.$character.pipe(untilDestroyed(this)).subscribe(character => {
      this.equipmentSlots = character.inventory.slice(51, 58 + 1);
      this.petSlot = character.inventory[this.petSlotIndex];
    });

    this.dragNDropService.$indexToHide
      .pipe(untilDestroyed(this))
      .subscribe(indexToHide => (this.indexToHide = indexToHide));

    this.selectedItemService.$selectedItem
      .pipe(untilDestroyed(this))
      .subscribe(index => (this.indexToSelect = index));
  }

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
