import { Component, inject, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Card } from '~components/card/card';
import { Soul } from '~enums';
import { CharacterName } from '~models';
import { CharacterStore } from '~services';

/** Bytes of a name in the save: 16 in `offset0000`, the others next to it. */
const NAME_BYTES = 30;
const nameByteKey = (index: number): string => 'byte' + String(index).padStart(4, '0');
const nameByteGroup = (bytes: CharacterName['bytes'], index: number): Record<string, number> =>
  (index < 16 ? bytes.offset0000 : bytes) as unknown as Record<string, number>;

@Component({
  selector: 'app-character',
  templateUrl: './character-page.html',
  styleUrls: ['./character-page.css'],
  imports: [Card, FormsModule]
})
export class CharacterPage {
  private characterService = inject(CharacterStore);

  readonly character = this.characterService.character;
  readonly isHardcore = linkedSignal(() => this.character().characterType === 1);
  readonly hasSoulsUnlocked = linkedSignal(() => this.character().hasUnlockedSouls);
  readonly souls = [
    { id: Soul.Azeos, name: 'Soul of Azeos', icon: 'azeos' },
    { id: Soul.Omoroth, name: 'Soul of Omoroth', icon: 'omoroth' },
    { id: Soul.Scarab, name: 'Soul of Ra-Akar', icon: 'ra_akar' },
    { id: Soul.NatureHydra, name: 'Soul of the Nature Hydra', icon: 'hydra_nature' },
    { id: Soul.SeaHydra, name: 'Soul of the Sea Hydra', icon: 'hydra_sea' },
    { id: Soul.DesertHydra, name: 'Soul of the Desert Hydra', icon: 'hydra_desert' }
  ];
  readonly collectedSouls = linkedSignal(() => [...(this.character().collectedSouls ?? [])]);
  /** Slot shown to the user, which starts at 1 while the files start at 0. */
  readonly index = linkedSignal(() => this.characterService.index() + 1);
  readonly currentName = linkedSignal(() => {
    const { bytes } = this.nameBlock();
    const encodedBytes = [];
    for (let i = 0; i < NAME_BYTES; i++) {
      const value = nameByteGroup(bytes, i)[nameByteKey(i)];
      if (value) {
        encodedBytes.push(value);
      }
    }
    return new TextDecoder('utf-8').decode(Uint8Array.from(encodedBytes));
  });

  /** Since save version 14 the name is in the new customization block, the old one only has zeros. */
  private nameBlock(): CharacterName {
    const { characterCustomizationNew, characterCustomization } = this.character();
    return (characterCustomizationNew ?? characterCustomization).name;
  }

  /**
   * When a change event happens, we save the name in the character json.
   * This can only happen if the encoded array is not longer than 16
   * @param event
   */
  onNameChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const encoded = new TextEncoder().encode(target.value);

    if (encoded.length > 16) {
      target.value = this.currentName();
    } else {
      const name = this.nameBlock();
      this.currentName.set(target.value);
      // Also set the length of the name
      name.utf8LengthInBytes = encoded.length;
      // Fill the rest with 0, also behind the first 16 bytes: the game can store longer names
      for (let i = 0; i < NAME_BYTES; i++) {
        nameByteGroup(name.bytes, i)[nameByteKey(i)] = encoded[i] ?? 0;
      }

      this.characterService.store();
    }
  }

  /**
   * Event handler for the checkbox. When the state changes we update the character
   * @param event
   */
  onHardcoreChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.character().characterType = target.checked ? 1 : 0;
    this.characterService.store();
  }

  /**
   * When the index changes, we save it so we can recall it when we export the file
   * @param event
   */
  onIndexChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const index = +target.value;

    if (index < 1 || 30 < index) {
      target.value = '' + this.index();
    } else {
      // We display the Slot index which starts by 1. The files on the other hand start with 0
      const correctIndex = index - 1;
      this.characterService.$index.next(correctIndex);
      this.characterService.store();
    }
  }

  /**
   * Event handler for the change event on the enable soul input field.
   */
  onEnableSoulsChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.character().hasUnlockedSouls = target.checked;
    // Reset the souls when disabling souls generally
    if (!target.checked) {
      this.character().collectedSouls = [];
      this.collectedSouls.set([]);
    }

    this.characterService.store();
  }

  /**
   * Event handler for the given soul.
   * @param event
   * @param soul
   */
  onSoulsChange(event: Event, soul: Soul): void {
    const target = event.target as HTMLInputElement;
    const checked = target.checked;
    const collectedSouls = (this.character().collectedSouls ??= []);
    // Reset the disabledSouls when enabling / disabling souls.
    // We don't want the game to be in a wrong state
    this.character().disabledSoulPowers = [];

    if (checked) {
      collectedSouls.push(soul);
      collectedSouls.sort();
    } else {
      const indexOfSoul = collectedSouls.indexOf(soul);
      if (indexOfSoul > -1) {
        // only splice array when item is found
        // remove one item only
        collectedSouls.splice(indexOfSoul, 1);
      }
    }
    this.collectedSouls.set([...collectedSouls]);

    this.characterService.store();
  }

  /**
   * Load the default character.
   */
  resetCharacter(): void {
    this.characterService.resetToDefaultCharacter();
    this.characterService.store();
  }
}
