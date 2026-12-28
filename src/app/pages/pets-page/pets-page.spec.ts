import { TestBed } from '@angular/core/testing';

import { PetLevelData } from '~data';
import {
  PET_SLOT,
  getPetName,
  getPetSkin,
  getPetTalents,
  parseAux,
  talentId,
  xpForLevel
} from '~pets';
import { CharacterStore, SelectedItem } from '~services';

import { PetsPage } from './pets-page';

const DOG = 1222; // Subterrier, Melee, 8 skins
const CAT = 1225;

describe('PetsPage', () => {
  let characterService: CharacterStore;
  let selected: SelectedItem;
  let component: PetsPage;

  const character = () => characterService.$character.value;
  const auxOf = (slot: number) => parseAux(character().inventoryAuxData?.[slot]?.data);

  function putPet(slot: number, objectID: number, amount = 0): void {
    character().inventory[slot] = { objectID, amount, variation: 0, variationUpdateCount: 0 };
  }

  function create(): PetsPage {
    component = TestBed.runInInjectionContext(() => new PetsPage());
    TestBed.tick();
    return component;
  }

  beforeEach(() => {
    localStorage.clear();
    characterService = TestBed.inject(CharacterStore);
    selected = TestBed.inject(SelectedItem);
    selected.$selectedItem.next(null);
    character().inventoryAuxData = [];
    putPet(PET_SLOT, DOG);
  });

  describe('loading', () => {
    it('lists the pets in the inventory and selects the pet slot', () => {
      create();
      expect(component.list().map(p => p.slot)).toEqual([PET_SLOT]);
      expect(component.slotIndex()).toBe(PET_SLOT);
      expect(component.species()).toBe('Subterrier');
      expect(component.skins().length).toBe(8);
      expect(component.petType()).toBe('Melee');
    });

    it('has no selection without pets', () => {
      character().inventory[PET_SLOT].objectID = 0;
      create();
      expect(component.list()).toEqual([]);
      expect(component.slotIndex()).toBeNull();
    });

    it('prefers the selected inventory slot', () => {
      putPet(5, CAT);
      selected.$selectedItem.next(5);
      create();
      expect(component.slotIndex()).toBe(5);
      expect(component.petId()).toBe(CAT);
    });

    it('stores rolled aux data right away for pets without any', () => {
      create();
      const aux = auxOf(PET_SLOT);
      expect(getPetTalents(aux).length).toBe(9);
      expect(component.entries()).toEqual(getPetTalents(aux));
    });

    it('pads aux data up to the slot with empty entries', () => {
      create();
      const data = character().inventoryAuxData;
      expect(data.length).toBe(PET_SLOT + 1);
      expect(data[0]).toEqual({ index: 0, data: '' });
    });

    it('keeps existing aux data and does not reroll', () => {
      create();
      const before = character().inventoryAuxData[PET_SLOT].data;
      TestBed.resetTestingModule();
      characterService = TestBed.inject(CharacterStore);
      selected = TestBed.inject(SelectedItem);
      create();
      expect(character().inventoryAuxData[PET_SLOT].data).toBe(before);
    });
  });

  describe('name', () => {
    it('writes the name into aux data, storage and the list label', () => {
      create();
      component.onNameChange({ target: { value: 'Rex' } } as unknown as Event);
      expect(getPetName(auxOf(PET_SLOT))).toBe('Rex');
      expect(component.list()[0].label).toBe('Rex');
      expect(localStorage.getItem('core-keeper-save-editor.character')).toContain('Rex');
    });

    it('falls back to the species name for an empty name', () => {
      create();
      component.onNameChange({ target: { value: 'Rex' } } as unknown as Event);
      component.onNameChange({ target: { value: '' } } as unknown as Event);
      expect(component.list()[0].label).toBe('Subterrier');
    });
  });

  describe('skin', () => {
    it('writes the skin into aux data and the list', () => {
      create();
      component.onSkinSelect(6);
      expect(component.skin()).toBe(6);
      expect(getPetSkin(auxOf(PET_SLOT))).toBe(6);
      expect(component.list()[0].skin).toBe(6);
    });

    it('does not touch other pets', () => {
      putPet(5, CAT);
      selected.$selectedItem.next(5);
      create();
      component.onSkinSelect(3);
      expect(getPetSkin(auxOf(5))).toBe(3);
      expect(character().inventoryAuxData[PET_SLOT]?.data ?? '').toBe('');
    });
  });

  describe('level and talent points', () => {
    it('writes the xp for the chosen level into the item amount', () => {
      create();
      component.onLevelChange(5);
      expect(character().inventory[PET_SLOT].amount).toBe(xpForLevel(5, PetLevelData));
      expect(component.level()).toBe(5);
    });

    it('grants points matching the level', () => {
      create();
      expect(component.points()).toBe(0);
      component.onLevelChange(PetLevelData.maxLevel);
      expect(component.points()).toBeGreaterThan(0);
    });

    it('spends and refunds a point via slot clicks, stored in aux data', () => {
      create();
      component.onLevelChange(PetLevelData.maxLevel);
      const total = component.points();
      component.onSlotClick(0);
      expect(getPetTalents(auxOf(PET_SLOT))[0].Points).toBe(1);
      expect(component.points()).toBe(total - 1);
      expect(component.hasSpent()).toBe(true);
      expect(component.slots()[0].active).toBe(true);
      component.onSlotClick(0);
      expect(getPetTalents(auxOf(PET_SLOT))[0].Points).toBe(0);
      expect(component.hasSpent()).toBe(false);
    });

    it('cannot spend without points', () => {
      create();
      component.onSlotClick(0);
      expect(getPetTalents(auxOf(PET_SLOT))[0].Points).toBe(0);
    });

    it('locks slots in rows that are not unlocked yet', () => {
      create();
      component.onLevelChange(PetLevelData.maxLevel);
      expect(component.slots()[0].locked).toBe(false);
      expect(component.slots()[8].locked).toBe(true);
      component.onSlotClick(8);
      expect(getPetTalents(auxOf(PET_SLOT))[8].Points).toBe(0);
    });

    it('reset clears all spent points', () => {
      create();
      component.onLevelChange(PetLevelData.maxLevel);
      component.onSlotClick(0);
      component.onReset();
      expect(getPetTalents(auxOf(PET_SLOT)).every(t => t.Points === 0)).toBe(true);
    });
  });

  describe('talent replacement', () => {
    it('toggles edit mode and fills the pool from the pet', () => {
      create();
      expect(component.pool()).toEqual([]);
      component.onToggleEdit();
      expect(component.editing()).toBe(0);
      expect(component.pool().length).toBe(8);
      component.onToggleEdit();
      expect(component.editing()).toBeNull();
      expect(component.pool()).toEqual([]);
    });

    it('picks a talent for the edited slot and stores it', () => {
      create();
      component.onToggleEdit();
      component.onSlotClick(4);
      expect(component.editing()).toBe(4);
      component.onPick(14);
      expect(getPetTalents(auxOf(PET_SLOT))[4].Talent).toBe(14);
      expect(component.entries()[4].Talent).toBe(14);
    });

    it('clicking the edited slot again leaves slot editing but not edit mode', () => {
      create();
      component.onToggleEdit();
      component.onSlotClick(0);
      expect(component.editing()).toBeNull();
    });

    it('does not spend points while editing', () => {
      create();
      component.onLevelChange(PetLevelData.maxLevel);
      component.onToggleEdit();
      component.onSlotClick(0);
      expect(component.hasSpent()).toBe(false);
    });
  });

  describe('current saves (version 17 and up)', () => {
    const talent = (points: number) =>
      `{"petTalentID":{"m_low":366007764819022775,"m_high":-2542137796346993397},"Points":${points}}`;
    const data = (points: number) =>
      `{"prefabs":[{"prefabHash":1145011307,"types":[{"stableTypeHash":3595814863308092300,"data":[${JSON.stringify(
        '{"skinID":{"m_low":-2574724458469510420,"m_high":-4242194837827793256}}'
      )}]},{"stableTypeHash":9074756815463791098,"data":[${JSON.stringify(talent(points))},${JSON.stringify(talent(0))}]}]},` +
      `{"prefabHash":2811915185,"types":[{"stableTypeHash":9923282613123898873,"data":[""]}]}]}`;

    beforeEach(() => {
      character().version = 18;
      character().inventoryAuxData[PET_SLOT] = { index: 1, data: data(0) };
    });

    it('reads talents and spends points, keeping the IDs exact', () => {
      create();
      expect(component.entries()).toHaveLength(2);
      component.onLevelChange(PetLevelData.maxLevel);
      component.onSlotClick(0);
      expect(character().inventoryAuxData[PET_SLOT]).toEqual({ index: 1, data: data(1) });
      component.onReset();
      expect(character().inventoryAuxData[PET_SLOT].data).toBe(data(0));
    });

    it('shows and replaces skin and talents', () => {
      character().inventory[PET_SLOT].objectID = 1261;
      create();
      expect(component.skin()).toBe(4);
      expect(component.list()[0].skin).toBe(4);
      expect(component.slots()[0].tooltip.name).not.toMatch(/^(Talent 1|\?)$/);
      component.onSkinSelect(3);
      expect(component.skin()).toBe(3);
      component.onToggleEdit();
      component.onPick(31);
      expect(talentId(component.entries()[0])).toBe(31);
      component.onPick(28);
      component.onSkinSelect(4);
      expect(character().inventoryAuxData[PET_SLOT].data).toBe(data(0));
    });

    it('keeps an unknown skin and says so', () => {
      const unknown = data(0).replace('-2574724458469510420', '-2574724458469510421');
      character().inventoryAuxData[PET_SLOT].data = unknown;
      const fixture = TestBed.createComponent(PetsPage);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain("skin can't be changed here");
      fixture.componentInstance.onSkinSelect(3);
      expect(character().inventoryAuxData[PET_SLOT].data).toBe(unknown);
    });

    it('does not edit old-format data the game would not convert', () => {
      character().version = 12;
      create();
      character().inventoryAuxData[PET_SLOT].data = '';
      characterService.resetInventoryAux(PET_SLOT);
      character().version = 18;
      characterService.notifyChanged();
      expect(component.canChooseSkin()).toBe(false);
      expect(component.canReplaceTalents()).toBe(false);
    });

    it('never writes old-format data into a pet without data', () => {
      character().inventoryAuxData[PET_SLOT].data = '';
      create();
      component.onNameChange({ target: { value: 'Rex' } } as unknown as Event);
      expect(component.canRename()).toBe(false);
      expect(character().inventoryAuxData[PET_SLOT].data).toBe('');
    });
  });

  it('onSelect updates the selected item', () => {
    create();
    component.onSelect(7);
    expect(selected.$selectedItem.value).toBe(7);
  });
});
