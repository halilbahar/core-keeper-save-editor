import { Component, ChangeDetectionStrategy, inject } from '@angular/core';

import { CardComponent } from '~components/card/card.component';
import { DialogRef } from '~services';

@Component({
  selector: 'app-inaccessible-items',
  templateUrl: './inaccessible-items.component.html',
  styleUrls: ['./inaccessible-items.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardComponent]
})
export class InaccessibleItemsComponent {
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
