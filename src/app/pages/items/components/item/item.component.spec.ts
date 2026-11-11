import { TestBed } from '@angular/core/testing';

import { ItemDataService } from '~services';

import { ItemComponent } from './item.component';

describe('ItemComponent', () => {
  let component: ItemComponent;
  let items: ItemDataService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [ItemComponent] });
    component = TestBed.inject(ItemComponent);
    items = TestBed.inject(ItemDataService);
  });

  const durable = () => Object.values(items.items).find(i => i.initialAmount > 1);

  it('treats objectID 0 as an empty slot, not an invalid item', () => {
    component.options = { objectID: 0 };
    expect(component.itemData).toBeNull();
    expect(component.isItemInvalid).toBe(false);
  });

  it('flags unknown objectIDs as invalid', () => {
    component.options = { objectID: -123 };
    expect(component.isItemInvalid).toBe(true);
  });

  it('computes durability progress without reinforcement', () => {
    const item = durable();
    component.options = { objectID: item.objectID, amount: item.initialAmount / 2 };
    expect(component.durabilityProgress).toBeCloseTo(50);
    expect(component.reinforcementProgress).toBeNull();
    expect(component.isReinforced).toBe(false);
    expect(component.durabilityBarColor).toMatch(/^rgb\(/);
  });

  it('shows reinforcement above 100% and caps it at 100', () => {
    const item = durable();
    component.options = { objectID: item.objectID, amount: item.initialAmount * 1.25 };
    expect(component.durabilityProgress).toBe(100);
    expect(component.reinforcementProgress).toBeCloseTo(25);
    expect(component.isReinforced).toBe(true);

    component.options = { objectID: item.objectID, amount: item.initialAmount * 3 };
    expect(component.reinforcementProgress).toBe(100);
  });

  it('shows no durability for stackable items (initialAmount 1) or no amount', () => {
    const stack = Object.values(items.items).find(i => i.initialAmount <= 1);
    component.options = { objectID: stack.objectID, amount: 50 };
    expect(component.durabilityProgress).toBeNull();
    const item = durable();
    component.options = { objectID: item.objectID };
    expect(component.durabilityProgress).toBeNull();
  });

  it('builds the skin url only when a skin is given', () => {
    component.options = { objectID: 1222, skin: 3 };
    expect(component.skinUrl).toBe('assets/pets/skins/1222_3.png');
    component.options = { objectID: 1222, skin: 0 };
    expect(component.skinUrl).toBe('assets/pets/skins/1222_0.png');
    component.options = { objectID: 1222 };
    expect(component.skinUrl).toBeNull();
  });

  it('chooses the border by rarity, selection and placeholder', () => {
    const rare = Object.values(items.items).find(i => i.rarity === 2);
    const poor = Object.values(items.items).find(i => i.rarity === -1);
    component.options = { objectID: rare.objectID };
    expect(component.style).toContain('border/item/2.png');
    expect(component.style).toContain('#3d260d');
    if (poor) {
      component.options = { objectID: poor.objectID };
      expect(component.style).toContain('border/item/0.png');
    }
    component.options = { objectID: rare.objectID, isSelected: true };
    expect(component.style).toContain('border/item/-1.png');
    component.options = { objectID: 0, placeholder: 2 };
    expect(component.style).toContain('transparent');
    expect(component.style).toContain('border/item/0.png');
  });

  it('exposes the option values through getters', () => {
    component.options = { objectID: 5, amount: 9, scale: 2, placeholder: 3 };
    expect([component.objectID, component.amount, component.scale, component.placeholder]).toEqual([
      5, 9, 2, 3
    ]);
  });
});
