import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TalentData } from '~data';

import { TalentTooltipComponent } from './talent-tooltip.component';

describe('TalentTooltipComponent', () => {
  let fixture: ComponentFixture<TalentTooltipComponent>;
  let tooltip: TalentTooltipComponent;

  const setOptions = (options: unknown) => fixture.componentRef.setInput('options', options);

  beforeEach(() => {
    fixture = TestBed.createComponent(TalentTooltipComponent);
    tooltip = fixture.componentInstance;
  });

  it('shows pet talents with their own name and description', () => {
    setOptions({ name: 'Fetch', description: 'Brings loot' });
    expect(tooltip.talent().name).toBe('Fetch');
    expect(tooltip.description()).toBe('Brings loot');
  });

  it('renders a description for every talent of every skill, without unresolved placeholders', () => {
    for (const [skillId, talents] of Object.entries(TalentData as Record<string, unknown[]>)) {
      talents.forEach((_, index) => {
        for (const points of [0, 1, 5]) {
          setOptions({ skillId: +skillId, index, points });
          expect(tooltip.description(), `skill ${skillId} talent ${index}`).not.toMatch(
            /\{0:[0-3]}/
          );
        }
      });
    }
  });

  it('shows the effect of one point when no points are spent yet', () => {
    setOptions({ skillId: 0, index: 0, points: 0 });
    const zero = tooltip.description();
    setOptions({ skillId: 0, index: 0, points: 1 });
    expect(tooltip.description()).toBe(zero);
    setOptions({ skillId: 0, index: 0, points: 3 });
    expect(tooltip.description()).not.toBe(zero);
  });
});
