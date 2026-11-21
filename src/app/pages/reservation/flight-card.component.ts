import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DecimalPipe, NgFor, NgIf } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { SelectFieldComponent, SelectOption } from '../../shared/select-field.component';
import { Flight, FlightClass, RES_STATUSES, arrivalDate, durationMin } from './flight.service';

const BIZ = ['J', 'C', 'D', 'Z', 'I'];
export interface PickEvent { flight: Flight; cls: FlightClass; resStatus: string; }

@Component({
  selector: 'app-flight-card',
  standalone: true,
  imports: [NgIf, NgFor, DecimalPipe, IconComponent, TranslatePipe, SelectFieldComponent],
  template: `
<article class="card !p-0 overflow-hidden">
  <div class="p-3 sm:p-4 grid gap-3 items-center sm:grid-cols-[auto_1fr_auto]">
    <div class="flex items-center gap-3">
      <span class="w-10 h-10 grid place-items-center rounded-xl bg-brand-100 text-brand-ink font-extrabold" dir="ltr">{{ flight.airline }}</span>
      <div class="flex flex-col items-start gap-1">
        <b dir="ltr">{{ flight.airline }}-{{ flight.number }}</b>
        <span class="chip" [class]="flight.open ? 'chip--ok' : 'chip--err'">{{ (flight.open ? 'seg.open' : 'seg.closed') | t }}</span>
      </div>
    </div>

    <div class="flex items-center justify-center gap-3 sm:gap-6">
      <div class="text-center"><div class="text-xl font-extrabold" dir="ltr">{{ flight.depTime }}</div><div class="text-sm text-ink-500" dir="ltr">{{ flight.origin }}</div></div>
      <div class="flex-1 max-w-[220px] flex flex-col items-center gap-1 text-xs text-ink-500">
        <span>{{ (mins ? 'seg.dur' : 'seg.durH') | t: { h: hours, m: mins } }}</span>
        <div class="w-full flex items-center gap-1"><span class="h-px flex-1 bg-ink-200"></span><app-icon name="plane" [size]="16" class="rtl:-scale-x-100 text-brand-link" /><span class="h-px flex-1 bg-ink-200"></span></div>
        <span class="chip chip--ok">{{ 'seg.direct' | t }}</span>
      </div>
      <div class="text-center"><div class="text-xl font-extrabold" dir="ltr">{{ flight.arrTime }}</div><div class="text-sm text-ink-500" dir="ltr">{{ flight.destination }}</div></div>
    </div>

    <button type="button" class="btn btn--soft !min-h-[34px] justify-self-start sm:justify-self-end" (click)="expanded = !expanded" [attr.aria-expanded]="expanded">
      {{ (expanded ? 'seg.hide' : 'seg.details') | t }}
      <app-icon name="chevron-down" [size]="16" [class.rotate-180]="expanded" class="transition-transform" />
    </button>
  </div>

  <div *ngIf="expanded" class="border-t border-ink-100 bg-surface-2 p-3 sm:p-4 flex flex-col gap-3">
    <dl class="flex flex-wrap gap-x-8 gap-y-1 text-sm">
      <div class="flex gap-2"><dt class="text-ink-500">{{ 'seg.flightDate' | t }}</dt><dd class="font-semibold" dir="ltr">{{ flight.date }}</dd></div>
      <div class="flex gap-2" *ngIf="arrDate !== flight.date"><dt class="text-ink-500">{{ 'pnr.arrival' | t }}</dt><dd class="font-semibold" dir="ltr">{{ arrDate }}</dd></div>
      <div class="flex gap-2"><dt class="text-ink-500">{{ 'seg.aircraft' | t }}</dt><dd class="font-semibold" dir="ltr">{{ flight.aircraft }}</dd></div>
      <div class="flex gap-2"><dt class="text-ink-500">{{ 'seg.meal' | t }}</dt><dd class="font-semibold">{{ flight.meal }}</dd></div>
    </dl>
    <p class="text-sm font-bold text-ink-700">{{ (availCount === 1 ? 'seg.classOne' : 'seg.classesAvail') | t: { n: availCount } }}</p>

    <div class="grid gap-2.5 sm:grid-cols-2">
      <div *ngFor="let c of openClasses" class="rounded-xl border border-brand-200 bg-surface shadow-card p-2.5 flex flex-col gap-1.5">
        <button type="button" data-cls class="flex items-center gap-3 text-start rounded-xl" [disabled]="!flight.open" (click)="choose(c)">
          <span class="w-9 h-9 grid place-items-center rounded-full font-extrabold shrink-0 bg-brand-600 text-white" dir="ltr">{{ c.code }}</span>
          <span class="chip chip--ok">{{ 'seg.available' | t }}</span>
          <b class="ms-auto text-sm sm:text-base whitespace-nowrap" dir="ltr">{{ c.price | number }} <small class="text-ink-500 font-semibold">{{ 'seg.currency' | t }}</small></b>
        </button>
        <div class="flex items-center justify-between gap-2 text-xs text-ink-500"><span>{{ 'seg.resStatus' | t }}</span>
          <app-select variant="pill" [title]="'seg.resStatus' | t" [options]="statusOptions" [value]="res[c.code] || defaultRes" (valueChange)="res[c.code] = $event" />
        </div>
      </div>
    </div>

    <div *ngIf="closedClasses.length" class="flex flex-col gap-2">
      <button type="button" class="btn btn--ghost !min-h-[32px] text-xs self-start" (click)="showClosed = !showClosed" [attr.aria-expanded]="showClosed">
        {{ 'seg.closedN' | t: { n: closedClasses.length } }}
        <app-icon name="chevron-down" [size]="14" [class.rotate-180]="showClosed" class="transition-transform" />
      </button>
      <div *ngIf="showClosed" class="flex flex-wrap gap-2">
        <span *ngFor="let c of closedClasses" class="chip chip--err gap-1.5" dir="ltr"><b>{{ c.code }}</b> {{ c.price | number }}</span>
      </div>
    </div>
  </div>
</article>`,
})
export class FlightCardComponent {
  @Input({ required: true }) flight!: Flight;
  @Input() cabin: 'all' | 'eco' | 'biz' = 'all';
  @Input() defaultRes = RES_STATUSES[0];
  @Output() pick = new EventEmitter<PickEvent>();
  expanded = true; showClosed = false;
  statuses = RES_STATUSES;
  statusOptions: SelectOption[] = RES_STATUSES.map((s) => ({ value: s, label: s }));
  res: Record<string, string> = {};

  get hours(): number { return Math.floor(durationMin(this.flight.depTime, this.flight.arrTime) / 60); }
  get mins(): number { return durationMin(this.flight.depTime, this.flight.arrTime) % 60; }
  get arrDate(): string { return arrivalDate(this.flight); }
  private inCabin(c: FlightClass): boolean { return this.cabin === 'all' || (this.cabin === 'biz') === BIZ.includes(c.code); }
  get openClasses(): FlightClass[] { return this.flight.classes.filter((c) => c.status === 'available' && this.inCabin(c)); }
  get closedClasses(): FlightClass[] { return this.flight.classes.filter((c) => c.status !== 'available' && this.inCabin(c)); }
  get availCount(): number { return this.openClasses.length; }
  choose(c: FlightClass): void { this.pick.emit({ flight: this.flight, cls: c, resStatus: this.res[c.code] || this.defaultRes }); }
}
