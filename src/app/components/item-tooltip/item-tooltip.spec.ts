import { TestBed } from '@angular/core/testing';

import { ItemCatalog } from '~services';

import { ItemTooltip } from './item-tooltip';

describe('ItemTooltip', () => {
  let items: ItemCatalog;

  beforeEach(() => {
    localStorage.clear();
    items = TestBed.inject(ItemCatalog);
  });

  /** Creates the component for an object id and runs the first change detection (ngOnInit). */
  const create = (objectId: number) => {
    const fixture = TestBed.createComponent(ItemTooltip);
    fixture.componentRef.setInput('objectId', objectId);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  it('loads the item detail and set bonus for a known item', () => {
    const [id, item] = Object.entries(items.items).find(([, i]) => i.setBonusId);
    const tooltip = create(+id);
    expect(tooltip.isInvalidItem).toBe(false);
    expect(tooltip.itemDetail.name).toBe(item.name);
    expect(tooltip.setBonusDetail.pieces.length).toBeGreaterThan(0);
  });

  it('flags unknown items instead of throwing', () => {
    const tooltip = create(-1);
    expect(tooltip.isInvalidItem).toBe(true);
  });
});
