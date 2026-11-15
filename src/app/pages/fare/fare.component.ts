import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { DecimalPipe, NgFor, NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { IconComponent } from '../../shared/icon.component';
import { AirportFieldComponent } from '../../shared/airport-field.component';
import { DateFieldComponent } from '../../shared/date-field.component';
import { MobileService } from '../../shared/mobile.service';
import * as C from '../../shared/calendar';
import { Fare, FareCmd, FareQuery, FareService } from './fare.service';

const TABS: FareCmd[] = ['FSP', 'FSD', 'FSH', 'FSC'];

/**
 * Fare — command tabs FSP / FSD / FSH / FSC share one compact form; the tab decides the extra fields and the result layout.
 * The "Command" line previews the terminal entry the agent would type. Keyboard: Enter walks the fields, last Enter searches.
 */
@Component({
  selector: 'app-fare',
  standalone: true,
  imports: [NgIf, NgFor, DecimalPipe, ReactiveFormsModule, TranslatePipe, IconComponent, AirportFieldComponent, DateFieldComponent],
  template: `
<div class="flex flex-col gap-3 max-w-4xl">
  <div class="steps" role="tablist" [attr.aria-label]="'fare.tabs' | t">
    <button type="button" *ngFor="let t of tabs" role="tab" class="step" [attr.aria-selected]="cmd === t" [attr.aria-current]="cmd === t ? 'step' : null" (click)="setCmd(t)">
      <span dir="ltr" class="font-bold">{{ t }}</span>
    </button>
  </div>
  <p class="text-xs text-ink-500">{{ 'fare.d' + cmd | t }}</p>

  <form class="card float-fields flex flex-col gap-2.5 sm:gap-3 !p-3 sm:!p-[18px]" [formGroup]="form" (ngSubmit)="search()" (keydown.enter)="onEnter($event)" novalidate>
    <div class="grid gap-2.5 sm:gap-3 sm:grid-cols-3">
      <app-airport-field #origin formControlName="origin" inputId="fare-origin" [label]="'seg.origin' | t" [required]="true" (picked)="goTo(dest)" />
      <app-airport-field #dest formControlName="destination" inputId="fare-dest" [label]="'seg.destination' | t" [required]="true" (picked)="goTo(date)" />
      <app-date-field #date formControlName="date" inputId="fare-date" [label]="'seg.date' | t" [required]="true" [min]="minDate" />
    </div>
    <div class="grid gap-2.5 sm:gap-3 grid-cols-2 sm:grid-cols-4 items-start">
      <div class="field relative [&>label]:!start-3">
        <label for="fare-airline">{{ 'fare.airline' | t }} <span class="hint">({{ 'fare.optional' | t }})</span></label>
        <div class="input"><input id="fare-airline" data-nav dir="ltr" maxlength="2" autocomplete="off" formControlName="airline" (input)="up($event)" /></div>
      </div>
      <div class="field relative [&>label]:!start-3">
        <label for="fare-class">{{ 'fare.class' | t }} <span class="hint">({{ 'fare.optional' | t }})</span></label>
        <div class="input"><input id="fare-class" data-nav dir="ltr" maxlength="1" autocomplete="off" formControlName="cls" (input)="up($event)" /></div>
      </div>
      <app-date-field *ngIf="cmd === 'FSD'" class="col-span-2" formControlName="returnDate" inputId="fare-return" [label]="('fare.returnDate' | t)" [min]="minDate" />
    </div>

    <div class="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-xs sm:text-sm" dir="ltr">
      <span class="text-ink-500 font-semibold">{{ 'fare.command' | t }}</span>
      <code class="font-mono font-bold text-brand-ink truncate">{{ preview() }}</code>
    </div>

    <p *ngIf="error" class="rounded-xl bg-err-100 text-err-600 text-sm font-semibold px-4 py-2" role="alert">{{ error | t }}</p>
    <div class="flex items-center justify-between gap-3">
      <p class="text-xs text-ink-500 hidden sm:block">{{ 'fare.tip' | t }}</p>
      <button class="btn btn--primary w-full sm:w-auto sm:ms-auto !min-h-[46px] sm:!min-h-[42px]" [disabled]="loading"><app-icon name="search" /> {{ (loading ? 'fare.searching' : 'fare.show') | t }}</button>
    </div>
  </form>

  <section aria-live="polite" class="flex flex-col gap-2">
    <ng-container *ngIf="loading"><div *ngFor="let _ of [1,2,3]" class="card h-16 animate-pulse !bg-brand-50"></div></ng-container>
    <ng-container *ngIf="!loading && searched">
      <div *ngIf="!rows.length" class="card text-center text-ink-500 py-8">{{ 'fare.none' | t }}</div>
      <article *ngFor="let r of rows; let i = index" class="card !p-3 sm:!p-4 grid gap-x-4 gap-y-1 grid-cols-[auto_1fr_auto] sm:grid-cols-[56px_1.2fr_1fr_1fr_auto] items-center" [class.ring-2]="i === 0 && cmd !== 'FSH'" [class.ring-accent-500]="i === 0 && cmd !== 'FSH'">
        <span class="w-10 h-10 rounded-xl bg-brand-100 text-brand-ink grid place-items-center font-extrabold" dir="ltr">{{ r.cls }}</span>
        <div class="min-w-0" dir="ltr"><div class="font-bold text-sm truncate">{{ r.airline }} · {{ r.basis }}</div><div class="text-xs text-ink-500">{{ r.date }}</div></div>
        <b class="sm:order-last whitespace-nowrap text-sm sm:text-base" dir="ltr">{{ r.price | number }} <small class="text-ink-500 font-semibold">{{ 'fare.currency' | t }}</small></b>
        <div class="col-span-3 sm:col-span-1 text-xs text-ink-500 flex gap-3 sm:block"><span>{{ 'fare.baggage' | t }}: <b class="text-ink-700" dir="ltr">{{ r.baggage }}</b></span></div>
        <div class="col-span-3 sm:col-span-1 text-xs text-ink-500"><span>{{ 'fare.refund' | t }}: <b [class]="r.refundable === 'no' ? 'text-err-600' : 'text-ok-600'">{{ 'fare.' + (r.refundable === 'yes' ? 'yes' : r.refundable === 'no' ? 'no' : 'partial') | t }}</b></span></div>
      </article>
    </ng-container>
    <div *ngIf="!loading && !searched" class="card text-center text-ink-500 py-8 text-sm">{{ 'fare.empty' | t }}</div>
  </section>
</div>`,
})
export class FareComponent implements OnInit {
  @ViewChild('origin') origin!: AirportFieldComponent;
  @ViewChild('dest') dest!: AirportFieldComponent;
  @ViewChild('date') date!: DateFieldComponent;
  readonly tabs = TABS;
  readonly minDate = C.toISO(C.today());
  cmd: FareCmd = 'FSP';
  form = this.fb.group({
    origin: [null as string | null, Validators.required], destination: [null as string | null, Validators.required], date: [C.toISO(C.today()) as string | null, Validators.required],
    returnDate: [null as string | null], airline: [''], cls: [''],
  });
  rows: Fare[] = []; loading = false; searched = false; error = '';

  constructor(private fb: FormBuilder, private api: FareService, private el: ElementRef<HTMLElement>, private mobile: MobileService) {}
  ngOnInit(): void { if (!this.mobile.isMobile) setTimeout(() => this.origin?.focus()); }

  /** next field in the flow; on phones wait for the previous sheet's close animation */
  goTo(next: { focus(): void }): void { setTimeout(() => next.focus(), this.mobile.isMobile ? 300 : 0); }

  setCmd(c: FareCmd): void { this.cmd = c; this.rows = []; this.searched = false; this.error = ''; }
  up(e: Event): void { const el = e.target as HTMLInputElement; const v = el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v !== el.value) { el.value = v; el.dispatchEvent(new Event('input')); } }

  /** terminal-style entry, e.g. FSP THRSYZ14NOV/W5/Y */
  preview(): string {
    const { origin, destination, date, airline, cls } = this.form.value;
    const d = date ? (() => { const [y, m, dd] = date.split('-').map(Number); return `${String(dd).padStart(2, '0')}${['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][m - 1]}`; })() : '';
    return `${this.cmd} ${origin ?? '___'}${destination ?? '___'}${d}${airline ? '/' + airline : ''}${cls ? '/' + cls : ''}`;
  }

  /** Enter → next field; on the last stop (class) it submits. Date inputs are stops too (their own handler commits typed text first). */
  onEnter(ev: Event): void {
    const t = ev.target as HTMLElement;
    if (!(t instanceof HTMLInputElement) || t.type === 'radio') return;
    const list = Array.from(this.el.nativeElement.querySelectorAll<HTMLElement>('form app-airport-field input[id], form app-date-field input[id]:not([type=radio]), form [data-nav]'));
    const i = list.indexOf(t);
    if (i < 0) return;
    ev.preventDefault();
    const next = list[i + 1];
    if (next && !(this.mobile.isMobile && next.hasAttribute('readonly'))) next.focus(); else this.search();
  }

  async search(): Promise<void> {
    this.error = '';
    const v = this.form.value;
    if (!v.origin || !v.destination || !v.date) { this.error = 'fare.err'; return; }
    if (v.origin === v.destination) { this.error = 'fare.same'; return; }
    this.loading = true;
    const q: FareQuery = { cmd: this.cmd, origin: v.origin, destination: v.destination, date: v.date, returnDate: v.returnDate || undefined, airline: v.airline || undefined, cls: v.cls || undefined };
    try { this.rows = await this.api.search(q); this.searched = true; } finally { this.loading = false; }
  }
}
