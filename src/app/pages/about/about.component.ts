import { Component, ChangeDetectionStrategy } from '@angular/core';

import PackageJson from 'package.json';
import { CardComponent } from '~components/card/card.component';

@Component({
  selector: 'app-about',
  templateUrl: './about.component.html',
  styleUrls: ['./about.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardComponent]
})
export class AboutComponent {
  version: string = PackageJson.version;
  constructor() {}
}
