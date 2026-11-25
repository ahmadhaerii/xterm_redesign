import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { DecimalPipe, NgFor, NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { PageHeroComponent } from '../../shared/page-hero.component';
import { IconComponent } from '../../shared/icon.component';
import { AirportFieldComponent } from '../../shared/airport-field.component';
import { DateFieldComponent } from '../../shared/date-field.component';
import { MobileService } from '../../shared/mobile.service';
import * as C from '../../shared/calendar';
import { Fare, FareCmd, FareQuery, FareService, FscResult, FshResult, FsdRow } from './fare.service';

const TABS: FareCmd[] = ['FSP', 'FSD', 'FSH', 'FSC'];

/**
 * Fare — command tabs FSP / FSD / FSH / FSC share one compact form; the tab decides the extra fields and the result layout.
 * The "Command" line previews the terminal entry the agent would type. Keyboard: Enter walks the fields, last Enter searches.
 */
@Component({
  selector: 'app-fare',
  standalone: true,
  imports: [NgIf, NgFor, DecimalPipe, ReactiveFormsModule, TranslatePipe, IconComponent, PageHeroComponent, AirportFieldComponent, DateFieldComponent],
  template: `
<div class="flex flex-col gap-4">
  <app-page-hero title="nav.fare" />
  <div class="tabs" role="tablist" [attr.aria-label]="'fare.tabs' | t">
    <button type="button" *ngFor="let t of tabs" role="tab" class="tab" [attr.aria-selected]="cmd === t" (click)="setCmd(t)"><span dir="ltr">{{ t }}</span></button>
  </div>

  <form class="card float-fields flex flex-col gap-3 !p-4 sm:!p-5" [formGroup]="form" (ngSubmit)="search()" (keydown.enter)="onEnter($event)" novalidate>
    <header class="card__head !mb-1"><span class="card__ico"><app-icon name="tag" [size]="18" /></span><h2>{{ 'fare.d' + cmd | t }}</h2></header>

    <ng-container *ngIf="cmd !== 'FSC'">
      <div class="grid gap-2.5 sm:gap-3 sm:grid-cols-3">
        <app-airport-field #origin formControlName="origin" inputId="fare-origin" [label]="'seg.origin' | t" [required]="true" (picked)="goTo(dest)" />
        <app-airport-field #dest formControlName="destination" inputId="fare-dest" [label]="'seg.destination' | t" [required]="true" (picked)="goTo(date)" />
        <app-date-field #date formControlName="date" inputId="fare-date" [label]="'seg.date' | t" [required]="true" [min]="minDate" />
      </div>
    </ng-container>

    <div *ngIf="cmd === 'FSP'" class="grid gap-2.5 sm:gap-3 grid-cols-2 sm:grid-cols-4 items-start">
      <div class="field relative [&>label]:!start-3"><label for="fare-airline">{{ 'fare.airline' | t }} <span class="hint">({{ 'fare.optional' | t }})</span></label>
        <div class="input"><input id="fare-airline" data-nav dir="ltr" maxlength="2" autocomplete="off" formControlName="airline" (input)="up($event)" /></div></div>
      <div class="field relative [&>label]:!start-3"><label for="fare-class">{{ 'fare.class' | t }} <span class="hint">({{ 'fare.optional' | t }})</span></label>
        <div class="input"><input id="fare-class" data-nav dir="ltr" maxlength="1" autocomplete="off" formControlName="cls" (input)="up($event)" /></div></div>
    </div>

    <ng-container *ngIf="cmd === 'FSH'">
      <div class="grid gap-2.5 sm:gap-3 grid-cols-2 sm:grid-cols-4 items-start">
        <div class="field relative [&>label]:!start-3"><label for="fsh-class">{{ 'fare.cabin' | t }}</label>
          <div class="input"><input id="fsh-class" data-nav dir="ltr" maxlength="1" autocomplete="off" formControlName="cls" (input)="up($event)" /></div></div>
        <div class="field relative [&>label]:!start-3"><label for="fsh-weight">{{ 'fare.weight' | t }}</label>
          <div class="input"><input id="fsh-weight" data-nav dir="ltr" inputmode="numeric" maxlength="3" autocomplete="off" formControlName="weight" /></div></div>
        <app-date-field class="col-span-2" formControlName="salesDate" inputId="fsh-sales" [label]="'fare.salesDate' | t" />
      </div>
      <div class="grid gap-2.5 sm:gap-3 grid-cols-2 sm:grid-cols-4 items-start">
        <div class="field relative [&>label]:!start-3"><label for="fsh-office">{{ 'fare.office' | t }}</label>
          <div class="input"><input id="fsh-office" data-nav dir="ltr" autocomplete="off" formControlName="office" (input)="up($event)" /></div></div>
        <div class="field relative [&>label]:!start-3"><label for="fsh-cur">{{ 'fare.cur' | t }}</label>
          <div class="input"><input id="fsh-cur" data-nav dir="ltr" maxlength="3" autocomplete="off" formControlName="currency" (input)="up($event)" /></div></div>
        <div class="field relative [&>label]:!start-3"><label for="fsh-ac">{{ 'fare.aircraft' | t }}</label>
          <div class="input"><input id="fsh-ac" data-nav dir="ltr" autocomplete="off" formControlName="aircraft" (input)="up($event)" /></div></div>
        <div class="field relative [&>label]:!start-3"><label for="fsh-ex">{{ 'fare.exception' | t }}</label>
          <div class="input"><input id="fsh-ex" data-nav dir="ltr" autocomplete="off" formControlName="exception" (input)="up($event)" /></div></div>
      </div>
    </ng-container>

    <div *ngIf="cmd === 'FSC'" class="grid gap-2.5 sm:gap-3 grid-cols-2 sm:grid-cols-[2fr_1fr_1fr_1.4fr] items-start">
      <div class="field relative [&>label]:!start-3 col-span-2 sm:col-span-1"><label for="fsc-amount">{{ 'fare.amount' | t }}</label>
        <div class="input"><input id="fsc-amount" data-nav dir="ltr" inputmode="decimal" autocomplete="off" formControlName="amount" /></div></div>
      <div class="field relative [&>label]:!start-3"><label for="fsc-from">{{ 'fare.from' | t }}</label>
        <div class="input"><input id="fsc-from" data-nav dir="ltr" maxlength="3" autocomplete="off" formControlName="from" (input)="up($event)" /></div></div>
      <div class="field relative [&>label]:!start-3"><label for="fsc-to">{{ 'fare.to' | t }}</label>
        <div class="input"><input id="fsc-to" data-nav dir="ltr" maxlength="3" autocomplete="off" formControlName="to" (input)="up($event)" /></div></div>
      <app-date-field #date formControlName="date" inputId="fsc-date" [label]="'seg.date' | t" />
    </div>

    <div class="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-xs sm:text-sm" dir="ltr">
      <span class="text-ink-500 font-semibold">{{ 'fare.command' | t }}</span>
      <code class="font-mono font-bold text-brand-ink truncate">{{ preview() }}</code>
    </div>

    <p *ngIf="error" class="rounded-xl bg-err-100 text-err-600 text-sm font-semibold px-4 py-2" role="alert">{{ error | t }}</p>
    <div class="flex items-center justify-between gap-3">
      <p class="text-xs text-ink-500 hidden sm:block">{{ 'fare.tip' | t }}</p>
      <button class="btn btn--primary w-full sm:w-auto sm:ms-auto !min-h-[46px] px-7" [disabled]="loading"><app-icon name="search" /> {{ (loading ? 'fare.searching' : cmd === 'FSH' ? 'fare.apply' : cmd === 'FSC' ? 'fare.exchange' : 'fare.show') | t }}</button>
    </div>
  </form>

  <section aria-live="polite" class="flex flex-col gap-3">
    <ng-container *ngIf="loading"><div *ngFor="let _ of [1,2,3]" class="card h-16 skeleton"></div></ng-container>

    <ng-container *ngIf="!loading && searched">
      <!-- FSP: cards -->
      <ng-container *ngIf="cmd === 'FSP'">
        <div *ngIf="!rows.length" class="card text-center text-ink-500 py-8">{{ 'fare.none' | t }}</div>
        <article *ngFor="let r of rows; let i = index" class="card !p-3 sm:!p-4 grid gap-x-4 gap-y-1 grid-cols-[auto_1fr_auto] sm:grid-cols-[56px_1.2fr_1fr_1fr_auto] items-center" [class.ring-2]="i === 0" [class.ring-accent-500]="i === 0">
          <span class="w-10 h-10 rounded-xl bg-brand-100 text-brand-ink grid place-items-center font-extrabold" dir="ltr">{{ r.cls }}</span>
          <div class="min-w-0" dir="ltr"><div class="font-bold text-sm truncate">{{ r.airline }} · {{ r.basis }}</div><div class="text-xs text-ink-500">{{ r.date }}</div></div>
          <b class="sm:order-last whitespace-nowrap text-sm sm:text-base" dir="ltr">{{ r.price | number }} <small class="text-ink-500 font-semibold">{{ 'fare.currency' | t }}</small></b>
          <div class="col-span-3 sm:col-span-1 text-xs text-ink-500"><span>{{ 'fare.baggage' | t }}: <b class="text-ink-700" dir="ltr">{{ r.baggage }}</b></span></div>
          <div class="col-span-3 sm:col-span-1 text-xs text-ink-500"><span>{{ 'fare.refund' | t }}: <b [class]="r.refundable === 'no' ? 'text-err-600' : 'text-ok-600'">{{ 'fare.' + (r.refundable === 'yes' ? 'yes' : r.refundable === 'no' ? 'no' : 'partial') | t }}</b></span></div>
        </article>
      </ng-container>

      <!-- FSD: one card per fare basis -->
      <ng-container *ngIf="cmd === 'FSD'">
        <div *ngIf="!fsd.length" class="card text-center text-ink-500 py-8">{{ 'fare.none' | t }}</div>
        <div *ngIf="fsd.length" class="flex flex-wrap items-center justify-between gap-3 px-1">
          <p class="m-0 text-sm text-ink-500"><b class="text-ink-900" dir="ltr">{{ form.value.origin }} → {{ form.value.destination }}</b> · {{ fsd.length }} {{ 'fare.bases' | t }}</p>
          <div class="seg2" role="radiogroup" [attr.aria-label]="'fare.tripType' | t">
            <button type="button" role="radio" [attr.aria-checked]="fsdMode === 'oneWay'" (click)="fsdMode = 'oneWay'">{{ 'fare.oneWay' | t }}</button>
            <button type="button" role="radio" [attr.aria-checked]="fsdMode === 'roundTrip'" (click)="fsdMode = 'roundTrip'">{{ 'fare.roundTrip' | t }}</button>
          </div>
        </div>
        <article *ngFor="let r of fsd; let i = index" class="card fsd stagger" [class.fsd--best]="r === fsdBest" [style.animation-delay.ms]="i * 40">
          <span class="fsd__rbd" dir="ltr">{{ r.rbd }}</span>
          <div class="fsd__mid min-w-0">
            <div class="flex items-center gap-2 flex-wrap"><b dir="ltr" class="fsd__basis">{{ r.basis }}</b><span class="fsd__no">#{{ r.no }}</span>
              <span *ngIf="r === fsdBest" class="chip chip--ok">{{ 'fare.lowest' | t }}</span>
              <span *ngIf="r !== fsdBest" class="fsd__other" dir="ltr">{{ 'fare.' + (fsdMode === 'oneWay' ? 'roundTrip' : 'oneWay') | t }} · {{ r[fsdMode === 'oneWay' ? 'roundTrip' : 'oneWay'].ad | number }}</span></div>
            <div class="fsd__bar mt-2" aria-hidden="true"><i [style.width.%]="r[fsdMode].ad / fsdMax * 100"></i></div>
          </div>
          <div class="fsd__prices" dir="ltr">
            <div class="fsd__p"><span>{{ 'pax.Adult' | t }} <em>AD</em></span><b>{{ r[fsdMode].ad | number }}</b></div>
            <div class="fsd__p"><span>{{ 'pax.Child' | t }} <em>CH</em><u title="{{ 'fare.pct' | t }}">%</u></span><b>{{ r[fsdMode].ch | number }}</b></div>
            <div class="fsd__p"><span>{{ 'pax.Infant' | t }} <em>IN</em><u title="{{ 'fare.pct' | t }}">%</u></span><b>{{ r[fsdMode].inf | number }}</b></div>
          </div>
        </article>
      </ng-container>

      <!-- FSH -->
      <ng-container *ngIf="cmd === 'FSH' && fsh">
        <div class="note" dir="ltr"><b>{{ 'fare.limited' | t }}:</b> {{ fsh.limited }}</div>
        <div class="card !p-0 overflow-x-auto"><table class="tbl tbl--center"><thead><tr><th>{{ 'fare.weight' | t }}</th><th>{{ 'fare.rounded' | t }}</th><th>{{ 'fare.fare' | t }}</th><th>{{ 'fare.vat' | t }}</th></tr></thead>
          <tbody><tr *ngFor="let r of fsh.rows" dir="ltr"><td>{{ r.weight }}</td><td>{{ r.rounded | number: '1.2-2' }} IRR</td><td>{{ r.fare | number: '1.2-2' }} IRR</td><td>{{ r.vat | number: '1.2-2' }} IRR</td></tr></tbody></table></div>
      </ng-container>

      <!-- FSC -->
      <div *ngIf="cmd === 'FSC' && fsc" class="card" dir="ltr">
        <h3 class="text-center font-bold italic text-brand-ink mb-3">{{ 'fare.exRate' | t }}</h3>
        <dl class="kv"><dt>RATE BSR</dt><dd>{{ fsc.bsr }}</dd><dt>EXCHANGE RATE</dt><dd>{{ fsc.rate }}</dd><dt>Function</dt><dd>{{ fsc.fn }}</dd></dl>
      </div>
    </ng-container>
    <div *ngIf="!loading && !searched" class="card text-center text-ink-500 py-8 text-sm">{{ 'fare.empty' | t }}</div>
  </section>
</div>`,
  styles: [`
    .seg2{display:inline-flex;padding:4px;gap:4px;border-radius:var(--r-pill);background:var(--glass);border:1px solid var(--edge)}
    .seg2 button{border:0;cursor:pointer;padding:7px 16px;border-radius:var(--r-pill);background:transparent;color:var(--ink-500);font:700 12.5px var(--font);transition:background var(--t),color var(--t),box-shadow var(--t)}
    .seg2 button[aria-checked="true"]{background:var(--primary-grad);color:#fff;box-shadow:var(--primary-glow)}
    .fsd{padding:12px 16px;display:grid;grid-template-columns:44px minmax(120px,1fr) auto;align-items:center;gap:8px 16px;transition:transform var(--t-slow) var(--ease),box-shadow var(--t-slow) var(--ease)}
    .fsd:hover{transform:translateY(-2px);box-shadow:var(--shadow-2)}
    .fsd--best{border-color:var(--ok-600)!important;box-shadow:0 0 0 1px var(--ok-600),var(--shadow-1)}
        .fsd__rbd{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:var(--primary-grad);color:#fff;font:800 20px var(--font);box-shadow:var(--primary-glow)}
    .fsd__basis{font-size:17px;letter-spacing:.02em}.fsd__no{margin-inline-start:8px;font-size:12px;color:var(--ink-500)}
    .fsd__other{font-size:12px;color:var(--ink-500)}
    .fsd__bar{height:6px;border-radius:99px;background:var(--brand-100);overflow:hidden}
    .fsd__bar i{display:block;height:100%;border-radius:inherit;background:var(--primary-grad);transition:width .5s var(--ease)}
    .fsd--best .fsd__bar i{background:linear-gradient(90deg,var(--ok-600),color-mix(in srgb,var(--ok-600) 55%,white))}
    .fsd__prices{display:grid;grid-template-columns:repeat(3,minmax(118px,1fr));gap:8px}
    .fsd__p{display:flex;flex-direction:column;gap:0;padding:7px 12px;border-radius:var(--r-md);background:var(--surface-2);border:1px solid var(--ink-100)}
    .fsd__p span{font-size:12px;color:var(--ink-500);display:flex;align-items:center;gap:6px}
    .fsd__p em{font-style:normal;font-weight:800;font-size:10.5px;color:var(--brand-link)}
    .fsd__p u{text-decoration:none;font-weight:800;font-size:10px;color:var(--accent-600);border:1px solid currentColor;border-radius:99px;padding:0 5px;cursor:help}
    .fsd__p b{font:700 15px var(--font);letter-spacing:-.01em}
    @media (max-width:1023px){.fsd{grid-template-columns:44px 1fr}.fsd__prices{grid-column:1/-1}}
    @media (max-width:639px){.fsd{padding:12px}.fsd__prices{grid-template-columns:repeat(3,1fr);gap:6px}.fsd__p{padding:6px 8px}.fsd__p span{font-size:11px;flex-wrap:wrap;gap:3px}.fsd__p b{font-size:13px}.fsd__other{display:none}}
  `],
})
export class FareComponent implements OnInit {
  @ViewChild('origin') origin?: AirportFieldComponent;
  @ViewChild('dest') dest?: AirportFieldComponent;
  @ViewChild('date') date?: DateFieldComponent;
  readonly tabs = TABS;
  readonly minDate = C.toISO(C.today());
  cmd: FareCmd = 'FSP';
  form = this.fb.group({
    origin: [null as string | null], destination: [null as string | null], date: [C.toISO(C.today()) as string | null],
    airline: [''], cls: [''], weight: ['1'], salesDate: [C.toISO(C.today()) as string | null], office: [''], currency: [''], aircraft: [''], exception: [''],
    amount: ['1000000'], from: ['IRR'], to: ['USD'],
  });
  rows: Fare[] = []; fsd: FsdRow[] = []; fsh: FshResult | null = null; fsc: FscResult | null = null;
  fsdMode: 'oneWay' | 'roundTrip' = 'oneWay';
  loading = false; searched = false; error = '';
  get fsdMax(): number { return Math.max(1, ...this.fsd.map((r) => r[this.fsdMode].ad)); }
  get fsdBest(): FsdRow | undefined { return this.fsd.reduce<FsdRow | undefined>((m, r) => (!m || r[this.fsdMode].ad < m[this.fsdMode].ad ? r : m), undefined); }

  constructor(private fb: FormBuilder, private api: FareService, private el: ElementRef<HTMLElement>, private mobile: MobileService) {}
  ngOnInit(): void { this.focusFirst(); }
  private focusFirst(): void { if (this.mobile.isMobile) return; setTimeout(() => (this.cmd === 'FSC' ? this.el.nativeElement.querySelector<HTMLElement>('#fsc-amount') : this.origin)?.focus()); }

  /** next field in the flow; on phones wait for the previous sheet's close animation */
  goTo(next?: { focus(): void }): void { setTimeout(() => next?.focus(), this.mobile.isMobile ? 300 : 0); }

  setCmd(c: FareCmd): void { this.cmd = c; this.rows = []; this.fsd = []; this.fsh = null; this.fsc = null; this.searched = false; this.error = ''; this.focusFirst(); }
  up(e: Event): void { const el = e.target as HTMLInputElement; const v = el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v !== el.value) { el.value = v; el.dispatchEvent(new Event('input')); } }

  /** terminal-style entry, e.g. FSP THRSYZ14NOV/W5/Y */
  preview(): string {
    const v = this.form.value;
    if (this.cmd === 'FSC') return `FSC ${v.amount || '___'}/${v.from || '___'}/${v.to || '___'}`;
    const d = v.date ? (() => { const [, m, dd] = v.date.split('-').map(Number); return `${String(dd).padStart(2, '0')}${['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][m - 1]}`; })() : '';
    const extra = this.cmd === 'FSP' ? `${v.airline ? '/' + v.airline : ''}${v.cls ? '/' + v.cls : ''}` : this.cmd === 'FSH' ? `/${v.cls || 'Y'}/${v.weight || '1'}KG${v.currency ? '/' + v.currency : ''}` : '';
    return `${this.cmd} ${v.origin ?? '___'}${v.destination ?? '___'}${d}${extra}`;
  }

  /** Enter → next field; on the last stop it submits. Date inputs are stops too (their own handler commits typed text first). */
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
    this.loading = true;
    try {
      if (this.cmd === 'FSC') {
        const amount = parseFloat(String(v.amount).replace(/,/g, ''));
        if (!(amount > 0) || !v.from || !v.to) { this.error = 'fare.errFsc'; return; }
        this.fsc = await this.api.fsc(amount, v.from, v.to);
      } else {
        if (!v.origin || !v.destination || !v.date) { this.error = 'fare.err'; return; }
        if (v.origin === v.destination) { this.error = 'fare.same'; return; }
        if (this.cmd === 'FSD') this.fsd = await this.api.fsd({ origin: v.origin, destination: v.destination, date: v.date });
        else if (this.cmd === 'FSH') this.fsh = await this.api.fsh({ origin: v.origin, destination: v.destination, date: v.date, cls: v.cls ?? '', weight: v.weight ?? '1', salesDate: v.salesDate ?? '', office: v.office ?? '', currency: v.currency ?? '', aircraft: v.aircraft ?? '', exception: v.exception ?? '' });
        else { const q: FareQuery = { cmd: this.cmd, origin: v.origin, destination: v.destination, date: v.date, airline: v.airline || undefined, cls: v.cls || undefined }; this.rows = await this.api.search(q); }
      }
      this.searched = true;
    } finally { this.loading = false; }
  }
}
