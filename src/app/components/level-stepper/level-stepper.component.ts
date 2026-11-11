import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

/** Number input with minus and plus buttons. Emits the new value, clamped to min and max. */
@Component({
  selector: 'app-level-stepper',
  templateUrl: './level-stepper.component.html',
  styleUrls: ['./level-stepper.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class LevelStepperComponent {
  @Input() value = 0;
  @Input() min = 0;
  @Input() max = 100;
  @Output() valueChange = new EventEmitter<number>();

  step(delta: number): void {
    this.set(this.value + delta);
  }

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.set(Number(input.value));
    // Show the clamped value even when it equals the current one and the binding does not update.
    input.value = String(this.value);
  }

  private set(value: number): void {
    const clamped = Math.min(this.max, Math.max(this.min, Math.round(value) || this.min));
    if (clamped !== this.value) {
      this.valueChange.emit(clamped);
    }
  }
}
