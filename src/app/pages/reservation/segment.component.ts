import { Component, HostListener, OnInit, ViewChild } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { IconComponent } from '../../shared/icon.component';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { AirportFieldComponent } from '../../shared/airport-field.component';
import { DateFieldComponent } from '../../shared/date-field.component';
import { MobileService } from '../../shared/mobile.service';
import { ReservationStore, SegmentItem } from '../../shared/reservation.store';
import * as C from '../../shared/calendar';
import { Flight, FlightService, MAX_PAX, RES_STATUSES, arrivalDate } from './flight.service';
import { FlightCardComponent, PickEvent } from './flight-card.component';

/**
 * Step 1 — Segment. Keyboard flow: origin ⏎ → destination ⏎ → date ⏎ = search.
 * Passenger counters live in the form; picking an available class adds the segment and jumps to Passenger (or to the return flight search).
 */
@Component({
  selector: 'app-segment',
  standalone: true,
  imports: [NgIf, NgFor, ReactiveFormsModule, IconComponent, TranslatePipe, AirportFieldComponent, DateFieldComponent, FlightCardComponent],
  template: `
<form class="card float-fields !p-4 sm:!p-5" [formGroup]="form" (ngSubmit)="search()" novalidate>
  <header class="card__head">
    <span class="card__ico"><app-icon name="plane" [size]="18" /></span><h2>{{ 'seg.info' | t }}</h2>
    <div class="ms-auto relative">
      <button type="button" class="btn btn--ghost !min-h-[36px] text-[13px]" (click)="tplOpen = !tplOpen; $event.stopPropagation()" [attr.aria-expanded]="tplOpen" aria-haspopup="menu">
        <app-icon name="clock" [size]="15" class="text-brand-link" /> {{ 'seg.templates' | t }} <app-icon name="chevron-down" [size]="14" />
      </button>
      <ul *ngIf="tplOpen" class="tpl" role="menu">
        <li *ngFor="let t of templates"><button type="button" role="menuitem" (click)="useTemplate(t)"><b dir="ltr">{{ t[0] }}</b><app-icon name="plane" [size]="14" class="text-brand-link rtl:-scale-x-100" /><b dir="ltr">{{ t[1] }}</b></button></li>
      </ul>
    </div>
  </header>

  <p *ngIf="leg === 2" class="leg" role="status"><app-icon name="plane" [size]="16" class="rtl:-scale-x-100" /> {{ 'seg.retLeg' | t: { r: form.value.origin + ' → ' + form.value.destination } }}</p>

  <div class="flex flex-col gap-3">
    <div class="relative grid gap-2 sm:gap-3 sm:grid-cols-[1fr_auto_1fr] items-start">
      <app-airport-field #origin formControlName="origin" inputId="seg-origin" [label]="'seg.origin' | t" [required]="true" (picked)="goTo(dest)" />
      <button type="button" class="btn btn--ghost !px-0 !min-h-0 w-9 h-9 absolute end-3 top-1/2 -translate-y-1/2 z-10 rounded-full rotate-90 !bg-surface shadow-card sm:static sm:translate-y-0 sm:mt-[26px] sm:rotate-0 sm:w-11 sm:h-11 sm:!min-h-[44px] sm:rounded-full sm:shadow-none sm:justify-self-center sm:mb-[1px]" (click)="swap()" [attr.aria-label]="'seg.swap' | t"><app-icon name="swap" /></button>
      <app-airport-field #dest formControlName="destination" inputId="seg-dest" [label]="'seg.destination' | t" [required]="true" (picked)="goTo(date)" />
    </div>

    <div class="grid gap-2 sm:gap-3 grid-cols-2 sm:grid-cols-[1fr_1fr_1.1fr] items-start">
      <app-date-field #date formControlName="date" inputId="seg-date" [label]="'seg.date' | t" [required]="true" [min]="minDate" />
      <app-date-field formControlName="returnDate" inputId="seg-return" [label]="'seg.return' | t" [min]="form.value.date || minDate" />
      <div class="col-span-2 sm:col-span-1">
        <span class="lbl" id="cabin-l">{{ 'seg.cabin' | t }}</span>
        <div class="cabin" role="radiogroup" aria-labelledby="cabin-l">
          <button type="button" role="radio" *ngFor="let c of cabins" [attr.aria-checked]="cabin === c.id" (click)="cabin = c.id">{{ c.label | t }}</button>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-3 gap-2 sm:gap-3" role="group" [attr.aria-label]="'seg.paxTitle' | t">
      <div class="pax" *ngFor="let k of kinds">
        <app-icon name="user" [size]="19" class="pax__ico" />
        <span class="pax__name">{{ 'pax.' + k.label | t }} <small dir="ltr">{{ k.range }}</small></span>
        <span class="pax__ctl">
          <button type="button" (click)="bump(k.id, -1)" [disabled]="!canBump(k.id, -1)" [attr.aria-label]="('seg.paxLess' | t) + ' — ' + ('pax.' + k.label | t)"><app-icon name="minus" [size]="14" /></button>
          <output dir="ltr">{{ count[k.id] }}</output>
          <button type="button" (click)="bump(k.id, 1)" [disabled]="!canBump(k.id, 1)" [attr.aria-label]="('seg.paxMore' | t) + ' — ' + ('pax.' + k.label | t)"><app-icon name="plus" [size]="14" /></button>
        </span>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <button type="button" class="btn btn--ghost !min-h-[44px]" (click)="adv = !adv" [attr.aria-expanded]="adv"><app-icon name="list" [size]="16" class="text-brand-link" /> {{ 'seg.advanced' | t }} <app-icon name="chevron-down" [size]="14" [class.rotate-180]="adv" class="transition-transform" /></button>
      <button class="btn btn--primary !min-h-[48px] px-7 ms-auto" [disabled]="loading"><app-icon name="search" /> {{ (loading ? 'seg.searching' : 'seg.show') | t }} <app-icon name="chevron-right" [size]="16" class="rtl:-scale-x-100" /></button>
    </div>
    <div *ngIf="adv" class="adv">
      <span class="lbl">{{ 'seg.defRes' | t }}</span>
      <div class="cabin" role="radiogroup">
        <button type="button" role="radio" *ngFor="let r of resList" [attr.aria-checked]="defRes === r" (click)="defRes = r">{{ r }}</button>
      </div>
    </div>
  </div>
  <p *ngIf="error" class="mt-3 rounded-xl bg-err-100 text-err-600 text-sm font-semibold px-4 py-2" role="alert">{{ error | t }}</p>
</form>

<section class="mt-4 flex flex-col gap-3 stagger" aria-live="polite">
  <ng-container *ngIf="loading">
    <div *ngFor="let _ of [1, 2]" class="card h-36 skeleton"></div>
  </ng-container>
  <ng-container *ngIf="!loading && searched">
    <app-flight-card *ngFor="let f of flights" [flight]="f" [cabin]="cabin" [defaultRes]="defRes" (pick)="onPick($event)" />
    <div *ngIf="!flights.length" class="card text-center text-ink-500 py-10">{{ 'seg.noFlights' | t }}</div>
  </ng-container>
</section>`,
  styles: [`
    .lbl{display:block;margin-bottom:6px;font-size:13px;font-weight:600;color:var(--ink-700)}
    .cabin{display:flex;gap:4px;padding:4px;min-height:46px;border-radius:var(--r-md);background:var(--surface-2);border:1.5px solid var(--ink-200)}
    .cabin button{flex:1;border:0;border-radius:calc(var(--r-md) - 3px);background:transparent;color:var(--ink-500);font:600 13px var(--font);cursor:pointer;transition:background var(--t),color var(--t),box-shadow var(--t)}
    .cabin button[aria-checked="true"]{background:var(--primary-grad);color:#fff;box-shadow:var(--primary-glow)}
    .pax{display:flex;align-items:center;gap:10px;min-height:52px;padding:0 10px;border-radius:var(--r-md);background:var(--surface);border:1.5px solid var(--ink-200)}
    .pax__ico{color:var(--brand-500);flex:none}
    .pax__name{flex:1;min-width:0;font-size:13.5px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pax__name small{color:var(--ink-500);font-weight:500}
    .pax__ctl{display:inline-flex;align-items:center;gap:8px}
    .pax__ctl output{min-width:16px;text-align:center;font-weight:800}
    .pax__ctl button{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;border:0;background:var(--brand-100);color:var(--brand-link);cursor:pointer;transition:transform var(--t) var(--ease-spring),background var(--t)}
    .pax__ctl button:hover:not(:disabled){transform:scale(1.12);background:var(--brand-200)}
    .pax__ctl button:disabled{opacity:.4;cursor:default}
    @media (max-width:639px){.pax{flex-wrap:wrap;gap:4px;padding:8px;justify-content:center}.pax__ico{display:none}.pax__name{flex:1 0 100%;text-align:center;font-size:12px}.pax__name small{display:none}}
    .tpl{position:absolute;z-index:30;top:calc(100% + 6px);inset-inline-end:0;min-width:210px;padding:6px;border-radius:var(--r-lg);background:var(--surface);border:1px solid var(--edge-strong);box-shadow:var(--shadow-2);animation:tpl-in .16s var(--ease)}
    .tpl button{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:0;border-radius:var(--r-md);background:transparent;color:var(--ink-900);cursor:pointer;font-size:13px}
    .tpl button:hover{background:var(--brand-50)}
    @keyframes tpl-in{from{opacity:0;transform:translateY(-4px)}}
    .leg{display:flex;align-items:center;gap:8px;margin:0 0 12px;padding:10px 14px;border-radius:var(--r-md);background:var(--brand-100);color:var(--brand-ink);font-weight:650;font-size:13px}
    .adv{display:flex;align-items:center;gap:14px;padding:10px 12px;border-radius:var(--r-md);background:var(--surface-2);animation:tpl-in .18s var(--ease)}
    .adv .lbl{margin:0}.adv .cabin{min-width:180px;min-height:40px}
  `],
})
export class SegmentComponent implements OnInit {
  @ViewChild('origin') origin!: AirportFieldComponent;
  @ViewChild('dest') dest!: AirportFieldComponent;
  @ViewChild('date') date!: DateFieldComponent;

  readonly maxPax = MAX_PAX;
  readonly minDate = C.toISO(C.today());
  readonly templates = [['THR', 'MHD'], ['THR', 'SYZ'], ['THR', 'IFN'], ['THR', 'KIH'], ['THR', 'TBZ'], ['MHD', 'THR']];
  readonly cabins = [{ id: 'all' as const, label: 'seg.cabinAll' }, { id: 'eco' as const, label: 'seg.cabinEco' }, { id: 'biz' as const, label: 'seg.cabinBiz' }];
  readonly kinds = [{ id: 'adult' as const, label: 'Adult', range: '(12+)' }, { id: 'child' as const, label: 'Child', range: '(2-11)' }, { id: 'infant' as const, label: 'Infant', range: '(0-2)' }];
  readonly resList = RES_STATUSES;
  form = this.fb.group({
    origin: [null as string | null, Validators.required],
    destination: [null as string | null, Validators.required],
    date: [C.toISO(C.today()) as string | null, Validators.required],
    returnDate: [null as string | null],
  });
  count = { adult: 1, child: 0, infant: 0 };
  cabin: 'all' | 'eco' | 'biz' = 'all';
  defRes = RES_STATUSES[0];
  adv = false; tplOpen = false;
  /** 1 = choosing the outbound flight; 2 = choosing the return flight (when a return date was given) */
  leg: 1 | 2 = 1;
  flights: Flight[] = [];
  loading = false; searched = false; error = '';

  constructor(private fb: FormBuilder, private api: FlightService, private store: ReservationStore, private router: Router, private mobile: MobileService) {}
  ngOnInit(): void {
    const mix = this.store.value.paxMix; if (mix) this.count = { ...mix };
    if (!this.mobile.isMobile) setTimeout(() => this.origin?.focus());  // on phones don't pop a sheet open on page load
  }
  @HostListener('document:click') closeMenus(): void { this.tplOpen = false; }
  @HostListener('document:keydown.escape') esc(): void { this.tplOpen = false; }

  /** next field in the flow. On phones wait for the previous sheet's close animation before opening the next one. */
  goTo(next: { focus(): void }): void { setTimeout(() => next.focus(), this.mobile.isMobile ? 300 : 0); }

  swap(): void {
    const { origin, destination } = this.form.value;
    this.form.patchValue({ origin: destination ?? null, destination: origin ?? null });
  }
  useTemplate(t: string[]): void { this.tplOpen = false; this.leg = 1; this.form.patchValue({ origin: t[0], destination: t[1] }); this.goTo(this.date); }

  /* ----- passenger counters: ≥1 adult, infants ≤ adults, ≤ 9 in total ----- */
  get total(): number { return this.count.adult + this.count.child + this.count.infant; }
  canBump(k: 'adult' | 'child' | 'infant', d: number): boolean {
    const c = this.count;
    if (d < 0) return k === 'adult' ? c.adult > 1 : c[k] > 0;
    if (this.total >= this.maxPax) return false;
    return k === 'infant' ? c.infant < c.adult : true;
  }
  bump(k: 'adult' | 'child' | 'infant', d: number): void {
    if (!this.canBump(k, d)) return;
    this.count[k] += d;
    if (this.count.infant > this.count.adult) this.count.infant = this.count.adult;
  }

  async search(): Promise<void> {
    this.error = '';
    const { origin, destination, date, returnDate } = this.form.value;
    if (!origin) { this.error = 'seg.errRequired'; this.origin.focus(); return; }
    if (!destination) { this.error = 'seg.errRequired'; this.dest.focus(); return; }
    if (!date) { this.error = 'seg.errRequired'; this.date.focus(); return; }
    if (origin === destination) { this.error = 'seg.sameAirport'; this.dest.focus(); return; }
    if (this.leg === 1 && returnDate && returnDate < date) { this.error = 'seg.errReturn'; return; }
    this.loading = true;
    try { this.flights = await this.api.search(origin, destination, date); this.searched = true; if (!this.mobile.isMobile) setTimeout(() => document.querySelector<HTMLElement>('app-flight-card [data-cls]:not([disabled])')?.focus(), 50); }
    catch { this.error = 'seg.errSearch'; }
    finally { this.loading = false; }
  }

  /** choosing a class adds the segment straight away (counts are already set above); with a return date, the return leg is searched next */
  onPick(p: PickEvent): void {
    const f = p.flight;
    const seg: SegmentItem = {
      route: `${f.origin} - ${f.destination}`, departure: `${f.date} ${f.depTime}`, arrival: `${arrivalDate(f)} ${f.arrTime}`,
      flightClass: p.cls.code, flightNumber: f.number, resStatus: p.resStatus,
    };
    this.store.patch({ passengerCount: this.total, paxMix: { ...this.count }, segments: [...this.store.value.segments, seg] });
    const { origin, destination, returnDate } = this.form.value;
    if (this.leg === 1 && returnDate) {
      this.leg = 2;
      this.form.patchValue({ origin: destination ?? null, destination: origin ?? null, date: returnDate, returnDate: null });
      this.flights = []; this.searched = false;
      void this.search();
      return;
    }
    this.leg = 1;
    this.router.navigate(['/reservation/new/passenger']);
  }
}
