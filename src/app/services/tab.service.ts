import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/** Lets pages ask the tab group to open another tab by its title. */
@Injectable({ providedIn: 'root' })
export class TabService {
  $open = new Subject<string>();
}
