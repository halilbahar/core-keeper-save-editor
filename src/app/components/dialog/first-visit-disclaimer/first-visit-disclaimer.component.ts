import { Component, ChangeDetectionStrategy } from '@angular/core';

import { CardComponent } from '~components/card/card.component';
import { DialogRef } from '~services';

@Component({
  selector: 'app-first-visit-disclaimer',
  templateUrl: './first-visit-disclaimer.component.html',
  styleUrls: ['./first-visit-disclaimer.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardComponent]
})
export class FirstVisitDisclaimerComponent {
  constructor(public dialogRef: DialogRef) {}
}
