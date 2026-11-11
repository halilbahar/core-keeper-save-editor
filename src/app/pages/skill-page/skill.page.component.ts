import { Component, ChangeDetectionStrategy } from '@angular/core';

import { SkillListComponent } from './components/skill-list/skill-list.component';
import { TalentTreeComponent } from './components/talent-tree/talent-tree.component';

@Component({
  selector: 'app-skill-page',
  templateUrl: './skill.page.component.html',
  styleUrls: ['./skill.page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [SkillListComponent, TalentTreeComponent]
})
export class SkillPageComponent {
  constructor() {}
}
