import {
  availablePoints,
  createPetAux,
  talentId,
  usesPetAddresses,
  getPetName,
  getPetSkin,
  setPetSkin,
  setTalent,
  getPetTalents,
  levelFromXp,
  xpForLevel,
  parseAux,
  resetTalents,
  serializeAux,
  setPetName,
  setPetTalents,
  talentEffectValue,
  toggleTalent,
  canToggleTalent
} from './pet-logic';

const table = {
  xpForLevel: [0, 200, 599, 1394, 2977, 6132, 12421, 24955, 49934, 99718],
  talentPointsForLevel: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5]
};

const aux =
  '{"prefabs":[{"prefabHash":2811915185,"types":[{"stableTypeHash":9923282613123898873,"data":["Cat"]}]},{"prefabHash":1145011307,"types":[{"stableTypeHash":13695103918181693450,"data":["5"]},{"stableTypeHash":16038764625220822319,"data":["{\\"Talent\\":10,\\"Points\\":1}","{\\"Talent\\":2,\\"Points\\":0}"]}]}]}';

describe('pet logic', () => {
  it('computes level and points', () => {
    expect(levelFromXp(0, table)).toBe(1);
    expect(levelFromXp(199, table)).toBe(1);
    expect(levelFromXp(200, table)).toBe(2);
    expect(levelFromXp(99722, table)).toBe(10);
    expect(xpForLevel(10, table)).toBe(99718);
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

describe('createPetAux', () => {
  it('creates a parseable aux with 9 unspent talents from the pool', () => {
    const pool = [15, 2, 3];
    const aux = parseAux(serializeAux(createPetAux(1222, { talentPool: pool, skinCount: 8 }, 12)));
    const entries = getPetTalents(aux);
    expect(getPetName(aux)).toBe('');
    expect(entries.length).toBe(9);
    expect(entries.every(e => e.Points === 0 && pool.includes(e.Talent))).toBe(true);
  });

  it('edits skin and swaps a talent keeping points', () => {
    const parsed = parseAux(aux);
    expect(getPetSkin(parsed)).toBe(5);
    setPetSkin(parsed, 2, 1222);
    expect(getPetSkin(parseAux(serializeAux(parsed)))).toBe(2);
    expect(setTalent([{ Talent: 1, Points: 1 }], 0, 7)).toEqual([{ Talent: 7, Points: 1 }]);
  });

  it('creates the current format for current saves', () => {
    const pet = { talentPool: [28], skinCount: 8 };
    const json = serializeAux(createPetAux(1261, pet, 18, () => 0.5));
    // Both IDs as the game wrote them for a pet of this kind
    expect(json).toContain(
      '3595814863308092300,"data":["{\\"skinID\\":{\\"m_low\\":-2574724458469510420,\\"m_high\\":-4242194837827793256}}"]'
    );
    expect(json).toContain(
      '{\\"petTalentID\\":{\\"m_low\\":366007764819022775,\\"m_high\\":-2542137796346993397},\\"Points\\":0}'
    );
    const parsed = parseAux(json);
    expect(usesPetAddresses(parsed)).toBe(true);
    expect(getPetSkin(parsed)).toBe(4);
    expect(getPetTalents(parsed).map(talentId)).toEqual(Array(9).fill(28));
    expect(getPetSkin(setPetSkin(parsed, 7, 1261))).toBe(7);
    expect(getPetSkin(setPetSkin(parsed, 99, 1261))).toBe(7);
  });

  it('keeps talents the editor does not know', () => {
    const entry = { petTalentID: { m_low: 1, m_high: 2 }, Points: 1 };
    expect(talentId(entry)).toBeUndefined();
    expect(setTalent([entry], 0, 9999)).toEqual([entry]);
    expect(talentId(setTalent([entry], 0, 3)[0])).toBe(3);
    expect(setTalent([entry], 0, 3)[0].Points).toBe(1);
  });

  it('unlocks talent rows by total spent points', () => {
    const empty = Array.from({ length: 9 }, () => ({ Talent: 1, Points: 0 }));
    // Row 2 and 3 are locked with nothing spent
    expect(canToggleTalent(empty, 3, 5)).toBe(false);
    expect(canToggleTalent(empty, 6, 5)).toBe(false);
    // One point in row 1 unlocks row 2, two points (any rows) unlock row 3
    const one = toggleTalent(empty, 0, 5);
    expect(canToggleTalent(one, 3, 5)).toBe(true);
    expect(canToggleTalent(one, 6, 5)).toBe(false);
    const two = toggleTalent(one, 1, 5);
    expect(canToggleTalent(two, 6, 5)).toBe(true);
    // A point that keeps a higher row unlocked cannot be removed
    const three = toggleTalent(two, 6, 5);
    expect(canToggleTalent(three, 0, 5)).toBe(false);
    expect(toggleTalent(three, 6, 5)[6].Points).toBe(0);
  });
});
