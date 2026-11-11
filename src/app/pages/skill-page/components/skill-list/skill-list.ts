import { Component, computed, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { LevelStepper } from '~components/level-stepper/level-stepper';
import { SkillTile } from '~pages/skill-page/components/skill/skill-tile';
import { SkillTalents, CharacterStore } from '~services';

@Component({
  selector: 'app-skill-list',
  templateUrl: './skill-list.html',
  styleUrls: ['./skill-list.scss'],
  imports: [Card, SkillTile, LevelStepper]
})
export class SkillList {
  private characterService = inject(CharacterStore);
  private skillTalentService = inject(SkillTalents);

  readonly character = this.characterService.character;
  readonly skills = computed(() => this.character().skills);
  readonly selectedSkillID = this.skillTalentService.selectedSkill;
  readonly selectedSkillName = computed(() =>
    this.skillTalentService.getSkillName(this.selectedSkillID())
  );

  onSKillClick(skillID: number): void {
    this.skillTalentService.setSelectedSkill(skillID);
  }

  setSelectedSkillLevel(level: number): void {
    const skills = this.skills();
    const skillID = this.selectedSkillID();
    skills[skillID].value = this.skillTalentService.getXpForLevel(skillID, level);

    this.characterService.$character.next({ ...this.character(), skills });

    // Update the localstorage after changing a skill
    this.characterService.store();
  }

  getSkillLevel(skillID: number): number {
    return this.skillTalentService.getLevelByXp(skillID, this.skills()[skillID].value);
  }
}
