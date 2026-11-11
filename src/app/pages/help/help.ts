import { Component, ChangeDetectionStrategy } from '@angular/core';

import { Card } from '~components/card/card';

@Component({
  selector: 'app-help',
  templateUrl: './help.html',
  styleUrls: ['./help.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [Card]
})
export class Help {}
