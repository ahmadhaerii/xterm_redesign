import { Component, ElementRef, OnInit } from '@angular/core';
import { NgIf } from '@angular/common';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { MobileService } from '../../shared/mobile.service';
import { ReservationStore } from '../../shared/reservation.store';

const toLatin = (s: string) => s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** Step 3 — Contact. Phone (required) → email → name. Enter moves on; last Enter continues. Persian digits are converted to Latin. */
@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [NgIf, TranslatePipe, IconComponent],
  template: `
<form class="card !p-3 sm:!p-5 flex flex-col gap-3 max-w-xl" (submit)="$event.preventDefault(); submit()" (keydown.enter)="onEnter($event)" novalidate>
  <h2 class="flex items-center gap-2 font-bold text-brand-ink"><app-icon name="phone" /> {{ 'ct.title' | t }}</h2>
  <div class="grid gap-2.5 sm:gap-3 float-fields">
    <div class="field relative [&>label]:!start-3">
      <label for="ct-phone">{{ 'ct.phone' | t }} <span class="req">*</span></label>
      <div class="input" [attr.aria-invalid]="showErrors && !phoneOk()">
        <input id="ct-phone" data-nav type="tel" inputmode="tel" dir="ltr" autocomplete="tel" [value]="phone" (input)="phone = clean($event, 'phone')" />
      </div>
      <p class="error" *ngIf="showErrors && !phoneOk()">{{ 'ct.errPhone' | t }}</p>
    </div>
    <div class="field relative [&>label]:!start-3">
      <label for="ct-email">{{ 'ct.email' | t }} <span class="hint">({{ 'ct.optional' | t }})</span></label>
      <div class="input" [attr.aria-invalid]="showErrors && !emailOk()">
        <input id="ct-email" data-nav type="email" inputmode="email" dir="ltr" autocomplete="email" autocapitalize="off" [value]="email" (input)="email = clean($event, 'email')" />
      </div>
      <p class="error" *ngIf="showErrors && !emailOk()">{{ 'ct.errEmail' | t }}</p>
    </div>
    <div class="field relative [&>label]:!start-3">
      <label for="ct-name">{{ 'ct.name' | t }} <span class="hint">({{ 'ct.optional' | t }})</span></label>
      <div class="input"><input id="ct-name" data-nav autocomplete="name" [value]="name" (input)="name = clean($event, 'name')" /></div>
    </div>
  </div>
  <div class="flex items-center justify-between gap-3">
    <p class="text-xs text-ink-500 hidden sm:block">{{ 'ct.tip' | t }}</p>
    <button class="btn btn--primary w-full sm:w-auto sm:ms-auto !min-h-[46px] sm:!min-h-[42px]">
      {{ 'ct.next' | t }} <app-icon [name]="i18n.dir === 'rtl' ? 'chevron-left' : 'chevron-right'" />
    </button>
  </div>
</form>`,
})
export class ContactComponent implements OnInit {
  phone = ''; email = ''; name = ''; showErrors = false;
  constructor(private store: ReservationStore, private router: Router, private el: ElementRef<HTMLElement>, private mobile: MobileService, public i18n: I18nService) {}

  ngOnInit(): void {
    const c = this.store.value.contact; if (c) { this.phone = c.phone; this.email = c.email; this.name = c.name; }
    if (!this.mobile.isMobile) setTimeout(() => this.el.nativeElement.querySelector<HTMLElement>('#ct-phone')?.focus());
  }
  /** normalise as the user types: Latin digits for phone, no spaces for email */
  clean(e: Event, k: 'phone' | 'email' | 'name'): string {
    const el = e.target as HTMLInputElement;
    let v = toLatin(el.value);
    if (k === 'phone') v = v.replace(/[^0-9+\- ]/g, '');
    if (k === 'email') v = v.replace(/\s/g, '');
    if (v !== el.value) el.value = v;
    return v;
  }
  phoneOk(): boolean { const d = this.phone.replace(/\D/g, ''); return d.length >= 7 && d.length <= 15; }
  emailOk(): boolean { return !this.email || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.email); }

  onEnter(ev: Event): void {
    const t = ev.target as HTMLElement; if (!(t instanceof HTMLInputElement)) return;
    ev.preventDefault();
    const list = Array.from(this.el.nativeElement.querySelectorAll<HTMLElement>('[data-nav]'));
    const next = list[list.indexOf(t) + 1];
    if (next) next.focus(); else this.submit();
  }
  submit(): void {
    this.showErrors = true;
    if (!this.phoneOk()) { this.el.nativeElement.querySelector<HTMLElement>('#ct-phone')?.focus(); return; }
    if (!this.emailOk()) { this.el.nativeElement.querySelector<HTMLElement>('#ct-email')?.focus(); return; }
    this.store.patch({ contact: { phone: this.phone.trim(), email: this.email.trim(), name: this.name.trim() } });
    this.router.navigate(['/reservation/new/time-limit']);
  }
}
