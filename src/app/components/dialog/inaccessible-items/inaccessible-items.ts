import { Component, ChangeDetectionStrategy, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { DialogRef } from '~services';

@Component({
  selector: 'app-inaccessible-items',
  templateUrl: './inaccessible-items.html',
  styleUrls: ['./inaccessible-items.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [Card]
})
export class InaccessibleItems {
  private dialogRef = inject(DialogRef);

  /**
   * Cancel this dialog by sending false back.
   */
  cancel(): void {
    this.dialogRef.close(false);
  }

  /**
   * okay this dialog by sending true back.
   */
  ok(): void {
    this.dialogRef.close(true);
  }
}
