import { Character } from '~models';

import { stringifySave } from './save-codec';
import { characterProblem, collapseLayout, expandLayout } from './save-layout';

const MODDED = 40000;
const slot = (objectID: number) => ({ objectID, amount: 1, variation: 0, variationUpdateCount: 0 });

function character(extra: Partial<Character> = {}): Character {
  return {
    version: 18,
    characterCustomization: { name: { bytes: { offset0000: {} } } },
    skills: [
      { skillID: 10, value: 5 },
      { skillID: 1, value: 7 }
    ],
    skillTalentTreeDatas: [{ skillTreeID: 1, points: [5, 0, 5] }],
    inventory: [slot(1), slot(0), slot(MODDED)],
    ...extra
  } as unknown as Character;
}

const current = () =>
  character({
    inventoryObjectNames: ['CopperShovel', '', 'MyMod:Sword'],
    inventoryAuxData: Array.from({ length: 3 }, () => ({ index: 0, data: '' })),
    lockedObjects: [false, false, true]
  });

describe('save layout', () => {
  it.each([
    ['current', current],
    ['older', () => character()]
  ])('undoes everything it added to an unedited %s save', (_, create) => {
    const save = create();
    const before = stringifySave(save);
    const layout = expandLayout(save);
    expect(save.inventory).toHaveLength(130);
    expect(save.skills).toHaveLength(12);
    expect(stringifySave(collapseLayout(save, layout))).toBe(before);
  });

  it('never adds a name list to a save without one', () => {
    const save = character();
    const layout = expandLayout(save);
    save.inventory[5] = slot(1);
    expect('inventoryObjectNames' in collapseLayout(save, layout)).toBe(false);
  });

  it('clears the last session, so the game does not keep the inventory of the world file', () => {
    const lastActiveSession = {
      Value: { x: 1111111111, y: 2222222222, z: 3333333333, w: 4000000000 }
    };
    const save = character({ lastActiveSession });
    const result = collapseLayout(save, expandLayout(save));
    expect(result.lastActiveSession).toEqual({ Value: { x: 0, y: 0, z: 0, w: 0 } });
    expect(save.lastActiveSession.Value.x).toBe(1111111111);
  });

  it('never adds a last session to a save without one', () => {
    const save = character();
    expect('lastActiveSession' in collapseLayout(save, expandLayout(save))).toBe(false);
  });

  it('grows all lists together up to the last used slot', () => {
    const save = current();
    const layout = expandLayout(save);
    save.inventory[83] = slot(110);
    const result = collapseLayout(save, layout);
    expect(result.inventory).toHaveLength(84);
    expect(result.inventoryObjectNames).toHaveLength(84);
    expect(result.inventoryObjectNames[83]).toBe('Torch');
    expect(result.inventoryAuxData).toHaveLength(84);
    expect(result.lockedObjects).toHaveLength(84);
  });

  it('corrects blank and outdated names, and keeps the name of an unknown ID', () => {
    const save = current();
    const layout = expandLayout(save);
    save.inventoryObjectNames = ['', 'Torch', 'MyMod:Sword'];
    expect(collapseLayout(save, layout).inventoryObjectNames).toEqual([
      'CopperShovel',
      '',
      'MyMod:Sword'
    ]);
  });

  it('adds skills and talents once they are used', () => {
    const save = current();
    const layout = expandLayout(save);
    save.skills[4].value = 100;
    save.skillTalentTreeDatas[4].points[1] = 2;
    save.skillTalentTreeDatas[1].points[4] = 1;
    const result = collapseLayout(save, layout);
    expect(result.skills.map(s => s.skillID)).toEqual([10, 1, 4]);
    expect(result.skillTalentTreeDatas).toEqual([
      { skillTreeID: 1, points: [5, 0, 5, 0, 1] },
      { skillTreeID: 4, points: [0, 2] }
    ]);
  });

  it('says why a file is no character', () => {
    expect(characterProblem(current())).toBeNull();
    expect(characterProblem(character())).toBeNull();
    for (const bad of [null, 5, [], {}, character({ skills: undefined }), { inventory: [1] }]) {
      expect(characterProblem(bad)).toEqual(expect.any(String));
    }
  });
});
