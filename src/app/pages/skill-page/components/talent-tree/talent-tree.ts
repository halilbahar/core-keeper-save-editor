import { Component, computed, effect, inject } from '@angular/core';

import { Card } from '~components/card/card';
import { Skill } from '~models';
import { Talent } from '~pages/skill-page/components/talent/talent';
import { CharacterStore, SkillTalents } from '~services';

@Component({
  selector: 'app-talent-tree',
  templateUrl: './talent-tree.html',
  styleUrls: ['./talent-tree.css'],
  imports: [Card, Talent]
})
export class TalentTree {
  private characterService = inject(CharacterStore);
  private skillTalentService = inject(SkillTalents);

  readonly selectedSkillId = this.skillTalentService.selectedSkill;

  readonly selectedSkillLevel = computed(() => {
    const id = this.selectedSkillId();
    const skill = this.characterService.character().skills.find(s => s.skillID === id);
    return skill ? this.skillTalentService.getLevelByXp(id, skill.value) : 0;
  });

  /** The tree is edited in place, so this recomputes on every character emission. */
  readonly selectedSkillTalentTree = computed(
    () => {
      const id = this.selectedSkillId();
      const tree = this.characterService
        .character()
        .skillTalentTreeDatas.find(t => t.skillTreeID === id);
      while (tree && tree.points.length < 8) {
        tree.points.push(0);
      }
      return tree;
    },
    { equal: () => false }
  );

  readonly points = computed(() => [...(this.selectedSkillTalentTree()?.points ?? [])]);

  private readonly pointsForLevel = computed(() => {
    const level = this.selectedSkillLevel();
    return level >= 100 ? 25 : Math.floor(level / 5);
  });

  readonly pointsToSpend = computed(() => {
    const allowed = this.pointsForLevel();
    const spent = this.points().reduce((sum, point) => sum + point, 0);
    // The game can have given more points than this formula, see the effect below
    return Math.max(0, allowed - spent);
  });

  readonly blocked = computed(() => {
    const points = this.points();
    const first = points[0] !== 5;
    const second = points[1] !== 5;
    const third = points[2] !== 5;
    const fourth = points[3] !== 5;
    const fifth = points[4] !== 5;
    const sixth = points[5] !== 5;
    return [false, first, first, second, second && third, third, fourth && fifth, fifth && sixth];
  });

  constructor() {
    // Lowering a level below its spent points resets the tree. Only then: real saves have trees with more points than
    // `pointsForLevel` knows of, and just looking at one must not change it.
    let last: { skills: Skill[]; id: number; level: number } | undefined;
    effect(() => {
      const tree = this.selectedSkillTalentTree();
      const { skills } = this.characterService.character();
      const [id, level] = [this.selectedSkillId(), this.selectedSkillLevel()];
      const wasLowered = last?.skills === skills && last.id === id && level < last.level;
      last = { skills, id, level };
      const spent = this.points().reduce((sum, point) => sum + point, 0);
      if (tree && wasLowered && spent > this.pointsForLevel()) {
        this.resetPoints();
      }
    });
  }

  onTalentIncrease({ index }: { index: number }) {
    if (this.blocked()[index] || this.pointsToSpend() <= 0) return;

    this.selectedSkillTalentTree().points[index]++;
    this.save();
  }

  onResetButtonClick(): void {
    this.resetPoints();
  }

  private resetPoints(): void {
    const tree = this.selectedSkillTalentTree();
    tree.points = tree.points.map(() => 0);
    this.save();
  }

  private save(): void {
    this.characterService.store();
    this.characterService.notifyChanged();
  }
}
