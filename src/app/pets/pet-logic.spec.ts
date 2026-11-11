import {
  availablePoints,
  getPetName,
  getPetTalents,
  levelFromXp,
  parseAux,
  resetTalents,
  serializeAux,
  setPetName,
  setPetTalents,
  talentEffectValue,
  toggleTalent
} from './pet-logic';

const table = {
  xpForLevel: [0, 200, 599, 1394, 2977, 6132, 12421, 24955, 49934, 99718],
  talentPointsForLevel: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5]
};

const aux =
  '{"prefabs":[{"prefabHash":2811915185,"types":[{"stableTypeHash":9923282613123898873,"data":["Cat"]}]},{"prefabHash":1145011307,"types":[{"stableTypeHash":13695103918181693450,"data":["5"]},{"stableTypeHash":16038764625220822319,"data":["{\\"Talent\\":10,\\"Points\\":1}","{\\"Talent\\":2,\\"Points\\":0}"]}]}]}';

describe('pet logic', () => {
  it('computes level and points', () => {
    expect(levelFromXp(0, table)).toBe(0);
    expect(levelFromXp(199, table)).toBe(0);
    expect(levelFromXp(200, table)).toBe(1);
    expect(levelFromXp(99722, table)).toBe(9);
    expect(availablePoints(99722, [{ Talent: 1, Points: 1 }], table)).toBe(4);
    expect(availablePoints(0, [{ Talent: 1, Points: 1 }], table)).toBe(0);
  });

  it('round-trips aux data without touching big hashes', () => {
    expect(serializeAux(parseAux(aux))).toBe(aux);
  });

  it('reads and edits name and talents only', () => {
    const parsed = parseAux(aux);
    expect(getPetName(parsed)).toBe('Cat');
    const talents = getPetTalents(parsed);
    expect(talents).toEqual([
      { Talent: 10, Points: 1 },
      { Talent: 2, Points: 0 }
    ]);
    setPetName(parsed, 'Rex');
    setPetTalents(parsed, toggleTalent(talents, 1, 1));
    const out = serializeAux(parsed);
    expect(out).toContain('"data":["Rex"]');
    expect(out).toContain('13695103918181693450,"data":["5"]');
    expect(getPetTalents(parseAux(out)).map(t => t.Points)).toEqual([1, 1]);
  });

  it('toggles within available points and resets', () => {
    const entries = [
      { Talent: 1, Points: 0 },
      { Talent: 2, Points: 1 }
    ];
    expect(toggleTalent(entries, 0, 0)).toBe(entries);
    expect(toggleTalent(entries, 1, 0)[1].Points).toBe(0);
    expect(resetTalents(entries).every(e => e.Points === 0)).toBe(true);
  });

  it('computes effect values', () => {
    const talent = {
      conditionId: 1,
      value: 300,
      buffValue: 30,
      multiplierOverrides: { '1228': 0.5 }
    };
    expect(talentEffectValue(talent, 'Melee', 1222)).toBe(300);
    expect(talentEffectValue(talent, 'Buff', 1231)).toBe(30);
    expect(talentEffectValue(talent, 'Buff', 1228)).toBe(15);
  });
});
