import { TestBed } from '@angular/core/testing';

import { Soul } from '~enums';
import { CharacterStore } from '~services';

import { CharacterPage } from './character-page';

const input = (props: Partial<HTMLInputElement>) => ({ target: props }) as unknown as Event;

describe('CharacterPage', () => {
  let component: CharacterPage;
  let service: CharacterStore;

  const nameBytes = () => {
    const name = service.$character.value.characterCustomization.name;
    return Array.from(
      { length: 16 },
      (_, i) => name.bytes.offset0000['byte00' + String(i).padStart(2, '0')]
    );
  };

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(CharacterStore);
    component = TestBed.runInInjectionContext(() => new CharacterPage());
  });

  it('reads state from the loaded character and shows the slot as index + 1', () => {
    expect(component.index()).toBe(1);
    expect(component.isHardcore()).toBe(false);
    expect(component.currentName()).toBe('');
  });

  describe('name', () => {
    it('stores utf-8 bytes, the byte length and zero padding', () => {
      component.onNameChange(input({ value: 'Äb' }));
      const name = service.$character.value.characterCustomization.name;
      expect(name.utf8LengthInBytes).toBe(3);
      expect(nameBytes()).toEqual([0xc3, 0x84, 0x62, ...new Array(13).fill(0)]);
    });

    it('shortening a name clears the leftover bytes', () => {
      component.onNameChange(input({ value: 'Halil' }));
      component.onNameChange(input({ value: 'Ha' }));
      expect(nameBytes().slice(2)).toEqual(new Array(14).fill(0));
    });

    it('rejects names longer than 16 bytes and restores the previous one', () => {
      component.onNameChange(input({ value: 'Halil' }));
      const target = { value: 'x'.repeat(17) } as HTMLInputElement;
      component.onNameChange({ target } as unknown as Event);
      expect(target.value).toBe('Halil');
      expect(service.$character.value.characterCustomization.name.utf8LengthInBytes).toBe(5);
    });

    it('decodes the stored bytes when the character changes', () => {
      component.onNameChange(input({ value: 'Äb' }));
      service.notifyChanged();
      expect(component.currentName()).toBe('Äb');
    });
  });

  describe('name in current saves (version 14 and up)', () => {
    const block = (text: string) => {
      const bytes = [...new TextEncoder().encode(text)];
      const keys = Array.from({ length: 30 }, (_, i) => 'byte' + String(i).padStart(4, '0'));
      const entries = keys.map((key, i) => [key, bytes[i] ?? 0]);
      return {
        utf8LengthInBytes: bytes.length,
        bytes: {
          offset0000: Object.fromEntries(entries.slice(0, 16)),
          ...Object.fromEntries(entries.slice(16))
        }
      };
    };

    const load = (text: string) => {
      const character = service.$character.value;
      (character as any).characterCustomizationNew = { name: block(text), role: 9 };
      service.notifyChanged();
      return character;
    };

    it('reads and writes the new block and leaves the old one alone', () => {
      const character = load('Myst');
      const old = structuredClone(character.characterCustomization);
      expect(component.currentName()).toBe('Myst');
      component.onNameChange(input({ value: 'Äb' }));
      expect(character.characterCustomizationNew.name).toEqual(block('Äb'));
      expect(character.characterCustomization).toEqual(old);
    });

    it('shows names longer than 16 bytes and clears all of them', () => {
      const character = load('A name of 22 character');
      expect(component.currentName()).toBe('A name of 22 character');
      component.onNameChange(input({ value: 'Short' }));
      expect(character.characterCustomizationNew.name).toEqual(block('Short'));
    });
  });

  it('toggles hardcore through characterType and persists', () => {
    component.onHardcoreChange(input({ checked: true }));
    expect(service.$character.value.characterType).toBe(1);
    component.onHardcoreChange(input({ checked: false }));
    expect(service.$character.value.characterType).toBe(0);
    expect(
      JSON.parse(localStorage.getItem('core-keeper-save-editor.character')).characterType
    ).toBe(0);
  });

  describe('slot index', () => {
    it('stores the zero based index', () => {
      component.onIndexChange(input({ value: '5' }));
      expect(service.$index.value).toBe(4);
      expect(localStorage.getItem('core-keeper-save-editor.index')).toBe('4');
    });

    it.each(['0', '31'])('rejects %s and restores the shown value', value => {
      const target = { value } as HTMLInputElement;
      component.onIndexChange({ target } as unknown as Event);
      expect(service.$index.value).toBe(0);
      expect(target.value).toBe('1');
    });
  });

  describe('souls', () => {
    it('adds souls sorted and removes them again, resetting disabled soul powers', () => {
      const character = service.$character.value;
      character.collectedSouls = [];
      (character as any).disabledSoulPowers = [1];
      component.onSoulsChange(input({ checked: true }), Soul.Omoroth);
      component.onSoulsChange(input({ checked: true }), Soul.Azeos);
      expect(character.collectedSouls).toEqual([Soul.Azeos, Soul.Omoroth]);
      expect(character.disabledSoulPowers).toEqual([]);

      component.onSoulsChange(input({ checked: false }), Soul.Azeos);
      expect(character.collectedSouls).toEqual([Soul.Omoroth]);
      expect(component.collectedSouls()).toEqual([Soul.Omoroth]);
    });

    it('stores the Hydra souls with the game ids 4 to 6', () => {
      const character = service.$character.value;
      character.collectedSouls = [];
      component.onSoulsChange(input({ checked: true }), Soul.DesertHydra);
      component.onSoulsChange(input({ checked: true }), Soul.NatureHydra);
      component.onSoulsChange(input({ checked: true }), Soul.SeaHydra);
      expect(character.collectedSouls).toEqual([4, 5, 6]);
    });

    it('disabling souls clears every collected soul', () => {
      const character = service.$character.value;
      character.collectedSouls = [1, 2, 3, 4, 5, 6];
      component.collectedSouls.set([1, 2, 3, 4, 5, 6]);
      component.onEnableSoulsChange(input({ checked: false }));
      expect(character.hasUnlockedSouls).toBe(false);
      expect(character.collectedSouls).toEqual([]);
      expect(component.collectedSouls()).toEqual([]);
    });
  });

  it('reset loads a fresh default character', () => {
    service.$character.value.coinAmount = 999;
    const guid = service.$character.value.characterGuid;
    component.resetCharacter();
    expect(service.$character.value.coinAmount).not.toBe(999);
    expect(service.$character.value.characterGuid).not.toBe(guid);
  });
});
