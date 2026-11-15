import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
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
import { Flight, FlightService, MAX_PAX, arrivalDate } from './flight.service';
import { FlightCardComponent, PickEvent } from './flight-card.component';

/**
 * Step 1 — Segment. Keyboard flow: origin ⏎ → destination ⏎ → date ⏎ = search.
 * Pick an available class → passenger-count dialog → ⏎ adds the segment and jumps to the Passenger step.
 */
@Component({
  selector: 'app-segment',
  standalone: true,
  imports: [NgIf, NgFor, ReactiveFormsModule, IconComponent, TranslatePipe, AirportFieldComponent, DateFieldComponent, FlightCardComponent],
  template: `
<form class="card float-fields flex flex-col gap-2.5 sm:gap-3 !p-3 sm:!p-[18px]" [formGroup]="form" (ngSubmit)="search()" novalidate>
  <div class="relative grid gap-2 sm:gap-3 sm:grid-cols-[1fr_auto_1fr] items-end">
    <app-airport-field #origin formControlName="origin" inputId="seg-origin" [label]="'seg.origin' | t" [required]="true" (picked)="goTo(dest)" />
    <button type="button" class="btn btn--ghost !px-0 !min-h-0 w-9 h-9 absolute end-3 top-1/2 -translate-y-1/2 z-10 rounded-full rotate-90 !bg-surface shadow-card sm:static sm:translate-y-0 sm:rotate-0 sm:w-10 sm:h-10 sm:!min-h-[40px] sm:rounded-xl sm:shadow-none sm:justify-self-center" (click)="swap()" [attr.aria-label]="'seg.swap' | t"><app-icon name="swap" /></button>
    <app-airport-field #dest formControlName="destination" inputId="seg-dest" [label]="'seg.destination' | t" [required]="true" (picked)="goTo(date)" />
  </div>
  <div class="grid gap-2 sm:gap-3 grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,280px)_auto] items-start">
    <app-date-field #date formControlName="date" inputId="seg-date" [label]="'seg.date' | t" [required]="true" [min]="minDate" />
    <button class="btn btn--primary !min-h-[48px] px-4 sm:!min-h-[42px] sm:px-6 sm:mt-[24px]" [disabled]="loading">
      <app-icon name="search" /> {{ (loading ? 'seg.searching' : 'seg.show') | t }}
    </button>
  </div>
  <p *ngIf="error" class="rounded-xl bg-err-100 text-err-600 text-sm font-semibold px-4 py-2" role="alert">{{ error | t }}</p>
  <p class="text-xs text-ink-500 hidden sm:block">{{ 'seg.tip' | t }}</p>
</form>

<section class="mt-4 flex flex-col gap-4" aria-live="polite">
  <ng-container *ngIf="loading">
    <div *ngFor="let _ of [1, 2]" class="card h-36 animate-pulse !bg-brand-50"></div>
  </ng-container>
  <ng-container *ngIf="!loading && searched">
    <app-flight-card *ngFor="let f of flights" [flight]="f" (pick)="onPick($event)" />
    <div *ngIf="!flights.length" class="card text-center text-ink-500 py-10">{{ 'seg.noFlights' | t }}</div>
  </ng-container>
</section>

<!-- passenger count -->
<dialog #dlg class="dialog" (click)="onBackdrop($event)" aria-labelledby="pax-title">
  <div class="dialog__head">
    <span class="flex items-center gap-2" id="pax-title"><app-icon name="users" /> {{ 'seg.paxTitle' | t }}</span>
    <button type="button" class="w-9 h-9 grid place-items-center rounded-full hover:bg-white/15" (click)="dlg.close()" [attr.aria-label]="'date.close' | t"><app-icon name="x" /></button>
  </div>
  <form class="dialog__body flex flex-col gap-5" (submit)="$event.preventDefault(); confirm()">
    <p *ngIf="pending" class="text-center text-sm text-ink-500" dir="ltr">{{ pending.flight.airline }}-{{ pending.flight.number }} · {{ pending.cls.code }} · {{ pending.flight.origin }} → {{ pending.flight.destination }}</p>
    <div class="counter">
      <button type="button" (click)="bump(-1)" [disabled]="pax <= 1" [attr.aria-label]="'seg.paxLess' | t"><app-icon name="minus" /></button>
      <input #paxInput type="number" min="1" [max]="maxPax" [value]="pax" (input)="onPax($any($event.target).value)" dir="ltr" inputmode="numeric" aria-labelledby="pax-title"
             class="w-20 text-center text-3xl font-extrabold bg-transparent outline-none text-brand-ink [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
      <button type="button" (click)="bump(1)" [disabled]="pax >= maxPax" [attr.aria-label]="'seg.paxMore' | t"><app-icon name="plus" /></button>
    </div>
    <p class="text-center text-xs text-ink-500">{{ 'seg.paxHint' | t }}</p>
    <div class="flex flex-col gap-2">
      <button class="btn btn--primary btn--block !min-h-[42px]">{{ 'seg.addSegment' | t }} <span class="kbd">↵</span></button>
      <button type="button" class="btn btn--ghost btn--block" (click)="dlg.close()">{{ 'seg.cancel' | t }}</button>
    </div>
  </form>
</dialog>`,
})
export class SegmentComponent implements OnInit {
  @ViewChild('origin') origin!: AirportFieldComponent;
  @ViewChild('dest') dest!: AirportFieldComponent;
  @ViewChild('date') date!: DateFieldComponent;
  @ViewChild('dlg') dlgRef!: ElementRef<HTMLDialogElement>;
  @ViewChild('paxInput') paxInput!: ElementRef<HTMLInputElement>;

  readonly maxPax = MAX_PAX;
  readonly minDate = C.toISO(C.today());
  form = this.fb.group({
    origin: [null as string | null, Validators.required],
    destination: [null as string | null, Validators.required],
    date: [C.toISO(C.today()) as string | null, Validators.required],
  });
  flights: Flight[] = [];
  loading = false; searched = false; error = '';
  pending: PickEvent | null = null; pax = 1;

  constructor(private fb: FormBuilder, private api: FlightService, private store: ReservationStore, private router: Router, private mobile: MobileService) {}
  ngOnInit(): void { if (!this.mobile.isMobile) setTimeout(() => this.origin?.focus()); }  // on phones don't pop a sheet open on page load

  /** next field in the flow. On phones wait for the previous sheet's close animation before opening the next one. */
  goTo(next: { focus(): void }): void { setTimeout(() => next.focus(), this.mobile.isMobile ? 300 : 0); }

  swap(): void {
    const { origin, destination } = this.form.value;
    this.form.patchValue({ origin: destination ?? null, destination: origin ?? null });
  }

  async search(): Promise<void> {
    this.error = '';
    const { origin, destination, date } = this.form.value;
    if (!origin) { this.error = 'seg.errRequired'; this.origin.focus(); return; }
    if (!destination) { this.error = 'seg.errRequired'; this.dest.focus(); return; }
    if (!date) { this.error = 'seg.errRequired'; this.date.focus(); return; }
    if (origin === destination) { this.error = 'seg.sameAirport'; this.dest.focus(); return; }
    this.loading = true;
    try { this.flights = await this.api.search(origin, destination, date); this.searched = true; if (!this.mobile.isMobile) setTimeout(() => document.querySelector<HTMLElement>('app-flight-card [data-cls]:not([disabled])')?.focus(), 50); }
    catch { this.error = 'seg.errSearch'; }
    finally { this.loading = false; }
  }

  /* ----- passenger-count dialog ----- */
  onPick(e: PickEvent): void {
    this.pending = e; this.pax = this.store.value.passengerCount || 1;
    this.dlgRef.nativeElement.showModal();
    setTimeout(() => { this.paxInput.nativeElement.focus(); this.paxInput.nativeElement.select(); });
  }
  /** click on the dimmed backdrop (the <dialog> itself) closes it. Must return void: an expression returning false would cancel the submit button's default action. */
  onBackdrop(e: MouseEvent): void { if (e.target === this.dlgRef.nativeElement) this.dlgRef.nativeElement.close(); }
  onPax(v: string): void { const n = Math.floor(+v); this.pax = Number.isFinite(n) ? n : 1; }
  bump(d: number): void { this.pax = Math.min(this.maxPax, Math.max(1, this.pax + d)); }
  confirm(): void {
    const p = this.pending; if (!p) return;
    const n = Math.min(this.maxPax, Math.max(1, this.pax || 1));
    const f = p.flight;
    const seg: SegmentItem = {
      route: `${f.origin} - ${f.destination}`, departure: `${f.date} ${f.depTime}`, arrival: `${arrivalDate(f)} ${f.arrTime}`,
      flightClass: p.cls.code, flightNumber: f.number, resStatus: p.resStatus,
    };
    this.store.patch({ passengerCount: n, segments: [...this.store.value.segments, seg] });
    this.dlgRef.nativeElement.close();
    this.router.navigate(['/reservation/new/passenger']);
  }
}
