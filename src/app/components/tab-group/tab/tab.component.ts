import { Component, ChangeDetectionStrategy, input, model } from '@angular/core';

@Component({
  selector: 'app-tab',
  host: {
    '[class.block]': 'active()',
    '[class.hidden]': '!active()'
  },
  templateUrl: './tab.component.html',
  styleUrls: ['./tab.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class TabComponent {
  readonly navItemTitle = input<string>();
  /** Whether this tab is shown. The tab group switches it, so it is a model. */
  readonly active = model(false);
}
