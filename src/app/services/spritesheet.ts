/** Columns of the item spritesheet. Keep in sync with `SPRITESHEET_COLUMNS` in scripts/items.py and `--spritesheet-columns` in variables.css. */
export const SPRITESHEET_COLUMNS = 64;

/** The column and row of an icon in the item spritesheet, which is a grid filled row by row. */
export function spritesheetCell(iconIndex: number): { column: number; row: number } {
  return {
    column: iconIndex % SPRITESHEET_COLUMNS,
    row: Math.floor(iconIndex / SPRITESHEET_COLUMNS)
  };
}
