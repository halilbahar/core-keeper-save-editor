import { TestBed } from '@angular/core/testing';

import { SkillTalentService } from '~services';

import { SkillComponent } from './skill.component';

describe('SkillComponent', () => {
  it('stores its inputs', () => {
    const component = new SkillComponent(TestBed.inject(SkillTalentService));
    component.skillID = 5;
    component.value = 1234;
    expect(component.skillID).toBe(5);
    expect(component.value).toBe(1234);
    expect(component.selected).toBe(false);
    expect(component.maxed).toBe(false);
  });
});
