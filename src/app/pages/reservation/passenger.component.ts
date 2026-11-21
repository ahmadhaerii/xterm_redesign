import { Component, ElementRef, OnInit } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { SelectFieldComponent, SelectOption } from '../../shared/select-field.component';
import { MobileService } from '../../shared/mobile.service';
import { PassengerItem, ReservationStore } from '../../shared/reservation.store';

type Age = PassengerItem['ageType'];
const AGES: Age[] = ['Adult', 'Child', 'Infant'];
const TITLES = ['MR', 'MRS', 'MS', 'MSTR', 'MISS'];
const DEFAULT_TITLE: Record<Age, string> = { Adult: 'MR', Child: 'MSTR', Infant: 'MSTR' };

/**
 * Step 2 — Passenger. One compact card per passenger.
 * Keyboard: type → Enter jumps to the next field (across passengers), Enter on the last field continues to Contact.
 * Names are forced to A–Z capitals. Title is an <app-select> (native select on desktop, bottom sheet on phones).
 */
@Component({
  selector: 'app-passenger',
  standalone: true,
  imports: [NgIf, NgFor, RouterLink, TranslatePipe, IconComponent, SelectFieldComponent],
  template: `
<div *ngIf="!rows.length" class="card text-center py-10 flex flex-col items-center gap-3">
  <p class="text-ink-500">{{ 'pax.empty' | t }}</p>
  <a class="btn btn--primary" routerLink="/reservation/new/segment">{{ 'pax.goSegment' | t }}</a>
</div>

<form *ngIf="rows.length" class="flex flex-col gap-3" (submit)="$event.preventDefault(); submit()" (keydown.enter)="onEnter($event)" novalidate>
  <section *ngFor="let p of rows; let i = index" class="card !p-3 sm:!p-4 flex flex-col gap-3" [attr.aria-label]="'pax.n' | t: { n: i + 1 }">
    <header class="flex items-center justify-between">
      <h2 class="flex items-center gap-2 font-bold text-brand-ink text-sm sm:text-base">
        <span class="w-7 h-7 rounded-full bg-brand-100 text-brand-ink grid place-items-center text-xs" dir="ltr">{{ i + 1 }}</span>
        {{ 'pax.n' | t: { n: i + 1 } }}
      </h2>
      <span class="chip chip--info">{{ 'pax.' + p.ageType | t }}</span>
    </header>

    <div class="grid gap-2.5 sm:gap-3 sm:grid-cols-2 float-fields">
      <div class="field relative [&>label]:!start-3">
        <label [for]="'pax-last-' + i">{{ 'pax.last' | t }} <span class="req">*</span></label>
        <div class="input" [attr.aria-invalid]="bad(p.last)">
          <input [id]="'pax-last-' + i" data-nav [value]="p.last" (input)="setName(p, 'last', $event)" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" />
        </div>
        <p class="error" *ngIf="bad(p.last)">{{ 'pax.required' | t }}</p>
      </div>
      <div class="field relative [&>label]:!start-3">
        <label [for]="'pax-first-' + i">{{ 'pax.first' | t }} <span class="req">*</span></label>
        <div class="input" [attr.aria-invalid]="bad(p.first)">
          <input [id]="'pax-first-' + i" data-nav [value]="p.first" (input)="setName(p, 'first', $event)" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" />
        </div>
        <p class="error" *ngIf="bad(p.first)">{{ 'pax.required' | t }}</p>
      </div>
    </div>

    <div class="grid gap-2.5 sm:gap-3 grid-cols-[minmax(0,110px)_1fr] sm:grid-cols-[140px_1fr] items-end">
      <div class="field">
        <label [for]="'pax-title-' + i">{{ 'pax.titleF' | t }}</label>
        <app-select [inputId]="'pax-title-' + i" [title]="'pax.titleF' | t" [options]="titles" [value]="p.title" (valueChange)="p.title = $event" />
      </div>
      <div class="field">
        <span class="text-sm font-semibold text-ink-700" [id]="'pax-age-l-' + i">{{ 'pax.age' | t }}</span>
        <div class="seg w-full [&>label]:flex-1 [&>label]:text-center !flex-nowrap" role="radiogroup" [attr.aria-labelledby]="'pax-age-l-' + i">
          <ng-container *ngFor="let a of ages">
            <input type="radio" [id]="'pax-age-' + i + '-' + a" [name]="'pax-age-' + i" [value]="a" data-nav data-grp [checked]="p.ageType === a" (change)="setAge(p, a)" />
            <label [for]="'pax-age-' + i + '-' + a" class="!px-2">{{ 'pax.' + a | t }}</label>
          </ng-container>
        </div>
      </div>
    </div>
  </section>

  <p *ngIf="error" class="rounded-xl bg-err-100 text-err-600 text-sm font-semibold px-4 py-2" role="alert">{{ error | t }}</p>
  <div class="flex items-center justify-between gap-3">
    <p class="text-xs text-ink-500 hidden sm:block">{{ 'pax.tip' | t }}</p>
    <button class="btn btn--primary w-full sm:w-auto sm:ms-auto !min-h-[46px] sm:!min-h-[42px]">
      {{ 'pax.next' | t }} <app-icon [name]="i18n.dir === 'rtl' ? 'chevron-left' : 'chevron-right'" />
    </button>
  </div>
</form>`,
})
export class PassengerComponent implements OnInit {
  rows: PassengerItem[] = [];
  readonly ages = AGES;
  titles: SelectOption[] = TITLES.map((t) => ({ value: t, label: t }));
  showErrors = false; error = '';

  constructor(private store: ReservationStore, private router: Router, private el: ElementRef<HTMLElement>, private mobile: MobileService, public i18n: I18nService) {}

  ngOnInit(): void {
    const s = this.store.value;
    const n = s.passengerCount;
    const mix = s.paxMix ?? { adult: n, child: 0, infant: 0 };
    const ageAt = (i: number): Age => (i < mix.adult ? 'Adult' : i < mix.adult + mix.child ? 'Child' : 'Infant');
    this.rows = Array.from({ length: n }, (_, i) => ({ ...(s.passengers[i] ?? { last: '', first: '', title: DEFAULT_TITLE[ageAt(i)], ageType: ageAt(i) }) }));
    if (this.rows.length && !this.mobile.isMobile) setTimeout(() => this.fields()[0]?.focus());
  }

  bad(v: string): boolean { return this.showErrors && v.trim().length < 2; }

  setName(p: PassengerItem, k: 'last' | 'first', e: Event): void {
    const el = e.target as HTMLInputElement;
    const v = el.value.toUpperCase().replace(/[^A-Z ]/g, '').replace(/ {2,}/g, ' ');
    if (v !== el.value) el.value = v;
    p[k] = v;
  }
  setAge(p: PassengerItem, a: Age): void {
    const was = p.ageType; p.ageType = a;
    if (p.title === DEFAULT_TITLE[was]) p.title = DEFAULT_TITLE[a];
  }

  /** all keyboard stops, in DOM order (radio group = one stop) */
  private fields(): HTMLElement[] {
    const all = Array.from(this.el.nativeElement.querySelectorAll<HTMLElement>('[data-nav], select.sel'));
    return all.filter((e) => !(e instanceof HTMLInputElement && e.type === 'radio' && !e.checked));
  }

  /** Enter inside an input/select/radio → next field; on the last one → submit. Buttons keep their own Enter behaviour. */
  onEnter(ev: Event): void {
    const t = ev.target as HTMLElement;
    if (!(t instanceof HTMLInputElement || t instanceof HTMLSelectElement)) return;
    ev.preventDefault();
    const list = this.fields(); const i = list.indexOf(t);
    const next = list[i + 1];
    if (next) next.focus(); else this.submit();
  }

  submit(): void {
    this.showErrors = true; this.error = '';
    const firstBad = this.rows.findIndex((p) => p.last.trim().length < 2 || p.first.trim().length < 2);
    if (firstBad >= 0) { document.getElementById('pax-' + (this.rows[firstBad].last.trim().length < 2 ? 'last-' : 'first-') + firstBad)?.focus(); return; }
    const adults = this.rows.filter((p) => p.ageType === 'Adult').length;
    const infants = this.rows.filter((p) => p.ageType === 'Infant').length;
    if (!adults) { this.error = 'pax.needAdult'; return; }
    if (infants > adults) { this.error = 'pax.infants'; return; }
    this.store.patch({ passengers: this.rows.map((p) => ({ ...p, last: p.last.trim(), first: p.first.trim() })) });
    this.router.navigate(['/reservation/new/contact']);
  }
}
