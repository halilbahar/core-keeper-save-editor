import { Component, computed, contentChildren, inject, signal } from '@angular/core';

import { InaccessibleItems } from '~components/dialog/inaccessible-items/inaccessible-items';
import { Character } from '~models';
import { CURRENT_SAVE_VERSION, characterProblem, parseSave } from '~save';
import { CharacterStore, Dialog, TabNavigation } from '~services';

import { Tab } from './tab/tab';

@Component({
  selector: 'app-tab-group',
  templateUrl: './tab-group.html',
  styleUrls: ['./tab-group.css']
})
export class TabGroup {
  private characterService = inject(CharacterStore);
  private dialogService = inject(Dialog);

  readonly tabs = contentChildren(Tab);

  /** Why the last import failed. The character that was open before stays open. */
  readonly importError = signal<string | null>(null);
  /** What to know before the current character is used in the game. */
  readonly warning = computed(() => {
    if (this.characterService.hasRoundedIds()) {
      return 'This character was stored by an older version of the editor that damaged its appearance data. Do not export it: import your original save file again.';
    }
    const version = this.characterService.character()?.version;
    if (version === CURRENT_SAVE_VERSION) {
      return null;
    }
    if (version > CURRENT_SAVE_VERSION) {
      return `This character has save version ${version}, but the editor was made for version ${CURRENT_SAVE_VERSION}. The game may have changed its format: keep a backup.`;
    }
    return `This character has the old save version ${version ?? '(unknown)'}. The current game should convert it when it loads the file, but that has not been tested with files from this editor. To be safe, create the character in the game and import its save.`;
  });

  constructor() {
    const tabService = inject(TabNavigation);

    tabService.$open.subscribe(title => {
      const tab = this.tabs().find(t => t.navItemTitle() === title);
      if (tab) {
        this.selectTab(tab);
      }
    });
  }

  selectTab(tab: Tab): void {
    this.tabs().forEach(t => t.active.set(false));
    tab.active.set(true);
  }

  /**
   * Import the x.json file with this on file upload event handler.
   * This finds out what x is. A file that can't be used only sets `importError`.
   */
  async onFileUpload(files: FileList): Promise<void> {
    const file = files.item(0);
    if (!file) {
      return;
    }
    this.importError.set(null);
    const match = file.name.match(/^(\d{1,2})\.json$/i);
    if (!match) {
      this.importError.set(
        `"${file.name}" was not imported: the name has to be the number of the save slot, like 0.json. Rename the file and try again.`
      );
      return;
    }

    let character: Character;
    try {
      character = parseSave<Character>(await this.readFile(file));
    } catch {
      this.importError.set(`"${file.name}" was not imported: it is not a readable save file.`);
      return;
    }
    const problem = characterProblem(character);
    if (problem) {
      this.importError.set(`"${file.name}" was not imported: ${problem}.`);
      return;
    }
    this.characterService.setCharacter(character, +match[1]);
    this.characterService.store();
  }

  /**
   * Based on the bag equipped bag and filled bag slots, display a warning message.
   */
  export(): void {
    const character = this.characterService.$character.value;
    const bag = this.characterService.$bag.value;
    const bagSize = this.characterService.getBagSize(bag);

    const bagSlots = character.inventory.slice(30 + bagSize, 50);
    // When we find a slot that is hidden due to a insufficient bag size, we show the dialog.
    let showWarningDialog = false;
    for (const slot of bagSlots) {
      if (slot.objectID !== 0) {
        showWarningDialog = true;
        break;
      }
    }

    if (showWarningDialog) {
      this.dialogService
        .open(InaccessibleItems)
        .afterClosed()
        .subscribe(result => {
          if (result) {
            this.save();
          }
        });
    } else {
      this.save();
    }
  }

  /**
   * Export the current character with the given index.
   * Create a invisible a tag and click on it so the user can download the file
   */
  private save(): void {
    const index = this.characterService.$index.value;
    const blob = new Blob([this.characterService.saveFileText()], {
      type: 'application/octet-stream'
    });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.download = `${index}.json`;
    link.click();
    window.URL.revokeObjectURL(link.href);
  }

  /**
   * Read the content of a file.
   * @param file
   * @returns Promise which holds the string
   */
  private readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsText(file, 'UTF-8');
      reader.onload = evt => resolve(evt.target.result as string);
      reader.onerror = () => reject(reader.error);
    });
  }
}
