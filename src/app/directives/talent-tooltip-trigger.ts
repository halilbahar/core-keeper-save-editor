import { OverlayRef, Overlay } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { ComponentRef, Directive, ElementRef, effect, inject, input } from '@angular/core';
import { UntilDestroy } from '@ngneat/until-destroy';

import {
  PetTalentTooltipOptions,
  TalenTooltipOptions,
  TalentTooltip
} from '~components/talent-tooltip/talent-tooltip';

@UntilDestroy()
@Directive({
  selector: '[appTalentTooltip]',
  host: {
    '(mouseenter)': 'onEnter()',
    '(mouseleave)': 'oneLeave()'
  }
})
export class TalentTooltipTrigger {
  constructor() {
    // Keep an open tooltip in sync when the bound options change.
    effect(() => {
      const options = this.appTalentTooltip();
      this.componentRef?.setInput('options', options);
    });
  }

  private overlay = inject(Overlay);
  private elementRef = inject(ElementRef);

  readonly appTalentTooltip = input<TalenTooltipOptions | PetTalentTooltipOptions>();

  private overlayRef: OverlayRef;

  private componentRef: ComponentRef<TalentTooltip>;

  onEnter(): void {
    this.destory();
    this.overlayRef = this.overlay.create({
      positionStrategy: this.overlay
        .position()
        .flexibleConnectedTo(this.elementRef)
        .withPositions([
          {
            originX: 'start',
            originY: 'bottom',
            overlayX: 'start',
            overlayY: 'top'
          }
        ])
    });

    const portal = new ComponentPortal(TalentTooltip);
    const componentRef = this.overlayRef.attach(portal);
    componentRef.setInput('options', this.appTalentTooltip());
    this.componentRef = componentRef;
  }

  oneLeave(): void {
    this.destory();
  }

  private destory(): void {
    this.overlayRef?.dispose();
    this.overlayRef = undefined;
    this.componentRef = undefined;
  }
}
