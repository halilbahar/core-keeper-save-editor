import { AsyncPipe, JsonPipe } from '@angular/common';
import { Component, ChangeDetectionStrategy, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { CharacterStore } from '~services';

@Component({
  selector: 'app-debug',
  templateUrl: './debug.html',
  styleUrls: ['./debug.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [Card, AsyncPipe, JsonPipe]
})
export class Debug {
  characterService = inject(CharacterStore);
}
