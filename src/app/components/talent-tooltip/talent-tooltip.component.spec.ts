import { TestBed } from '@angular/core/testing';

import { TalentData } from '~data';
import { ConditionDataService, TalentDataService } from '~services';

import { TalentTooltipComponent } from './talent-tooltip.component';

describe('TalentTooltipComponent', () => {
  let tooltip: TalentTooltipComponent;

  beforeEach(() => {
    tooltip = TestBed.runInInjectionContext(
      () =>
        new TalentTooltipComponent(
          TestBed.inject(TalentDataService),
          TestBed.inject(ConditionDataService)
        )
    );
  });

  it('shows pet talents with their own name and description', () => {
    tooltip.options = { name: 'Fetch', description: 'Brings loot' };
    expect(tooltip.talent.name).toBe('Fetch');
    expect(tooltip.description).toBe('Brings loot');
  });

  it('renders a description for every talent of every skill, without unresolved placeholders', () => {
    for (const [skillId, talents] of Object.entries(TalentData as Record<string, unknown[]>)) {
      talents.forEach((_, index) => {
        for (const points of [0, 1, 5]) {
          tooltip.options = { skillId: +skillId, index, points };
          expect(tooltip.description, `skill ${skillId} talent ${index}`).not.toMatch(/\{0:[0-3]}/);
        }
      });
    }
  });

  it('shows the effect of one point when no points are spent yet', () => {
    tooltip.options = { skillId: 0, index: 0, points: 0 };
    const zero = tooltip.description;
    tooltip.options = { skillId: 0, index: 0, points: 1 };
    expect(tooltip.description).toBe(zero);
    tooltip.options = { skillId: 0, index: 0, points: 3 };
    expect(tooltip.description).not.toBe(zero);
  });
});
