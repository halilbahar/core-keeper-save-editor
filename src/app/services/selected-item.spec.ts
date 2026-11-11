import { TestBed } from '@angular/core/testing';

import { SelectedItem } from './selected-item';

describe('SelectedItem', () => {
  it('starts with no selection and emits the selected slot', () => {
    const service = TestBed.inject(SelectedItem);
    expect(service.$selectedItem.value).toBeNull();
    const seen: number[] = [];
    service.$selectedItem.subscribe(v => seen.push(v));
    service.setSelectedItem(7);
    service.setSelectedItem(-1);
    expect(seen).toEqual([null, 7, -1]);
  });
});
