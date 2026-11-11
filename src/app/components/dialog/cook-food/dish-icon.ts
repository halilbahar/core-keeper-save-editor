import { Component, computed, inject, input, resource } from '@angular/core';

import { FoodData, FoodIcons, FoodRecipe, FoodTier } from '~services';

/** A dish icon recolored for its recipe; 16x16 pixels scaled up by `scale`. */
@Component({
  selector: 'app-dish-icon',
  host: {
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    class: 'inline-block shrink-0'
  },
  template: `
    @if (this.icon.value(); as url) {
      <img
        [src]="url"
        alt=""
        class="pixelated"
        [style.width.px]="size()"
        [style.height.px]="size()" />
    }
  `,
  styles: '.pixelated { image-rendering: pixelated; object-fit: contain; }'
})
export class DishIcon {
  private icons = inject(FoodIcons);

  readonly data = input.required<FoodData>();
  readonly recipe = input.required<FoodRecipe>();
  readonly tier = input<FoodTier>(0);
  readonly scale = input(3);

  readonly size = computed(() => 16 * this.scale());

  readonly icon = resource({
    params: () => ({ data: this.data(), recipe: this.recipe(), tier: this.tier() }),
    loader: ({ params }) =>
      this.icons.url(params.data, params.recipe, params.recipe.versions[params.tier])
  });
}
