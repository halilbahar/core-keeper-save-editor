import { CdkDrag } from '@angular/cdk/drag-drop';
import { OverlayRef, Overlay } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { ComponentRef, Directive, ElementRef, effect, inject, input } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';

import {
  PetTalentTooltipOptions,
  TalenTooltipOptions,
  TalentTooltipComponent
} from '~components/talent-tooltip/talent-tooltip.component';

@UntilDestroy()
@Directive({
  selector: '[appTalentTooltip]',
  host: {
    '(mouseenter)': 'onEnter()',
    '(mouseleave)': 'oneLeave()'
  }
})
export class TalentTooltipDirective {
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

  private componentRef: ComponentRef<TalentTooltipComponent>;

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

    const portal = new ComponentPortal(TalentTooltipComponent);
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
