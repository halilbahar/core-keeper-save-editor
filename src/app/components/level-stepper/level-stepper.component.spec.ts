import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LevelStepperComponent } from './level-stepper.component';

describe('LevelStepperComponent', () => {
  let fixture: ComponentFixture<LevelStepperComponent>;
  let stepper: LevelStepperComponent;
  const setInput = (name: 'value' | 'min' | 'max', value: number) =>
    fixture.componentRef.setInput(name, value);
  let emitted: number[];

  beforeEach(() => {
    fixture = TestBed.createComponent(LevelStepperComponent);
    stepper = fixture.componentInstance;
    emitted = [];
    stepper.valueChange.subscribe(v => emitted.push(v));
  });

  it('steps up and down', () => {
    setInput('value', 5);
    stepper.step(1);
    stepper.step(-1);
    expect(emitted).toEqual([6, 4]);
  });

  it('clamps to min and max and does not emit when nothing changes', () => {
    setInput('value', 100);
    stepper.step(1);
    setInput('value', 0);
    stepper.step(-1);
    expect(emitted).toEqual([]);

    setInput('max', 10);
    setInput('value', 9);
    stepper.step(5);
    expect(emitted).toEqual([10]);
  });

  it('rounds typed values, treats garbage as min, and rewrites the input', () => {
    setInput('value', 5);
    const input = { value: '7.6' } as HTMLInputElement;
    stepper.onInput({ target: input } as unknown as Event);
    expect(emitted).toEqual([8]);

    stepper.onInput({ target: { value: 'abc' } as HTMLInputElement } as unknown as Event);
    expect(emitted).toEqual([8, 0]);

    const same = { value: '500' } as HTMLInputElement;
    setInput('value', 100);
    stepper.onInput({ target: same } as unknown as Event);
    expect(same.value).toBe('100');
  });
});
