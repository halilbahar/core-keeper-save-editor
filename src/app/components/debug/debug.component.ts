import { AsyncPipe, JsonPipe } from '@angular/common';
import { Component, ChangeDetectionStrategy, inject } from '@angular/core';

import { CardComponent } from '~components/card/card.component';
import { CharacterService } from '~services';

@Component({
  selector: 'app-debug',
  templateUrl: './debug.component.html',
  styleUrls: ['./debug.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardComponent, AsyncPipe, JsonPipe]
})
export class DebugComponent {
  characterService = inject(CharacterService);
}
