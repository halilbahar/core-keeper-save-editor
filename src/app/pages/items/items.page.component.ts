import { CdkDropListGroup } from '@angular/cdk/drag-drop';
import { Component, ChangeDetectionStrategy } from '@angular/core';

import { EquipmentComponent } from './components/equipment/equipment.component';
import { InventoryComponent } from './components/inventory/inventory.component';
import { ItemBrowserComponent } from './components/item-browser/item-browser.component';
import { ItemDetailComponent } from './components/item-detail/item-detail.component';
import { PetInfoComponent } from './components/pet-info/pet-info.component';

@Component({
  selector: 'app-items-page',
  templateUrl: './items.page.component.html',
  styleUrls: ['./items.page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    ItemBrowserComponent,
    CdkDropListGroup,
    InventoryComponent,
    EquipmentComponent,
    PetInfoComponent,
    ItemDetailComponent
  ]
})
export class ItemsComponent {
  constructor() {}
}
