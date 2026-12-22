import { CdkDropList } from '@angular/cdk/drag-drop';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, Subject } from 'rxjs';

import { Card } from '~components/card/card';
import { CookFood } from '~components/dialog/cook-food/cook-food';
import { ItemCategoryData } from '~data';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import { POUCH_CONTENT_CAPACITY, POUCH_SLOTS } from '~pouches';
import { CharacterStore, Dialog, DragAndDrop, isCookedFoodId, ItemCatalog } from '~services';

@Component({
  selector: 'app-item-browser',
  templateUrl: './item-browser.html',
  styleUrls: ['./item-browser.css'],
  imports: [Card, FormsModule, ItemIcon, CdkDropList]
})
export class ItemBrowser {
  private itemDataService = inject(ItemCatalog);
  private dialog = inject(Dialog);
  private dragAndDrop = inject(DragAndDrop);
  private characterStore = inject(CharacterStore);

  private $modelChanged: Subject<string> = new Subject();

  categories = ItemCategoryData;

  readonly filterTerm = signal('');
  readonly selectedCategory = signal(-1);

  /** False when the current save can not get new hatched pets, which are shown but not draggable then. */
  readonly canAddPets = computed(() => {
    this.characterStore.character();
    return this.characterStore.canCreatePets();
  });

  /** All items once, each with whether the current category and name / objectID filter hides it. */
  readonly itemData = computed(() => {
    const term = this.filterTerm();
    const category = this.selectedCategory();
    const canAddPets = this.canAddPets();
    const isANumber = !isNaN(Number(term));
    return (
      Object.values(this.itemDataService.items)
        // Cooked food is only made through the cook dialog
        .filter(itemData => !isCookedFoodId(itemData.objectID))
        .map(itemData => {
          // If the item is not from the selected category, hide it (-1 for excluding this mechanism)
          const inCategory = category === -1 || category === itemData.objectType;
          const matches =
            itemData.name.toLowerCase().includes(term.toLowerCase()) ||
            (isANumber && itemData.objectID === Number(term));
          const canAdd = canAddPets || this.dragAndDrop.canAdd(itemData.objectID);
          return { itemData, hide: !inCategory || !matches, canAdd };
        })
    );
  });

  /** Drop targets: inventory (0-49), equipment (51-58) and the pouch slots with their contents. */
  readonly inventory_ids = [
    ...Array.from({ length: 50 }, (_, i) => `inventory-${i}`),
    ...Array.from({ length: 8 }, (_, i) => `inventory-${i + 51}`),
    ...POUCH_SLOTS.flatMap(slot =>
      Array.from({ length: POUCH_CONTENT_CAPACITY + 1 }, (_, i) => `inventory-${slot + i}`)
    )
  ];

  constructor() {
    // The filter only changes after the last keystroke + 150ms
    this.$modelChanged
      .pipe(debounceTime(150), takeUntilDestroyed())
      .subscribe(data => this.filterTerm.set(data));
  }

  /** Opens the dialog that cooks a dish from two ingredients. */
  openCookFood(): void {
    this.dialog.open(CookFood);
  }

  /**
   * Event handler for the input field.
   * @param event InputEvent
   */
  onFilterInput(event) {
    this.$modelChanged.next(event.target.value);
  }

  /**
   * Event handler for the select field.
   * @param category id
   */
  onCategorySelect(category: number) {
    this.selectedCategory.set(+category);
  }
}
