import { Component, ChangeDetectionStrategy } from '@angular/core';

import { CharacterService } from '~services';

@Component({
  selector: 'app-debug',
  templateUrl: './debug.component.html',
  styleUrls: ['./debug.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class DebugComponent {
  constructor(public characterService: CharacterService) {}
}
