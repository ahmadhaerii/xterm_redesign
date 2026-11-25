import { Component, Input } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { AirportFieldComponent } from '../../shared/airport-field.component';
import { DateFieldComponent } from '../../shared/date-field.component';
import * as C from '../../shared/calendar';
import { SelectFieldComponent, SelectOption } from '../../shared/select-field.component';
import { CTL_GROUPS } from './control-actions';
import { ControlService, FlightRef, RhEntry } from './control.service';

/** RH — change history of a flight, optionally filtered by the operation that was performed. Shown as a timeline grouped by day. */
@Component({
  selector: 'app-control-rh',
  standalone: true,
  imports: [NgIf, NgFor, ReactiveFormsModule, SelectFieldComponent, TranslatePipe, IconComponent, AirportFieldComponent, DateFieldComponent],
  template: `
<div class="flex flex-col gap-4">
  <form class="card flex flex-col gap-4 !p-4 sm:!p-5" [formGroup]="form" (ngSubmit)="run()">
    <header class="flex items-center gap-2.5"><span class="card__ico"><app-icon name="history" [size]="18" /></span><h2 class="text-lg font-extrabold">{{ 'rc.rh.title' | t }}</h2></header>
    <div class="grid gap-3 sm:grid-cols-2 items-start">
      <div class="field"><label for="rh-no">{{ 'rc.flightNo' | t }} <span class="req">*</span></label>
        <div class="input"><input id="rh-no" dir="ltr" inputmode="numeric" maxlength="5" autocomplete="off" formControlName="flightNo" /></div></div>
      <app-date-field formControlName="date" inputId="rh-date" [label]="'rc.depDate' | t" [required]="true" />
    </div>
    <div class="opt" [class.is-on]="form.value.byRoute">
      <label class="chk"><input type="checkbox" formControlName="byRoute" /><span class="box"></span><span class="font-bold">{{ 'rc.routeOpt' | t }}</span></label>
      <div class="grid gap-3 sm:grid-cols-2 items-start" *ngIf="form.value.byRoute">
        <app-airport-field formControlName="origin" inputId="rh-o" [label]="'seg.origin' | t" />
        <app-airport-field formControlName="destination" inputId="rh-d" [label]="'seg.destination' | t" />
      </div>
    </div>
    <div class="field sm:max-w-sm"><label for="rh-act">{{ 'rc.rh.action' | t }}</label>
      <app-select inputId="rh-act" formControlName="action" [title]="'rc.rh.action' | t" [searchable]="true" [options]="actionOptions()" /></div>
    <footer class="flex justify-end"><button class="btn btn--primary px-8" type="submit" [disabled]="loading || !valid()">{{ (loading ? 'rc.searching' : 'rc.apply0') | t }}</button></footer>
  </form>

  <div *ngIf="loading" class="card sk" aria-hidden="true"></div>
  <div class="card empty" *ngIf="rows && !rows.length && !loading"><span class="empty__ico"><app-icon name="history" [size]="24" /></span><h3 class="font-extrabold">{{ 'rc.rh.none' | t }}</h3></div>

  <ol class="tl" *ngIf="rows?.length && !loading">
    <ng-container *ngFor="let d of days">
      <li class="tl__day" dir="ltr">{{ d }}</li>
      <li class="tl__it" *ngFor="let e of byDay(d)">
        <span class="tl__dot" aria-hidden="true"></span>
        <div class="card !p-3 sm:!p-4">
          <div class="flex flex-wrap items-center gap-2"><b>{{ e.action }}</b><span class="chip chip--info" *ngIf="e.detail" dir="ltr">{{ e.detail }}</span><time class="ms-auto text-sm text-ink-500 font-semibold" dir="ltr">{{ e.time }}</time></div>
          <p class="text-sm text-ink-500 mt-1" dir="ltr">{{ e.user }} · {{ e.office }}</p>
        </div>
      </li>
    </ng-container>
  </ol>
</div>`,
  styles: [`
    :host{display:block}
    .opt{display:flex;flex-direction:column;align-items:stretch;gap:12px;border:1.5px dashed var(--edge-strong);border-radius:var(--r-lg);padding:12px 14px} .opt.is-on{background:var(--brand-50)}
    .tl{list-style:none;margin:0;padding:0 0 0 0;display:flex;flex-direction:column;gap:10px;position:relative}
    .tl__day{font-weight:800;color:var(--brand-ink);padding:6px 4px 0}
    .tl__it{position:relative;padding-inline-start:26px}
    .tl__it::before{content:"";position:absolute;inset-inline-start:7px;top:0;bottom:-10px;width:2px;background:var(--edge-strong)}
    .tl__dot{position:absolute;inset-inline-start:0;top:18px;width:16px;height:16px;border-radius:50%;background:var(--primary-grad);box-shadow:0 0 0 4px var(--bg)}
    .sk{height:120px;background:linear-gradient(100deg,var(--surface) 30%,var(--brand-50) 50%,var(--surface) 70%);background-size:200% 100%;animation:sk 1.2s linear infinite}
    @keyframes sk{to{background-position:-200% 0}} @media (prefers-reduced-motion:reduce){.sk{animation:none}}
  `],
})
export class ControlRhComponent {
  readonly groups = CTL_GROUPS;
  actionOptions(): SelectOption[] {
    const fa = this.lang === 'fa';
    return [{ value: '', label: this.i18n.t('rc.rh.anyAction') }, ...this.groups.flatMap((g) => g.actions.map((a) => ({ value: a.id, label: fa ? a.fa : a.en, sub: fa ? g.fa : g.en })))];
  }
  form = this.fb.group({ flightNo: [''], date: [C.toISO(C.today()) as string | null], byRoute: [false], origin: [null as string | null], destination: [null as string | null], action: [''] });
  rows: RhEntry[] | null = null; loading = false;
  constructor(private fb: FormBuilder, private svc: ControlService, private i18n: I18nService) {}
  get lang(): 'en' | 'fa' { return this.i18n.lang; }
  @Input() set prefill(v: FlightRef | null) { if (v) { this.form.patchValue({ flightNo: v.flightNo, date: v.date }); void this.run(); } }
  valid(): boolean { return !!this.form.value.flightNo?.trim() && !!this.form.value.date; }
  get days(): string[] { return [...new Set((this.rows ?? []).map((e) => e.date))]; }
  byDay(d: string): RhEntry[] { return (this.rows ?? []).filter((e) => e.date === d); }
  async run(): Promise<void> {
    if (!this.valid() || this.loading) return;
    const v = this.form.value; this.loading = true;
    try { this.rows = await this.svc.rh({ action: v.action ?? '', flightNo: v.flightNo!.trim(), date: v.date!, origin: v.byRoute ? v.origin : null, destination: v.byRoute ? v.destination : null }); } finally { this.loading = false; }
  }
}
