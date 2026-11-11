import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';

import { FirstVisitDisclaimerComponent } from '~components/dialog/first-visit-disclaimer/first-visit-disclaimer.component';
import { environment } from '~env';

import { DebugComponent } from './components/debug/debug.component';
import { TabComponent } from './components/tab-group/tab/tab.component';
import { TabGroupComponent } from './components/tab-group/tab-group.component';
import { AboutComponent } from './pages/about/about.component';
import { CharacterComponent } from './pages/character/character.component';
import { HelpComponent } from './pages/help/help.component';
import { ItemsComponent } from './pages/items/items.page.component';
import { PetsPageComponent } from './pages/pets-page/pets.page.component';
import { SkillPageComponent } from './pages/skill-page/skill.page.component';
import { DialogService } from './services/dialog.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    TabGroupComponent,
    TabComponent,
    ItemsComponent,
    SkillPageComponent,
    PetsPageComponent,
    CharacterComponent,
    AboutComponent,
    HelpComponent,
    DebugComponent
  ]
})
export class AppComponent implements OnInit {
  private dialogService = inject(DialogService);

  prod = environment.production;

  ngOnInit(): void {
    const key = 'core-keeper-save-editor.disclaimer';
    const disclaimer = window.localStorage.getItem(key);
    if (!disclaimer) {
      this.dialogService
        .open(FirstVisitDisclaimerComponent)
        .afterClosed()
        .subscribe(() => window.localStorage.setItem(key, '1'));
    }
  }
}
