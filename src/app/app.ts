import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';

import { FirstVisitDisclaimer } from '~components/dialog/first-visit-disclaimer/first-visit-disclaimer';
import { environment } from '~env';

import { Debug } from './components/debug/debug';
import { Tab } from './components/tab-group/tab/tab';
import { TabGroup } from './components/tab-group/tab-group';
import { About } from './pages/about/about';
import { CharacterPage } from './pages/character/character-page';
import { Help } from './pages/help/help';
import { ItemsPage } from './pages/items/items-page';
import { PetsPage } from './pages/pets-page/pets-page';
import { SkillPage } from './pages/skill-page/skill-page';
import { Dialog } from './services/dialog';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrls: ['./app.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TabGroup, Tab, ItemsPage, SkillPage, PetsPage, CharacterPage, About, Help, Debug]
})
export class App implements OnInit {
  private dialogService = inject(Dialog);

  prod = environment.production;

  ngOnInit(): void {
    const key = 'core-keeper-save-editor.disclaimer';
    const disclaimer = window.localStorage.getItem(key);
    if (!disclaimer) {
      this.dialogService
        .open(FirstVisitDisclaimer)
        .afterClosed()
        .subscribe(() => window.localStorage.setItem(key, '1'));
    }
  }
}
