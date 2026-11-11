import { TestBed } from '@angular/core/testing';

import { ItemDataService, ItemSetService } from '~services';

import { ItemTooltipComponent } from './item-tooltip.component';

describe('ItemTooltipComponent', () => {
  let items: ItemDataService;
  let tooltip: ItemTooltipComponent;

  beforeEach(() => {
    localStorage.clear();
    items = TestBed.inject(ItemDataService);
    tooltip = new ItemTooltipComponent(items, TestBed.inject(ItemSetService));
  });

  it('loads the item detail and set bonus for a known item', () => {
    const [id, item] = Object.entries(items.items).find(([, i]) => i.setBonusId);
    tooltip.objectId = +id;
    tooltip.ngOnInit();
    expect(tooltip.isInvalidItem).toBe(false);
    expect(tooltip.itemDetail.name).toBe(item.name);
    expect(tooltip.setBonusDetail.pieces.length).toBeGreaterThan(0);
  });

  it('flags unknown items instead of throwing', () => {
    tooltip.objectId = -1;
    tooltip.ngOnInit();
    expect(tooltip.isInvalidItem).toBe(true);
  });
});
