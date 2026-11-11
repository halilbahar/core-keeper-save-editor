import { Component, inject as inject_1 } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DialogRef, DialogService } from './dialog.service';

@Component({ selector: 'app-test-dialog', template: 'dialog body', standalone: true })
class TestDialogComponent {
  ref = inject_1(DialogRef);
}

describe('DialogService', () => {
  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach(e => e.replaceChildren())
  );

  it('renders the component in an overlay and injects its DialogRef', () => {
    const ref = TestBed.inject(DialogService).open(TestDialogComponent);
    expect(document.body.textContent).toContain('dialog body');
    ref.close();
    expect(document.body.textContent).not.toContain('dialog body');
  });

  it('delivers the close result once to afterClosed subscribers', () => {
    const ref = TestBed.inject(DialogService).open(TestDialogComponent);
    const results: unknown[] = [];
    ref
      .afterClosed()
      .subscribe({ next: r => results.push(r), complete: () => results.push('done') });
    ref.close('yes');
    expect(results).toEqual(['yes', 'done']);
  });
});
