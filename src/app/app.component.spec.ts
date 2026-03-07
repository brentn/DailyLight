import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { DatePipe } from '@angular/common';
import { TextPipe } from './text.pipe';

describe('AppComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    declarations: [AppComponent, TextPipe],
    providers: [DatePipe],

  }));

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it(`should have as title 'DailyLight'`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.title).toEqual('Daily Light');
  });


});
