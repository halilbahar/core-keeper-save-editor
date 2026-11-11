import { Service } from '@angular/core';
import { Subject } from 'rxjs';

/** Lets pages ask the tab group to open another tab by its title. */
@Service()
export class TabNavigation {
  $open = new Subject<string>();
}
