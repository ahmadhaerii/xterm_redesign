import { Component, ElementRef, ViewChild } from '@angular/core';
import { AsyncPipe, NgFor, NgIf } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { ReservationState, ReservationStore, SsrEntry } from '../../shared/reservation.store';
import { COUNTRIES } from '../../shared/countries';
import { AIRPORTS } from '../../shared/airports';
import { SSR_TYPES } from './ssr-types';

type Action = 'ignore' | 'issue';
interface Row { label: string; value: string; valueKey?: string; }

/**
 * EOT — review everything, then Store PNR / Issue Ticket / Ignore.
 * Once a PNR exists a big PNR badge is shown, and each passenger can be expanded to inspect its SSRs (DOCS, INFT, …).
 * STUB: no API yet, the PNR code is generated locally.
 */
@Component({
  selector: 'app-eot',
  standalone: true,
  imports: [NgIf, NgFor, AsyncPipe, RouterLink, TranslatePipe, IconComponent],
  template: `
<div *ngIf="store.state$ | async as s" class="flex flex-col gap-4 max-w-3xl mx-auto pb-2">

  <!-- Boarding-pass hero: always visible; the stub comes alive once the PNR exists -->
  <section class="relative rounded-2xl overflow-hidden text-white shadow-float" style="background:linear-gradient(135deg,var(--hero-a) 0%,var(--brand-600) 100%)" [attr.aria-live]="s.pnr ? 'polite' : null">
    <div class="grid md:grid-cols-[1fr_auto]">
      <div class="p-4 sm:p-6 flex flex-col gap-4">
        <div class="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span class="px-2.5 py-1 rounded-full" [style.background]="s.pnr ? 'rgba(52,211,153,.25)' : 'rgba(255,255,255,.16)'">
            <ng-container *ngIf="s.pnr">✓ {{ (issued ? 'eot.ticketing' : 'eot.stored') | t }}</ng-container><ng-container *ngIf="!s.pnr">{{ 'eot.draft' | t }}</ng-container></span>
          <span *ngIf="s.segments[0] as g" class="opacity-90" dir="ltr">{{ g.flightNumber }} · {{ g.flightClass }} · {{ g.resStatus }}</span>
        </div>
        <ng-container *ngIf="s.segments[0] as g">
          <div class="flex items-center gap-3 sm:gap-5" dir="ltr">
            <div class="min-w-0"><div class="text-3xl sm:text-5xl font-extrabold leading-none tracking-wide">{{ code(g.route, 0) }}</div>
              <div class="text-xs sm:text-sm opacity-85 mt-1 truncate" dir="auto">{{ airportName(code(g.route, 0), false) }}</div>
              <div class="text-sm font-semibold mt-1">{{ g.departure.slice(11) }}</div></div>
            <div class="flex-1 flex items-center gap-1.5 min-w-[40px]"><span class="h-px flex-1 border-t border-dashed border-white/60"></span><app-icon name="plane" [size]="22" class="rtl:-scale-x-100" /><span class="h-px flex-1 border-t border-dashed border-white/60"></span></div>
            <div class="min-w-0 text-end"><div class="text-3xl sm:text-5xl font-extrabold leading-none tracking-wide">{{ code(g.route, 1) }}</div>
              <div class="text-xs sm:text-sm opacity-85 mt-1 truncate" dir="auto">{{ airportName(code(g.route, 1), false) }}</div>
              <div class="text-sm font-semibold mt-1">{{ g.arrival.slice(11) }}</div></div>
          </div>
          <p class="text-xs opacity-85" dir="ltr">{{ g.departure.slice(0, 10) }} <span *ngIf="s.segments.length > 1" class="ms-2">· {{ 'eot.moreSeg' | t: { n: s.segments.length - 1 } }}</span></p>
        </ng-container>
        <p *ngIf="!s.segments.length" class="text-sm opacity-85">{{ 'eot.mSeg' | t }}</p>
      </div>

      <!-- ticket stub -->
      <div class="relative p-4 sm:p-6 flex flex-col items-center justify-center gap-3 border-t md:border-t-0 md:border-s border-dashed border-white/45 md:min-w-[290px]" style="background:rgba(255,255,255,.07)">
        <span class="absolute w-5 h-5 rounded-full bg-page -top-2.5 -start-2.5"></span>
        <span class="absolute w-5 h-5 rounded-full bg-page -top-2.5 -end-2.5 md:top-auto md:end-auto md:-bottom-2.5 md:-start-2.5"></span>
        <div class="text-[11px] font-bold tracking-[.25em] opacity-85">{{ 'eot.pnr' | t }}</div>
        <div class="flex gap-1.5" dir="ltr" [attr.aria-label]="s.pnr || ('eot.pnrWait' | t)">
          <ng-container *ngIf="s.pnr; else wait">
            <span *ngFor="let ch of s.pnr.split('')" class="w-9 h-12 sm:w-10 sm:h-14 grid place-items-center rounded-lg bg-accent-500 text-white text-2xl sm:text-3xl font-extrabold shadow-card pnr-pop">{{ ch }}</span>
          </ng-container>
          <ng-template #wait><span *ngFor="let _ of [1,2,3,4,5,6]" class="w-9 h-12 sm:w-10 sm:h-14 grid place-items-center rounded-lg border border-dashed border-white/50 text-white/60 text-xl">·</span></ng-template>
        </div>
        <button *ngIf="s.pnr" type="button" class="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold" (click)="copy(s.pnr)">
          <app-icon [name]="copied ? 'check' : 'copy'" [size]="15" /> {{ (copied ? 'eot.copied' : 'eot.copy') | t }}</button>
        <p *ngIf="!s.pnr" class="text-xs opacity-85 text-center max-w-[220px]">{{ 'eot.pnrWait' | t }}</p>
      </div>
    </div>
  </section>
  <p *ngIf="s.pnr" class="-mt-2 text-xs text-ink-500 text-center">{{ 'eot.stub' | t }}</p>

  <div *ngIf="missing(s).length" class="card !bg-warn-100 text-warn-600 text-sm font-semibold" role="alert">
    {{ 'eot.missing' | t }} <span *ngFor="let m of missing(s); let last = last">{{ m | t }}<span *ngIf="!last">, </span></span>
  </div>

  <!-- quick facts -->
  <section class="grid gap-2.5 grid-cols-2 sm:grid-cols-3">
    <div class="card !p-3 flex items-center gap-3"><span class="w-9 h-9 shrink-0 rounded-xl bg-brand-100 text-brand-ink grid place-items-center"><app-icon name="phone" [size]="17" /></span>
      <div class="min-w-0"><div class="text-[11px] text-ink-500">{{ 'eot.phone' | t }}</div><b class="text-sm block truncate" dir="ltr">{{ s.contact?.phone || ('eot.none' | t) }}</b></div></div>
    <div class="card !p-3 flex items-center gap-3"><span class="w-9 h-9 shrink-0 rounded-xl grid place-items-center" [class]="expired(s) ? 'bg-err-100 text-err-600' : 'bg-accent-100 text-accent-600'"><app-icon name="clock" [size]="17" /></span>
      <div class="min-w-0"><div class="text-[11px] text-ink-500">{{ 'eot.tl' | t }}</div>
        <b class="text-sm block truncate" dir="auto">{{ left(s) || ('eot.none' | t) }}</b><span *ngIf="s.timeLimit" class="text-[11px] text-ink-500" dir="ltr">{{ s.timeLimit }}</span></div></div>
    <div class="card !p-3 col-span-2 sm:col-span-1 flex items-center gap-3"><span class="w-9 h-9 shrink-0 rounded-xl bg-brand-100 text-brand-ink grid place-items-center"><app-icon name="mail" [size]="17" /></span>
      <div class="min-w-0"><div class="text-[11px] text-ink-500">{{ 'eot.email' | t }}</div><b class="text-sm block truncate" dir="ltr">{{ s.contact?.email || ('eot.none' | t) }}</b></div></div>
  </section>

  <!-- passengers -->
  <section class="flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <h2 class="font-bold text-brand-ink flex items-center gap-2 text-sm sm:text-base"><app-icon name="users" [size]="18" /> {{ 'eot.pax' | t }} <span dir="ltr">({{ s.passengers.length }})</span></h2>
      <button type="button" class="btn btn--ghost !min-h-[30px] text-xs ms-auto" (click)="toggleAll(s)">{{ (allOpen(s) ? 'eot.collapseAll' : 'eot.expandAll') | t }}</button>
      <a class="btn btn--ghost !min-h-[30px] text-xs" routerLink="/reservation/new/passenger">{{ 'eot.edit' | t }}</a>
    </div>
    <article *ngFor="let p of s.passengers; let i = index" class="card !p-0 overflow-hidden">
      <button type="button" class="w-full flex items-center gap-3 p-3 text-start hover:bg-brand-50" (click)="toggle(i)" [attr.aria-expanded]="isOpen(i)" [attr.aria-label]="'eot.showPax' | t">
        <span class="w-10 h-10 shrink-0 rounded-full bg-brand-100 text-brand-ink grid place-items-center text-sm font-extrabold" dir="ltr">{{ initials(p) }}</span>
        <span class="min-w-0 flex-1">
          <b class="block truncate" dir="ltr">{{ p.last }} / {{ p.first }} <small class="text-ink-500 font-semibold">{{ p.title }}</small></b>
          <small class="text-ink-500">{{ 'pax.' + p.ageType | t }} · {{ (ssrOf(s, i).length ? 'eot.ssrN' : 'eot.noSsr') | t: { n: ssrOf(s, i).length } }}</small>
        </span>
        <span class="chip" [class]="hasDocs(s, i) ? 'chip--ok' : 'chip--info'">{{ (hasDocs(s, i) ? 'eot.docsOk' : 'eot.noDocs') | t }}</span>
        <app-icon name="chevron-down" [size]="16" class="transition-transform shrink-0" [class.rotate-180]="isOpen(i)" />
      </button>

      <div *ngIf="isOpen(i)" class="border-t border-ink-100 bg-surface-2 p-2.5 sm:p-3 grid gap-2.5 sm:grid-cols-2">
        <p *ngIf="!ssrOf(s, i).length" class="text-sm text-ink-500 sm:col-span-2">{{ 'eot.noSsrPax' | t }}</p>
        <div *ngFor="let e of ssrOf(s, i)" class="rounded-xl bg-surface p-3 flex flex-col gap-2.5 shadow-card border-s-4 border-brand-500">
          <div class="flex items-center justify-between gap-2"><b class="text-sm" dir="auto">{{ ssrName(e.code) }}</b><span class="chip chip--info font-extrabold" dir="ltr">{{ e.code }}</span></div>
          <dl class="grid grid-cols-2 gap-x-4 gap-y-2">
            <div *ngFor="let r of rows(e)" class="min-w-0" [class.col-span-2]="r.value.length > 20"><dt class="text-[11px] text-ink-500">{{ r.label | t }}</dt><dd class="text-sm font-semibold break-words" dir="auto">{{ r.valueKey ? (r.valueKey | t) : r.value }}</dd></div>
          </dl>
          <p class="text-[11px] text-ink-500" dir="ltr">{{ e.resStatus }} · {{ e.segment === 'ALL' ? 'ALL' : segRoute(s, e.segment) }}</p>
        </div>
      </div>
    </article>
  </section>

  <!-- itinerary timeline -->
  <section class="flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <h2 class="font-bold text-brand-ink flex items-center gap-2 text-sm sm:text-base"><app-icon name="plane" [size]="18" /> {{ 'eot.itinerary' | t }}</h2>
      <a class="btn btn--ghost !min-h-[30px] text-xs ms-auto" routerLink="/reservation/new/segment">{{ 'eot.edit' | t }}</a>
    </div>
    <div class="card !p-3 sm:!p-4 flex flex-col">
      <div *ngFor="let g of s.segments; let last = last" class="relative flex gap-3 pb-4" [class.pb-0]="last">
        <div class="flex flex-col items-center"><span class="w-3 h-3 rounded-full bg-brand-600 mt-1.5 ring-4 ring-brand-100"></span><span *ngIf="!last" class="flex-1 w-px bg-brand-200 mt-1"></span></div>
        <div class="min-w-0 flex-1 grid sm:grid-cols-[1fr_auto] gap-x-4 gap-y-1">
          <div class="min-w-0"><b dir="auto">{{ airportName(code(g.route, 0), true) }}</b> <span class="text-ink-500">→</span> <b dir="auto">{{ airportName(code(g.route, 1), true) }}</b></div>
          <div class="text-xs text-ink-500 flex flex-wrap items-center gap-x-3 gap-y-1" dir="ltr"><span>{{ g.departure }} → {{ g.arrival }}</span><span>{{ g.flightNumber }} · {{ g.flightClass }}</span><span class="chip chip--info">{{ g.resStatus }}</span></div>
        </div>
      </div>
    </div>
  </section>

  <!-- actions -->
  <div class="sticky bottom-[76px] md:bottom-3 z-10 card !p-2 flex items-center gap-2 shadow-float">
    <button *ngIf="!s.pnr" type="button" class="btn btn--ghost !text-err-600" (click)="ask('ignore')">{{ 'eot.ignore' | t }}</button>
    <button *ngIf="s.pnr" type="button" class="btn btn--ghost" (click)="startNew()"><app-icon name="plus" [size]="16" /> {{ 'eot.new' | t }}</button>
    <span class="flex-1"></span>
    <button *ngIf="!s.pnr" type="button" class="btn btn--soft !min-h-[44px]" [disabled]="missing(s).length > 0" (click)="storePnr()">{{ 'eot.store' | t }}</button>
    <button type="button" class="btn btn--primary !min-h-[44px]" [disabled]="missing(s).length > 0 || issued" (click)="ask('issue')">{{ 'eot.issue' | t }}</button>
  </div>
</div>

<dialog #dlg class="dialog" (click)="onBackdrop($event)" aria-labelledby="eot-q">
  <div class="dialog__head"><span id="eot-q">{{ (action === 'ignore' ? 'eot.confirmIgnore' : 'eot.confirmIssue') | t }}</span></div>
  <div class="dialog__body flex flex-col gap-4">
    <p class="text-sm text-ink-500">{{ (action === 'ignore' ? 'eot.confirmIgnoreText' : 'eot.confirmIssueText') | t }}</p>
    <div class="flex flex-col gap-2">
      <button class="btn btn--primary btn--block !min-h-[42px]" [class.!bg-err-600]="action === 'ignore'" (click)="confirm()" autofocus>{{ 'eot.yes' | t }}</button>
      <button type="button" class="btn btn--ghost btn--block" (click)="dlg.close()">{{ 'eot.no' | t }}</button>
    </div>
  </div>
</dialog>`,
})
export class EotComponent {
  @ViewChild('dlg') dlg!: ElementRef<HTMLDialogElement>;
  action: Action = 'issue'; issued = false; copied = false;
  private open = new Set<number>(this.store.value.pnr ? [0] : []);
  constructor(public store: ReservationStore, private router: Router, private i18n: I18nService) {}

  initials(p: { last: string; first: string }): string { return ((p.first[0] ?? '') + (p.last[0] ?? '')).toUpperCase(); }
  allOpen(s: ReservationState): boolean { return s.passengers.length > 0 && s.passengers.every((_, i) => this.open.has(i)); }
  toggleAll(s: ReservationState): void { if (this.allOpen(s)) this.open.clear(); else s.passengers.forEach((_, i) => this.open.add(i)); }
  segRoute(s: ReservationState, idx: string): string { return s.segments[+idx]?.route ?? '?'; }
  startNew(): void { this.store.reset(); this.router.navigate(['/reservation/new/segment']); }

  /** remaining time to the ticketing deadline, e.g. "2h 59m left" (computed at render) */
  private deadline(s: ReservationState): number | null {
    if (!s.timeLimit) return null; const [d, t = '00:00'] = s.timeLimit.split(' '); const [y, m, dd] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number);
    return new Date(y, m - 1, dd, h, mi).getTime();
  }
  expired(s: ReservationState): boolean { const d = this.deadline(s); return d !== null && d <= Date.now(); }
  left(s: ReservationState): string {
    const d = this.deadline(s); if (d === null) return '';
    const mins = Math.floor((d - Date.now()) / 60000); if (mins <= 0) return this.i18n.t('eot.expired');
    return this.i18n.t('eot.timeLeft', { h: Math.floor(mins / 60), m: mins % 60 });
  }

  isOpen(i: number): boolean { return this.open.has(i); }
  toggle(i: number): void { this.open.has(i) ? this.open.delete(i) : this.open.add(i); }

  missing(s: ReservationState): string[] {
    const m: string[] = [];
    if (!s.segments.length) m.push('eot.mSeg');
    if (!s.passengerCount || s.passengers.length < s.passengerCount) m.push('eot.mPax');
    if (!s.contact?.phone) m.push('eot.mContact');
    return m;
  }

  /* ----- SSR helpers ----- */
  ssrOf(s: ReservationState, i: number): SsrEntry[] { return (s.ssrs ?? []).filter((e) => e.passenger === 'ALL' || e.passenger === String(i)); }
  hasDocs(s: ReservationState, i: number): boolean { return this.ssrOf(s, i).some((e) => e.code === 'DOCS'); }
  ssrName(code: string): string { const t = SSR_TYPES.find((x) => x.code === code); return t ? (this.i18n.lang === 'fa' ? t.fa : t.en) : code; }
  rows(e: SsrEntry): Row[] {
    const t = SSR_TYPES.find((x) => x.code === e.code);
    const fa = this.i18n.lang === 'fa';
    const fields = t?.fields ?? [{ key: 'message', label: 'ssr.message', kind: 'textarea' as const }];
    const out: Row[] = [];
    for (const f of fields) {
      const v = e.data[f.key]; if (!v) continue;
      if (f.kind === 'country') { const c = COUNTRIES.find((x) => x.code === v); out.push({ label: f.label, value: c ? (fa ? c.fa : c.en) : v }); }
      else if (f.kind === 'choice') { const o = f.options?.find((x) => x.value === v); out.push({ label: f.label, value: v, valueKey: o?.label }); }
      else out.push({ label: f.label, value: v });
    }
    return out;
  }

  /* ----- segment helpers ----- */
  code(route: string, k: 0 | 1): string { return route.split('-')[k]?.trim() ?? ''; }
  airportName(code: string, withCode: boolean): string { const a = AIRPORTS.find((x) => x.code === code); if (!a) return code; const n = this.i18n.lang === 'fa' ? a.fa : a.en; return withCode ? `${n} (${code})` : n; }

  /* ----- actions ----- */
  async copy(pnr: string): Promise<void> {
    try { await navigator.clipboard.writeText(pnr); this.copied = true; setTimeout(() => (this.copied = false), 1500); } catch { /* clipboard blocked: ignore */ }
  }
  private makePnr(): string { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return Array.from({ length: 6 }, () => a[Math.floor(Math.random() * a.length)]).join(''); }
  storePnr(): void { if (!this.store.value.pnr) { this.store.patch({ pnr: this.makePnr() }); this.open.add(0); } }
  ask(a: Action): void { this.action = a; this.dlg.nativeElement.showModal(); }
  /** void on purpose: a falsy expression in a template handler would call preventDefault */
  onBackdrop(e: MouseEvent): void { if (e.target === this.dlg.nativeElement) this.dlg.nativeElement.close(); }
  confirm(): void {
    this.dlg.nativeElement.close();
    if (this.action === 'ignore') { this.store.reset(); this.router.navigate(['/reservation/new/segment']); return; }
    this.issued = true; this.storePnr();
  }
}
