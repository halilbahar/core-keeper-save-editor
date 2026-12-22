import {
  CdkDrag,
  CdkDragDrop,
  CdkDragEnter,
  CdkDragExit,
  CdkDropList
} from '@angular/cdk/drag-drop';
import { inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, Observable, finalize, map, of } from 'rxjs';

import { PouchOverflow } from '~components/dialog/pouch-overflow/pouch-overflow';
import { ItemCategories } from '~enums';
import { InventorySlot, ItemData } from '~models';
import {
  POUCH_SLOTS,
  PouchPlan,
  contentSlotAccepts,
  pouchNumber,
  pouchSlotOfContent
} from '~pouches';

import { CharacterStore } from './character-store';
import { Dialog } from './dialog';
import { ItemCatalog } from './item-catalog';

/** What an item dragged out of the browser carries. Cooked food adds the variation (its two ingredients). */
export type DraggedItem = ItemData & { variation?: number };

@Service()
export class DragAndDrop {
  private itemDataService = inject(ItemCatalog);
  private characterService = inject(CharacterStore);
  private dialog = inject(Dialog);

  private readonly regex = /inventory-(\d+)/;
  private readonly indexAllowedObjectTypes = {
    51: ItemCategories.Helm,
    52: ItemCategories.Necklace,
    53: ItemCategories.BreastArmor,
    54: ItemCategories.PantsArmor,
    55: ItemCategories.Ring,
    56: ItemCategories.Ring,
    57: ItemCategories.Offhand,
    58: ItemCategories.Bag,
    83: ItemCategories.Pet,
    ...Object.fromEntries(POUCH_SLOTS.map(slot => [slot, ItemCategories.Pouch]))
  };

  $indexToHide: BehaviorSubject<number> = new BehaviorSubject(-1);
  readonly indexToHide = toSignal(this.$indexToHide, { requireSync: true });

  /**
   * Event handler for the drop event on all item-slots.
   * When the item is droped from the item-browser, a new copy is made.
   * When the item is dropped from another item-slot, the data gets swapped.
   * This mean when the old item-slot is not empty, the 2 items will swap places.
   * Taking a pouch out of its slot (or swapping in another one) moves the contents that no longer fit into free
   * main inventory slots; when there is no room for all of them the user has to confirm the loss first.
   * @param event CdkDragDrop Event
   */
  onDrop(event: CdkDragDrop<InventorySlot, InventorySlot, DraggedItem>): void {
    if (this.confirming) {
      return;
    }
    const isNew = !event.previousContainer.id.startsWith('inventory');
    if (isNew && !this.canAdd(event.item.data.objectID)) {
      return;
    }
    const plan = this.planPouches(event);
    if (plan.deleted.length === 0) {
      this.drop(event, plan);
      return;
    }
    // Drop now (the contents of the displaced pouch stay visible), then ask; cancel puts everything back
    const before = this.characterService.snapshot();
    this.drop(event, { moves: [], deleted: [] });
    this.confirmPouchPlan(plan).subscribe(confirmed => {
      if (confirmed) {
        this.characterService.applyPouchPlan(plan);
        this.characterService.store();
        this.characterService.notifyChanged();
      } else {
        this.characterService.restore(before);
      }
    });
  }

  /** True while the overflow dialog is open: nothing else may change the inventory meanwhile. */
  confirming = false;

  /** Asks before items are lost: emits true right away when the plan deletes nothing. */
  confirmPouchPlan(plan: PouchPlan): Observable<boolean> {
    if (plan.deleted.length === 0) {
      return of(true);
    }
    this.confirming = true;
    return this.dialog
      .open(PouchOverflow, { moved: plan.moves.length, deleted: plan.deleted.length })
      .afterClosed()
      .pipe(
        map(Boolean),
        finalize(() => (this.confirming = false))
      );
  }

  /** What dropping does to pouch contents, judged before anything is changed. */
  private planPouches(event: CdkDragDrop<InventorySlot, InventorySlot, DraggedItem>): PouchPlan {
    const fromSlot = event.previousContainer.id.startsWith('inventory');
    const target = +event.container.id.match(this.regex)[1];
    if (this.swapsPouches(event)) {
      return { moves: [], deleted: [] }; // the contents travel with their pouch
    }
    const edits = [
      {
        slot: target,
        objectID: fromSlot ? event.previousContainer.data.objectID : event.item.data.objectID
      }
    ];
    if (fromSlot) {
      edits.push({
        slot: +event.previousContainer.id.match(this.regex)[1],
        objectID: event.container.data.objectID
      });
    }
    return this.characterService.planPouchChanges(edits);
  }

  private swapsPouches(event: CdkDragDrop<InventorySlot, InventorySlot, DraggedItem>): boolean {
    return (
      event.previousContainer.id.startsWith('inventory') &&
      pouchNumber(+event.previousContainer.id.match(this.regex)[1]) >= 0 &&
      pouchNumber(+event.container.id.match(this.regex)[1]) >= 0
    );
  }

  private drop(
    event: CdkDragDrop<InventorySlot, InventorySlot, DraggedItem>,
    plan: PouchPlan
  ): void {
    let objectID: number;
    let amount: number;
    let variation: number;
    let variationUpdateCount: number;

    if (event.previousContainer.id.startsWith('inventory')) {
      // If the item came from the inventory, get the data from the data of the container and reset or swap the items
      objectID = event.previousContainer.data.objectID;
      amount = event.previousContainer.data.amount;
      variation = event.previousContainer.data.variation;
      variationUpdateCount = event.previousContainer.data.variationUpdateCount;

      // swap the items. If the dropped slot is empty, the old slot will be empty. If the dropped has an item, the old slot will be that item
      const oldObjectID = event.container.data.objectID;
      const oldAmount = event.container.data.amount;
      const oldVariation = event.container.data.variation;
      const oldVariationUpdateCount = event.container.data.variationUpdateCount;

      event.previousContainer.data.objectID = oldObjectID;
      event.previousContainer.data.amount = oldAmount;
      event.previousContainer.data.variation = oldVariation;
      event.previousContainer.data.variationUpdateCount = oldVariationUpdateCount;
    } else {
      // If the item came from the item-browser, get the data from the item as ItemData
      objectID = event.item.data.objectID;
      amount = event.item.data.initialAmount;
      variation = event.item.data.variation ?? 0;
      variationUpdateCount = 0;
    }

    event.container.data.objectID = objectID;
    event.container.data.amount = amount;
    event.container.data.variation = variation;
    event.container.data.variationUpdateCount = variationUpdateCount;

    // The aux data (pet name, skin, talents...) belongs to the slot, so it moves with the item. Items from the browser start fresh.
    const targetSlot = +event.container.id.match(this.regex)[1];
    if (event.previousContainer.id.startsWith('inventory')) {
      this.characterService.swapInventoryAux(
        +event.previousContainer.id.match(this.regex)[1],
        targetSlot
      );
    } else {
      this.characterService.resetInventoryAux(targetSlot);
    }

    // If the item is dropped the exit event never gets called, thus the index is still set. Reset it
    this.$indexToHide.next(-1);

    // If the one of the item slots are the 58th one (bag) update the bag subject so we can adjust the inventory size
    if (event.container.id === 'inventory-58') {
      this.characterService.$bag.next(event.container.data.objectID);
    } else if (event.previousContainer.id === 'inventory-58') {
      this.characterService.$bag.next(event.previousContainer.data.objectID);
    }

    // Two pouches swapped: their contents go with them. Otherwise sort out what was in a pouch that left its slot
    if (this.swapsPouches(event)) {
      this.characterService.swapPouchContents(
        +event.previousContainer.id.match(this.regex)[1],
        targetSlot
      );
    }
    this.characterService.applyPouchPlan(plan);

    // Update the local storage
    this.characterService.store();
    this.characterService.notifyChanged();
  }

  /**
   * Event handler for the enter drop event on all item item-slots.
   * If the item enters find out the index and assign it to the indexToHide variable,
   * so it can be hidden in app-item
   * @param event CdkDragEnter Event
   */
  onEnter(event: CdkDragEnter<unknown>): void {
    const id = event.container.id;
    const regex = /inventory-(\d+)/;
    const match = id.match(regex);
    this.$indexToHide.next(+match[1]);
  }

  /**
   * Event handler for the exit drop event on all item item-slots.
   * Unset the indexToHide variable so all items are shown.
   * @param event CdkDragEnter Event
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- templates pass $event
  onExit(_event: CdkDragExit<unknown>) {
    this.$indexToHide.next(-1);
  }

  /**
   * Predicate whether the item can be dropped into the equipment item slots and the pouch slots.
   * This way only the correct items can be dropped.
   * For example: Only rings can be dropped into the ring item slots.
   */
  equipmentEnterPredicate(): (drag: CdkDrag, drop: CdkDropList) => boolean {
    return (drag: CdkDrag<{ objectID: number }>, drop: CdkDropList<InventorySlot>) => {
      const index = parseInt(drop.id.match(this.regex)[1]);
      // If it is a item we can't display, it is not allowed to go in
      if (this.itemDataService.getData(drag.data.objectID) == null) {
        return false;
      }
      return this.canPlace(index, drag.data.objectID, this.sourceIndex(drag));
    };
  }

  /**
   * Predicate whether the item can be dropped into the inventory item slots.
   * Without this function you could drop your helm into one slot and the service would switch thoes items.
   * For example: You have a bronze helm equipped but want to drop it into your inventory.
   * If you drop it to the slot with the ancient coins, they both will swap
   */
  InventoryEnterPredicate(): (drag: CdkDrag, drop: CdkDropList) => boolean {
    return (drag: CdkDrag<{ objectID: number }>, drop: CdkDropList<InventorySlot>) => {
      const index = parseInt(drop.id.match(this.regex)[1]);
      const source = this.sourceIndex(drag);
      // Unchanged behaviour: items from the browser only go into empty inventory slots
      if (source == null && drop.data.objectID !== 0) {
        return false;
      }
      return this.canPlace(index, drag.data.objectID, source);
    };
  }

  /**
   * Predicate for the content slots of the pouches: only items the equipped pouch accepts, and the item that would
   * swap back into the source slot has to be accepted there too (pouch to pouch keeps both filters).
   */
  pouchContentEnterPredicate(): (drag: CdkDrag, drop: CdkDropList) => boolean {
    return (drag: CdkDrag<{ objectID: number }>, drop: CdkDropList<InventorySlot>) => {
      const index = parseInt(drop.id.match(this.regex)[1]);
      if (this.itemDataService.getData(drag.data.objectID) == null) {
        return false;
      }
      return this.canPlace(index, drag.data.objectID, this.sourceIndex(drag));
    };
  }

  /** Inventory slot a drag started in, null when it comes from the item browser. */
  private sourceIndex(drag: CdkDrag): number | null {
    const match = drag.dropContainer?.id?.match(this.regex);
    return match ? +match[1] : null;
  }

  /**
   * Whether `objectID` may be put into slot `target`. `source` is the slot being dragged from: its item swaps into
   * the source slot, so that one has to accept the displaced item too.
   */
  canPlace(target: number, objectID: number, source: number | null = null): boolean {
    const inventory = this.characterService.$character.value.inventory;
    if (!this.slotAccepts(target, objectID)) {
      return false;
    }
    if (source == null && !this.canAdd(objectID)) {
      return false;
    }
    if (source != null && source !== target) {
      const displaced = inventory[target]?.objectID ?? 0;
      if (!this.slotAccepts(source, displaced)) {
        return false;
      }
    }
    return true;
  }

  /** Whether a new copy of an item can be made. Hatched pets need data the editor can not write for current saves. */
  canAdd(objectID: number): boolean {
    return (
      this.itemDataService.getData(objectID)?.objectType !== ItemCategories.Pet ||
      this.characterService.canCreatePets()
    );
  }

  /** The slot's own rule: equipment slots take their category, pouch content slots follow the pouch's filter. */
  private slotAccepts(slot: number, objectID: number): boolean {
    if (objectID === 0) {
      return true;
    }
    const required = this.indexAllowedObjectTypes[slot];
    if (required != null) {
      return this.itemDataService.getData(objectID)?.objectType === required;
    }
    if (pouchSlotOfContent(slot) != null) {
      return contentSlotAccepts(this.characterService.$character.value.inventory, slot, objectID);
    }
    return true;
  }
}
