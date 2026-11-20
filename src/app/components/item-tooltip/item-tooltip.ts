import { Component, OnInit, computed, input, inject, signal } from '@angular/core';

import { ItemDetail, SetBonusDetail } from '~models';
import { FoodCatalog, isCookedFoodId, ItemCatalog, ItemSets } from '~services';

@Component({
  selector: 'app-item-tooltip',
  host: {
    '[class.tooltip]': 'tooltip'
  },
  templateUrl: './item-tooltip.html',
  styleUrls: ['./item-tooltip.css']
})
export class ItemTooltip implements OnInit {
  private itemDataService = inject(ItemCatalog);
  private itemSetService = inject(ItemSets);
  private foodCatalog = inject(FoodCatalog);

  itemDetail: ItemDetail;
  isInvalidItem: boolean;
  setBonusDetail: SetBonusDetail;
  readonly objectId = input.required<number>();
  /** Saved variation; for cooked food it tells which recipe the dish is. */
  readonly variation = input<number>();
  /** The recipe of a cooked dish, once loaded: its name, effects and ingredients. */
  readonly dish = signal<{ name: string; effects: string[]; ingredients: string } | undefined>(
    undefined
  );
  readonly description = computed(() => this.itemDataService.description(this.objectId()));
  readonly displayReinforcementBonus = input<boolean>(false);

  tooltip = true;

  ngOnInit(): void {
    this.itemDetail = this.itemDataService.getItemDetail(this.objectId());
    this.isInvalidItem = this.itemDetail == null;
    this.setBonusDetail = this.itemSetService.getSetBonusDetail(this.objectId());
    this.loadDish();
  }

  private async loadDish(): Promise<void> {
    const variation = this.variation();
    if (!variation || !isCookedFoodId(this.objectId())) {
      return;
    }
    const data = await this.foodCatalog.load();
    const recipe = await this.foodCatalog.recipeByVariation(variation);
    const version = recipe?.versions.find(v => v.objectID === this.objectId());
    if (recipe && version) {
      this.dish.set({
        name: version.name,
        effects: this.foodCatalog.describe(version.conditions),
        ingredients: `${data.ingredients[recipe.primary].name} + ${data.ingredients[recipe.secondary].name}`
      });
    }
  }
}
