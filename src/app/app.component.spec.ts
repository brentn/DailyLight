import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppComponent } from './app.component';

// Local times: the app shows the Morning Devotional before 16:00, the Evening one after.
const JAN_1_MORNING = new Date(2026, 0, 1, 9, 0);
const JAN_1_EVENING = new Date(2026, 0, 1, 17, 0);

// jsdom reports itself as a touchscreen ('ontouchstart' in window), so the app hides the
// ‹ › buttons as it does on phones. A desktop render removes that property for the test.
let restoreTouch: (() => void) | undefined;
function simulateDesktop() {
  let owner: object | null = window;
  while (owner && !Object.prototype.hasOwnProperty.call(owner, 'ontouchstart')) {
    owner = Object.getPrototypeOf(owner);
  }
  if (!owner) return;
  const descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart')!;
  delete (owner as Record<string, unknown>)['ontouchstart'];
  restoreTouch = () => Object.defineProperty(owner!, 'ontouchstart', descriptor);
}

async function render(now: Date, device: 'desktop' | 'touch' = 'desktop', { waitForData = true } = {}) {
  if (device === 'desktop') simulateDesktop();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  TestBed.configureTestingModule({ imports: [AppComponent] });
  const fixture = TestBed.createComponent(AppComponent);
  const el: HTMLElement = fixture.nativeElement;
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  if (waitForData) {
    await settle();
  } else {
    fixture.detectChanges();
  }

  const text = (selector: string) => el.querySelector(selector)?.textContent?.trim() ?? '';
  const click = async (selector: string) => {
    (el.querySelector(selector) as HTMLElement).click();
    await settle();
  };
  const swipe = async (fromX: number, toX: number) => {
    const touch = (type: string, x: number) => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, 'changedTouches', { value: [{ clientX: x, clientY: 100 }] });
      el.querySelector('.card')!.dispatchEvent(event);
    };
    touch('touchstart', fromX);
    touch('touchend', toX);
    await settle();
  };

  return {
    title: () => text('h1'),
    date: () => text('.card-header span'),
    timeOfDay: () => text('.card-header a'),
    heading: () => text('.heading'),
    body: () => text('.drop-cap'),
    references: () => text('.references'),
    version: () => text('a.version'),
    missing: () => text('.missing'),
    hasDayButtons: () => el.querySelector('button.left') !== null,
    previousDay: () => click('button.left'),
    nextDay: () => click('button.right'),
    toggleTimeOfDay: () => click('.card-header a'),
    switchVersion: () => click('a.version'),
    /** Clicks the Version link and renders once, without waiting for the new Version to load. */
    startSwitchingVersion: () => {
      (el.querySelector('a.version') as HTMLElement).click();
      fixture.detectChanges();
    },
    settle,
    swipe,
  };
}

describe('Daily Light', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    restoreTouch?.();
    restoreTouch = undefined;
  });

  it('shows the app title', async () => {
    const app = await render(JAN_1_MORNING);
    expect(app.title()).toBe('Daily Light');
  });

  it("shows today's Morning Devotional before 4pm", async () => {
    const app = await render(JAN_1_MORNING);
    expect(app.date()).toBe('January 1');
    expect(app.timeOfDay()).toBe('morning');
    expect(app.heading()).toContain('This one thing I do, forgetting those things which are behind');
    expect(app.body()).toContain('FATHER, I will that they');
    expect(app.references()).toContain('Php 3:13-14; Jn 17:24; 2Ti 1:12; Php 1:6');
  });

  it("shows today's Evening Devotional from 4pm", async () => {
    const app = await render(JAN_1_EVENING);
    expect(app.timeOfDay()).toBe('evening');
    expect(app.heading()).toContain('The Lord, he it is that goes before you; he will be with you');
  });

  it('switches between the Morning and Evening Devotional', async () => {
    const app = await render(JAN_1_MORNING);
    await app.toggleTimeOfDay();
    expect(app.timeOfDay()).toBe('evening');
    expect(app.heading()).toContain('The Lord, he it is that goes before you');
    await app.toggleTimeOfDay();
    expect(app.timeOfDay()).toBe('morning');
    expect(app.heading()).toContain('This one thing I do');
  });

  it('moves to the next and previous Day, across the year boundary', async () => {
    const app = await render(JAN_1_MORNING);
    await app.nextDay();
    expect(app.date()).toBe('January 2');
    expect(app.heading()).toContain('Sing to the Lord a new song.');
    await app.previousDay();
    await app.previousDay();
    expect(app.date()).toBe('December 31');
    expect(app.heading()).toContain('The Lord your God bore you, as man bears his son');
  });

  it('moves between Days by swiping on a touchscreen', async () => {
    const app = await render(JAN_1_MORNING, 'touch');
    expect(app.hasDayButtons()).toBe(false);
    await app.swipe(300, 100);
    expect(app.date()).toBe('January 2');
    await app.swipe(100, 300);
    expect(app.date()).toBe('January 1');
  });

  it('shows the KJV Version by default', async () => {
    const app = await render(JAN_1_MORNING);
    expect(app.version()).toBe('KJV');
  });

  it('switches Version and remembers the choice', async () => {
    const app = await render(JAN_1_MORNING);
    await app.switchVersion();
    expect(app.version()).toBe('NIV');
    expect(app.heading()).toContain('One thing I do: Forgetting what is behind');
    expect(localStorage.getItem('Version')).toBe('NIV');
  });

  it('starts in the remembered Version', async () => {
    localStorage.setItem('Version', 'NIV');
    const app = await render(JAN_1_MORNING);
    expect(app.version()).toBe('NIV');
    expect(app.heading()).toContain('One thing I do: Forgetting what is behind');
  });

  it('falls back to KJV when the remembered Version is not one the app offers', async () => {
    localStorage.setItem('Version', 'ESV');
    const app = await render(JAN_1_MORNING);
    expect(app.version()).toBe('KJV');
    expect(app.heading()).toContain('This one thing I do');
  });

  it('says the content is missing when a Devotional is empty', async () => {
    // The NIV data has no Morning Devotional for August 16.
    localStorage.setItem('Version', 'NIV');
    const app = await render(new Date(2026, 7, 16, 9, 0));
    expect(app.missing()).toBe('Missing content');
    expect(app.heading()).toBe('');
  });

  it('does not report missing content while a Version is still loading', async () => {
    const app = await render(JAN_1_MORNING, 'desktop', { waitForData: false });
    expect(app.missing()).toBe('');
    await app.settle();
    expect(app.heading()).toContain('This one thing I do');
  });

  it('does not report missing content while switching Version', async () => {
    const app = await render(JAN_1_MORNING);
    app.startSwitchingVersion();
    expect(app.missing()).toBe('');
    await app.settle();
    expect(app.heading()).toContain('One thing I do: Forgetting what is behind');
  });
});
