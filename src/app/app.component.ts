import { Component, computed, resource, signal } from '@angular/core';
import { formatDate } from '@angular/common';
import { Day, Devotional, Version } from './day';
import { TextPipe } from './text.pipe';

const EVENING_HOUR = 16;
const ONE_DAY_MS = 86400000;
const VERSION_KEY = 'Version';

/** Each Version's Days live in their own lazily loaded chunk, outside the initial bundle. */
const loadDays: Record<Version, () => Promise<Day[]>> = {
  KJV: () => import('./data/DailyLight.json').then(m => m.default.days),
  NIV: () => import('./data/DailyLight.NIV.json').then(m => m.default.days),
};

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [TextPipe],
})
export class AppComponent {
  readonly title = 'Daily Light';
  readonly isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  readonly version = signal<Version>(localStorage.getItem(VERSION_KEY) === 'NIV' ? 'NIV' : 'KJV');
  readonly date = signal(new Date());
  readonly isMorning = signal(new Date().getHours() < EVENING_HOUR);
  readonly transition = signal<'left' | 'right' | undefined>(undefined);

  /** The Day's key in the data, e.g. "January 1". */
  readonly dateLabel = computed(() => formatDate(this.date(), 'MMMM d', 'en-US'));

  private readonly days = resource({
    params: () => this.version(),
    loader: ({ params: version }) => loadDays[version](),
  });

  /** True once the current Version's Days have loaded. */
  readonly isLoaded = computed(() => this.days.hasValue());

  /** True when the current Version's Days could not be loaded, e.g. offline before they were cached. */
  readonly loadFailed = computed(() => this.days.status() === 'error');

  /** The Devotional to show, or undefined while loading or when it is missing from the data. */
  readonly devotional = computed<Devotional | undefined>(() => {
    // value() throws while the resource is in the error state, so only read it once loaded.
    const days = this.days.hasValue() ? this.days.value() : undefined;
    const day = days?.find(d => d.date === this.dateLabel());
    const devotional = this.isMorning() ? day?.morning : day?.evening;
    return devotional && devotional.text.length > 1 ? devotional : undefined;
  });

  private swipeCoord?: [number, number];
  private swipeTime?: number;
  private transitionTimer?: ReturnType<typeof setTimeout>;

  priorDay(): void {
    this.moveBy(-1, 'right');
  }

  nextDay(): void {
    this.moveBy(1, 'left');
  }

  toggleMorning(): void {
    this.isMorning.update(isMorning => !isMorning);
  }

  onChangeVersion(): void {
    const version: Version = this.version() === 'KJV' ? 'NIV' : 'KJV';
    localStorage.setItem(VERSION_KEY, version);
    this.version.set(version);
  }

  retryLoad(): void {
    this.days.reload();
  }

  swipe(e: TouchEvent, when: 'start' | 'end'): void {
    const coord: [number, number] = [e.changedTouches[0].clientX, e.changedTouches[0].clientY];
    const time = Date.now();

    if (when === 'start') {
      this.swipeCoord = coord;
      this.swipeTime = time;
    } else if (this.swipeCoord && this.swipeTime !== undefined) {
      const direction = [coord[0] - this.swipeCoord[0], coord[1] - this.swipeCoord[1]];
      const duration = time - this.swipeTime;

      if (duration < 1000
        && Math.abs(direction[0]) > 30 // Long enough
        && Math.abs(direction[0]) > Math.abs(direction[1] * 3)) { // Horizontal enough
        if (direction[0] < 0) {
          this.nextDay();
        } else {
          this.priorDay();
        }
      }
    }
  }

  /** Moves `days` Days and plays the slide-out transition in `direction`. */
  private moveBy(days: number, direction: 'left' | 'right'): void {
    this.transition.set(direction);
    this.date.update(date => new Date(date.getTime() + days * ONE_DAY_MS));
    clearTimeout(this.transitionTimer);
    this.transitionTimer = setTimeout(() => this.transition.set(undefined), 300);
  }
}
