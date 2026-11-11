import { Component, OnInit, input, ChangeDetectionStrategy, inject } from '@angular/core';

import { ItemDetail, SetBonusDetail } from '~models';
import { InventoryComponent } from '~pages/items/components/inventory/inventory.component';
import { ItemDataService, ItemSetService } from '~services';

@Component({
  selector: 'app-item-tooltip',
  host: {
    '[class.tooltip]': 'tooltip'
  },
  templateUrl: './item-tooltip.component.html',
  styleUrls: ['./item-tooltip.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [InventoryComponent]
})
export class ItemTooltipComponent implements OnInit {
  private itemDataService = inject(ItemDataService);
  private itemSetService = inject(ItemSetService);

  itemDetail: ItemDetail;
  isInvalidItem: boolean;
  setBonusDetail: SetBonusDetail;
  readonly objectId = input.required<number>();
  readonly displayReinforcementBonus = input<boolean>(false);

  tooltip = true;

  ngOnInit(): void {
    this.itemDetail = this.itemDataService.getItemDetail(this.objectId());
    this.isInvalidItem = this.itemDetail == null;
    this.setBonusDetail = this.itemSetService.getSetBonusDetail(this.objectId());
  }
}
