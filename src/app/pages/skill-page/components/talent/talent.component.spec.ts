import { TestBed } from '@angular/core/testing';

import { TalentDataService } from '~services';

import { TalentComponent } from './talent.component';

describe('TalentComponent', () => {
  let component: TalentComponent;

  beforeEach(() => {
    component = TestBed.runInInjectionContext(
      () => new TalentComponent(TestBed.inject(TalentDataService))
    );
  });

  it('loads the talent data for the options', () => {
    component.options = { skillId: 0, points: 0, index: 1, blocked: false };
    expect(component.talent.name).toBe('Meticulous miner');
  });

  it('uses the base border until 5 points and the skill border at 5', () => {
    component.options = { skillId: 3, points: 4, index: 0, blocked: false };
    expect(component.style).toContain('talent_border_base.png');
    component.options = { skillId: 3, points: 5, index: 0, blocked: false };
    expect(component.style).toContain('talent_border_3.png');
  });

  it('emits talentIncreased on click below 5 points', () => {
    component.options = { skillId: 0, points: 4, index: 2, blocked: false };
    const spy = vi.fn();
    component.talentIncreased.subscribe(spy);
    component.onClick();
    expect(spy).toHaveBeenCalledWith({ index: 2 });
  });

  it('does not emit on click at 5 points', () => {
    component.options = { skillId: 0, points: 5, index: 2, blocked: false };
    const spy = vi.fn();
    component.talentIncreased.subscribe(spy);
    component.onClick();
    expect(spy).not.toHaveBeenCalled();
  });
});
