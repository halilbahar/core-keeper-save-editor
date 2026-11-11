import { Component, ChangeDetectionStrategy } from '@angular/core';

import { CardComponent } from '~components/card/card.component';

@Component({
  selector: 'app-help',
  templateUrl: './help.component.html',
  styleUrls: ['./help.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardComponent]
})
export class HelpComponent {}
