import {
  parseSave,
  saveNumberText,
  saveStringText,
  stringifySave,
  toSaveNumber,
  toSaveString
} from './save-codec';

const roundTrip = (text: string) => stringifySave(parseSave(text));

describe('save codec', () => {
  it.each([
    '{"m_low":-7443251816652241137,"m_high":9036737938508793755}',
    '[9223372036854775807,-9223372036854775808,18446744073709551615]',
    '[9007199254740991,9007199254740993]',
    '{"Duration":0.0,"Timer":-424.1499938964844,"a":600.0,"b":-396.95001220703125}',
    '{"Duration":Infinity,"a":-Infinity,"b":NaN}',
    '[-0,1e5,1E+5,1.50,0.1]',
    '["text with 7443251816652241137 and Infinity","\\"-7443251816652241137\\"","\\\\"]',
    '["%Infinity%","%5%","%%5%","%%%0.0%","100%"]',
    '{"data":"{\\"stableTypeHash\\":9923282613123898873,\\"data\\":[\\"{\\\\\\"Points\\\\\\":0}\\"]}"}'
  ])('writes %s back byte for byte', text => {
    expect(roundTrip(text)).toBe(text);
  });

  it('keeps ordinary numbers as numbers and unsafe ones exact', () => {
    const parsed = parseSave<{ a: number; b: string; c: string }>(
      '{"a":12,"b":-7443251816652241137,"c":"-7443251816652241137"}'
    );
    expect(parsed.a).toBe(12);
    expect(saveNumberText(parsed.b)).toBe('-7443251816652241137');
    expect(parsed.c).toBe('-7443251816652241137');
    expect(saveNumberText(toSaveNumber('9923282613123898873'))).toBe('9923282613123898873');
  });

  it('writes text that looks like a marked number as text', () => {
    for (const text of ['%5%', '%%5%', '%Infinity%', '50%', 'Rex']) {
      const stored = toSaveString(text);
      expect(saveStringText(stored)).toBe(text);
      expect(stringifySave([stored])).toBe(JSON.stringify([text]));
    }
  });

  it.each(['', '{', 'hello', '{"a":01}', '{"a":1.2.3}', '{"a":Infinit}'])('rejects %j', text => {
    expect(() => parseSave(text)).toThrow(SyntaxError);
  });
});
