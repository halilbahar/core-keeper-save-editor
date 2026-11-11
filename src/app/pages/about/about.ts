import { Component } from '@angular/core';

import PackageJson from 'package.json';
import { Card } from '~components/card/card';

@Component({
  selector: 'app-about',
  templateUrl: './about.html',
  styleUrls: ['./about.scss'],
  imports: [Card]
})
export class About {
  version: string = PackageJson.version;
  constructor() {}
}
