import { Injector, runInInjectionContext } from '@angular/core';

import { DialogRef } from '~services';

import { InaccessibleItemsComponent } from './inaccessible-items.component';

describe('InaccessibleItemsComponent', () => {
  const setup = () => {
    const overlayRef = { dispose: vi.fn() };
    const ref = new DialogRef(overlayRef as any);
    const results: unknown[] = [];
    ref.afterClosed().subscribe(r => results.push(r));
    return {
      component: runInInjectionContext(
        Injector.create({ providers: [{ provide: DialogRef, useValue: ref }] }),
        () => new InaccessibleItemsComponent()
      ),
      results,
      overlayRef
    };
  };

  it('ok closes the dialog with true', () => {
    const { component, results, overlayRef } = setup();
    component.ok();
    expect(results).toEqual([true]);
    expect(overlayRef.dispose).toHaveBeenCalled();
  });

  it('cancel closes the dialog with false', () => {
    const { component, results } = setup();
    component.cancel();
    expect(results).toEqual([false]);
  });
});
