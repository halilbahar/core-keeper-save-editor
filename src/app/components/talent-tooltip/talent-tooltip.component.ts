import { Component, Input, ChangeDetectionStrategy, inject } from '@angular/core';

import { TalentData } from '~models';
import { InventoryComponent } from '~pages/items/components/inventory/inventory.component';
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
    '[class.tooltip]': 'tooltip'
  },
  templateUrl: './talent-tooltip.component.html',
  styleUrls: ['./talent-tooltip.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [InventoryComponent]
})
export class TalentTooltipComponent {
  private talentDataService = inject(TalentDataService);
  private conditionDataService = inject(ConditionDataService);

  talent: TalentData;
  description: string;

  tooltip = true;

  @Input() set options(options: TalenTooltipOptions | PetTalentTooltipOptions) {
    if ('description' in options) {
      this.talent = { name: options.name } as TalentData;
      this.description = options.description;
      return;
    }
    const { index, points, skillId } = options;
    this.talent = this.talentDataService.getData(skillId, index);
    const pointsToUse = points === 0 ? 1 : points;
    const multiplierToUse = this.talent.tenth ? 0.1 : 1;
    // We have a function that takes in an array.
    // Instead of creating one that doesn't take an array we give and array and get the first index
    this.description = this.talent.conditionId
      ? this.conditionDataService
          .transformConditionIdsToLabel(
            [
              {
                id: this.talent.conditionId,
                value: +(pointsToUse * this.talent.increment * multiplierToUse).toFixed(2)
              }
            ],
            'skill'
          )[0][0]
          .toString()
      : '';
  }
}
