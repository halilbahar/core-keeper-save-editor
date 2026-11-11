import { NgStyle } from '@angular/common';
import {
  Component,
  HostBinding,
  Input,
  OnInit,
  ChangeDetectionStrategy,
  inject
} from '@angular/core';

import { ItemDetail, SetBonusDetail } from '~models';
import { InventoryComponent } from '~pages/items/components/inventory/inventory.component';
import { ItemDataService, ItemSetService } from '~services';

@Component({
  selector: 'app-item-tooltip',
  templateUrl: './item-tooltip.component.html',
  styleUrls: ['./item-tooltip.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [NgStyle, InventoryComponent]
})
export class ItemTooltipComponent implements OnInit {
  private itemDataService = inject(ItemDataService);
  private itemSetService = inject(ItemSetService);

  itemDetail: ItemDetail;
  isInvalidItem: boolean;
  setBonusDetail: SetBonusDetail;
  @Input() objectId: number;
  @Input() displayReinforcementBonus: boolean;

  @HostBinding('class.tooltip') tooltip = true;

  ngOnInit(): void {
    this.itemDetail = this.itemDataService.getItemDetail(this.objectId);
    this.isInvalidItem = this.itemDetail == null;
    this.setBonusDetail = this.itemSetService.getSetBonusDetail(this.objectId);
  }
}
