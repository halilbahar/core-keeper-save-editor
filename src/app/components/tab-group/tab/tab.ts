import { Component, ChangeDetectionStrategy, input, model } from '@angular/core';

@Component({
  selector: 'app-tab',
  host: {
    '[class.block]': 'active()',
    '[class.hidden]': '!active()'
  },
  templateUrl: './tab.html',
  styleUrls: ['./tab.scss'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class Tab {
  readonly navItemTitle = input<string>();
  /** Whether this tab is shown. The tab group switches it, so it is a model. */
  readonly active = model(false);
}
