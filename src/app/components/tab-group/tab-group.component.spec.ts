import { QueryList } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CharacterService, DialogService, TabService } from '~services';

import { TabComponent } from './tab/tab.component';
import { TabGroupComponent } from './tab-group.component';

describe('TabGroupComponent', () => {
  let group: TabGroupComponent;
  let character: CharacterService;
  let dialog: DialogService;
  let tabService: TabService;

  const tab = (title: string, active = false) =>
    ({ navItemTitle: () => title, active }) as unknown as TabComponent;

  beforeEach(() => {
    localStorage.clear();
    character = TestBed.inject(CharacterService);
    dialog = TestBed.inject(DialogService);
    tabService = TestBed.inject(TabService);
    group = TestBed.runInInjectionContext(() => new TabGroupComponent());
  });

  describe('tabs', () => {
    it('selecting a tab deactivates all others', () => {
      const [a, b] = [tab('A', true), tab('B')];
      group.tabs = [a, b] as unknown as QueryList<TabComponent>;
      group.tabs.forEach = Array.prototype.forEach.bind([a, b]);
      group.selectTab(b);
      expect([a.active, b.active]).toEqual([false, true]);
    });

    it('opens a tab by title through the TabService and ignores unknown titles', () => {
      const [a, b] = [tab('A', true), tab('B')];
      const list = [a, b];
      group.tabs = Object.assign(list, {
        find: list.find.bind(list)
      }) as unknown as QueryList<TabComponent>;
      tabService.$open.next('B');
      expect(b.active).toBe(true);
      tabService.$open.next('Nope');
      expect(b.active).toBe(true);
    });
  });

  describe('import', () => {
    const file = (name: string, content: string) =>
      ({ item: () => new File([content], name) }) as unknown as FileList;
    const settle = () => new Promise(resolve => setTimeout(resolve, 20));

    it('takes the slot index from the file name and stores the character', async () => {
      const imported = structuredClone(character.$character.value);
      imported.coinAmount = 4321;
      group.onFileUpload(file('7.json', JSON.stringify(imported)));
      await settle();
      expect(character.$index.value).toBe(7);
      expect(character.$character.value.coinAmount).toBe(4321);
      expect(localStorage.getItem('core-keeper-save-editor.index')).toBe('7');
    });

    it('survives the Infinity values the game writes (amber larva, giant mushroom)', async () => {
      const raw = JSON.stringify(character.$character.value).replace(
        /"coinAmount":\d+/,
        '"coinAmount":Infinity'
      );
      group.onFileUpload(file('0.json', raw));
      await settle();
      expect(character.$character.value.coinAmount).toBe('%Infinity%');
    });
  });

  describe('export', () => {
    let downloads: { name: string; blob: Blob }[];

    beforeEach(() => {
      downloads = [];
      URL.createObjectURL = vi.fn((blob: Blob) => {
        downloads.push({ name: '', blob });
        return 'blob:test';
      });
      URL.revokeObjectURL = vi.fn();
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement
      ) {
        downloads[downloads.length - 1].name = this.download;
      });
    });

    it('downloads <index>.json and writes Infinity back unquoted', async () => {
      character.$index.next(3);
      (character.$character.value as any).coinAmount = '%Infinity%';
      group.export();
      expect(downloads[0].name).toBe('3.json');
      const text = await new Promise<string>(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsText(downloads[0].blob);
      });
      expect(text).toContain('"coinAmount":Infinity');
      expect(text).not.toContain('%Infinity%');
    });

    it('asks before exporting when items sit in slots hidden by a too small bag', () => {
      const open = vi.spyOn(dialog, 'open').mockReturnValue({
        afterClosed: () => ({ subscribe: (cb: (r: boolean) => void) => cb(false) })
      } as any);
      character.$character.value.inventory[49].objectID = 1;
      character.$bag.next(0);
      group.export();
      expect(open).toHaveBeenCalled();
      expect(downloads.length).toBe(0);
    });

    it('exports without asking when everything is reachable', () => {
      const open = vi.spyOn(dialog, 'open');
      character.$character.value.inventory[49].objectID = 0;
      group.export();
      expect(open).not.toHaveBeenCalled();
      expect(downloads.length).toBe(1);
    });
  });
});
