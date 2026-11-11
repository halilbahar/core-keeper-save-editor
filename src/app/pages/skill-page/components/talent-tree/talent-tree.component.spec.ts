import { TestBed } from '@angular/core/testing';

import { CharacterService, SkillTalentService } from '~services';

import { TalentTreeComponent } from './talent-tree.component';

const SKILL = 0;

describe('TalentTreeComponent', () => {
  let characterService: CharacterService;
  let skillTalentService: SkillTalentService;
  let component: TalentTreeComponent;

  function setLevel(level: number): void {
    characterService.$character.value.skills[SKILL].value = skillTalentService.getXpForLevel(
      SKILL,
      level
    );
    characterService.notifyChanged();
  }

  const points = () => characterService.$character.value.skillTalentTreeDatas[SKILL].points;

  beforeEach(() => {
    localStorage.clear();
    characterService = TestBed.inject(CharacterService);
    skillTalentService = TestBed.inject(SkillTalentService);
    component = TestBed.runInInjectionContext(() => new TalentTreeComponent());
    component.ngOnInit();
    skillTalentService.setSelectedSkill(SKILL);
  });

  it('gives one point per 5 levels', () => {
    setLevel(14);
    expect(component.selectedSkillLevel).toBe(14);
    expect(component.pointsToSpend).toBe(2);
  });

  it('gives 25 points at level 100', () => {
    setLevel(100);
    expect(component.pointsToSpend).toBe(25);
  });

  it('pads the tree points to 8 entries', () => {
    expect(points().length).toBe(8);
  });

  it('spends a point on the character and stores it', () => {
    setLevel(10);
    component.onTalentIncrease({ index: 0 });
    expect(points()[0]).toBe(1);
    expect(component.pointsToSpend).toBe(1);
    const stored = JSON.parse(localStorage.getItem('core-keeper-save-editor.character'));
    expect(stored.skillTalentTreeDatas[SKILL].points[0]).toBe(1);
  });

  it('does nothing without points to spend', () => {
    setLevel(4);
    component.onTalentIncrease({ index: 0 });
    expect(points()[0]).toBe(0);
  });

  it('blocks later talents until the first is maxed', () => {
    setLevel(100);
    expect(component.blocked[0]).toBe(false);
    expect(component.blocked[1]).toBe(true);
    expect(component.blocked[2]).toBe(true);
    component.onTalentIncrease({ index: 1 });
    expect(points()[1]).toBe(0);

    for (let i = 0; i < 5; i++) component.onTalentIncrease({ index: 0 });
    expect(points()[0]).toBe(5);
    expect(component.blocked[1]).toBe(false);
    expect(component.blocked[2]).toBe(false);
    expect(component.blocked[3]).toBe(true);
  });

  it('unlocks the fifth talent when the second or third is maxed', () => {
    points().splice(0, 3, 5, 5, 0);
    setLevel(100);
    expect(component.blocked[3]).toBe(false);
    expect(component.blocked[4]).toBe(false);
    expect(component.blocked[5]).toBe(true);
  });

  it('reset clears all points and stores', () => {
    setLevel(100);
    for (let i = 0; i < 5; i++) component.onTalentIncrease({ index: 0 });
    component.onResetButtonClick();
    expect(points().every(p => p === 0)).toBe(true);
    expect(component.pointsToSpend).toBe(25);
    const stored = JSON.parse(localStorage.getItem('core-keeper-save-editor.character'));
    expect(stored.skillTalentTreeDatas[SKILL].points.every((p: number) => p === 0)).toBe(true);
  });

  it('resets spent points when the level is lowered below them', () => {
    setLevel(100);
    for (let i = 0; i < 5; i++) component.onTalentIncrease({ index: 0 });
    expect(points()[0]).toBe(5);
    setLevel(10);
    expect(points().every(p => p === 0)).toBe(true);
    expect(component.pointsToSpend).toBe(2);
  });
});
