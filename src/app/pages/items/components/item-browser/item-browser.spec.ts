import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ItemCatalog } from '~services';

import { ItemBrowser } from './item-browser';

describe('ItemBrowser', () => {
  let component: ItemBrowser;
  let items: ItemCatalog;

  const visible = () => component.itemData.filter(i => !i.hide).map(i => i.itemData);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ChangeDetectorRef, useValue: { markForCheck: () => {} } }, ItemBrowser]
    });
    component = TestBed.inject(ItemBrowser);
    items = TestBed.inject(ItemCatalog);
    component.ngOnInit();
  });

  it('lists all items and the drop targets (inventory + equipment, not the bag slot)', () => {
    expect(component.itemData).toHaveLength(Object.keys(items.items).length);
    expect(component.inventory_ids).toHaveLength(58);
    expect(component.inventory_ids).toContain('inventory-51');
    expect(component.inventory_ids).not.toContain('inventory-50');
  });

  it('filters by name, case-insensitively', () => {
    const target = Object.values(items.items)[5];
    component.filterTerm = target.name.toUpperCase();
    component.filterItems();
    const result = visible();
    expect(result).toContain(target);
    expect(result.every(i => i.name.toLowerCase().includes(target.name.toLowerCase()))).toBe(true);
  });

  it('shows nothing for a term that matches no item', () => {
    component.filterTerm = 'zzzzzz-no-such-item';
    component.filterItems();
    expect(visible()).toHaveLength(0);
  });

  it('filters by category', () => {
    const type = Object.values(items.items)[0].objectType;
    component.onCategorySelect(type as any);
    expect(visible().length).toBeGreaterThan(0);
    expect(visible().every(i => i.objectType === type)).toBe(true);
    component.onCategorySelect(-1);
    expect(visible()).toHaveLength(component.itemData.length);
  });

  it('combines category and name filters', () => {
    const target = Object.values(items.items)[0];
    component.selectedCategory = target.objectType;
    component.filterTerm = target.name;
    component.filterItems();
    expect(visible()).toContain(target);
    component.selectedCategory = -2;
    component.filterItems();
    expect(visible()).toHaveLength(0);
  });

  it('finds an item by its objectID', () => {
    const target = Object.values(items.items).find(
      i => !Object.values(items.items).some(o => o !== i && o.name.includes(String(i.objectID)))
    );
    component.filterTerm = String(target.objectID);
    component.filterItems();
    expect(visible()).toContain(target);
  });
});
