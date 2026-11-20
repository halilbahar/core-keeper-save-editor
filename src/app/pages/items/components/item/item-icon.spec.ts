import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ItemCatalog } from '~services';

import { ItemIcon, ItemOptions } from './item-icon';

describe('ItemIcon', () => {
  let fixture: ComponentFixture<ItemIcon>;
  let component: ItemIcon;
  let items: ItemCatalog;

  const setOptions = (options: ItemOptions) => fixture.componentRef.setInput('options', options);

  beforeEach(() => {
    fixture = TestBed.createComponent(ItemIcon);
    component = fixture.componentInstance;
    items = TestBed.inject(ItemCatalog);
  });

  const durable = () => Object.values(items.items).find(i => i.initialAmount > 1);

  it('treats objectID 0 as an empty slot, not an invalid item', () => {
    setOptions({ objectID: 0 });
    expect(component.itemData()).toBeNull();
    expect(component.isItemInvalid()).toBe(false);
  });

  it('flags unknown objectIDs as invalid', () => {
    setOptions({ objectID: -123 });
    expect(component.isItemInvalid()).toBe(true);
  });

  it('computes durability progress without reinforcement', () => {
    const item = durable();
    setOptions({ objectID: item.objectID, amount: item.initialAmount / 2 });
    expect(component.durabilityProgress()).toBeCloseTo(50);
    expect(component.reinforcementProgress()).toBeNull();
    expect(component.isReinforced()).toBe(false);
    expect(component.durabilityBarColor()).toMatch(/^rgb\(/);
  });

  it('shows reinforcement above 100% and caps it at 100', () => {
    const item = durable();
    setOptions({ objectID: item.objectID, amount: item.initialAmount * 1.25 });
    expect(component.durabilityProgress()).toBe(100);
    expect(component.reinforcementProgress()).toBeCloseTo(25);
    expect(component.isReinforced()).toBe(true);

    setOptions({ objectID: item.objectID, amount: item.initialAmount * 3 });
    expect(component.reinforcementProgress()).toBe(100);
  });

  it('shows no durability for stackable items (initialAmount 1) or no amount', () => {
    const stack = Object.values(items.items).find(i => i.initialAmount <= 1);
    setOptions({ objectID: stack.objectID, amount: 50 });
    expect(component.durabilityProgress()).toBeNull();
    const item = durable();
    setOptions({ objectID: item.objectID });
    expect(component.durabilityProgress()).toBeNull();
  });

  it('builds the skin url only when a skin is given', () => {
    setOptions({ objectID: 1222, skin: 3 });
    expect(component.skinUrl()).toBe('assets/pets/skins/1222_3.png');
    setOptions({ objectID: 1222, skin: 0 });
    expect(component.skinUrl()).toBe('assets/pets/skins/1222_0.png');
    setOptions({ objectID: 1222 });
    expect(component.skinUrl()).toBeNull();
  });

  it('chooses the border by rarity, selection and placeholder', () => {
    const rare = Object.values(items.items).find(i => i.rarity === 2);
    const poor = Object.values(items.items).find(i => i.rarity === -1);
    setOptions({ objectID: rare.objectID });
    expect(component.style()).toContain('border/item/2.png');
    expect(component.style()).toContain('#3d260d');
    if (poor) {
      setOptions({ objectID: poor.objectID });
      expect(component.style()).toContain('border/item/0.png');
    }
    setOptions({ objectID: rare.objectID, isSelected: true });
    expect(component.style()).toContain('border/item/-1.png');
    setOptions({ objectID: 0, placeholder: 2 });
    expect(component.style()).toContain('transparent');
    expect(component.style()).toContain('border/item/0.png');
  });

  it('exposes the option values through getters', () => {
    setOptions({ objectID: 5, amount: 9, scale: 2, placeholder: 3 });
    expect([
      component.objectID(),
      component.amount(),
      component.scale(),
      component.placeholder()
    ]).toEqual([5, 9, 2, 3]);
  });

  it('shows the pouch silhouette on the tag colour only while the slot is empty', () => {
    setOptions({ objectID: 0, hint: 22, background: '#23293a' });
    expect(component.hint()).toBe(22);
    expect(component.style()).toContain('--background: #23293a');

    setOptions({ objectID: 0 });
    expect(component.hint()).toBeNull();
    expect(component.style()).toContain('--background: #3d260d');

    // placeholders (equipment) keep priority: transparent background
    setOptions({ objectID: 0, placeholder: 7, hint: 22, background: '#23293a' });
    expect(component.style()).toContain('--background: transparent');
  });
});
