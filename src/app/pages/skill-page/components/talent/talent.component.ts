import { Component, ChangeDetectionStrategy, computed, inject, input, output } from '@angular/core';

import { TalentTooltipDirective } from '~directives/talent-tooltip.directive';
import { TalentDataService } from '~services';

type TalentOptions = { skillId: number; points: number; index: number; blocked: boolean };

@Component({
  selector: 'app-talent',
  host: {
    '[style]': 'style()',
    '(click)': 'onClick()'
  },
  templateUrl: './talent.component.html',
  styleUrls: ['./talent.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TalentTooltipDirective]
})
export class TalentComponent {
  private talentDataService = inject(TalentDataService);

  readonly options = input.required<TalentOptions>();
  readonly talentIncreased = output<{ index: number }>();

  readonly talent = computed(() =>
    this.talentDataService.getData(this.options().skillId, this.options().index)
  );

  readonly style = computed(() => {
    const { points, skillId } = this.options();
    return `border-image: url("assets/border/talents/talent_border_${
      points === 5 ? skillId : 'base'
    }.png") 1`;
  });

  onClick() {
    const { points, index } = this.options();
    if (points < 5) {
      this.talentIncreased.emit({ index });
    }
  }
}
