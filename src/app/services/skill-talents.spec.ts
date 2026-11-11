import { TestBed } from '@angular/core/testing';

import { SkillTalents } from './skill-talents';

describe('SkillTalents', () => {
  const service = TestBed.runInInjectionContext(() => new SkillTalents());

  it('names all 12 skills', () => {
    for (let id = 0; id < 12; id++) {
      expect(service.getSkillName(id)).toBeTruthy();
    }
    expect(service.getSkillName(0)).toBe('Mining');
    expect(service.getSkillName(11)).toBe('Explosives');
  });

  it('needs 0 xp for level 0 and strictly more xp for each level', () => {
    for (let skill = 0; skill < 12; skill++) {
      expect(service.getXpForLevel(skill, 0)).toBeCloseTo(0);
      let previous = 0;
      for (let level = 1; level <= 100; level++) {
        const xp = service.getXpForLevel(skill, level);
        expect(xp).toBeGreaterThan(previous);
        previous = xp;
      }
    }
  });

  it('getLevelByXp is the inverse of getXpForLevel', () => {
    for (let skill = 0; skill < 12; skill++) {
      for (const level of [1, 10, 50, 99]) {
        expect(service.getLevelByXp(skill, service.getXpForLevel(skill, level))).toBe(level);
      }
    }
  });

  it('stays at the previous level until the xp for the next one is reached', () => {
    const xp = service.getXpForLevel(0, 10);
    expect(service.getLevelByXp(0, xp - 1)).toBe(9);
  });

  it('caps the level at 100', () => {
    expect(service.getLevelByXp(0, 1e12)).toBe(100);
  });

  it('emits the selected skill and deselects it when selected twice', () => {
    const seen: number[] = [];
    service.$selectedSkill.subscribe(s => seen.push(s));
    service.setSelectedSkill(3);
    service.setSelectedSkill(3);
    service.setSelectedSkill(4);
    expect(seen).toEqual([3, null, 4]);
  });
});
