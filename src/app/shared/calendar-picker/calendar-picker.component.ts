import { CommonModule } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';

interface CalendarDay {
  blank: boolean;
  num?: number;
  date?: Date;
}

export interface DateRange {
  start: Date;
  end?: Date | null;
}

@Component({
  standalone: true,
  selector: 'app-calendar-picker',
  imports: [CommonModule],
  templateUrl: './calendar-picker.component.html',
})
export class CalendarPickerComponent {
  // INPUTS
  initialDate = input<Date | null>(null);
  minDate = input<Date | null>(new Date(new Date().setHours(0, 0, 0, 0)));
  allowRange = input<boolean>(false);

  // OUTPUTS
  dateChange = output<Date | DateRange | null>();

  private today = new Date();
  private picked = signal<Date | null>(this.initialDate() ?? this.today);
  private rangeStart = signal<Date | null>(null);
  private rangeEnd = signal<Date | null>(null);
  viewMonth = signal<Date>(this.startOfMonth(this.picked() ?? this.today));

  weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  monthLabel = computed(() =>
    this.viewMonth().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
  );

  daysInMonth = computed<CalendarDay[]>(() => {
    const month = this.viewMonth();
    const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
    const totalDays = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

    const days: CalendarDay[] = [];
    for (let i = 0; i < firstWeekday; i++) days.push({ blank: true });
    for (let day = 1; day <= totalDays; day++) {
      days.push({
        blank: false,
        num: day,
        date: new Date(month.getFullYear(), month.getMonth(), day),
      });
    }
    return days;
  });

  prevMonth(): void {
    this.viewMonth.update((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  }

  nextMonth(): void {
    this.viewMonth.update((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  }

  selectDay(date: Date): void {
    if (this.isDisabled(date)) return;

    const reference = this.picked() ?? this.today;
    const next = new Date(date);
    next.setHours(reference.getHours(), reference.getMinutes(), 0, 0);

    if (!this.allowRange()) {
      // Single Mode: Just pick the date
      this.picked.set(next);
      this.rangeStart.set(null);
      this.rangeEnd.set(null);
      this.dateChange.emit(next);
      return;
    }

    // --- Range Mode ---
    const start = this.rangeStart();
    const end = this.rangeEnd();

    // 1. If clicking the current start, toggle it off (clear range)
    if (start && this.isSameDay(start, next)) {
      this.rangeStart.set(null);
      this.rangeEnd.set(null);
      this.picked.set(null);
      this.dateChange.emit(null);
      return;
    }

    // 2. If we have a start but no end, this click completes the range
    if (start && !end) {
      let rangeStart = start;
      let rangeEnd = next;
      if (next < start) {
        rangeStart = next;
        rangeEnd = start;
      }
      this.rangeStart.set(rangeStart);
      this.rangeEnd.set(rangeEnd);
      this.picked.set(null);
      this.dateChange.emit({ start: rangeStart, end: rangeEnd });
      return;
    }

    // 3. If we have a complete range, clicking anywhere clears it
    // (or starts a new range from that click)
    if (start && end) {
      this.rangeStart.set(next);
      this.rangeEnd.set(null);
      this.picked.set(null);
      // Emit start as a single point temporarily
      this.dateChange.emit({ start: next, end: null });
      return;
    }

    // 4. No state: Start a new range
    this.rangeStart.set(next);
    this.rangeEnd.set(null);
    this.picked.set(next);
    this.dateChange.emit({ start: next, end: null });
  }

  isSelected(date: Date): boolean {
    if (this.allowRange()) return false;
    const current = this.picked();
    return !!current && this.isSameDay(current, date);
  }

  isRangeStart(date: Date): boolean {
    const start = this.rangeStart();
    return !!start && this.isSameDay(start, date);
  }

  isRangeEnd(date: Date): boolean {
    const end = this.rangeEnd();
    return !!end && this.isSameDay(end, date);
  }

  isInRange(date: Date): boolean {
    const start = this.rangeStart();
    const end = this.rangeEnd();
    if (!start || !end) return false;
    return this.isSameDayOrBetween(date, start, end);
  }

  isDisabled(date: Date): boolean {
    const min = this.minDate();
    return !!min && date < min;
  }

  isToday(date: Date): boolean {
    return this.isSameDay(date, this.today);
  }

  private startOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private isSameDay(a: Date, b: Date): boolean {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  private isSameDayOrBetween(date: Date, start: Date, end: Date): boolean {
    const d = this.toMidnight(date);
    const s = this.toMidnight(start);
    const e = this.toMidnight(end);
    return d >= s && d <= e;
  }

  private toMidnight(d: Date): number {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  dayCellClass(date: Date): string {
    const base = 'h-8 px-2 place-items-center rounded-lg text-base font-medium transition';

    if (this.isDisabled(date)) {
      return `${base} text-gray-300 dark:text-slate-600 cursor-not-allowed`;
    }

    if (this.allowRange()) {
      if (this.isRangeStart(date) && this.isRangeEnd(date)) {
        return `${base} bg-emerald-500 dark:bg-emerald-400 text-white dark:text-slate-900 font-bold`;
      }
      if (this.isRangeStart(date)) {
        return `${base} bg-emerald-500 dark:bg-emerald-400 text-white dark:text-slate-900 font-bold rounded-r-none`;
      }
      if (this.isRangeEnd(date)) {
        return `${base} bg-emerald-500 dark:bg-emerald-400 text-white dark:text-slate-900 font-bold rounded-l-none`;
      }
      if (this.isInRange(date)) {
        return `${base} bg-emerald-200/60 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 rounded-none`;
      }
    }

    if (this.isSelected(date)) {
      return `${base} bg-emerald-500 dark:bg-emerald-400 text-white dark:text-slate-900 font-bold`;
    }
    if (this.isToday(date)) {
      return `${base} text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/40 hover:bg-gray-100 dark:hover:bg-white/10`;
    }
    return `${base} text-gray-900 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10`;
  }
}
