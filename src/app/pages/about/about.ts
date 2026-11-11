import { Component, ChangeDetectionStrategy } from '@angular/core';

import PackageJson from 'package.json';
import { Card } from '~components/card/card';

@Component({
  selector: 'app-about',
  templateUrl: './about.html',
  styleUrls: ['./about.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [Card]
})
export class About {
  version: string = PackageJson.version;
  constructor() {}
}
