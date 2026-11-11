import { TestBed } from '@angular/core/testing';

import { SkillComponent } from './skill.component';

describe('SkillComponent', () => {
  it('exposes its inputs and defaults selected and maxed to false', () => {
    const fixture = TestBed.createComponent(SkillComponent);
    fixture.componentRef.setInput('skillID', 5);
    fixture.componentRef.setInput('value', 1234);
    const component = fixture.componentInstance;
    expect(component.skillID()).toBe(5);
    expect(component.value()).toBe(1234);
    expect(component.selected()).toBe(false);
    expect(component.maxed()).toBe(false);
  });
});
