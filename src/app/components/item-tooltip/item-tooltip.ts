import { Component, OnInit, input, ChangeDetectionStrategy, inject } from '@angular/core';

import { ItemDetail, SetBonusDetail } from '~models';
import { ItemCatalog, ItemSets } from '~services';

@Component({
  selector: 'app-item-tooltip',
  host: {
    '[class.tooltip]': 'tooltip'
  },
  templateUrl: './item-tooltip.html',
  styleUrls: ['./item-tooltip.scss'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ItemTooltip implements OnInit {
  private itemDataService = inject(ItemCatalog);
  private itemSetService = inject(ItemSets);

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
