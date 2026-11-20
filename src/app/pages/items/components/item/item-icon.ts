import { CdkDrag } from '@angular/cdk/drag-drop';
import { Component, computed, input, inject, resource } from '@angular/core';

import { ItemTooltipTrigger } from '~directives/item-tooltip-trigger';
import { ItemData } from '~models';
import {
  FoodCatalog,
  FoodIcons,
  isCookedFoodId,
  ItemCatalog,
  SelectedItem,
  spritesheetCell
} from '~services';

export interface ItemOptions {
  scale?: number;
  objectID: number;
  amount?: number;
  skin?: number;
  /** Saved variation; for cooked food it identifies the recipe the icon is recolored for. */
  variation?: number;
  placeholder?: number;
  /** Category tag whose silhouette (assets/pouch-hint) an empty slot shows, with `background` as its colour. */
  hint?: number;
  background?: string;
  isSelected?: boolean;
}

@Component({
  selector: 'app-item',
  host: {
    '[style]': 'style()'
  },
  templateUrl: './item-icon.html',
  styleUrls: ['./item-icon.css'],
  imports: [CdkDrag, ItemTooltipTrigger]
})
export class ItemIcon {
  private itemDataService = inject(ItemCatalog);
  private foodCatalog = inject(FoodCatalog);
  private foodIcons = inject(FoodIcons);
  selectedItemService = inject(SelectedItem);

  readonly options = input.required<ItemOptions>();
  readonly drag = input<boolean>(true);
  readonly hide = input<boolean>(false);

  readonly scale = computed(() => this.options().scale ?? 1);
  readonly objectID = computed(() => this.options().objectID);
  readonly amount = computed(() => this.options().amount);
  readonly hint = computed(() => this.options().hint ?? null);
  readonly placeholder = computed(() => this.options().placeholder ?? -1);

  readonly itemData = computed<ItemData>(() => this.itemDataService.getData(this.objectID()));
  /** If itemData is null and the objectID is not 0. If it is zero itemData is also null */
  readonly isItemInvalid = computed(() => this.itemData() == null && this.objectID() !== 0);

  /** Where the icon sits in the spritesheet grid. */
  readonly iconCell = computed(() => spritesheetCell(this.itemData()?.iconIndex ?? 0));

  /** Preview of the pet's skin, shown instead of the default icon. */
  readonly skinUrl = computed(() => {
    const { skin, objectID } = this.options();
    return skin == null ? null : `assets/pets/skins/${objectID}_${skin}.png`;
  });

  /** Cooked food in the colors of its recipe; undefined until it is drawn or when not applicable. */
  private readonly dishUrl = resource({
    params: () => {
      const { objectID, variation } = this.options();
      return variation && isCookedFoodId(objectID) ? { objectID, variation } : undefined;
    },
    loader: async ({ params }) => {
      const data = await this.foodCatalog.load();
      const recipe = await this.foodCatalog.recipeByVariation(params.variation);
      const version = recipe?.versions.find(v => v.objectID === params.objectID);
      return recipe && version ? this.foodIcons.url(data, recipe, version) : undefined;
    }
  });

  /** Image shown instead of the spritesheet icon. */
  readonly customUrl = computed(() => this.skinUrl() ?? this.dishUrl.value() ?? null);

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

    const { hint, background } = this.options();
    const backgroundColor =
      this.placeholder() !== -1 ? 'transparent' : (hint != null && background) || '#3d260d';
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
