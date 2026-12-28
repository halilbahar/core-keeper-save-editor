import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { CharacterStore, Dialog, TabNavigation } from '~services';

import { Tab } from './tab/tab';
import { TabGroup } from './tab-group';

describe('TabGroup', () => {
  let group: TabGroup;
  let character: CharacterStore;
  let dialog: Dialog;
  let tabService: TabNavigation;

  beforeEach(() => {
    localStorage.clear();
    character = TestBed.inject(CharacterStore);
    dialog = TestBed.inject(Dialog);
    tabService = TestBed.inject(TabNavigation);
    group = TestBed.runInInjectionContext(() => new TabGroup());
  });

  describe('tabs', () => {
    @Component({
      imports: [TabGroup, Tab],
      template: `
        <app-tab-group>
          <app-tab navItemTitle="A" [active]="true" />
          <app-tab navItemTitle="B" />
        </app-tab-group>
      `
    })
    class HostComponent {}

    const render = () => {
      const fixture = TestBed.createComponent(HostComponent);
      fixture.detectChanges();
      const tabGroup: TabGroup = fixture.debugElement.query(
        By.directive(TabGroup)
      ).componentInstance;
      const [a, b] = tabGroup.tabs();
      return { fixture, tabGroup, a, b };
    };

    it('selecting a tab deactivates all others', () => {
      const { tabGroup, a, b } = render();
      expect([a.active(), b.active()]).toEqual([true, false]);
      tabGroup.selectTab(b);
      expect([a.active(), b.active()]).toEqual([false, true]);
    });

    it('opens a tab by title through the TabNavigation and ignores unknown titles', () => {
      const { a, b } = render();
      tabService.$open.next('B');
      expect(b.active()).toBe(true);
      expect(a.active()).toBe(false);
      tabService.$open.next('Nope');
      expect(b.active()).toBe(true);
    });

    it('shows only the active tab through its host classes', () => {
      const { fixture, tabGroup, b } = render();
      const hosts = fixture.debugElement
        .queryAll(By.directive(Tab))
        .map(d => d.nativeElement as HTMLElement);
      expect(hosts[0].classList).toContain('block');
      expect(hosts[1].classList).toContain('hidden');
      tabGroup.selectTab(b);
      fixture.detectChanges();
      expect(hosts[0].classList).toContain('hidden');
      expect(hosts[1].classList).toContain('block');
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

  describe('import errors', () => {
    const upload = (name: string, content: string) =>
      group.onFileUpload({ item: () => new File([content], name) } as unknown as FileList);

    it.each([
      ['save.json', '{}', 'number of the save slot'],
      ['0 (1).json', '{}', 'number of the save slot'],
      ['100.json', '{}', 'number of the save slot'],
      ['0.json', 'not json', 'not a readable save file'],
      ['0.json', '{"version":18', 'not a readable save file'],
      ['0.json', '[]', 'does not contain a character'],
      ['0.json', '{"version":18}', '"inventory" list is missing']
    ])('reports %s containing %s and keeps the character', async (name, content, message) => {
      const before = character.$character.value;
      await upload(name, content);
      expect(group.importError()).toContain(message);
      expect(character.$character.value).toBe(before);
    });

    it('ignores a cancelled file dialog and clears the error on success', async () => {
      await upload('save.json', '{}');
      await upload('4.json', character.saveFileText());
      expect(group.importError()).toBeNull();
      expect(character.$index.value).toBe(4);
      await group.onFileUpload({ item: () => null } as unknown as FileList);
      expect(group.importError()).toBeNull();
    });
  });

  describe('warning', () => {
    it('depends on the save version', () => {
      expect(group.warning()).toContain('old save version 12');
      character.$character.next({ ...character.$character.value, version: 18 });
      expect(group.warning()).toBeNull();
      character.$character.next({ ...character.$character.value, version: 19 });
      expect(group.warning()).toContain('save version 19');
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
