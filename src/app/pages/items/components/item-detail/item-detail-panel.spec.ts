import { TestBed } from '@angular/core/testing';

import { CharacterStore, ItemCatalog, SelectedItem } from '~services';

import { ItemDetailPanel } from './item-detail-panel';

describe('ItemDetailPanel', () => {
  let component: ItemDetailPanel;
  let character: CharacterStore;
  let selected: SelectedItem;
  let items: ItemCatalog;

  const durable = () => Object.values(items.items).find(i => !i.isStackable && i.initialAmount > 1);
  const stackable = () => Object.values(items.items).find(i => i.isStackable);
  const amountEvent = (value: string) => ({ target: { value } }) as unknown as Event;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [ItemDetailPanel] });
    component = TestBed.inject(ItemDetailPanel);
    character = TestBed.inject(CharacterStore);
    selected = TestBed.inject(SelectedItem);
    items = TestBed.inject(ItemCatalog);
  });

  const place = (slot: number, objectID: number, amount: number) => {
    character.$character.value.inventory[slot] = {
      objectID,
      amount,
      variation: 0,
      variationUpdateCount: 0
    };
  };

  it('ignores the initial null selection', () => {
    expect(component.itemDetail()).toBeNull();
  });

  it('loads the details of the selected slot', () => {
    const item = durable();
    place(2, item.objectID, item.initialAmount);
    selected.setSelectedItem(2);
    expect(component.itemDetail().objectId).toBe(item.objectID);
    expect(component.itemIndex()).toBe(2);
    expect(component.inventorySlot()).toBe(character.$character.value.inventory[2]);
    expect(component.isReinforced()).toBe(false);
  });

  it('marks items above their initial amount as reinforced', () => {
    const item = durable();
    place(2, item.objectID, item.initialAmount + 1);
    selected.setSelectedItem(2);
    expect(component.isReinforced()).toBe(true);
  });

  it('resets on -1 and on empty slots', () => {
    const item = durable();
    place(2, item.objectID, item.initialAmount);
    selected.setSelectedItem(2);
    selected.setSelectedItem(-1);
    expect(component.itemDetail()).toBeNull();
    expect(component.itemIndex()).toBeNull();

    selected.setSelectedItem(2);
    selected.setSelectedItem(0); // empty slot
    expect(component.itemDetail()).toBeNull();
  });

  describe('onAmountChange', () => {
    it('writes a valid durability to the slot', () => {
      const item = durable();
      place(2, item.objectID, item.initialAmount);
      selected.setSelectedItem(2);
      component.onAmountChange(amountEvent('1'));
      expect(character.$character.value.inventory[2].amount).toBe(1);
      expect(component.isReinforced()).toBe(false);
    });

    it('allows reinforcement up to twice the initial amount only', () => {
      const item = durable();
      place(2, item.objectID, item.initialAmount);
      selected.setSelectedItem(2);
      component.onAmountChange(amountEvent(String(item.initialAmount * 2)));
      expect(character.$character.value.inventory[2].amount).toBe(item.initialAmount * 2);
      expect(component.isReinforced()).toBe(true);

      const event = { target: { value: String(item.initialAmount * 2 + 1) } };
      component.onAmountChange(event as unknown as Event);
      expect(character.$character.value.inventory[2].amount).toBe(item.initialAmount * 2);
      expect(event.target.value).toBe(String(item.initialAmount * 2));
    });

    it('rejects zero, negative and non numeric values and restores the input', () => {
      const item = stackable();
      place(2, item.objectID, 10);
      selected.setSelectedItem(2);
      for (const bad of ['0', '-4', 'abc', '']) {
        const event = { target: { value: bad } };
        component.onAmountChange(event as unknown as Event);
        expect(character.$character.value.inventory[2].amount).toBe(10);
        expect(event.target.value).toBe('10');
      }
    });

    it('allows stackable items up to the 9999 of the game only, and stores them', () => {
      const item = stackable();
      place(2, item.objectID, 10);
      selected.setSelectedItem(2);
      component.onAmountChange(amountEvent('9999'));
      expect(character.$character.value.inventory[2].amount).toBe(9999);
      const stored = JSON.parse(localStorage.getItem('core-keeper-save-editor.character'));
      expect(stored.inventory[2].amount).toBe(9999);
      component.onAmountChange(amountEvent('10000'));
      expect(character.$character.value.inventory[2].amount).toBe(9999);
    });

    it('accepts the size of a stack that is already larger', () => {
      const item = stackable();
      place(2, item.objectID, 12000);
      selected.setSelectedItem(2);
      component.onAmountChange(amountEvent('12000'));
      expect(character.$character.value.inventory[2].amount).toBe(12000);
      component.onAmountChange(amountEvent('12001'));
      expect(character.$character.value.inventory[2].amount).toBe(12000);
    });
  });

  it('deletes the selected item and clears the selection', () => {
    const item = stackable();
    place(2, item.objectID, 10);
    selected.setSelectedItem(2);
    component.onDeleteButtonClick();
    expect(character.$character.value.inventory[2].objectID).toBe(0);
    expect(selected.$selectedItem.value).toBe(-1);
    expect(component.itemDetail()).toBeNull();
  });
});
