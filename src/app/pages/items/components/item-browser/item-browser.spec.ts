import { TestBed } from '@angular/core/testing';

import { CharacterStore, isCookedFoodId, ItemCatalog } from '~services';

import { ItemBrowser } from './item-browser';

describe('ItemBrowser', () => {
  let component: ItemBrowser;
  let items: ItemCatalog;

  const visible = () =>
    component
      .itemData()
      .filter(i => !i.hide)
      .map(i => i.itemData);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ItemBrowser]
    });
    component = TestBed.inject(ItemBrowser);
    items = TestBed.inject(ItemCatalog);
  });

  it('lists all items except cooked food, and the drop targets (inventory + equipment, not the bag slot)', () => {
    const cooked = Object.keys(items.items).filter(id => isCookedFoodId(+id));
    expect(cooked.length).toBeGreaterThan(0);
    expect(component.itemData()).toHaveLength(Object.keys(items.items).length - cooked.length);
    expect(component.itemData().some(i => isCookedFoodId(i.itemData.objectID))).toBe(false);
    expect(component.inventory_ids).toHaveLength(58 + 44); // + 4 pouches with 10 content slots each
    expect(component.inventory_ids).toContain('inventory-51');
    expect(component.inventory_ids).toContain('inventory-86');
    expect(component.inventory_ids).toContain('inventory-129');
    expect(component.inventory_ids).not.toContain('inventory-50');
  });

  it('filters by name, case-insensitively', () => {
    const target = Object.values(items.items)[5];
    component.filterTerm.set(target.name.toUpperCase());
    const result = visible();
    expect(result).toContain(target);
    expect(result.every(i => i.name.toLowerCase().includes(target.name.toLowerCase()))).toBe(true);
  });

  it('shows nothing for a term that matches no item', () => {
    component.filterTerm.set('zzzzzz-no-such-item');
    expect(visible()).toHaveLength(0);
  });

  it('filters by category', () => {
    const type = Object.values(items.items)[0].objectType;
    component.onCategorySelect(type as any);
    expect(visible().length).toBeGreaterThan(0);
    expect(visible().every(i => i.objectType === type)).toBe(true);
    component.onCategorySelect(-1);
    expect(visible()).toHaveLength(component.itemData().length);
  });

  it('combines category and name filters', () => {
    const target = Object.values(items.items)[0];
    component.selectedCategory.set(target.objectType);
    component.filterTerm.set(target.name);
    expect(visible()).toContain(target);
    component.selectedCategory.set(-2);
    expect(visible()).toHaveLength(0);
  });

  it('finds an item by its objectID', () => {
    const target = Object.values(items.items).find(
      i => !Object.values(items.items).some(o => o !== i && o.name.includes(String(i.objectID)))
    );
    component.filterTerm.set(String(target.objectID));
    expect(visible()).toContain(target);
  });
});

describe('ItemBrowser rendering', () => {
  it('keeps the item elements when the filter changes instead of recreating them', async () => {
    const fixture = TestBed.createComponent(ItemBrowser);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const before = Array.from(element.querySelectorAll('app-item'));
    expect(before.length).toBeGreaterThan(1000);

    fixture.componentInstance.filterTerm.set('sword');
    await fixture.whenStable();
    const after = Array.from(element.querySelectorAll('app-item'));

    expect(after).toHaveLength(before.length);
    expect(after.every((node, i) => node === before[i])).toBe(true);
    expect(after.filter(node => node.classList.contains('hidden!')).length).toBeGreaterThan(0);
  });

  it('offers hatched pets only for saves that can take them', () => {
    const component = TestBed.runInInjectionContext(() => new ItemBrowser());
    const store = TestBed.inject(CharacterStore);
    const PET = 1234;
    const EGG = 1232;
    const canAdd = (id: number) =>
      component.itemData().find(i => i.itemData.objectID === id).canAdd;
    expect([component.canAddPets(), canAdd(PET), canAdd(EGG)]).toEqual([true, true, true]);
    store.$character.next({ ...store.$character.value, version: 18 });
    expect([component.canAddPets(), canAdd(PET), canAdd(EGG)]).toEqual([false, false, true]);
  });
});
