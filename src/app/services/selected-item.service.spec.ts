import { TestBed } from '@angular/core/testing';

import { SelectedItemService } from './selected-item.service';

describe('SelectedItemService', () => {
  it('starts with no selection and emits the selected slot', () => {
    const service = TestBed.inject(SelectedItemService);
    expect(service.$selectedItem.value).toBeNull();
    const seen: number[] = [];
    service.$selectedItem.subscribe(v => seen.push(v));
    service.setSelectedItem(7);
    service.setSelectedItem(-1);
    expect(seen).toEqual([null, 7, -1]);
  });
});
