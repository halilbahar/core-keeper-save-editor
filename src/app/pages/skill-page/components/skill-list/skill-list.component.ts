import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';

import { SkillTalentService } from 'src/app/services/skill-talent.service';
import { CardComponent } from '~components/card/card.component';
import { LevelStepperComponent } from '~components/level-stepper/level-stepper.component';
import { Character, Skill } from '~models';
import { SkillComponent } from '~pages/skill-page/components/skill/skill.component';
import { CharacterService } from '~services';

@UntilDestroy()
@Component({
  selector: 'app-skill-list',
  templateUrl: './skill-list.component.html',
  styleUrls: ['./skill-list.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardComponent, SkillComponent, LevelStepperComponent]
})
export class SkillListComponent implements OnInit {
  private characterService = inject(CharacterService);
  private skillTalentService = inject(SkillTalentService);

  skills: Skill[];
  character: Character;
  selectedSkillID: number;

  ngOnInit(): void {
    this.characterService.$character.pipe(untilDestroyed(this)).subscribe(value => {
      this.skills = value.skills;
      this.character = value;
    });
    this.skillTalentService.$selectedSkill.pipe(untilDestroyed(this)).subscribe(value => {
      this.selectedSkillID = value;
    });
  }

  onSKillClick(skillID: number): void {
    this.skillTalentService.setSelectedSkill(skillID);
  }

  setSelectedSkillLevel(level: number): void {
    this.skills[this.selectedSkillID].value = this.skillTalentService.getXpForLevel(
      this.selectedSkillID,
      level
    );

    this.characterService.$character.next({ ...this.character, skills: this.skills });

    // Update the localstorage after changing a skill
    this.characterService.store();
  }

  getSelectedSkillName(): string {
    return this.skillTalentService.getSkillName(this.selectedSkillID);
  }

  getSkillLevel(skillID: number): number {
    return this.skillTalentService.getLevelByXp(skillID, this.skills[skillID].value);
  }
}
