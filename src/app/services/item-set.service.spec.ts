import { TestBed } from '@angular/core/testing';

import { CharacterService } from './character.service';
import { ItemDataService } from './item-data.service';
import { ItemSetService } from './item-set.service';

describe('ItemSetService', () => {
  let service: ItemSetService;
  let character: CharacterService;
  let itemData: ItemDataService;

  // First set with at least 3 distinct piece names, so partial equipping is meaningful
  const setBonus = () =>
    Object.values(itemData.setBonus).find(
      s => new Set(s.pieces.map(p => itemData.getItemDetail(p).name)).size >= 3
    );

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(ItemSetService);
    character = TestBed.inject(CharacterService);
    itemData = TestBed.inject(ItemDataService);
  });

  const equip = (...objectIDs: number[]) =>
    objectIDs.forEach((id, i) => (character.$character.value.inventory[51 + i].objectID = id));

  it('returns nothing for items without a set or unknown items', () => {
    const plain = Object.values(itemData.items).find(i => !i.setBonusId);
    expect(service.getSetBonusDetail(plain.objectID)).toEqual({ pieces: [], conditions: [] });
    expect(service.getSetBonusDetail(-1)).toEqual({ pieces: [], conditions: [] });
  });

  it('lists every piece, highlighting only the equipped ones', () => {
    const set = setBonus();
    equip(set.pieces[0]);
    const detail = service.getSetBonusDetail(set.pieces[0]);

    const highlighted = detail.pieces.filter(p => p.isHighlighted);
    expect(highlighted.map(p => p.name)).toEqual([itemData.getItemDetail(set.pieces[0]).name]);
    expect(detail.pieces.length).toBeGreaterThan(highlighted.length);
  });

  it('activates a bonus only when enough pieces are worn', () => {
    const set = setBonus();
    const required = set.data[0].requiredPieces;

    equip(set.pieces[0]);
    expect(service.getSetBonusDetail(set.pieces[0]).conditions[0].isHighlighted).toBe(
      required <= 1
    );

    equip(...set.pieces);
    const full = service.getSetBonusDetail(set.pieces[0]);
    expect(full.conditions.every(c => c.isHighlighted)).toBe(true);
    expect(full.conditions[0].label).toMatch(new RegExp(`^${required} set: `));
  });

  it('shows duplicate pieces such as two rings once', () => {
    for (const set of Object.values(itemData.setBonus)) {
      const names = service.getSetBonusDetail(set.pieces[0]).pieces.map(p => p.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });
});
