import { TestBed } from '@angular/core/testing';

import { TalentCatalog } from './talent-catalog';

describe('TalentCatalog', () => {
  const service = () => TestBed.inject(TalentCatalog);

  it('has a talent tree for each of the 12 skills', () => {
    for (let id = 0; id < 12; id++) {
      expect(service().skillTrees[id]?.length).toBeGreaterThanOrEqual(8);
    }
  });

  it('returns the talent at an index', () => {
    const talent = service().getData(0, 0);
    expect(talent.name).toBe('Efficient excavation');
    expect(talent.conditionId).toBe(49);
  });

  it('returns null for an index outside the tree', () => {
    expect(service().getData(0, 999)).toBeNull();
  });
});
