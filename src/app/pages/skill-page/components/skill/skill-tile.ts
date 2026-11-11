import { Component, ChangeDetectionStrategy, input } from '@angular/core';

@Component({
  selector: 'app-skill',
  host: {
    '[class.selected]': 'selected()',
    '[class.maxed]': 'maxed()'
  },
  templateUrl: './skill-tile.html',
  styleUrls: ['./skill-tile.scss'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class SkillTile {
  readonly selected = input(false);
  readonly maxed = input(false);
  readonly skillID = input<number>();
  readonly value = input<number>();
}
