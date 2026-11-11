import { CdkDropList } from '@angular/cdk/drag-drop';
import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';

import { CardComponent } from '~components/card/card.component';
import { InventorySlot } from '~models';
import { ItemComponent } from '~pages/items/components/item/item.component';
import { CharacterService, DragNDropService, SelectedItemService } from '~services';

@UntilDestroy()
@Component({
  selector: 'app-equipment',
  templateUrl: './equipment.component.html',
  styleUrls: ['./equipment.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardComponent, ItemComponent, CdkDropList]
})
export class EquipmentComponent implements OnInit {
  protected characterService = inject(CharacterService);
  private selectedItemService = inject(SelectedItemService);
  dragNDropService = inject(DragNDropService);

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
