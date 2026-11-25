import { Component, Input } from '@angular/core';
import { NgClass, NgFor, NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { IconComponent } from '../../shared/icon.component';
import { AirportFieldComponent } from '../../shared/airport-field.component';
import { DateFieldComponent } from '../../shared/date-field.component';
import * as C from '../../shared/calendar';
import { SelectFieldComponent, SelectOption } from '../../shared/select-field.component';
import { I18nService } from '../../i18n/i18n.service';
import { I18nKey } from '../../i18n/en';
import { ControlService, FlightRef, MlResult } from './control.service';

/** ML — passenger list of a flight. Optional filters are switched on by their own checkbox (route, booking date, queue). */
@Component({
  selector: 'app-control-ml',
  standalone: true,
  imports: [NgIf, NgFor, NgClass, ReactiveFormsModule, SelectFieldComponent, TranslatePipe, IconComponent, AirportFieldComponent, DateFieldComponent],
  template: `
<div class="flex flex-col gap-4">
  <form class="card flex flex-col gap-4 !p-4 sm:!p-5" [formGroup]="form" (ngSubmit)="run()">
    <header class="flex items-center gap-2.5"><span class="card__ico"><app-icon name="users" [size]="18" /></span><h2 class="text-lg font-extrabold">{{ 'rc.ml.title' | t }}</h2></header>

    <div class="grid gap-3 sm:grid-cols-3 items-start">
      <div class="field"><label for="ml-title">{{ 'rc.ml.listType' | t }} <span class="req">*</span></label>
        <app-select inputId="ml-title" formControlName="title" [title]="'rc.ml.listType' | t" [options]="titleOptions()" /></div>
      <div class="field"><label for="ml-no">{{ 'rc.flightNo' | t }} <span class="req">*</span></label>
        <div class="input"><input id="ml-no" dir="ltr" inputmode="numeric" maxlength="5" autocomplete="off" formControlName="flightNo" /></div></div>
      <div class="field"><label for="ml-cls">{{ 'rc.ml.class' | t }}</label>
        <div class="input"><input id="ml-cls" dir="ltr" maxlength="2" autocomplete="off" formControlName="cls" class="uppercase" /></div></div>
    </div>

    <div class="grid gap-3 sm:grid-cols-2 items-start">
      <app-date-field formControlName="date" inputId="ml-date" [label]="'rc.depDate' | t" [required]="true" />
      <div class="tgl">
        <label class="sw" [attr.title]="'rc.ml.useFilter' | t"><input type="checkbox" formControlName="bookOn" [attr.aria-label]="'rc.ml.booking' | t" /><span class="sw__tr"></span></label>
        <app-date-field formControlName="booking" inputId="ml-book" [label]="'rc.ml.booking' | t" />
      </div>
    </div>

    <div class="opt" [class.is-on]="form.value.byRoute">
      <label class="chk"><input type="checkbox" formControlName="byRoute" /><span class="box"></span><span class="font-bold">{{ 'rc.routeOpt' | t }}</span></label>
      <div class="grid gap-3 sm:grid-cols-2 items-start" *ngIf="form.value.byRoute">
        <app-airport-field formControlName="origin" inputId="ml-o" [label]="'seg.origin' | t" />
        <app-airport-field formControlName="destination" inputId="ml-d" [label]="'seg.destination' | t" />
      </div>
    </div>

    <div class="grid gap-3 sm:grid-cols-3 items-start">
      <div class="field"><label for="ml-ts">{{ 'rc.ml.ticketStatus' | t }}</label><div class="input"><input id="ml-ts" dir="ltr" autocomplete="off" formControlName="ticketStatus" class="uppercase" /></div></div>
      <div class="field"><span class="lbl">{{ 'rc.ml.sales' | t }}</span>
        <div class="opts"><button type="button" role="radio" *ngFor="let s of ['CHT','SCH']" [attr.aria-checked]="form.value.sales === s" (click)="form.patchValue({ sales: form.value.sales === s ? '' : s })">{{ s }}</button></div></div>
      <div class="field"><label for="ml-off">{{ 'rc.ro.office' | t }}</label><div class="input"><input id="ml-off" dir="ltr" autocomplete="off" formControlName="office" class="uppercase" /></div></div>
    </div>

    <div class="grid gap-3 sm:grid-cols-2 items-start">
      <div class="field tgl">
        <label class="sw" [attr.title]="'rc.ml.useFilter' | t"><input type="checkbox" formControlName="queueOn" [attr.aria-label]="'rc.ml.queue' | t" /><span class="sw__tr"></span></label>
        <label for="ml-queue">{{ 'rc.ml.queue' | t }}</label>
        <div class="input"><input id="ml-queue" dir="ltr" autocomplete="off" formControlName="queue" class="uppercase" /></div>
      </div>
      <div class="field"><label for="ml-num">{{ 'rc.ml.number' | t }}</label><div class="input"><input id="ml-num" dir="ltr" inputmode="numeric" autocomplete="off" formControlName="number" /></div></div>
    </div>

    <footer class="flex justify-end"><button class="btn btn--primary px-8" type="submit" [disabled]="loading || !valid()">{{ (loading ? 'rc.searching' : 'rc.apply0') | t }}</button></footer>
  </form>

  <div *ngIf="loading" class="card sk" aria-hidden="true"></div>

  <ng-container *ngIf="r && !loading">
    <div class="stats" role="group" [attr.aria-label]="'rc.ml.summary' | t">
      <div><b dir="ltr">{{ r.total }}</b><span>{{ 'rc.ml.totalN' | t }}</span></div>
      <div><b dir="ltr">{{ r.adult }}</b><span>{{ 'rc.ml.adult' | t }}</span></div>
      <div><b dir="ltr">{{ r.child }}</b><span>{{ 'rc.ml.child' | t }}</span></div>
      <div *ngIf="r.infant"><b dir="ltr">{{ r.infant }}</b><span>{{ 'rc.ml.infant' | t }}</span></div>
    </div>
    <div class="card empty" *ngIf="!r.rows.length"><span class="empty__ico"><app-icon name="users" [size]="24" /></span><h3 class="font-extrabold">{{ 'rc.ml.none' | t }}</h3></div>
    <ul class="flex flex-col gap-2.5 list-none p-0 m-0">
      <li class="px" *ngFor="let p of r.rows">
        <span class="px__no" dir="ltr">{{ p.no }}</span>
        <div class="px__name"><b dir="ltr">{{ p.name }}</b><span class="chip chip--info">{{ 'rc.ml.' + p.age | t }}</span></div>
        <div class="px__f"><small>PNR</small><button type="button" class="pnr" dir="ltr" (click)="copy(p.pnr)" [attr.title]="'rc.copy' | t">{{ p.pnr }}<app-icon name="copy" [size]="13" /></button></div>
        <div class="px__f"><small>{{ 'rc.ml.resStatus' | t }}</small><b dir="ltr">{{ p.status }}</b></div>
        <div class="px__f"><small>{{ 'rc.ro.office' | t }}</small><b dir="ltr">{{ p.office }}</b></div>
        <div class="px__f"><small>{{ 'rc.ml.resDate' | t }}</small><b dir="ltr">{{ p.date }} <span class="text-ink-500">{{ p.time }}</span></b></div>
        <div class="px__f"><small>CPN</small><span class="chip" [ngClass]="p.cpn === 'E' ? 'chip--ok' : 'chip--warn'" dir="ltr">{{ p.cpn }}</span></div>
      </li>
    </ul>
  </ng-container>
  <div class="toast" *ngIf="copied" role="status">{{ 'rc.copied' | t }}</div>
</div>`,
  styles: [`
    :host{display:block}
    .opt{display:flex;flex-direction:column;align-items:stretch;gap:12px;border:1.5px dashed var(--edge-strong);border-radius:var(--r-lg);padding:12px 14px;transition:background var(--t)} .opt.is-on{background:var(--brand-50)}
    .tgl{position:relative}
    .sw{position:absolute;top:0;inset-inline-end:0;z-index:2;display:inline-flex;cursor:pointer}
    .sw input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
    .sw__tr{width:36px;height:20px;border-radius:99px;background:var(--ink-200);position:relative;transition:background var(--t)}
    .sw__tr::after{content:"";position:absolute;top:2px;inset-inline-start:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:inset-inline-start var(--t)}
    .sw input:checked+.sw__tr{background:var(--brand-500)} .sw input:checked+.sw__tr::after{inset-inline-start:18px}
    .sw input:focus-visible+.sw__tr{box-shadow:var(--shadow-focus)}
    .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px}
    .stats>div{display:flex;flex-direction:column;gap:2px;padding:12px 16px;border-radius:var(--r-lg);background:var(--glass);border:1.5px solid var(--edge)}
    .stats b{font-size:26px;font-weight:800;color:var(--brand-ink)} .stats span{font-size:var(--fs-sm);color:var(--ink-500);font-weight:600}
    .px{display:grid;gap:10px 16px;align-items:center;padding:12px 16px;background:var(--glass);border:1.5px solid var(--edge);border-radius:var(--r-lg);grid-template-columns:36px 1fr 1fr;transition:border-color var(--t)}
    .px:hover{border-color:var(--edge-strong)}
    .px__no{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--primary-grad);color:#fff;font-weight:800;font-size:13px}
    .px__name{display:flex;flex-direction:column;gap:4px;align-items:flex-start;grid-column:2/-1} .px__name b{font-size:15px}
    .px__f{display:flex;flex-direction:column;gap:2px;min-width:0} .px__f small{font-size:var(--fs-xs);color:var(--ink-500);font-weight:600}
    .pnr{display:inline-flex;gap:6px;align-items:center;border:0;background:var(--brand-50);color:var(--brand-ink);font:800 13px var(--font);padding:3px 8px;border-radius:8px;cursor:pointer;width:max-content;letter-spacing:.06em}
    .pnr:hover{background:var(--brand-100)} .pnr:focus-visible{outline:0;box-shadow:var(--shadow-focus)}
    @media (min-width:900px){.px{grid-template-columns:36px minmax(160px,1.3fr) repeat(5,minmax(0,1fr))}.px__name{grid-column:auto}}
    .toast{position:fixed;z-index:60;inset-inline:16px;bottom:100px;margin-inline:auto;width:max-content;padding:10px 16px;border-radius:var(--r-pill);background:var(--ink-900);color:var(--surface);font-weight:700;font-size:13px}
    .sk{height:160px;background:linear-gradient(100deg,var(--surface) 30%,var(--brand-50) 50%,var(--surface) 70%);background-size:200% 100%;animation:sk 1.2s linear infinite}
    @keyframes sk{to{background-position:-200% 0}} @media (prefers-reduced-motion:reduce){.sk{animation:none}}
  `],
})
export class ControlMlComponent {
  readonly titles = ['all', 'confirmed', 'waitlist', 'ticketed', 'noshow'];
  titleOptions(): SelectOption[] { return [{ value: '', label: '—' }, ...this.titles.map((o) => ({ value: o, label: this.i18n.t(('rc.ml.t.' + o) as I18nKey) }))]; }
  form = this.fb.group({
    title: ['all'], flightNo: [''], cls: [''], date: [C.toISO(C.today()) as string | null], bookOn: [false], booking: [C.toISO(C.today()) as string | null],
    byRoute: [false], origin: [null as string | null], destination: [null as string | null], ticketStatus: [''], sales: [''], office: [''], queueOn: [false], queue: [''], number: [''],
  });
  r: MlResult | null = null; loading = false; copied = false;
  constructor(private fb: FormBuilder, private svc: ControlService, private i18n: I18nService) {
    // optional filters: the field sits in its normal place (so rows line up) and is disabled until its switch is on
    const c = this.form.controls;
    c.booking.disable({ emitEvent: false }); c.queue.disable({ emitEvent: false });
    c.bookOn.valueChanges.subscribe((on) => (on ? c.booking.enable() : c.booking.disable()));
    c.queueOn.valueChanges.subscribe((on) => (on ? c.queue.enable() : c.queue.disable()));
  }
  @Input() set prefill(v: FlightRef | null) { if (v) { this.form.patchValue({ flightNo: v.flightNo, date: v.date }); void this.run(); } }
  valid(): boolean { const v = this.form.value; return !!v.title && !!v.flightNo?.trim() && !!v.date; }
  async run(): Promise<void> {
    if (!this.valid() || this.loading) return;
    const v = this.form.value; this.loading = true;
    try { this.r = await this.svc.ml({ title: v.title!, flightNo: v.flightNo!.trim(), date: v.date!, origin: v.byRoute ? v.origin : null, destination: v.byRoute ? v.destination : null }); } finally { this.loading = false; }
  }
  copy(t: string): void { void navigator.clipboard?.writeText(t); this.copied = true; setTimeout(() => (this.copied = false), 1600); }
}
