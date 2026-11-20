import { SPRITESHEET_COLUMNS, spritesheetCell } from './spritesheet';

describe('spritesheetCell', () => {
  it('fills the grid row by row', () => {
    expect(spritesheetCell(0)).toEqual({ column: 0, row: 0 });
    expect(spritesheetCell(SPRITESHEET_COLUMNS - 1)).toEqual({
      column: SPRITESHEET_COLUMNS - 1,
      row: 0
    });
    expect(spritesheetCell(SPRITESHEET_COLUMNS)).toEqual({ column: 0, row: 1 });
    expect(spritesheetCell(1904)).toEqual({ column: 1904 % SPRITESHEET_COLUMNS, row: 29 });
  });
});
