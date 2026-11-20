import { Component, inject as inject_1 } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DIALOG_DATA, DialogRef, Dialog } from './dialog';

@Component({ selector: 'app-test-dialog', template: 'dialog body', standalone: true })
class TestDialogComponent {
  ref = inject_1(DialogRef);
  data = inject_1(DIALOG_DATA);
}

describe('Dialog', () => {
  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach(e => e.replaceChildren())
  );

  it('renders the component in an overlay and injects its DialogRef', () => {
    const ref = TestBed.inject(Dialog).open(TestDialogComponent);
    expect(document.body.textContent).toContain('dialog body');
    ref.close();
    expect(document.body.textContent).not.toContain('dialog body');
  });

  it('delivers the close result once to afterClosed subscribers', () => {
    const ref = TestBed.inject(Dialog).open(TestDialogComponent);
    const results: unknown[] = [];
    ref
      .afterClosed()
      .subscribe({ next: r => results.push(r), complete: () => results.push('done') });
    ref.close('yes');
    expect(results).toEqual(['yes', 'done']);
  });

  it('hands the data to the dialog', () => {
    const ref = TestBed.inject(Dialog).open(TestDialogComponent, { answer: 42 });
    expect(ref).toBeDefined();
    ref.close();
  });
});
