import {
  Component,
  HostBinding,
  Input,
  OnInit,
  ChangeDetectionStrategy,
  inject
} from '@angular/core';

import { SkillTalentService } from 'src/app/services/skill-talent.service';
import { InventoryComponent } from '~pages/items/components/inventory/inventory.component';

@Component({
  selector: 'app-skill',
  templateUrl: './skill.component.html',
  styleUrls: ['./skill.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [InventoryComponent]
})
export class SkillComponent {
  private skillTalentService = inject(SkillTalentService);

  private _skillID: number;
  private _value: number;

  @HostBinding('class.selected')
  @Input()
  selected: boolean = false;

  @HostBinding('class.maxed')
  @Input()
  maxed: boolean = false;

  @Input() set skillID(value) {
    this._skillID = value;
  }

  @Input() set value(value) {
    this._value = value;
  }

  get skillID(): number {
    return this._skillID;
  }

  get value(): number {
    return this._value;
  }
}
