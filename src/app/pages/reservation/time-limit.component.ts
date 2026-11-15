import { Component, ElementRef, OnInit } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { DateFieldComponent } from '../../shared/date-field.component';
import { MobileService } from '../../shared/mobile.service';
import { ReservationStore } from '../../shared/reservation.store';
import * as C from '../../shared/calendar';

const pad = (n: number) => String(n).padStart(2, '0');
const QUICK = [1, 3, 6, 12, 24];

/** Step 4 — Ticketing time limit: date + time, or a quick "+Nh from now" chip. Stored as "YYYY-MM-DD HH:mm". */
@Component({
  selector: 'app-time-limit',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, TranslatePipe, IconComponent, DateFieldComponent],
  template: `
<form class="card !p-3 sm:!p-5 flex flex-col gap-3 max-w-xl float-fields" (submit)="$event.preventDefault(); submit()" (keydown.enter)="onEnter($event)" novalidate>
  <h2 class="flex items-center gap-2 font-bold text-brand-ink"><app-icon name="clock" /> {{ 'tl.title' | t }}</h2>
  <p *ngIf="depLabel" class="text-xs text-ink-500" dir="auto">{{ 'tl.dep' | t: { d: depLabel } }}</p>

  <div class="grid grid-cols-[minmax(0,1fr)_120px] sm:grid-cols-[minmax(0,260px)_140px] gap-2.5 sm:gap-3 items-start">
    <app-date-field #dateF [(ngModel)]="date" name="date" inputId="tl-date" [label]="'tl.date' | t" [required]="true" [min]="minDate" [max]="maxDate" />
    <div class="field relative [&>label]:!start-3">
      <label for="tl-time">{{ 'tl.time' | t }} <span class="req">*</span></label>
      <div class="input"><input id="tl-time" data-nav type="time" dir="ltr" [(ngModel)]="time" name="time" /></div>
    </div>
  </div>

  <div class="flex flex-col gap-1.5">
    <span class="text-xs font-semibold text-ink-500">{{ 'tl.quick' | t }}</span>
    <div class="flex flex-wrap gap-2">
      <button type="button" *ngFor="let h of quick" class="chip chip--info !min-h-[36px] px-3" (click)="inHours(h)" dir="auto">{{ 'tl.inH' | t: { n: h } }}</button>
    </div>
  </div>

  <p *ngIf="error" class="rounded-xl bg-err-100 text-err-600 text-sm font-semibold px-4 py-2" role="alert">{{ error | t }}</p>
  <div class="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
    <button type="button" class="btn btn--ghost" (click)="skip()">{{ 'tl.skip' | t }}</button>
    <button class="btn btn--primary !min-h-[46px] sm:!min-h-[42px]">{{ 'tl.next' | t }} <app-icon [name]="i18n.dir === 'rtl' ? 'chevron-left' : 'chevron-right'" /></button>
  </div>
</form>`,
})
export class TimeLimitComponent implements OnInit {
  readonly quick = QUICK;
  minDate = C.toISO(C.today()); maxDate: string | null = null;
  date: string | null = null; time = ''; error = ''; depLabel = '';
  private dep: Date | null = null;

  constructor(private store: ReservationStore, private router: Router, private el: ElementRef<HTMLElement>, private mobile: MobileService, public i18n: I18nService) {}

  ngOnInit(): void {
    const s = this.store.value;
    const first = s.segments[0]?.departure;            // "YYYY-MM-DD HH:mm"
    if (first) { this.dep = this.parse(first); this.depLabel = first; this.maxDate = first.slice(0, 10); }
    if (s.timeLimit) { [this.date, this.time] = s.timeLimit.split(' '); }
  }

  private parse(v: string): Date { const [d, t = '00:00'] = v.split(' '); const [y, m, dd] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number); return new Date(y, m - 1, dd, h, mi); }
  private fmt(d: Date): [string, string] { return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`]; }

  inHours(h: number): void {
    let d = new Date(Date.now() + h * 3600_000);
    if (this.dep && d > this.dep) d = this.dep;      // never past the first departure
    [this.date, this.time] = this.fmt(d); this.error = '';
  }

  /** Enter in the time input submits (the date field handles its own Enter) */
  onEnter(ev: Event): void {
    const t = ev.target as HTMLElement;
    if (t instanceof HTMLInputElement && t.id === 'tl-time') { ev.preventDefault(); this.submit(); }
  }

  submit(): void {
    this.error = '';
    if (!this.date || !this.time) { this.error = 'tl.errRequired'; return; }
    const when = this.parse(`${this.date} ${this.time}`);
    if (when.getTime() <= Date.now()) { this.error = 'tl.errPast'; return; }
    if (this.dep && when > this.dep) { this.error = 'tl.errAfter'; return; }
    this.store.patch({ timeLimit: `${this.date} ${this.time}` });
    this.router.navigate(['/reservation/new/ssr']);
  }
  skip(): void { this.router.navigate(['/reservation/new/ssr']); }
}
