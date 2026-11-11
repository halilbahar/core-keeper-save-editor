import { TestBed } from '@angular/core/testing';

import { ItemDataService } from './item-data.service';

describe('ItemDataService', () => {
  let service: ItemDataService;

  beforeEach(() => {
    service = TestBed.inject(ItemDataService);
  });

  it('getData returns null for unknown ids', () => {
    expect(service.getData(-5)).toBeNull();
    expect(service.getItemDetail(-5)).toBeNull();
  });

  it('getData returns the item for a known id', () => {
    const item = Object.values(service.items)[0];
    expect(service.getData(item.objectID)).toBe(item);
  });

  it('getItemDetail pads the id to four digits and copies basic fields', () => {
    const item = Object.values(service.items).find(i => i.objectID < 1000);
    const detail = service.getItemDetail(item.objectID);
    expect(detail.paddedObjectId).toHaveLength(4);
    expect(Number(detail.paddedObjectId)).toBe(item.objectID);
    expect(detail.name).toBe(item.name);
    expect(detail.initialAmount).toBe(item.initialAmount);
  });

  it.each([
    [-1, '#adadad'],
    [0, '#ffffff'],
    [1, '#38c54f'],
    [2, '#328aff'],
    [3, '#cd3bbd'],
    [4, '#ffb426']
  ])('maps rarity %s to %s', (rarity, color) => {
    const item = Object.values(service.items).find(i => i.rarity === rarity);
    if (!item) return; // rarity not present in the data
    expect(service.getItemDetail(item.objectID).rarityColor).toBe(color);
  });

  it('computes the reinforcement bonus as 15% of the average damage, rounded', () => {
    const item = Object.values(service.items).find(i => i.damage);
    const [min, max] = item.damage.range;
    const detail = service.getItemDetail(item.objectID);
    expect(detail.damage.reinforcementBonus).toBe(Math.round((min + (max - min) / 2) * 0.15));
  });

  it('leaves damage undefined for items without damage', () => {
    const item = Object.values(service.items).find(i => !i.damage);
    expect(service.getItemDetail(item.objectID).damage).toBeUndefined();
  });

  it('adds equipped condition labels only for items that have them', () => {
    const withCond = Object.values(service.items).find(i => i.whenEquipped?.length);
    const without = Object.values(service.items).find(i => !i.whenEquipped);
    expect(service.getItemDetail(withCond.objectID).conditionsWhenEquipped?.length).toBeGreaterThan(
      0
    );
    expect(service.getItemDetail(without.objectID).conditionsWhenEquipped).toBeUndefined();
  });
});
