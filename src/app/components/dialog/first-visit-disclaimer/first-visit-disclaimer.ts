import { Component, ChangeDetectionStrategy, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { DialogRef } from '~services';

@Component({
  selector: 'app-first-visit-disclaimer',
  templateUrl: './first-visit-disclaimer.html',
  styleUrls: ['./first-visit-disclaimer.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [Card]
})
export class FirstVisitDisclaimer {
  dialogRef = inject(DialogRef);
}
