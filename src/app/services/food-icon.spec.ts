import { FoodData } from './food-catalog';
import { hexToRgb, recipePalette, recolorPixels } from './food-icon';

describe('recolorPixels', () => {
  const pixel = (r: number, g: number, b: number, a = 255) => [r, g, b, a];

  it('parses hex colors', () => {
    expect(hexToRgb('#ff8001')).toEqual([255, 128, 1]);
  });

  it('replaces exact source colors by the target at the same position', () => {
    const pixels = new Uint8ClampedArray([...pixel(255, 0, 0), ...pixel(0, 255, 0)]);
    recolorPixels(pixels, ['#ff0000', '#00ff00'], ['#0000ff', '#ffffff']);
    expect([...pixels]).toEqual([...pixel(0, 0, 255), ...pixel(255, 255, 255)]);
  });

  it('keeps other colors and transparent pixels', () => {
    const pixels = new Uint8ClampedArray([...pixel(254, 0, 0), ...pixel(255, 0, 0, 0)]);
    recolorPixels(pixels, ['#ff0000'], ['#0000ff']);
    expect([...pixels]).toEqual([...pixel(254, 0, 0), ...pixel(255, 0, 0, 0)]);
  });

  it('keeps the alpha of recolored pixels', () => {
    const pixels = new Uint8ClampedArray(pixel(255, 0, 0, 128));
    recolorPixels(pixels, ['#ff0000'], ['#0000ff']);
    expect([...pixels]).toEqual(pixel(0, 0, 255, 128));
  });

  it('leaves a color alone when the target is shorter than the source', () => {
    const pixels = new Uint8ClampedArray(pixel(0, 255, 0));
    recolorPixels(pixels, ['#ff0000', '#00ff00'], ['#0000ff']);
    expect([...pixels]).toEqual(pixel(0, 255, 0));
  });
});

describe('recipePalette', () => {
  it('lists the primary ingredient colors, then the secondary ones', () => {
    const data = {
      ingredients: {
        1: { name: 'a', type: 1, colors: ['#111111'] },
        2: { name: 'b', type: 1, colors: ['#222222'] }
      }
    } as unknown as FoodData;
    expect(recipePalette(data, { primary: 2, secondary: 1 } as never)).toEqual([
      '#222222',
      '#111111'
    ]);
  });
});
