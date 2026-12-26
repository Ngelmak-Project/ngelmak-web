import { Component, computed, input, output, signal } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-time-picker',
  templateUrl: './time-picker.component.html',
})
export class TimePickerComponent {
  // INPUTS
  initialDate = input<Date | null>(null);
  minuteStep = input<number>(15);

  // OUTPUTS — emits a Date whose date part comes from the seed, time part is the picked one
  timeChange = output<Date>();

  protected readonly stepBtn =
    'rounded-lg p-2 text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-white/10 hover:text-emerald-600 dark:hover:text-emerald-400 transition active:scale-90';

  protected readonly valueBox =
    'inline-flex items-center justify-center h-10 w-10 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.04] font-mono text-xl font-bold text-gray-900 dark:text-slate-100';

  private seed = this.initialDate() ?? new Date();
  hour = signal(this.seed.getHours());
  minute = signal(this.roundToStep(this.seed.getMinutes()));

  hourLabel = computed(() => this.fmt(this.hour()));
  minuteLabel = computed(() => this.fmt(this.minute()));

  stepHour(dir: number): void {
    this.hour.update((h) => (h + dir + 24) % 24);
    this.emit();
  }

  stepMinute(dir: number): void {
    const step = this.minuteStep();
    this.minute.update((m) => {
      const raw = m + dir * step;
      const wrapped = ((raw % 60) + 60) % 60;
      // Rollover into the hour when crossing 60 / below 0
      if (raw >= 60 || raw < 0) {
        this.hour.update((h) => (h + Math.floor(raw / 60) + 24) % 24);
      }
      return wrapped;
    });
    this.emit();
  }

  setNow(): void {
    const now = new Date();
    this.hour.set(now.getHours());
    this.minute.set(this.roundToStep(now.getMinutes()));
    this.emit();
  }

  protected fmt(n: number): string {
    return String(n).padStart(2, '0');
  }

  private roundToStep(value: number): number {
    const step = this.minuteStep();
    return (Math.round(value / step) * step) % 60;
  }

  private emit(): void {
    const next = new Date(this.seed);
    next.setHours(this.hour(), this.minute(), 0, 0);
    this.timeChange.emit(next);
  }
}
