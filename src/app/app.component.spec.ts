import { TestBed } from '@angular/core/testing';

import { AppComponent } from './app.component';

describe('AppComponent', () => {
  // Guards against runtime component cycles (NG0919) and empty tab navs that unit specs of single
  // components cannot see: every page is rendered through the real tab group.
  it('renders every page tab', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const titles = [...el.querySelectorAll('.nav-item span')].map(s => s.textContent?.trim());
    expect(titles).toEqual(
      expect.arrayContaining(['Items', 'Skills', 'Pets', 'Character', 'About', 'Help'])
    );
    expect(el.querySelector('app-tab.block app-items-page')).not.toBeNull();
  });
});
