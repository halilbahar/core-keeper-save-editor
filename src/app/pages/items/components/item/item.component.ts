import { CdkDrag } from '@angular/cdk/drag-drop';
import { Component, ChangeDetectionStrategy, computed, input, inject } from '@angular/core';

import { ItemTooltipDirective } from '~directives/item-tooltip.directive';
import { ItemData } from '~models';
import { ItemDataService, SelectedItemService } from '~services';

export interface ItemOptions {
  scale?: number;
  objectID: number;
  amount?: number;
  skin?: number;
  placeholder?: number;
  isSelected?: boolean;
}

@Component({
  selector: 'app-item',
  host: {
    '[style]': 'style()'
  },
  templateUrl: './item.component.html',
  styleUrls: ['./item.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CdkDrag, ItemTooltipDirective]
})
export class ItemComponent {
  private itemDataService = inject(ItemDataService);
  selectedItemService = inject(SelectedItemService);

  readonly options = input.required<ItemOptions>();
  readonly drag = input<boolean>(true);
  readonly hide = input<boolean>(false);

  readonly scale = computed(() => this.options().scale ?? 1);
  readonly objectID = computed(() => this.options().objectID);
  readonly amount = computed(() => this.options().amount);
  readonly placeholder = computed(() => this.options().placeholder ?? -1);

  readonly itemData = computed<ItemData>(() => this.itemDataService.getData(this.objectID()));
  /** If itemData is null and the objectID is not 0. If it is zero itemData is also null */
  readonly isItemInvalid = computed(() => this.itemData() == null && this.objectID() !== 0);

  /** Preview of the pet's skin, shown instead of the default icon. */
  readonly skinUrl = computed(() => {
    const { skin, objectID } = this.options();
    return skin == null ? null : `assets/pets/skins/${objectID}_${skin}.png`;
  });

  /** Durability and the reinforcement above 100% as percentages, null when not applicable. */
  private readonly progress = computed(() => {
    const amount = this.amount();
    const initialAmount = this.itemData()?.initialAmount;
    if (!amount || !(initialAmount > 1)) {
      return { durability: null, reinforcement: null };
    }
    const percent = (amount / initialAmount) * 100;
    if (percent > 100) {
      return { durability: 100, reinforcement: percent - 100 <= 100 ? percent - 100 : 100 };
    }
    return { durability: percent, reinforcement: null };
  });

  readonly durabilityProgress = computed<number | null>(() => this.progress().durability);
  readonly reinforcementProgress = computed<number | null>(() => this.progress().reinforcement);
  readonly isReinforced = computed(() => this.reinforcementProgress() != null);
  readonly durabilityBarColor = computed(() => {
    const progress = this.durabilityProgress();
    return progress == null ? null : this.mapColor(progress);
  });

  readonly style = computed(() => {
    let rarity = this.itemData()?.rarity;
    // Poor: -1 and Common: 0 have the same border
    if (rarity == null || rarity == -1) {
      rarity = 0;
    }
    // If the item is selected, use the -1 border (selected item border)
    if (this.options().isSelected) {
      rarity = -1;
    }

    const backgroundColor = this.placeholder() !== -1 ? 'transparent' : '#3d260d';
    const borderUrl = `url("assets/border/item/${rarity}.png")`;
    return `--individual-scale: ${this.scale()}; --background: ${backgroundColor}; --border: ${borderUrl}`;
  });

  private mapColor(progress: number): string {
    const fullDurability = { r: 0, g: 240, b: 105 };
    const lowDurability = { r: 245, g: 0, b: 65 };

    const r =
      lowDurability.r - Math.round(Math.abs(fullDurability.r - lowDurability.r) * 0.01 * progress);
    const g =
      lowDurability.g + Math.round(Math.abs(fullDurability.g - lowDurability.g) * 0.01 * progress);
    const b =
      lowDurability.b + Math.round(Math.abs(fullDurability.b - lowDurability.b) * 0.01 * progress);

    return `rgb(${r},${g},${b})`;
  }
}
