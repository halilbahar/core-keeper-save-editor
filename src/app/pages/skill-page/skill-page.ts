import { Component, ChangeDetectionStrategy } from '@angular/core';

import { SkillList } from './components/skill-list/skill-list';
import { TalentTree } from './components/talent-tree/talent-tree';

@Component({
  selector: 'app-skill-page',
  templateUrl: './skill-page.html',
  styleUrls: ['./skill-page.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [SkillList, TalentTree]
})
export class SkillPage {
  constructor() {}
}
