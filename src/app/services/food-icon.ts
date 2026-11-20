import { inject, Service } from '@angular/core';

import { FoodData, FoodRecipe, FoodVersion } from './food-catalog';
import { ItemCatalog } from './item-catalog';
import { spritesheetCell } from './spritesheet';

const ICON_SIZE = 16;

export const hexToRgb = (hex: string): [number, number, number] => {
  const value = parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

/**
 * The game's ColorReplacer: pixels whose color is exactly one of the `source` colors take the
 * color at the same position in `target`; every other pixel (and the alpha) stays. In place.
 */
export function recolorPixels(pixels: Uint8ClampedArray, source: string[], target: string[]): void {
  const mapping = new Map<number, [number, number, number]>();
  source.forEach((hex, i) => {
    if (target[i]) {
      const [r, g, b] = hexToRgb(hex);
      mapping.set((r << 16) | (g << 8) | b, hexToRgb(target[i]));
    }
  });
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) {
      continue;
    }
    const replacement = mapping.get((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]);
    if (replacement) {
      [pixels[i], pixels[i + 1], pixels[i + 2]] = replacement;
    }
  }
}

/** The 8 colors a dish takes: those of the primary ingredient, then of the secondary one. */
export const recipePalette = (data: FoodData, recipe: FoodRecipe): string[] => [
  ...data.ingredients[recipe.primary].colors,
  ...data.ingredients[recipe.secondary].colors
];

/** Recolored dish icons, drawn from the item spritesheet and cached as data URLs. */
@Service()
export class FoodIcons {
  private items = inject(ItemCatalog);
  private sheet?: Promise<HTMLImageElement>;
  private cache = new Map<string, string>();

  /** Resolves when the spritesheet is decoded and `url` can be used. */
  load(): Promise<unknown> {
    this.sheet ??= new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = 'assets/item-spritesheet.webp';
    });
    return this.sheet;
  }

  /** Data URL of the dish icon in the recipe's colors; `undefined` before `load` resolved. */
  async url(data: FoodData, recipe: FoodRecipe, version: FoodVersion): Promise<string | undefined> {
    const key = `${version.objectID}:${recipe.variation}`;
    let url = this.cache.get(key);
    if (url === undefined) {
      const sheet = await this.load();
      const iconIndex = this.items.getData(version.objectID)?.iconIndex;
      const canvas = document.createElement('canvas');
      const cell = spritesheetCell(iconIndex ?? 0);
      canvas.width = canvas.height = ICON_SIZE;
      const context = canvas.getContext('2d');
      if (!context || iconIndex === undefined) {
        return undefined;
      }
      context.drawImage(
        sheet as HTMLImageElement,
        cell.column * ICON_SIZE,
        cell.row * ICON_SIZE,
        ICON_SIZE,
        ICON_SIZE,
        0,
        0,
        ICON_SIZE,
        ICON_SIZE
      );
      const image = context.getImageData(0, 0, ICON_SIZE, ICON_SIZE);
      recolorPixels(image.data, data.dishColors[version.objectID], recipePalette(data, recipe));
      context.putImageData(image, 0, 0);
      url = canvas.toDataURL();
      this.cache.set(key, url);
    }
    return url;
  }
}
