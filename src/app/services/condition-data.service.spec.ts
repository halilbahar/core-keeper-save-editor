import { ConditionDataService } from './condition-data.service';

describe('ConditionDataService', () => {
  const service = new ConditionDataService();

  // Look conditions up by their template so the tests survive id changes in a data update.
  const idOf = (template: string) =>
    +Object.keys(service.conditionLabels).find(
      k => service.conditionLabels[k].description === template
    );
  const flat = idOf('{0:0} armor');
  const tenth = idOf('{0:1}% armor');

  it('returns descriptions without a placeholder unchanged', () => {
    const [id, label] = Object.entries(service.conditionLabels).find(
      ([, c]) => !/\{0:[0-3]}/.test(c.description)
    );
    expect(service.transformConditionIdsToLabel([{ id: +id, value: 5 }], 'item')).toEqual([
      [label.description, label.isUnique, undefined]
    ]);
  });

  it('fills {0:0} with the raw value', () => {
    expect(service.transformConditionIdsToLabel([{ id: flat, value: 30 }], 'item')[0][0]).toBe(
      '+30 armor'
    );
  });

  it('divides {0:1} by 10 in item mode and keeps it raw in skill mode', () => {
    expect(service.transformConditionIdsToLabel([{ id: tenth, value: 30 }], 'item')[0][0]).toBe(
      '+3% armor'
    );
    expect(service.transformConditionIdsToLabel([{ id: tenth, value: 30 }], 'skill')[0][0]).toBe(
      '+30% armor'
    );
  });

  it('prints negative values with a minus and no plus', () => {
    expect(service.transformConditionIdsToLabel([{ id: flat, value: -7 }], 'item')[0][0]).toBe(
      '-7 armor'
    );
  });

  it('calculates the 15% reinforcement bonus', () => {
    expect(
      service.transformConditionIdsToLabel([{ id: flat, value: 100 }], 'item', true)[0][2]
    ).toBe('(+15)');
    expect(
      service.transformConditionIdsToLabel([{ id: tenth, value: 100 }], 'item', true)[0][2]
    ).toBe('(+1.5%)');
  });

  it('has no unresolved placeholders in any description', () => {
    for (const label of Object.values(service.conditionLabels)) {
      expect(typeof label.isUnique).toBe('boolean');
      const filled = service.transformConditionIdsToLabel(
        [
          {
            id: +Object.keys(service.conditionLabels).find(
              k => service.conditionLabels[k] === label
            ),
            value: 10
          }
        ],
        'item'
      )[0][0];
      expect(filled).not.toMatch(/\{0:[0-3]}/);
    }
  });
});
