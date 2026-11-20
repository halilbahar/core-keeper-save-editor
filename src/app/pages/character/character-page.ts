import { Component, inject, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Card } from '~components/card/card';
import { Soul } from '~enums';
import { CharacterStore } from '~services';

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
  readonly collectedSouls = linkedSignal(() => [...this.character().collectedSouls]);
  /** Slot shown to the user, which starts at 1 while the files start at 0. */
  readonly index = linkedSignal(() => this.characterService.index() + 1);
  readonly currentName = linkedSignal(() => {
    const bytes = this.character().characterCustomization.name.bytes.offset0000;
    const encodedBytes = [];
    for (let i = 0; i < 16; i++) {
      const value = bytes['byte00' + String(i).padStart(2, '0')];
      if (value !== 0) {
        encodedBytes.push(value);
      }
    }
    return new TextDecoder('utf-8').decode(Uint8Array.from(encodedBytes));
  });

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
      const name = this.character().characterCustomization.name;
      this.currentName.set(target.value);
      // Also set the length of the name
      name.utf8LengthInBytes = encoded.length;
      // We need to apply all the bytes to the offset0000. If encoded.length < 16 we need to fill the rest with 0
      for (let i = 0; i < 16; i++) {
        const value = i < encoded.length ? encoded[i] : 0;
        const lastDigits = String(i).padStart(2, '0');
        name.bytes.offset0000['byte00' + lastDigits] = value;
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
    const collectedSouls = this.character().collectedSouls;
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
