import {
  Component,
  HostBinding,
  Input,
  OnInit,
  ChangeDetectionStrategy,
  input
} from '@angular/core';

import { InventoryComponent } from '~pages/items/components/inventory/inventory.component';

@Component({
  selector: 'app-tab',
  templateUrl: './tab.component.html',
  styleUrls: ['./tab.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [InventoryComponent]
})
export class TabComponent {
  private _active = false;

  @HostBinding('class') classes = 'hidden';
  readonly navItemTitle = input<string>();

  @Input() set active(value: boolean) {
    this._active = value;
    this.classes = value ? 'block' : 'hidden';
  }

  get active(): boolean {
    return this._active;
  }
}
