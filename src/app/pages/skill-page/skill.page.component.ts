import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-skill-page',
  templateUrl: './skill.page.component.html',
  styleUrls: ['./skill.page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class SkillPageComponent {
  constructor() {}
}
