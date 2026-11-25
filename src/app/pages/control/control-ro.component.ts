import { Component, Input } from '@angular/core';
import { NgClass, NgFor, NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { IconComponent } from '../../shared/icon.component';
import { AirportFieldComponent } from '../../shared/airport-field.component';
import { DateFieldComponent } from '../../shared/date-field.component';
import * as C from '../../shared/calendar';
import { ControlService, FlightRef, RoResult } from './control.service';

/** RO — class-by-class inventory of one flight (open / max / capacity / booked / blocked / available / group / waitlist) + DCS messages. */
@Component({
  selector: 'app-control-ro',
  standalone: true,
  imports: [NgIf, NgFor, NgClass, ReactiveFormsModule, TranslatePipe, IconComponent, AirportFieldComponent, DateFieldComponent],
  template: `
<div class="flex flex-col gap-4">
  <form class="card flex flex-col gap-4 !p-4 sm:!p-5" [formGroup]="form" (ngSubmit)="run()">
    <header class="flex items-center gap-2.5"><span class="card__ico"><app-icon name="list" [size]="18" /></span><h2 class="text-lg font-extrabold">{{ 'rc.ro.title' | t }}</h2></header>
    <div class="grid gap-3 sm:grid-cols-[1fr_1.3fr] items-start">
      <div class="field"><label for="ro-no">{{ 'rc.flightNo' | t }} <span class="req">*</span></label>
        <div class="input"><input id="ro-no" dir="ltr" inputmode="numeric" maxlength="5" autocomplete="off" formControlName="flightNo" placeholder="1000" /></div></div>
      <app-date-field formControlName="date" inputId="ro-date" [label]="'rc.depDate' | t" [required]="true" />
    </div>
    <div class="route" [class.is-on]="form.value.byRoute">
      <label class="chk"><input type="checkbox" formControlName="byRoute" /><span class="box"></span><span class="font-bold">{{ 'rc.routeOpt' | t }}</span></label>
      <div class="grid gap-3 sm:grid-cols-2 items-start mt-3" *ngIf="form.value.byRoute">
        <app-airport-field formControlName="origin" inputId="ro-o" [label]="'seg.origin' | t" />
        <app-airport-field formControlName="destination" inputId="ro-d" [label]="'seg.destination' | t" />
      </div>
    </div>
    <footer class="flex flex-wrap items-center justify-between gap-3">
      <label class="chk"><input type="checkbox" formControlName="total" /><span class="box"></span><span>{{ 'rc.ro.total' | t }}</span></label>
      <button class="btn btn--primary px-8" type="submit" [disabled]="loading || !valid()">{{ (loading ? 'rc.searching' : 'rc.apply0') | t }}</button>
    </footer>
  </form>

  <div *ngIf="loading" class="card sk" aria-hidden="true"></div>

  <ng-container *ngIf="r && !loading">
    <section class="card !p-0 overflow-hidden" aria-labelledby="ro-h">
      <div class="sum">
        <div class="sum__l">
          <span class="chip" [ngClass]="r.state === 'open' ? 'chip--ok' : 'chip--warn'">{{ 'rc.st.' + r.state | t }}</span>
          <h2 id="ro-h" dir="ltr">{{ r.airline }} {{ r.number }}</h2>
        </div>
        <div class="sum__route" dir="ltr"><b>{{ r.route.split('-')[0] }}</b><span class="sum__line"><app-icon name="plane" [size]="16" /></span><b>{{ r.route.split('-')[1] }}</b></div>
        <div class="sum__t" dir="ltr">
          <div><small>{{ 'rc.ro.dep' | t }}</small><b>{{ r.depTime }}</b><span>{{ r.depDate }}</span></div>
          <div><small>{{ 'rc.ro.arr' | t }}</small><b>{{ r.arrTime }}</b><span>{{ r.arrDate }}</span></div>
        </div>
      </div>
      <dl class="facts">
        <div><dt>{{ 'rc.ro.days' | t }}</dt><dd dir="ltr">{{ r.days }}</dd></div>
        <div><dt>{{ 'rc.ro.aircraft' | t }}</dt><dd dir="ltr">{{ r.aircraft }}</dd></div>
        <div><dt>{{ 'rc.ro.office' | t }}</dt><dd dir="ltr">{{ r.office }}</dd></div>
        <div><dt>{{ 'rc.ro.capacity' | t }}</dt><dd dir="ltr">{{ r.capacity }}</dd></div>
        <div><dt>CFG</dt><dd dir="ltr">{{ r.cfg }}</dd></div>
        <div class="col2"><dt>{{ 'rc.ro.classes' | t }}</dt><dd dir="ltr" class="tracking-wider">{{ r.classes }}</dd></div>
      </dl>
    </section>

    <section class="card !p-3 sm:!p-4" [attr.aria-label]="'rc.ro.classTitle' | t">
      <div class="ro ro--h" aria-hidden="true"><span>CLS</span><span>STAT</span><span>PAR</span><span *ngFor="let h of heads">{{ h.toUpperCase() }}</span><span>POS</span></div>
      <div class="ro" *ngFor="let c of r.rows" [class.is-off]="c.stat === 'C'">
        <span class="ro__cls" dir="ltr">{{ c.cls }}</span>
        <span class="ro__stat"><span class="chip" [ngClass]="c.stat === 'A' ? 'chip--ok' : 'chip--warn'" dir="ltr">{{ c.stat }}</span></span>
        <span class="ro__par" dir="ltr"><small>PAR</small>{{ c.par || '—' }}</span>
        <span class="ro__n" *ngFor="let h of heads" dir="ltr" [class.z]="!$any(c)[h]"><small>{{ h.toUpperCase() }}</small>{{ $any(c)[h] }}</span>
        <span class="ro__pos" dir="ltr"><small>POS</small><a role="button" tabindex="0">{{ c.pos }}</a></span>
        <span class="ro__bar" *ngIf="c.cap" [attr.title]="c.book + ' / ' + c.cap"><i [style.width.%]="pct(c.book, c.cap)"></i><i class="b" [style.width.%]="pct(c.blk, c.cap)"></i></span>
      </div>
      <div class="ro ro--t">
        <span class="ro__cls ro__tot">{{ 'rc.ro.sum' | t }}</span><span></span><span></span>
        <span class="ro__n" *ngFor="let h of heads" dir="ltr"><small>{{ h.toUpperCase() }}</small>{{ sum(h) }}</span><span></span>
      </div>
      <div class="flex flex-wrap gap-2 mt-3" dir="ltr"><span class="chip chip--info">Request: {{ r.request }}</span><span class="chip chip--info">MODE: {{ r.mode }}</span></div>
    </section>

    <section class="card flex flex-col gap-3" aria-labelledby="dcs-h">
      <h3 id="dcs-h" class="font-extrabold">DCS <span class="text-ink-500 font-semibold" *ngIf="r.dcs.type" dir="ltr">· {{ r.dcs.type }}</span></h3>
      <dl class="dcs" dir="ltr"><ng-container *ngFor="let l of r.dcs.lines"><dt>{{ l.k }}</dt><dd [class.dim]="!l.v">{{ l.v || '—' }}</dd></ng-container></dl>
      <div class="addr"><span>{{ 'rc.ro.address' | t }}</span><code dir="ltr">{{ r.dcs.address || '—' }}</code></div>
    </section>
  </ng-container>
</div>`,
  styles: [`
    :host{display:block}
    .route{border:1.5px dashed var(--edge-strong);border-radius:var(--r-lg);padding:12px 14px;transition:background var(--t)} .route.is-on{background:var(--brand-50)}
    .sum{display:grid;gap:14px 24px;align-items:center;padding:18px 20px;color:#fff;background:linear-gradient(110deg,var(--hero-a),var(--brand-600));grid-template-columns:1fr}
    .sum__l{display:flex;align-items:center;gap:12px} .sum__l h2{font-size:26px;font-weight:800;letter-spacing:.02em}
    .sum__route{display:flex;align-items:center;gap:14px;font-size:22px;font-weight:800}
    .sum__line{flex:1;max-width:120px;height:2px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.6) 0 6px,transparent 6px 10px);display:grid;place-items:center}
    .sum__line svg{background:var(--hero-a);padding:0 4px;box-sizing:content-box;transform:rotate(90deg)}
    .sum__t{display:flex;gap:28px} .sum__t small{display:block;opacity:.75;font-size:12px} .sum__t b{font-size:20px;font-variant-numeric:tabular-nums} .sum__t span{display:block;font-size:12px;opacity:.85}
    @media (min-width:900px){.sum{grid-template-columns:auto 1fr auto}}
    .facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:14px 18px;padding:16px 20px;margin:0}
    .facts dt{font-size:var(--fs-xs);color:var(--ink-500);font-weight:600} .facts dd{font-weight:700;margin:2px 0 0} .facts .col2{grid-column:span 2}

    .ro{display:grid;gap:6px 8px;align-items:center;padding:10px 6px;border-radius:var(--r-md);position:relative;grid-template-columns:44px 52px 40px repeat(8,minmax(0,1fr)) 40px;text-align:center;font-variant-numeric:tabular-nums}
    .ro:not(.ro--h):not(.ro--t){border-bottom:1px solid var(--ink-100);padding-bottom:14px}
    .ro--h{font:700 11px var(--font);color:var(--brand-ink);letter-spacing:.04em;padding-bottom:6px}
    .ro small{display:none}
    .ro__cls{display:grid;place-items:center;min-width:34px;height:30px;border-radius:9px;background:var(--brand-100);color:var(--brand-ink);font-weight:800;justify-self:center;padding:0 6px}
    .ro.is-off .ro__cls{background:var(--surface-2);color:var(--ink-500)}
    .ro__n{font-weight:700} .ro__n.z{color:var(--ink-300);font-weight:500}
    .ro__pos a{color:var(--brand-ink);text-decoration:underline;cursor:pointer}
    .ro__bar{position:absolute;inset-inline:6px;bottom:4px;height:4px;border-radius:4px;background:var(--ink-100);display:flex;overflow:hidden}
    .ro__bar i{background:var(--primary-grad);display:block} .ro__bar i.b{background:var(--warn-600)}
    .ro--t{background:var(--primary-grad);color:#fff;margin-top:8px;padding:12px 6px} .ro--t .ro__tot{background:transparent;color:#fff;font-size:12px}
    @media (max-width:760px){
      .ro--h{display:none}
      .ro{grid-template-columns:repeat(4,minmax(0,1fr));padding:12px 4px 18px;row-gap:8px}
      .ro__par,.ro__pos{display:flex;gap:6px;align-items:center;justify-content:center}
      .ro__n{order:1;display:flex;flex-direction:column;gap:2px;align-items:center;padding:6px 2px;border-radius:var(--r-md);background:var(--surface-2)}
      .ro small{display:block;font:700 10px var(--font);color:var(--ink-500)}
      .ro--t .ro__tot{grid-column:1/-1;justify-self:start} .ro--t>span:empty{display:none}
      .ro--t .ro__n{background:rgba(255,255,255,.14)} .ro--t small{color:rgba(255,255,255,.75)}
    }
    .dcs{display:grid;grid-template-columns:60px 1fr;gap:6px 14px;margin:0;font-size:13px} .dcs dt{font-weight:800;color:var(--brand-ink)} .dcs dd{margin:0;word-break:break-word} .dcs dd.dim{color:var(--ink-300)}
    .addr{display:flex;gap:10px;align-items:center;padding:10px 14px;border-radius:var(--r-md);background:var(--surface-2);font-size:13px} .addr span{font-weight:700;color:var(--ink-500)}
    .sk{height:160px;background:linear-gradient(100deg,var(--surface) 30%,var(--brand-50) 50%,var(--surface) 70%);background-size:200% 100%;animation:sk 1.2s linear infinite}
    @keyframes sk{to{background-position:-200% 0}} @media (prefers-reduced-motion:reduce){.sk{animation:none}}
  `],
})
export class ControlRoComponent {
  readonly heads = ['opn', 'max', 'cap', 'book', 'blk', 'sa', 'grp', 'wl'] as const;
  form = this.fb.group({ flightNo: [''], date: [C.toISO(C.today()) as string | null], byRoute: [false], origin: [null as string | null], destination: [null as string | null], total: [false] });
  r: RoResult | null = null; loading = false;
  constructor(private fb: FormBuilder, private svc: ControlService) {}
  @Input() set prefill(v: FlightRef | null) { if (v) { this.form.patchValue({ flightNo: v.flightNo, date: v.date }); void this.run(); } }
  valid(): boolean { return !!this.form.value.flightNo?.trim() && !!this.form.value.date; }
  sum(k: string): number { return this.r!.rows.reduce((a, c) => a + (c as unknown as Record<string, number>)[k], 0); }
  pct(n: number, cap: number): number { return Math.min(100, Math.round((n / cap) * 100)); }
  async run(): Promise<void> {
    if (!this.valid() || this.loading) return;
    const v = this.form.value; this.loading = true;
    try { this.r = await this.svc.ro({ flightNo: v.flightNo!.trim(), date: v.date!, origin: v.byRoute ? v.origin : null, destination: v.byRoute ? v.destination : null }); } finally { this.loading = false; }
  }
}
