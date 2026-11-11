import { afterEveryRender, Directive, ElementRef, inject } from '@angular/core';

const DURATION = 250;

/**
 * FLIP: when layout moves this element (siblings were added or removed, the list was sorted),
 * it slides from its old position to the new one instead of jumping. The parent must be positioned.
 */
@Directive({ selector: '[appFlipMove]' })
export class FlipMove {
  private element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private last?: { left: number; top: number };

  constructor() {
    afterEveryRender({
      read: () => {
        // The layout position, which a running transform does not change
        const left = this.element.offsetLeft;
        const top = this.element.offsetTop;
        const last = this.last;
        this.last = { left, top };
        if (last && (last.left !== left || last.top !== top) && this.motionAllowed()) {
          this.element.animate?.(
            [
              { transform: `translate(${last.left - left}px, ${last.top - top}px)` },
              { transform: 'none' }
            ],
            { duration: DURATION, easing: 'ease' }
          );
        }
      }
    });
  }

  private motionAllowed(): boolean {
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }
}
