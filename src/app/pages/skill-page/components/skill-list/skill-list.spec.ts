import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CharacterStore, SkillTalents } from '~services';

import { SkillList } from './skill-list';

describe('SkillList', () => {
  let characterService: CharacterStore;
  let skillTalentService: SkillTalents;
  let component: SkillList;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ChangeDetectorRef, useValue: { markForCheck: () => {} } }]
    });
    localStorage.clear();
    characterService = TestBed.inject(CharacterStore);
    skillTalentService = TestBed.inject(SkillTalents);
    component = TestBed.runInInjectionContext(() => new SkillList());
    component.ngOnInit();
  });

  it('takes skills from the current character', () => {
    expect(component.skills).toBe(characterService.$character.value.skills);
    expect(component.skills.length).toBe(12);
  });

  it('tracks the selected skill and toggles it off on a second click', () => {
    component.onSKillClick(3);
    expect(component.selectedSkillID).toBe(3);
    expect(component.getSelectedSkillName()).toBe('Vitality');
    component.onSKillClick(3);
    expect(component.selectedSkillID).toBeNull();
  });

  it('writes the xp of the chosen level into the character and storage', () => {
    component.onSKillClick(2);
    component.setSelectedSkillLevel(25);
    const expected = skillTalentService.getXpForLevel(2, 25);
    expect(characterService.$character.value.skills[2].value).toBe(expected);
    expect(component.getSkillLevel(2)).toBe(25);

    const stored = JSON.parse(localStorage.getItem('core-keeper-save-editor.character'));
    expect(stored.skills[2].value).toBe(expected);
  });

  it('leaves other skills untouched', () => {
    component.onSKillClick(0);
    component.setSelectedSkillLevel(10);
    expect(characterService.$character.value.skills.filter(s => s.value > 0).length).toBe(1);
  });

  it('level 0 resets the skill xp to 0', () => {
    component.onSKillClick(1);
    component.setSelectedSkillLevel(40);
    component.setSelectedSkillLevel(0);
    expect(characterService.$character.value.skills[1].value).toBeCloseTo(0);
    expect(component.getSkillLevel(1)).toBe(0);
  });

  it('keeps the character emitted to subscribers in sync', () => {
    component.onSKillClick(4);
    component.setSelectedSkillLevel(100);
    expect(component.character.skills[4].value).toBe(skillTalentService.getXpForLevel(4, 100));
    expect(component.getSkillLevel(4)).toBe(100);
  });
});
