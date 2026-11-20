import { CdkDropListGroup } from '@angular/cdk/drag-drop';
import { Component } from '@angular/core';

import { Equipment } from './components/equipment/equipment';
import { Inventory } from './components/inventory/inventory';
import { ItemBrowser } from './components/item-browser/item-browser';
import { ItemDetailPanel } from './components/item-detail/item-detail-panel';
import { PetInfo } from './components/pet-info/pet-info';
import { Pouches } from './components/pouches/pouches';

@Component({
  selector: 'app-items-page',
  templateUrl: './items-page.html',
  styleUrls: ['./items-page.css'],
  imports: [ItemBrowser, CdkDropListGroup, Inventory, Equipment, Pouches, PetInfo, ItemDetailPanel]
})
export class ItemsPage {
  constructor() {}
}
