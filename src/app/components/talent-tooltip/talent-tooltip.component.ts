import { Component, ChangeDetectionStrategy, computed, inject, input } from '@angular/core';

import { TalentData } from '~models';
import { ConditionDataService, TalentDataService } from '~services';

export interface TalenTooltipOptions {
  skillId: number;
  index: number;
  points: number;
}

export interface PetTalentTooltipOptions {
  name: string;
  description: string;
}

@Component({
  selector: 'app-talent-tooltip',
  host: {
    class: 'tooltip'
  },
  templateUrl: './talent-tooltip.component.html',
  styleUrls: ['./talent-tooltip.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class TalentTooltipComponent {
  private talentDataService = inject(TalentDataService);
  private conditionDataService = inject(ConditionDataService);

  readonly options = input.required<TalenTooltipOptions | PetTalentTooltipOptions>();

  readonly talent = computed<TalentData>(() => {
    const options = this.options();
    if ('description' in options) {
      return { name: options.name } as TalentData;
    }
    return this.talentDataService.getData(options.skillId, options.index);
  });

  readonly description = computed(() => {
    const options = this.options();
    if ('description' in options) {
      return options.description;
    }
    const talent = this.talent();
    const pointsToUse = options.points === 0 ? 1 : options.points;
    const multiplierToUse = talent.tenth ? 0.1 : 1;
    // We have a function that takes in an array.
    // Instead of creating one that doesn't take an array we give and array and get the first index
    return talent.conditionId
      ? this.conditionDataService
          .transformConditionIdsToLabel(
            [
              {
                id: talent.conditionId,
                value: +(pointsToUse * talent.increment * multiplierToUse).toFixed(2)
              }
            ],
            'skill'
          )[0][0]
          .toString()
      : '';
  });
}
