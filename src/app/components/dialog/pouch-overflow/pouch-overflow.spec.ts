import { Injector, runInInjectionContext } from '@angular/core';

import { DIALOG_DATA, DialogRef } from '~services';

import { PouchOverflow } from './pouch-overflow';

describe('PouchOverflow', () => {
  const setup = () => {
    const ref = new DialogRef({ dispose: vi.fn() } as any);
    const results: unknown[] = [];
    ref.afterClosed().subscribe(r => results.push(r));
    const component = runInInjectionContext(
      Injector.create({
        providers: [
          { provide: DialogRef, useValue: ref },
          { provide: DIALOG_DATA, useValue: { moved: 1, deleted: 2 } }
        ]
      }),
      () => new PouchOverflow()
    );
    return { component, results };
  };

  it('shows the counts it was given', () => {
    expect(setup().component.data).toEqual({ moved: 1, deleted: 2 });
  });

  it('confirm closes with true, cancel with false', () => {
    const first = setup();
    first.component.confirm();
    expect(first.results).toEqual([true]);
    const second = setup();
    second.component.cancel();
    expect(second.results).toEqual([false]);
  });
});
