import { CdkDropListGroup } from '@angular/cdk/drag-drop';
import { Component, ChangeDetectionStrategy } from '@angular/core';

import { Equipment } from './components/equipment/equipment';
import { Inventory } from './components/inventory/inventory';
import { ItemBrowser } from './components/item-browser/item-browser';
import { ItemDetailPanel } from './components/item-detail/item-detail-panel';
import { PetInfo } from './components/pet-info/pet-info';

@Component({
  selector: 'app-items-page',
  templateUrl: './items-page.html',
  styleUrls: ['./items-page.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ItemBrowser, CdkDropListGroup, Inventory, Equipment, PetInfo, ItemDetailPanel]
})
export class ItemsPage {
  constructor() {}
}
