import { Component, computed, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { ItemRarity } from '~enums';
import { ItemIcon } from '~pages/items/components/item/item-icon';
import { MAX_STACK } from '~save';
import { CharacterStore, ItemCatalog, ItemSets, SelectedItem } from '~services';

@Component({
  selector: 'app-item-detail',
  templateUrl: './item-detail-panel.html',
  styleUrls: ['./item-detail-panel.css'],
  imports: [Card, ItemIcon]
})
export class ItemDetailPanel {
  protected characterService = inject(CharacterStore);
  private itemDataService = inject(ItemCatalog);
  private selectedItemService = inject(SelectedItem);
  private itemSetService = inject(ItemSets);

  /** The selected item. Null for no selection (-1), empty slots and items missing in the item data. */
  private readonly selection = computed(() => {
    const index = this.selectedItemService.selectedItem();
    // Also re-evaluates when the character was changed in place
    const inventory = this.characterService.character().inventory;
    if (index == null || index === -1) {
      return null;
    }
    const inventorySlot = inventory[index];
    if (inventorySlot.objectID === 0) {
      return null;
    }
    const itemDetail = this.itemDataService.getItemDetail(inventorySlot.objectID);
    if (itemDetail == null) {
      return null;
    }
    return {
      itemDetail,
      inventorySlot,
      index,
      setBonusDetail: this.itemSetService.getSetBonusDetail(inventorySlot.objectID),
      rarityLabel: ItemRarity[itemDetail.rarity],
      isReinforced: !itemDetail.isStackable && inventorySlot.amount > itemDetail.initialAmount,
      skin: this.characterService.getPetSkin(index)
    };
  });

  readonly maxStack = MAX_STACK;
  readonly description = computed(() => {
    const itemDetail = this.itemDetail();
    return itemDetail ? this.itemDataService.description(itemDetail.objectId) : '';
  });
  readonly itemDetail = computed(() => this.selection()?.itemDetail ?? null);
  readonly inventorySlot = computed(() => this.selection()?.inventorySlot ?? null);
  readonly setBonusDetail = computed(() => this.selection()?.setBonusDetail);
  readonly itemIndex = computed(() => this.selection()?.index ?? null);
  readonly rarityLabel = computed(() => this.selection()?.rarityLabel ?? null);
  readonly isReinforced = computed(() => this.selection()?.isReinforced ?? false);
  readonly skin = computed(() => this.selection()?.skin);

  /**
   * Whenever the user is done editing the input field, this function will be called.
   * It Will check if the value is between 0 and item-max-durability or the game's stack limit when it is a stackable item.
   * When the value of the input field is valid, we change the inventoryslot
   * @param event
   */
  onAmountChange(event: Event): void {
    const traget = event.target as HTMLInputElement;
    const amount = parseInt(traget.value);

    const { isStackable, initialAmount } = this.itemDetail();
    // Never force down what the save already has
    const maxAmount = Math.max(
      isStackable ? MAX_STACK : initialAmount * 2,
      this.inventorySlot().amount
    );

    if (Number.isNaN(amount) || amount <= 0 || amount > maxAmount) {
      // We can't cancel this event. So have to reset the value manually
      traget.value = '' + this.inventorySlot().amount;
    } else {
      this.inventorySlot().amount = amount;
      this.characterService.store();
      this.characterService.notifyChanged();
    }
  }

  /**
   * Removes the currently selected item from the inventor and clears the selection after
   */
  onDeleteButtonClick(): void {
    this.characterService.removeItemFromInventory(this.itemIndex());
    this.selectedItemService.setSelectedItem(-1);
  }
}
