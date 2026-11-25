import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { IconComponent } from '../../shared/icon.component';
import { PageHeroComponent } from '../../shared/page-hero.component';
import { ReservationStore } from '../../shared/reservation.store';
import { Ticket, TicketService } from './ticket.service';

const ACTIONS = [
  { n: 1, code: 'DT', label: 'tk.dt' }, { n: 2, code: 'DH', label: 'tk.dh' }, { n: 3, code: 'RF', label: 'tk.rf' }, { n: 4, code: 'CS', label: 'tk.cs' },
  { n: 5, code: 'RV', label: 'tk.rv' }, { n: 6, code: 'EX', label: 'tk.ex' }, { n: 7, code: 'CN', label: 'tk.cn' },
];

/**
 * Ticketing — Issue / Retrieve e-ticket. Retrieve: ticket number → ETR summary, coupons, numbered actions (press 1-7) and quick buttons.
 * Actions only build the terminal command for now (shown in the command line) — wire them to the API when it is known.
 */
@Component({
  selector: 'app-ticketing',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, TranslatePipe, IconComponent, PageHeroComponent],
  template: `
<div class="flex flex-col gap-4">
  <app-page-hero title="nav.ticketing" />
  <div class="tabs" role="tablist">
    <button type="button" role="tab" class="tab" [attr.aria-selected]="tab === 'issue'" (click)="tab = 'issue'"><app-icon name="ticket" [size]="15" class="inline -mt-0.5 me-1" /> {{ 'tk.issue' | t }}</button>
    <button type="button" role="tab" class="tab" [attr.aria-selected]="tab === 'retrieve'" (click)="tab = 'retrieve'; focusNo()"><app-icon name="refresh-cw" [size]="15" class="inline -mt-0.5 me-1" /> {{ 'tk.retrieve' | t }}</button>
  </div>

  <!-- ===== Issue ===== -->
  <section *ngIf="tab === 'issue'" class="card">
    <header class="card__head"><span class="card__ico"><app-icon name="ticket" [size]="18" /></span><h2>{{ 'tk.issueFor' | t }}</h2></header>
    <ng-container *ngIf="store.value.pnr as pnr; else noPnr">
      <p class="flex flex-wrap items-center gap-3 mb-4"><span class="chip" dir="ltr">PNR {{ pnr }}</span><span class="text-sm text-ink-500">{{ store.value.passengers.length }} · {{ store.value.segments.length }}</span></p>
      <button type="button" class="btn btn--primary" (click)="echo('TKT ' + pnr)"><app-icon name="ticket" /> {{ 'tk.issueBtn' | t }}</button>
    </ng-container>
    <ng-template #noPnr><p class="text-ink-500 text-sm py-6 text-center">{{ 'tk.noPnr' | t }}</p></ng-template>
    <p *ngIf="cmdline" class="cmdline mt-4" dir="ltr"><span>{{ 'fare.command' | t }}</span><code>{{ cmdline }}</code></p>
  </section>

  <!-- ===== Retrieve ===== -->
  <ng-container *ngIf="tab === 'retrieve'">
    <form class="card" (ngSubmit)="retrieve()" novalidate>
      <header class="card__head"><span class="card__ico"><app-icon name="search" [size]="18" /></span><h2>{{ 'tk.enterNo' | t }}</h2></header>
      <div class="flex flex-col sm:flex-row gap-3">
        <label class="input flex-1"><app-icon name="ticket" /><span class="sr-only">{{ 'tk.enterNo' | t }}</span>
          <input #no dir="ltr" inputmode="numeric" maxlength="13" autocomplete="off" placeholder="0002400046576" [(ngModel)]="number" name="no" (input)="clean()" /></label>
        <button class="btn btn--primary !min-h-[46px] px-8" [disabled]="loading"><app-icon name="refresh-cw" /> ETR</button>
      </div>
      <p *ngIf="error" class="mt-3 rounded-xl bg-err-100 text-err-600 text-sm font-semibold px-4 py-2" role="alert">{{ error | t }}</p>
    </form>

    <ng-container *ngIf="loading"><div class="card h-24 skeleton"></div><div class="card h-32 skeleton"></div></ng-container>

    <ng-container *ngIf="ticket as t">
      <section class="card stagger" dir="ltr" aria-live="polite">
        <p class="etr"><b>ETR:</b> <span class="text-brand-ink font-semibold">{{ t.etr }}</span> <button type="button" class="cp" (click)="copy(t.etr)" [attr.aria-label]="'eot.copy' | t"><app-icon name="copy" [size]="15" /></button></p>
        <p class="etr"><b>NRS Server:</b> {{ t.nrs }}</p>
        <p class="etr"><b>ETKT:</b> <span class="font-mono font-bold">{{ t.number }}</span> <button type="button" class="cp" (click)="copy(t.number)" [attr.aria-label]="'eot.copy' | t"><app-icon name="copy" [size]="15" /></button> <span class="ms-3 text-ink-500">{{ t.name }}</span></p>
      </section>

      <section class="card !p-0 overflow-hidden stagger">
        <div class="band">{{ 'tk.coupons' | t }}</div>
        <div class="overflow-x-auto"><table class="tbl tbl--center" dir="ltr"><thead><tr><th>CPN</th><th>Route</th><th>FLT</th><th>Date</th><th>Time</th><th>CLS</th><th>BASIS</th><th>Status</th><th>PAX</th></tr></thead>
          <tbody><tr *ngFor="let c of t.coupons"><td>{{ c.cpn }}</td><td>{{ c.route }}</td><td>{{ c.flt }}</td><td>{{ c.date }}</td><td>{{ c.time }}</td><td>{{ c.cls }}</td><td>{{ c.basis }}</td><td><span class="chip chip--ok">{{ c.status }}</span></td><td>{{ c.pax }}</td></tr></tbody></table></div>
      </section>

      <section class="card !p-0 overflow-hidden stagger">
        <div class="band">{{ 'tk.actions' | t }}</div>
        <ul class="grid sm:grid-cols-2 gap-x-6 gap-y-1 p-3 sm:p-4" dir="ltr">
          <li *ngFor="let a of actions"><button type="button" class="act" (click)="act(a.code)"><span class="act__n">{{ a.n }}</span><b>{{ a.code }}:</b> <span class="uppercase">{{ a.label | t }}</span></button></li>
        </ul>
      </section>

      <section class="card flex flex-wrap items-center justify-between gap-3 stagger">
        <div class="flex items-center gap-5" role="radiogroup" [attr.aria-label]="'tk.lang' | t">
          <label class="inline-flex items-center gap-2 cursor-pointer"><input type="radio" name="plang" value="fa" [(ngModel)]="printLang" class="accent-[var(--brand-600)] w-4 h-4" /> {{ 'tk.persian' | t }}</label>
          <label class="inline-flex items-center gap-2 cursor-pointer"><input type="radio" name="plang" value="en" [(ngModel)]="printLang" class="accent-[var(--brand-600)] w-4 h-4" /> English</label>
        </div>
        <div class="flex flex-wrap gap-2" dir="ltr">
          <button type="button" class="btn btn--ghost" (click)="act('XBAG')"><app-icon name="more" [size]="16" /> XBAG</button>
          <button type="button" class="btn btn--ghost" (click)="act('PRINT')"><app-icon name="list" [size]="16" /> Print</button>
          <button type="button" class="btn btn--ghost" (click)="act('EMAIL')"><app-icon name="mail" [size]="16" /> Email</button>
          <button type="button" class="btn btn--ghost" (click)="act('ETR')"><app-icon name="refresh-cw" [size]="16" /> ETR</button>
          <button type="button" class="btn btn--ghost !text-err-600" (click)="act('VOID')"><app-icon name="x" [size]="16" /> Void</button>
        </div>
      </section>
      <p *ngIf="cmdline" class="cmdline" dir="ltr"><span>{{ 'fare.command' | t }}</span><code>{{ cmdline }}</code><small>{{ 'tk.stub' | t }}</small></p>
    </ng-container>
  </ng-container>
</div>`,
  styles: [`
    .etr{margin:0 0 6px;font-size:14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .cp{display:inline-grid;place-items:center;width:28px;height:28px;border:0;border-radius:8px;background:var(--brand-100);color:var(--brand-link);cursor:pointer}
    .band{padding:12px 18px;background:var(--primary-grad);color:#fff;font-weight:700;font-style:italic;letter-spacing:.01em}
    .act{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:0;border-radius:var(--r-md);background:transparent;color:var(--ink-900);font-size:13.5px;text-align:start;cursor:pointer;transition:background var(--t),transform var(--t) var(--ease)}
    .act:hover{background:var(--brand-50);transform:translateX(3px)}
    .act b{color:var(--accent-600)}
    .act__n{flex:none;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--brand-100);color:var(--brand-ink);font:700 12px var(--mono)}
    .cmdline{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0;padding:10px 14px;border-radius:var(--r-md);background:var(--brand-50);font-size:13px}
    .cmdline span{color:var(--ink-500);font-weight:600}.cmdline code{font:700 13px var(--mono);color:var(--brand-ink)}.cmdline small{color:var(--ink-500);margin-inline-start:auto}
  `],
})
export class TicketingComponent {
  @ViewChild('no') no?: ElementRef<HTMLInputElement>;
  readonly actions = ACTIONS;
  tab: 'issue' | 'retrieve' = 'retrieve';
  number = ''; printLang: 'fa' | 'en' = 'fa';
  ticket: Ticket | null = null; loading = false; error = ''; cmdline = '';

  constructor(public store: ReservationStore, private api: TicketService, route: ActivatedRoute) {
    setTimeout(() => this.no?.nativeElement.focus());
    route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => { const n = q.get('no'); if (n) { this.tab = 'retrieve'; this.number = n.replace(/\D/g, '').slice(0, 13); void this.retrieve(); } });
  }
  focusNo(): void { setTimeout(() => this.no?.nativeElement.focus()); }
  clean(): void { this.number = this.number.replace(/\D/g, '').slice(0, 13); }
  copy(v: string): void { void navigator.clipboard?.writeText(v); }
  echo(c: string): void { this.cmdline = c; }
  act(code: string): void { this.echo(`${code} ${this.ticket?.number ?? ''}`.trim()); }

  async retrieve(): Promise<void> {
    this.error = ''; this.cmdline = '';
    if (this.number.length !== 13) { this.error = 'tk.errNo'; this.ticket = null; return; }
    this.loading = true; this.ticket = null;
    try { this.ticket = await this.api.retrieve(this.number); if (!this.ticket) this.error = 'tk.notFound'; }
    finally { this.loading = false; }
  }

  /** digits 1-7 run the numbered action while a ticket is shown (not while typing in a field) */
  @HostListener('document:keydown', ['$event']) key(e: KeyboardEvent): void {
    if (!this.ticket || this.tab !== 'retrieve' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t.matches('input,textarea,select') || t.isContentEditable) return;
    const a = ACTIONS.find((x) => String(x.n) === e.key);
    if (a) { e.preventDefault(); this.act(a.code); }
  }
}
