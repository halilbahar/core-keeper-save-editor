import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { tap } from 'rxjs';

import { Card } from '~components/card/card';
import { LevelStepper } from '~components/level-stepper/level-stepper';
import { Character, Skill } from '~models';
import { SkillTile } from '~pages/skill-page/components/skill/skill-tile';
import { SkillTalents, CharacterStore } from '~services';

@UntilDestroy()
@Component({
  selector: 'app-skill-list',
  templateUrl: './skill-list.html',
  styleUrls: ['./skill-list.scss'],
  imports: [Card, SkillTile, LevelStepper]
})
export class SkillList implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  private characterService = inject(CharacterStore);
  private skillTalentService = inject(SkillTalents);

  skills: Skill[];
  character: Character;
  selectedSkillID: number;

  ngOnInit(): void {
    this.characterService.$character
      .pipe(
        untilDestroyed(this),
        tap(() => this.cdr.markForCheck())
      )
      .subscribe(value => {
        this.skills = value.skills;
        this.character = value;
      });
    this.skillTalentService.$selectedSkill
      .pipe(
        untilDestroyed(this),
        tap(() => this.cdr.markForCheck())
      )
      .subscribe(value => {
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
