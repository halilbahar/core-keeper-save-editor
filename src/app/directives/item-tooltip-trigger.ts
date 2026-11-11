import { CdkDrag } from '@angular/cdk/drag-drop';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { Directive, ElementRef, OnDestroy, input, inject } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';

import { ItemTooltip } from '~components/item-tooltip/item-tooltip';

interface ItemTooltipOptions {
  objectId: number;
  variation?: number;
  displayReinforcementBonus: boolean;
}

@UntilDestroy()
@Directive({
  selector: '[appItemTooltip]',
  host: {
    '(mouseenter)': 'onEnter()',
    '(mouseout)': 'oneLeave()'
  }
})
export class ItemTooltipTrigger implements OnDestroy {
  private overlay = inject(Overlay);
  private elementRef = inject(ElementRef);

  readonly appItemTooltip = input<ItemTooltipOptions>();

  private overlayRef: OverlayRef;

  constructor() {
    const cdkDrag = inject(CdkDrag);

    // Listen to the on start event. When dragging starts, dispose this tooltip
    cdkDrag.started.pipe(untilDestroyed(this)).subscribe(_ => this.destory());
  }

  ngOnDestroy(): void {
    this.destory();
  }

  onEnter(): void {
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
        ]),
      panelClass: 'pointer-events-none'
    });

    const portal = new ComponentPortal(ItemTooltip);
    const componentRef = this.overlayRef.attach(portal);
    const { objectId, variation, displayReinforcementBonus } = this.appItemTooltip();
    componentRef.setInput('objectId', objectId);
    componentRef.setInput('variation', variation);
    componentRef.setInput('displayReinforcementBonus', displayReinforcementBonus);
  }

  oneLeave(): void {
    this.destory();
  }

  private destory(): void {
    if (this.overlayRef) this.overlayRef.dispose();
  }
}
