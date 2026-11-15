import { ChangeDetectorRef, Component, ElementRef, forwardRef, HostListener, Input, OnDestroy } from '@angular/core';
import { NgFor, NgIf, NgTemplateOutlet } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Subscription } from 'rxjs';
import { IconComponent } from './icon.component';
import { TranslatePipe } from '../i18n/translate.pipe';
import { I18nService } from '../i18n/i18n.service';
import { DatePrefService } from './date-pref.service';
import { SheetComponent } from './sheet.component';
import { MobileService } from './mobile.service';
import * as C from './calendar';

interface Cell { d: number; iso: string; g: C.YMD; today: boolean; selected: boolean; disabled: boolean; }

/**
 * Date field with Gregorian + Jalali calendar. Model value = Gregorian ISO "YYYY-MM-DD" (or null).
 * Keyboard: type 20261108 / 1405/08/17 · ↑/↓ = ±1 day · Alt+↓ opens calendar · in calendar: arrows, PgUp/PgDn (month), Home/End, Enter.
 *   <app-date-field [label]="'seg.date' | t" formControlName="date" [min]="today" />
 */
@Component({
  selector: 'app-date-field',
  standalone: true,
  imports: [NgIf, NgFor, NgTemplateOutlet, IconComponent, TranslatePipe, SheetComponent],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DateFieldComponent), multi: true }],
  template: `
<div class="field relative">
  <label [for]="inputId">{{ label }} <span class="req" *ngIf="required">*</span></label>
  <div class="input" [attr.aria-invalid]="invalid">
    <input [id]="inputId" dir="ltr" [attr.inputmode]="mobile.isMobile ? 'none' : 'numeric'" [readOnly]="mobile.isMobile" autocomplete="off" [disabled]="disabled" (click)="onTap()"
           [value]="text" [placeholder]="mode === 'jalali' ? 'YYYY/MM/DD' : 'YYYY-MM-DD'"
           (input)="onType($any($event.target).value)" (blur)="onBlur()" (keydown)="onInputKey($event)" />
    <button type="button" class="text-brand-link" (click)="toggle()" [disabled]="disabled" aria-haspopup="dialog"
            [attr.aria-expanded]="isOpen" [attr.aria-label]="'date.open' | t"><app-icon name="calendar" /></button>
  </div>
  <p class="hint" *ngIf="!invalid && value">{{ weekdayLabel }} · <span dir="ltr">{{ otherCalendar }}</span></p>
  <p class="error" *ngIf="invalid">{{ 'date.invalid' | t }}</p>

  <ng-template #cal>
    <div class="seg w-full mb-3 [&>label]:flex-1 [&>label]:text-center" role="radiogroup">
      <ng-container *ngFor="let m of modes">
        <input type="radio" [id]="inputId + '-' + m" [name]="inputId + '-mode'" [checked]="mode === m" (change)="setMode(m)" />
        <label [for]="inputId + '-' + m">{{ 'date.' + m | t }}</label>
      </ng-container>
    </div>

    <div class="flex items-center justify-between mb-2">
      <button type="button" class="w-9 h-9 grid place-items-center rounded-full hover:bg-brand-50" (click)="shift(-1)" [attr.aria-label]="'date.prev' | t"><app-icon name="chevron-left" /></button>
      <div class="font-bold" aria-live="polite">{{ monthLabel }} <span dir="ltr">{{ vy }}</span></div>
      <button type="button" class="w-9 h-9 grid place-items-center rounded-full hover:bg-brand-50" (click)="shift(1)" [attr.aria-label]="'date.next' | t"><app-icon name="chevron-right" /></button>
    </div>

    <div class="grid grid-cols-7 gap-1 text-center text-xs font-bold text-ink-500 mb-1" aria-hidden="true">
      <span *ngFor="let w of weekNames">{{ w }}</span>
    </div>
    <div class="grid grid-cols-7 gap-1" role="grid" (keydown)="onGridKey($event)">
      <span *ngFor="let _ of lead"></span>
      <button *ngFor="let c of cells" type="button" role="gridcell" [attr.data-iso]="c.iso" [disabled]="c.disabled"
              [tabindex]="c.iso === focusIso ? 0 : -1" [attr.aria-selected]="c.selected" [attr.aria-current]="c.today ? 'date' : null"
              (click)="pick(c)"
              class="h-9 max-md:h-11 rounded-lg text-sm font-semibold transition-colors disabled:opacity-30 disabled:pointer-events-none"
              [class]="c.selected ? 'bg-brand-600 text-white' : c.today ? 'ring-1 ring-inset ring-brand-500 text-brand-link hover:bg-brand-50' : 'hover:bg-brand-50'">{{ c.d }}</button>
    </div>

    <div class="flex justify-between mt-3">
      <button type="button" class="btn btn--soft !min-h-[40px]" (click)="goToday()">{{ 'date.today' | t }}</button>
    </div>
  </ng-template>

  <div *ngIf="isOpen && !mobile.isMobile" role="dialog" [attr.aria-label]="label"
       class="z-50 bg-surface border border-ink-100 shadow-float p-3 absolute top-full start-0 mt-2 w-[300px] rounded-xl">
    <ng-container *ngTemplateOutlet="cal" />
  </div>
  <app-sheet [open]="isOpen && mobile.isMobile" [title]="label" (closed)="onSheetClosed()">
    <ng-container *ngIf="isOpen && mobile.isMobile"><ng-container *ngTemplateOutlet="cal" /></ng-container>
  </app-sheet>
</div>`,
})
export class DateFieldComponent implements ControlValueAccessor, OnDestroy {
  @Input() label = '';
  @Input() inputId = 'date-' + Math.random().toString(36).slice(2, 8);
  @Input() required = false;
  @Input() min: string | null = null;
  @Input() max: string | null = null;

  readonly modes: C.CalMode[] = ['gregorian', 'jalali'];
  mode: C.CalMode = 'gregorian';
  value: C.YMD | null = null;
  text = ''; invalid = false; disabled = false; isOpen = false;
  vy = 0; vm = 0; focusIso = '';
  cells: Cell[] = []; lead: number[] = []; weekNames: string[] = []; monthLabel = '';

  private onChange: (v: string | null) => void = () => {};
  private onTouched: () => void = () => {};
  private subs = new Subscription();

  constructor(private host: ElementRef<HTMLElement>, private cdr: ChangeDetectorRef, private i18n: I18nService, private pref: DatePrefService, public mobile: MobileService) {
    this.mode = pref.mode;
    this.subs.add(pref.mode$.subscribe((m) => { this.mode = m; this.refresh(); }));
    this.subs.add(i18n.lang$.subscribe(() => this.refresh()));
  }
  ngOnDestroy(): void { this.subs.unsubscribe(); }
  /** desktop: focus the input · phone: open the calendar sheet */
  focus(): void { if (this.mobile.isMobile) this.open(); else this.host.nativeElement.querySelector('input')?.focus(); }
  onTap(): void { if (this.mobile.isMobile && !this.isOpen) this.open(); }
  onSheetClosed(): void { this.isOpen = false; }

  /* ---------- ControlValueAccessor ---------- */
  writeValue(iso: string | null): void { this.value = iso ? C.fromISO(iso) : null; this.invalid = false; this.text = this.value ? C.format(this.value, this.mode) : ''; this.cdr.markForCheck(); }
  registerOnChange(fn: (v: string | null) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(d: boolean): void { this.disabled = d; this.cdr.markForCheck(); }

  /* ---------- derived labels ---------- */
  get weekdayLabel(): string { return this.value ? C.weekdayName(C.weekday(this.value), this.i18n.lang) : ''; }
  get otherCalendar(): string { return this.value ? C.format(this.value, this.mode === 'jalali' ? 'gregorian' : 'jalali') : ''; }
  private get weekStart(): number { return this.mode === 'jalali' || this.i18n.lang === 'fa' ? 6 : 0; }
  private get rtl(): boolean { return this.i18n.dir === 'rtl'; }

  /* ---------- text input ---------- */
  onType(v: string): void {
    this.text = v; this.invalid = false;
    const g = C.parse(v, this.mode);                          // live update once the typed text is a complete valid date
    if (g && this.allowed(g)) this.emit(g);
  }
  onBlur(): void { this.commitText(); this.onTouched(); }
  private commitText(): void {
    if (!this.text.trim()) { this.emit(null); this.invalid = this.required; return; }
    const g = C.parse(this.text, this.mode);
    if (g && this.allowed(g)) { this.emit(g); this.text = C.format(g, this.mode); this.invalid = false; }
    else this.invalid = true;
  }
  onInputKey(e: KeyboardEvent): void {
    if (e.key === 'Enter') { this.commitText(); return; }  // not prevented: the page's keyboard flow moves on
    if (e.key === 'Escape') { this.close(); return; }
    if ((e.altKey && e.key === 'ArrowDown') || e.key === 'F4') { e.preventDefault(); this.open(); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const base = this.value ?? C.today();
      const g = C.addDays(base, e.key === 'ArrowUp' ? 1 : -1);
      if (this.allowed(g)) { this.emit(g); this.text = C.format(g, this.mode); this.invalid = false; }
    }
  }
  private emit(g: C.YMD | null): void {
    this.value = g; this.onChange(g ? C.toISO(g) : null);
  }
  private allowed(g: C.YMD): boolean {
    const lo = this.min ? C.fromISO(this.min) : null, hi = this.max ? C.fromISO(this.max) : null;
    return !(lo && C.cmp(g, lo) < 0) && !(hi && C.cmp(g, hi) > 0);
  }

  /* ---------- popover ---------- */
  toggle(): void { this.isOpen ? this.close() : this.open(); }
  open(): void {
    if (this.disabled) return;
    this.commitText();
    const base = this.value ?? C.today();
    this.setView(base); this.focusIso = C.toISO(base); this.isOpen = true; this.build(); this.focusCell();
  }
  close(): void { if (!this.isOpen) return; this.isOpen = false; this.host.nativeElement.querySelector('input')?.focus(); }
  @HostListener('document:click', ['$event']) outside(e: Event): void { if (this.isOpen && !this.host.nativeElement.contains(e.target as Node)) this.isOpen = false; }
  @HostListener('keydown.escape') esc(): void { this.close(); }

  setMode(m: C.CalMode): void { this.pref.set(m); }
  shift(n: number): void { this.moveView(n); this.build(); }
  goToday(): void { this.pick(this.cellFor(C.today())); }
  pick(c: Cell): void {
    if (c.disabled) return;
    this.emit(c.g); this.text = C.format(c.g, this.mode); this.invalid = false; this.onTouched();
    this.isOpen = false; this.host.nativeElement.querySelector('input')?.focus();
  }
  private cellFor(g: C.YMD): Cell { return { d: g.d, iso: C.toISO(g), g, today: false, selected: false, disabled: !this.allowed(g) }; }

  onGridKey(e: KeyboardEvent): void {
    const cur = C.fromISO(this.focusIso) ?? C.today();
    const dir = this.rtl ? -1 : 1;
    let next: C.YMD | null = null;
    switch (e.key) {
      case 'ArrowRight': next = C.addDays(cur, 1 * dir); break;
      case 'ArrowLeft': next = C.addDays(cur, -1 * dir); break;
      case 'ArrowDown': next = C.addDays(cur, 7); break;
      case 'ArrowUp': next = C.addDays(cur, -7); break;
      case 'Home': next = C.addDays(cur, -((C.weekday(cur) - this.weekStart + 7) % 7)); break;
      case 'End': next = C.addDays(cur, 6 - ((C.weekday(cur) - this.weekStart + 7) % 7)); break;
      case 'PageDown': next = this.addMonths(cur, e.shiftKey ? 12 : 1); break;
      case 'PageUp': next = this.addMonths(cur, e.shiftKey ? -12 : -1); break;
      case 'Enter': case ' ': e.preventDefault(); this.pick(this.cellFor(cur)); return;
      default: return;
    }
    e.preventDefault();
    this.focusIso = C.toISO(next); this.setView(next); this.build(); this.focusCell();
  }
  private addMonths(g: C.YMD, n: number): C.YMD {
    const v = C.view(g, this.mode); let y = v.y, m = v.m + n;
    while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; }
    const len = this.mode === 'jalali' ? C.jMonthLength(y, m) : C.gMonthLength(y, m);
    return C.toGregorian({ y, m, d: Math.min(v.d, len) }, this.mode)!;
  }

  /* ---------- grid ---------- */
  private setView(g: C.YMD): void { const v = C.view(g, this.mode); this.vy = v.y; this.vm = v.m; }
  private moveView(n: number): void { let y = this.vy, m = this.vm + n; if (m > 12) { m = 1; y++; } if (m < 1) { m = 12; y--; } this.vy = y; this.vm = m; }
  private refresh(): void {
    this.text = this.value ? C.format(this.value, this.mode) : this.invalid ? this.text : '';
    if (this.isOpen) { this.setView(C.fromISO(this.focusIso) ?? C.today()); this.build(); }
    this.cdr.markForCheck();
  }
  private build(): void {
    const lang = this.i18n.lang, ws = this.weekStart, td = C.toISO(C.today()), sel = this.value ? C.toISO(this.value) : '';
    const len = this.mode === 'jalali' ? C.jMonthLength(this.vy, this.vm) : C.gMonthLength(this.vy, this.vm);
    const first = C.toGregorian({ y: this.vy, m: this.vm, d: 1 }, this.mode)!;
    this.lead = Array.from({ length: (C.weekday(first) - ws + 7) % 7 });
    this.cells = Array.from({ length: len }, (_, i) => {
      const g = C.addDays(first, i), iso = C.toISO(g);
      return { d: i + 1, iso, g, today: iso === td, selected: iso === sel, disabled: !this.allowed(g) };
    });
    this.weekNames = Array.from({ length: 7 }, (_, i) => C.weekdayName((ws + i) % 7, lang, lang === 'fa' ? 'narrow' : 'short'));
    this.monthLabel = C.monthName(this.vy, this.vm, this.mode, lang);
    if (!this.cells.some((c) => c.iso === this.focusIso)) this.focusIso = this.cells[0].iso;
    this.cdr.markForCheck();
  }
  private focusCell(): void {
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(`[data-iso="${this.focusIso}"]`)?.focus());
  }
}
