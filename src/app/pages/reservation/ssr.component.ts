import { Component, ElementRef, OnInit } from '@angular/core';
import { AsyncPipe, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { SelectFieldComponent, SelectOption } from '../../shared/select-field.component';
import { DateFieldComponent } from '../../shared/date-field.component';
import { MobileService } from '../../shared/mobile.service';
import { ReservationStore, SsrEntry } from '../../shared/reservation.store';
import { COUNTRIES } from '../../shared/countries';
import * as C from '../../shared/calendar';
import { RES_STATUSES } from './flight.service';
import { SSR_TYPES, SsrField, SsrType } from './ssr-types';

const toLatin = (s: string) => s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/**
 * Add SSR — OPTIONAL step, any number of SSRs. Pick SSR type + reservation type + segment + passenger, fill the
 * type's own fields (from ssr-types.ts), press "Add SSR". Added SSRs are listed below and can be removed.
 * Keyboard: type select ⏎ → first field → ⏎ … last field ⏎ = add (textarea: Ctrl+⏎).
 */
@Component({
  selector: 'app-ssr',
  standalone: true,
  imports: [NgIf, NgFor, AsyncPipe, FormsModule, TranslatePipe, IconComponent, SelectFieldComponent, DateFieldComponent],
  template: `
<div class="flex flex-col gap-3 max-w-4xl" *ngIf="store.state$ | async as s">
  <form class="card !p-3 sm:!p-5 flex flex-col gap-3" (submit)="$event.preventDefault(); add(s.passengers.length)" (keydown.enter)="onEnter($event, s.passengers.length)" novalidate>
    <h2 class="flex items-center gap-2 font-bold text-brand-ink"><app-icon name="file-plus" /> {{ 'ssr.title' | t }}</h2>

    <div class="grid gap-2.5 sm:gap-3 grid-cols-2 lg:grid-cols-4 items-end">
      <div class="field col-span-2 lg:col-span-1 [&_.sel]:w-full [&_app-select]:block"><label for="ssr-type">{{ 'ssr.type' | t }} <span class="req">*</span></label>
        <app-select inputId="ssr-type" [title]="'ssr.type' | t" [options]="typeOptions()" [searchable]="true" [value]="code" (valueChange)="setType($event)" /></div>
      <div class="field [&_.sel]:w-full [&_app-select]:block"><label for="ssr-res">{{ 'ssr.resType' | t }}</label>
        <app-select inputId="ssr-res" [title]="'ssr.resType' | t" [options]="statusOptions" [value]="resStatus" (valueChange)="resStatus = $event" /></div>
      <div class="field [&_.sel]:w-full [&_app-select]:block"><label for="ssr-seg">{{ 'ssr.segment' | t }}</label>
        <app-select inputId="ssr-seg" [title]="'ssr.segment' | t" [options]="segOptions(s.segments)" [value]="segment" (valueChange)="segment = $event" /></div>
      <div class="field col-span-2 lg:col-span-1 [&_.sel]:w-full [&_app-select]:block"><label for="ssr-pax">{{ 'ssr.passenger' | t }}</label>
        <app-select inputId="ssr-pax" [title]="'ssr.passenger' | t" [options]="paxOptions(s.passengers)" [value]="passenger" (valueChange)="passenger = $event" /></div>
    </div>

    <div class="rounded-xl border border-brand-200 p-2.5 sm:p-3 flex flex-col gap-2.5 sm:gap-3" id="ssr-fields">
      <p class="text-xs font-semibold text-ink-500" dir="ltr">{{ type.code }} · {{ i18n.lang === 'fa' ? type.fa : type.en }}</p>
      <div class="grid gap-2.5 sm:gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <ng-container *ngFor="let f of visible()">
          <div *ngIf="f.kind === 'choice'" class="field">
            <span class="text-sm font-semibold text-ink-700" [id]="'ssr-l-' + f.key">{{ f.label | t }}</span>
            <div class="seg w-full [&>label]:flex-1 [&>label]:text-center !flex-nowrap" role="radiogroup" [attr.aria-labelledby]="'ssr-l-' + f.key">
              <ng-container *ngFor="let o of f.options">
                <input type="radio" [id]="'ssr-' + f.key + '-' + o.value" [name]="'ssr-' + f.key" [value]="o.value" data-nav [checked]="data[f.key] === o.value" (change)="setChoice(f, o.value)" />
                <label [for]="'ssr-' + f.key + '-' + o.value">{{ o.label | t }}</label>
              </ng-container>
            </div>
          </div>

          <div *ngIf="f.kind === 'country'" class="field [&_.sel]:w-full [&_app-select]:block"><label [for]="'ssr-' + f.key">{{ f.label | t }} <span class="req" *ngIf="f.required">*</span></label>
            <app-select [inputId]="'ssr-' + f.key" [title]="f.label | t" [options]="countries()" [searchable]="true" [value]="data[f.key]" (valueChange)="data[f.key] = $event" /></div>

          <div *ngIf="f.kind === 'date'" class="float-fields"><app-date-field [inputId]="'ssr-' + f.key" [label]="f.label | t" [required]="!!f.required"
              [max]="f.dateRule === 'past' ? today : null" [min]="f.dateRule === 'future' ? today : null"
              [ngModel]="data[f.key] || null" (ngModelChange)="data[f.key] = $event || ''" [ngModelOptions]="{standalone: true}" /></div>

          <div *ngIf="f.kind === 'name' || f.kind === 'text' || f.kind === 'docno'" class="float-fields"><div class="field relative [&>label]:!start-3">
            <label [for]="'ssr-' + f.key">{{ f.label | t }} <span class="req" *ngIf="f.required">*</span></label>
            <div class="input" [attr.aria-invalid]="bad(f)">
              <input [id]="'ssr-' + f.key" data-nav [dir]="f.kind === 'text' ? 'auto' : 'ltr'" autocomplete="off" spellcheck="false" [value]="data[f.key] || ''"
                     [attr.maxlength]="f.kind === 'docno' ? (data['docType'] === 'PSPT' ? 9 : 10) : null" [attr.inputmode]="f.kind === 'docno' && data['docType'] !== 'PSPT' ? 'numeric' : null"
                     (input)="setText(f, $event)" />
            </div>
            <p class="error" *ngIf="bad(f)">{{ errKey(f) | t }}</p>
          </div></div>
          <div *ngIf="f.kind === 'textarea'" class="field relative [&>label]:!start-3 sm:col-span-2 lg:col-span-3">
            <label [for]="'ssr-' + f.key">{{ f.label | t }} <span class="hint" *ngIf="!f.required">({{ 'fare.optional' | t }})</span></label>
            <div class="input !h-auto"><textarea [id]="'ssr-' + f.key" data-nav rows="3" class="w-full bg-transparent outline-none !shadow-none !border-0 resize-y py-2" [placeholder]="'ssr.msgPh' | t" [value]="data[f.key] || ''" (input)="data[f.key] = $any($event.target).value"></textarea></div>
          </div>
        </ng-container>
      </div>
      <p class="error" *ngIf="showErrors && dateBad()">{{ 'ssr.errDate' | t }}</p>
    </div>

    <div class="flex flex-col sm:flex-row sm:items-center gap-2">
      <p class="text-xs text-ink-500 hidden sm:block me-auto">{{ 'ssr.tip' | t }}</p>
      <button class="btn btn--primary !min-h-[46px] sm:!min-h-[42px]"><app-icon name="plus" /> {{ 'ssr.add' | t }}</button>
    </div>
  </form>

  <section class="flex flex-col gap-2" aria-live="polite">
    <h2 class="font-bold text-brand-ink text-sm">{{ 'ssr.added' | t }} <span dir="ltr">({{ (s.ssrs || []).length }})</span></h2>
    <p *ngIf="!(s.ssrs || []).length" class="text-sm text-ink-500">{{ 'ssr.none' | t }}</p>
    <article *ngFor="let e of s.ssrs" class="card !p-2.5 sm:!p-3 flex items-center gap-3">
      <span class="chip chip--info font-extrabold" dir="ltr">{{ e.code }}</span>
      <div class="min-w-0 flex-1 text-sm">
        <div class="truncate" dir="auto"><b>{{ who(e, s.passengers) }}</b> · {{ whereSeg(e, s.segments) }} · <span dir="ltr">{{ e.resStatus }}</span></div>
        <div class="text-xs text-ink-500 truncate" dir="auto">{{ summary(e) }}</div>
      </div>
      <button type="button" class="w-9 h-9 grid place-items-center rounded-full hover:bg-err-100 text-err-600" (click)="remove(e.id)" [attr.aria-label]="'ssr.remove' | t"><app-icon name="x" /></button>
    </article>
  </section>

  <div class="flex justify-end">
    <button type="button" class="btn btn--primary w-full sm:w-auto !min-h-[46px] sm:!min-h-[42px]" (click)="next()">{{ 'ssr.next' | t }} <app-icon [name]="i18n.dir === 'rtl' ? 'chevron-left' : 'chevron-right'" /></button>
  </div>
</div>`,
})
export class SsrComponent implements OnInit {
  readonly today = C.toISO(C.today());
  readonly statusOptions: SelectOption[] = RES_STATUSES.map((v) => ({ value: v, label: v }));
  code = 'DOCS'; type: SsrType = SSR_TYPES[0];
  resStatus = RES_STATUSES[0]; segment = 'ALL'; passenger = 'ALL';
  data: Record<string, string> = {}; showErrors = false;

  constructor(public store: ReservationStore, private router: Router, private el: ElementRef<HTMLElement>, private mobile: MobileService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.setType(this.code, false);
    if (!this.mobile.isMobile) setTimeout(() => this.el.nativeElement.querySelector<HTMLElement>('#ssr-type')?.focus());
  }

  typeOptions(): SelectOption[] { const fa = this.i18n.lang === 'fa'; return SSR_TYPES.map((t) => ({ value: t.code, label: t.code, sub: fa ? t.fa : t.en })); }
  segOptions(segs: { route: string }[]): SelectOption[] { return [{ value: 'ALL', label: 'ALL' }, ...segs.map((g, i) => ({ value: String(i), label: g.route }))]; }
  paxOptions(ps: { last: string; first: string }[]): SelectOption[] { return [{ value: 'ALL', label: 'ALL' }, ...ps.map((p, i) => ({ value: String(i), label: `${p.last}/${p.first}` }))]; }
  countries(): SelectOption[] { const fa = this.i18n.lang === 'fa'; return COUNTRIES.map((c) => ({ value: c.code, label: fa ? c.fa : c.en, sub: c.code })); }

  setType(code: string, focus = true): void {
    this.code = code; this.type = SSR_TYPES.find((t) => t.code === code) ?? SSR_TYPES[0];
    this.data = {}; this.showErrors = false;
    for (const f of this.type.fields) if (f.default) this.data[f.key] = f.default;
    void focus;
  }
  setChoice(f: SsrField, v: string): void {
    this.data[f.key] = v;
    if (f.key === 'docType') { this.data['number'] = ''; this.showErrors = false; }
  }
  setText(f: SsrField, e: Event): void {
    const el = e.target as HTMLInputElement; let v = el.value;
    if (f.kind === 'name') v = v.toUpperCase().replace(/[^A-Z ]/g, '').replace(/ {2,}/g, ' ');
    if (f.kind === 'docno') { v = toLatin(v); v = this.data['docType'] === 'PSPT' ? v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9) : v.replace(/\D/g, '').slice(0, 10); }
    if (v !== el.value) el.value = v;
    this.data[f.key] = v;
  }

  visible(): SsrField[] { return this.type.fields.filter((f) => !f.showIf || this.data[f.showIf.key] === f.showIf.value); }

  bad(f: SsrField): boolean {
    if (!this.showErrors) return false;
    const v = (this.data[f.key] ?? '').trim();
    if (f.kind === 'docno') return this.data['docType'] === 'PSPT' ? !/^[A-Z0-9]{6,9}$/.test(v) : !/^\d{10}$/.test(v);
    if (f.kind === 'name') return v.length < 2;
    return !!f.required && !v;
  }
  errKey(f: SsrField): string { return f.kind === 'docno' ? (this.data['docType'] === 'PSPT' ? 'ssr.errPspt' : 'ssr.errNid') : 'pax.required'; }
  dateBad(): boolean {
    return this.visible().some((f) => {
      if (f.kind !== 'date') return false;
      const v = this.data[f.key];
      if (!v) return !!f.required;
      return f.dateRule === 'past' ? v > this.today : f.dateRule === 'future' ? v < this.today : false;
    });
  }

  /** Enter: on a select → jump to the first field; on a field → next field; on the last → add. Textarea keeps its own Enter (Ctrl+Enter adds). */
  onEnter(ev: Event, paxCount: number): void {
    const t = ev.target as HTMLElement;
    if (t instanceof HTMLTextAreaElement) { if ((ev as KeyboardEvent).ctrlKey || (ev as KeyboardEvent).metaKey) { ev.preventDefault(); this.add(paxCount); } return; }
    if (!(t instanceof HTMLInputElement || t instanceof HTMLSelectElement)) return;
    ev.preventDefault();
    const root = this.el.nativeElement;
    const stops = Array.from(root.querySelectorAll<HTMLElement>('#ssr-fields [data-nav], #ssr-fields select.sel, #ssr-fields app-date-field input[id]:not([type=radio])'))
      .filter((e) => !(e instanceof HTMLInputElement && e.type === 'radio' && !e.checked));
    const inFields = stops.includes(t);
    if (!inFields) { const first = stops[0]; if (first) first.focus(); else this.add(paxCount); return; }
    const next = stops[stops.indexOf(t) + 1];
    if (next && !(this.mobile.isMobile && next.hasAttribute('readonly'))) next.focus(); else this.add(paxCount);
  }

  add(_paxCount: number): void {
    this.showErrors = true;
    const fields = this.visible();
    const firstBad = fields.find((f) => (f.kind === 'docno' || f.kind === 'name' || f.kind === 'text') && this.bad(f));
    if (firstBad) { this.el.nativeElement.querySelector<HTMLElement>('#ssr-' + firstBad.key)?.focus(); return; }
    if (this.dateBad()) return;
    const clean: Record<string, string> = {};
    for (const f of fields) { const v = (this.data[f.key] ?? '').trim(); if (v) clean[f.key] = v; }
    const list = this.store.value.ssrs ?? [];
    const entry: SsrEntry = { id: Date.now() + list.length, code: this.code, resStatus: this.resStatus, segment: this.segment, passenger: this.passenger, data: clean };
    this.store.patch({ ssrs: [...list, entry] });
    this.setType(this.code);                       // clear the fields, keep the type/selectors for the next one
    if (!this.mobile.isMobile) setTimeout(() => this.el.nativeElement.querySelector<HTMLElement>('#ssr-type')?.focus());
  }
  remove(id: number): void { this.store.patch({ ssrs: (this.store.value.ssrs ?? []).filter((e) => e.id !== id) }); }

  who(e: SsrEntry, ps: { last: string; first: string }[]): string { if (e.passenger === 'ALL') return 'ALL'; const p = ps[+e.passenger]; return p ? `${p.last}/${p.first}` : '?'; }
  whereSeg(e: SsrEntry, segs: { route: string }[]): string { if (e.segment === 'ALL') return 'ALL'; return segs[+e.segment]?.route ?? '?'; }
  summary(e: SsrEntry): string { return Object.values(e.data).join(' · '); }

  next(): void { this.router.navigate(['/reservation/new/eot']); }
}
