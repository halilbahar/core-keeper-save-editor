import { Component, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { DIALOG_DATA, DialogRef } from '~services';

export interface PouchOverflowData {
  /** Items that move into free inventory slots. */
  moved: number;
  /** Items that have no free slot and would be deleted. */
  deleted: number;
}

/** Asks whether pouch contents that do not fit anywhere may be deleted. Closes with true (confirm) or false. */
@Component({
  selector: 'app-pouch-overflow',
  templateUrl: './pouch-overflow.html',
  imports: [Card]
})
export class PouchOverflow {
  private dialogRef = inject(DialogRef);
  readonly data = inject(DIALOG_DATA) as PouchOverflowData;

  cancel(): void {
    this.dialogRef.close(false);
  }

  confirm(): void {
    this.dialogRef.close(true);
  }
}
