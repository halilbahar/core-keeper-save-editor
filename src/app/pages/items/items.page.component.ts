import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-items-page',
  templateUrl: './items.page.component.html',
  styleUrls: ['./items.page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class ItemsComponent {
  constructor() {}
}
