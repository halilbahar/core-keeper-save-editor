import { existsSync, readFileSync } from 'node:fs';

import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { TestBed } from '@angular/core/testing';

import { ObjectNameData, PetData } from '~data';
import { InventorySlot } from '~models';
import { PetsPage } from '~pages/pets-page/pets-page';
import { TalentTree } from '~pages/skill-page/components/talent-tree/talent-tree';
import { getPetTalents, parseAux, talentId } from '~pets';
import { CharacterStore, Dialog, DragAndDrop, SelectedItem, SkillTalents } from '~services';

import { TabGroup } from './tab-group';

/**
 * Whole trips of a real save: import, optionally edit or reload, export. The saves are private and not in the repository,
 * so these tests are skipped where local-fixtures/ is missing.
 */
const FIXTURES = 'local-fixtures';
const read = (name: string) => readFileSync(`${FIXTURES}/${name}.json`, 'utf8');
/** An export of `text`: the last session is cleared, so that the game takes the inventory from the file. */
const asExported = (text: string) =>
  text.replace(/("lastActiveSession":\{"Value":)\{[^}]*\}/, '$1{"x":0,"y":0,"z":0,"w":0}');
const NAMES = ObjectNameData as Record<string, string>;
const TORCH = 110;

/** Every number as its exact text. Does not use the codec under test; plain JSON.parse would hide rounding. */
function exact(text: string): any {
  const noInfinity = text.replace(/:Infinity/g, ':"<Infinity>"');
  return JSON.parse(noInfinity, ((_key: string, value: unknown, context: { source: string }) =>
    typeof value === 'number' ? `#${context.source}` : value) as any);
}

describe.skipIf(!existsSync(`${FIXTURES}/save-with-pets.json`))('real save files', () => {
  let store: CharacterStore;
  let exported: Promise<string>;

  beforeEach(() => {
    localStorage.clear();
    URL.createObjectURL = vi.fn((blob: Blob) => {
      exported = new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsText(blob);
      });
      return 'blob:test';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  const tabGroup = () => TestBed.runInInjectionContext(() => new TabGroup());

  async function importSave(text: string): Promise<void> {
    store = TestBed.inject(CharacterStore);
    const files = { item: () => new File([text], '3.json') } as unknown as FileList;
    tabGroup().onFileUpload(files);
    await vi.waitFor(() => expect(store.$index.value).toBe(3));
  }

  function exportSave(): Promise<string> {
    tabGroup().export();
    return exported;
  }

  /** A new page: all services start again and read localStorage. */
  function reload(): void {
    TestBed.resetTestingModule();
    store = TestBed.inject(CharacterStore);
  }

  const container = (index: number) => ({
    id: `inventory-${index}`,
    data: store.$character.value.inventory[index]
  });
  const drop = (event: unknown) =>
    TestBed.inject(DragAndDrop).onDrop(event as CdkDragDrop<InventorySlot, InventorySlot, any>);
  const move = (from: number, to: number) =>
    drop({ previousContainer: container(from), container: container(to), item: { data: {} } });
  const add = (objectID: number, to: number) =>
    drop({
      previousContainer: { id: 'cdk-drop-list-1', data: undefined },
      container: container(to),
      item: { data: { objectID, initialAmount: 1 } }
    });

  /** Slots of `after` that differ from `before`, checking that nothing else in the file does. */
  function changedSlots(before: string, after: string): number[] {
    const [a, b] = [exact(asExported(before)), exact(after)];
    const lists = ['inventory', 'inventoryObjectNames', 'inventoryAuxData', 'lockedObjects'];
    const rest = (save: any) =>
      Object.fromEntries(Object.entries(save).filter(([k]) => !lists.includes(k)));
    expect(rest(b)).toEqual(rest(a));
    for (const list of lists) {
      expect(b[list], list).toHaveLength(a[list].length);
    }
    return a.inventory.flatMap((_: unknown, i: number) =>
      lists.some(list => JSON.stringify(a[list][i]) !== JSON.stringify(b[list][i])) ? [i] : []
    );
  }

  function expectNamesToMatch(text: string): void {
    const save = exact(text);
    save.inventory.forEach((slot: any, i: number) => {
      const id = slot.objectID.slice(1);
      expect(save.inventoryObjectNames[i], `slot ${i}`).toBe(id === '0' ? '' : NAMES[id]);
    });
  }

  describe.each(['save-no-pets', 'save-with-pets'])('%s', name => {
    it('is byte-identical except for the last session after import and export', async () => {
      await importSave(read(name));
      expect(await exportSave()).toBe(asExported(read(name)));
    });

    it('is byte-identical except for the last session after page reloads', async () => {
      await importSave(read(name));
      reload();
      store.store();
      reload();
      expect(await exportSave()).toBe(asExported(read(name)));
    });

    it('is not changed by looking at every skill and the pets page', async () => {
      await importSave(read(name));
      TestBed.runInInjectionContext(() => [new TalentTree(), new PetsPage()]);
      for (let skill = 0; skill < 12; skill++) {
        TestBed.inject(SkillTalents).setSelectedSkill(skill);
        TestBed.tick();
      }
      expect(await exportSave()).toBe(asExported(read(name)));
    });

    it('starts with a name for every item', () => expectNamesToMatch(read(name)));

    it('adding, moving, swapping and deleting changes only those slots', async () => {
      const original = read(name);
      await importSave(original);

      add(TORCH, 16);
      let text = await exportSave();
      expect(changedSlots(original, text)).toEqual([16]);
      expect(exact(text).inventoryObjectNames[16]).toBe('Torch');
      expectNamesToMatch(text);

      move(16, 5); // into an empty slot
      text = await exportSave();
      expect(changedSlots(original, text)).toEqual([5]);
      expectNamesToMatch(text);

      move(0, 2); // swap
      text = await exportSave();
      expect(changedSlots(original, text)).toEqual([0, 2, 5]);
      expect(exact(text).inventory[2]).toEqual(exact(original).inventory[0]);
      expectNamesToMatch(text);

      store.removeItemFromInventory(3);
      reload();
      text = await exportSave();
      expect(changedSlots(original, text)).toEqual([0, 2, 3, 5]);
      expect(exact(text).inventoryObjectNames[3]).toBe('');
      expectNamesToMatch(text);

      move(2, 0);
      store.removeItemFromInventory(5);
      expect(changedSlots(original, await exportSave())).toEqual([3]);
    });

    it('keeps names with their items when a pouch is removed or swapped', async () => {
      await importSave(read(name));
      move(86, 97);
      expectNamesToMatch(await exportSave());
      store.removeItemFromInventory(97);
      expectNamesToMatch(await exportSave());
    });

    it('restores the exact file from a snapshot', async () => {
      await importSave(read(name));
      const before = store.snapshot();
      move(0, 2);
      add(TORCH, 16);
      store.restore(before);
      expect(await exportSave()).toBe(asExported(read(name)));
    });
  });

  it('moves the name of a modded item with it', async () => {
    const original = read('save-no-pets')
      .replace('"objectID":9156,', '"objectID":40000,')
      .replace('"MeteorStaffLesser"', '"MyMod:Staff"');
    await importSave(original);
    move(0, 2);
    reload();
    move(2, 16);
    const save = exact(await exportSave());
    expect(save.inventory[16].objectID).toBe('#40000');
    expect(save.inventoryObjectNames[16]).toBe('MyMod:Staff');
    expect(save.inventoryObjectNames[0]).toBe('Torch');
  });

  it('does not add a name list to a save without one', async () => {
    const original = read('save-no-pets').replace(/"inventoryObjectNames":\[[^\]]*\],/, '');
    await importSave(original);
    expect(await exportSave()).toBe(asExported(original));
    add(TORCH, 16);
    expect(await exportSave()).not.toContain('inventoryObjectNames');
  });

  describe('pets', () => {
    const PET = 13;

    it('move with their exact data', async () => {
      const original = exact(read('save-with-pets'));
      await importSave(read('save-with-pets'));
      move(PET, 83); // pet slot
      move(14, 16);
      move(83, 6);
      reload();
      const save = exact(await exportSave());
      for (const [from, to] of [
        [PET, 6],
        [14, 16]
      ]) {
        expect(save.inventory[to]).toEqual(original.inventory[from]);
        expect(save.inventoryAuxData[to]).toEqual(original.inventoryAuxData[from]);
        expect(save.inventoryAuxData[from]).toEqual({ index: '#0', data: '' });
      }
    });

    it('take a name, XP and talent points without touching their IDs', async () => {
      await importSave(read('save-with-pets'));
      TestBed.inject(SelectedItem).setSelectedItem(PET);
      const page = TestBed.runInInjectionContext(() => new PetsPage());
      TestBed.tick();
      page.onNameChange({ target: { value: 'Rex "7443251816652241137"' } } as unknown as Event);
      page.onLevelChange(10);
      page.onSlotClick(0);
      const text = await exportSave();
      expect(changedSlots(read('save-with-pets'), text)).toEqual([PET]);

      const before = exact(read('save-with-pets')).inventoryAuxData[PET];
      const after = exact(text).inventoryAuxData[PET];
      expect(after.index).toBe(before.index);
      const expected = before.data
        .replace('\\"Points\\":0', '\\"Points\\":1')
        .replace(
          '9923282613123898873,"data":[""]',
          `9923282613123898873,"data":[${JSON.stringify('Rex "7443251816652241137"')}]`
        );
      expect(after.data).toBe(expected);
    });

    it('are recognized: every talent is in the pool of its pet', async () => {
      await importSave(read('save-with-pets'));
      for (const [slot, skin] of [
        [PET, 4],
        [14, 6]
      ]) {
        const { inventory, inventoryAuxData } = store.$character.value;
        const pool = (PetData as any)[inventory[slot].objectID].talentPool;
        const ids = getPetTalents(parseAux(inventoryAuxData[slot].data)).map(talentId);
        expect(ids).toHaveLength(9);
        expect(ids.every(id => pool.includes(id))).toBe(true);
        expect(store.getPetSkin(slot)).toBe(skin);
      }
    });

    it('new ones have the same structure as those of the game, eggs have no data', async () => {
      await importSave(read('save-with-pets'));
      add(1234, 16);
      add(1232, 20);
      const text = await exportSave();
      expect(changedSlots(read('save-with-pets'), text)).toEqual([16, 20]);
      expectNamesToMatch(text);
      const save = exact(text);
      expect(save.inventoryObjectNames[20]).toBe('PetBunnyEgg');
      expect(save.inventoryAuxData[20]).toEqual({ index: '#0', data: '' });
      const structure = (data: string) => data.replace(/(m_low|m_high)\\":-?\d+/g, '$1');
      expect(structure(save.inventoryAuxData[16].data)).toBe(
        structure(save.inventoryAuxData[14].data)
      );
    });
  });

  it('asks nothing for a save whose items are all reachable', async () => {
    const open = vi.spyOn(TestBed.inject(Dialog), 'open');
    await importSave(read('save-with-pets'));
    await exportSave();
    expect(open).not.toHaveBeenCalled();
  });
});
