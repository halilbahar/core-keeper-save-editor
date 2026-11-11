import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FlipMove } from './flip-move';

@Component({
  imports: [FlipMove],
  template: `
    <div style="position: relative">
      @for (i of items(); track i) {
        <span appFlipMove>{{ i }}</span>
      }
    </div>
  `
})
class Host {
  readonly items = signal([1, 2, 3]);
}

describe('FlipMove', () => {
  it('slides an element that moved from its old position', async () => {
    // jsdom has no layout: place each element by its text
    const offsets = new Map<string, number>();
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
      configurable: true,
      get(this: HTMLElement) {
        return offsets.get(this.textContent ?? '') ?? 0;
      }
    });
    const animate = vi.fn();
    HTMLElement.prototype.animate = animate;

    offsets.set('1', 0).set('2', 10).set('3', 20);
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(animate).not.toHaveBeenCalled();

    // 1 is removed, so 2 and 3 move up
    offsets.set('2', 0).set('3', 10);
    fixture.componentInstance.items.set([2, 3]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(animate).toHaveBeenCalledTimes(2);
    expect(animate.mock.calls[0][0][0]).toEqual({ transform: 'translate(0px, 10px)' });
    expect(animate.mock.calls[0][0][1]).toEqual({ transform: 'none' });
  });
});
