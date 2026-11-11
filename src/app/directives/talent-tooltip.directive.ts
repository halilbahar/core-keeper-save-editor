import { CdkDrag } from '@angular/cdk/drag-drop';
import { OverlayRef, Overlay } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { Directive, ElementRef, Input, inject } from '@angular/core';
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
  private overlay = inject(Overlay);
  private elementRef = inject(ElementRef);

  private _appTalentTooltip: TalenTooltipOptions | PetTalentTooltipOptions;

  private overlayRef: OverlayRef;

  private componentInstance: TalentTooltipComponent;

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
    componentRef.instance.options = this._appTalentTooltip;
    this.componentInstance = componentRef.instance;
  }

  oneLeave(): void {
    this.destory();
  }

  @Input() set appTalentTooltip(value: TalenTooltipOptions | PetTalentTooltipOptions) {
    this._appTalentTooltip = value;
    if (this.componentInstance) {
      this.componentInstance.options = value;
    }
  }

  private destory(): void {
    this.overlayRef?.dispose();
    this.overlayRef = undefined;
    this.componentInstance = undefined;
  }
}
