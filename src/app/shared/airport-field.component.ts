import { ChangeDetectorRef, Component, ElementRef, EventEmitter, forwardRef, Input, Output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from './icon.component';
import { TranslatePipe } from '../i18n/translate.pipe';
import { I18nService } from '../i18n/i18n.service';
import { SheetComponent } from './sheet.component';
import { MobileService } from './mobile.service';
import { AIRPORTS, Airport, searchAirports } from './airports';

/**
 * Airport combobox. Model = IATA code. Type a code or a city (English/Persian), ↑/↓ to move, Enter or Tab to pick.
 * (picked) fires after Enter / click so the page can jump to the next field.
 */
@Component({
  selector: 'app-airport-field',
  standalone: true,
  imports: [NgIf, NgFor, IconComponent, TranslatePipe, SheetComponent],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AirportFieldComponent), multi: true }],
  template: `
<div class="field relative">
  <label [for]="inputId">{{ label }} <span class="req" *ngIf="required">*</span></label>
  <div class="input" [attr.aria-invalid]="invalid">
    <app-icon name="map-pin" />
    <input role="combobox" [id]="inputId" autocomplete="off" spellcheck="false" aria-autocomplete="list" class="uppercase placeholder:normal-case"
           [attr.aria-expanded]="open" [attr.aria-controls]="inputId + '-list'" [attr.aria-activedescendant]="open && list.length ? inputId + '-o' + active : null"
           [value]="text" [placeholder]="'seg.pickAirport' | t" [readOnly]="mobile.isMobile" [attr.inputmode]="mobile.isMobile ? 'none' : null"
           (click)="onTap()" (focus)="onFocus($event)" (input)="onInput($any($event.target).value)" (keydown)="onKey($event)" (blur)="onBlur()" />
    <button type="button" *ngIf="text" class="text-ink-500 hover:text-ink-900" (mousedown)="$event.preventDefault()" (click)="clear()" [attr.aria-label]="'common.clear' | t"><app-icon name="x" [size]="16" /></button>
  </div>
  <p class="error" *ngIf="invalid">{{ 'seg.noAirport' | t }}</p>

  <ul *ngIf="open && !mobile.isMobile" role="listbox" [id]="inputId + '-list'" class="absolute z-30 top-full mt-1 w-full max-h-64 overflow-y-auto rounded-xl bg-surface border border-ink-100 shadow-float p-1">
    <li *ngFor="let a of list; let i = index" role="option" [id]="inputId + '-o' + i" [attr.aria-selected]="i === active"
        (mousedown)="$event.preventDefault()" (click)="select(a, true)" (mousemove)="active = i"
        class="flex items-center justify-between gap-3 px-3 py-2 rounded-lg cursor-pointer" [class]="i === active ? 'bg-brand-100' : ''">
      <span class="min-w-0 truncate"><span class="font-semibold">{{ lang === 'fa' ? a.fa : a.en }}</span> <span class="text-xs text-ink-500 ms-1.5">{{ lang === 'fa' ? a.en : a.fa }}</span></span>
      <b class="text-accent-600" dir="ltr">{{ a.code }}</b>
    </li>
    <li *ngIf="!list.length" class="px-3 py-2 text-sm text-ink-500">{{ 'seg.noAirport' | t }}</li>
  </ul>

  <!-- phones: full-height bottom sheet with its own search box -->
  <app-sheet [open]="sheetOpen" [title]="label" [tall]="true" (closed)="closeSheet()">
    <ng-container *ngIf="sheetOpen">
      <label class="input mb-2"><app-icon name="search" /><span class="sr-only">{{ 'seg.pickAirport' | t }}</span>
        <input [id]="inputId + '-sq'" type="search" autocomplete="off" spellcheck="false" [value]="query" [placeholder]="'seg.pickAirport' | t"
               (input)="onQuery($any($event.target).value)" (keydown.enter)="pickFirst($event)" />
      </label>
      <ul role="listbox" class="flex flex-col gap-1" [attr.aria-label]="label">
        <li *ngFor="let a of sheetList" role="presentation">
          <button type="button" class="opt" role="option" [attr.aria-selected]="a.code === value" (click)="pickFromSheet(a)">
            <span class="flex-1 min-w-0 truncate"><span>{{ lang === 'fa' ? a.fa : a.en }}</span> <small class="text-ink-500 font-normal ms-1.5">{{ lang === 'fa' ? a.en : a.fa }}</small></span>
            <b class="text-accent-600" dir="ltr">{{ a.code }}</b>
          </button>
        </li>
        <li *ngIf="!sheetList.length" class="px-3 py-6 text-center text-sm text-ink-500">{{ 'seg.noAirport' | t }}</li>
      </ul>
    </ng-container>
  </app-sheet>
</div>`,
})
export class AirportFieldComponent implements ControlValueAccessor {
  @Input() label = '';
  @Input() inputId = 'ap-' + Math.random().toString(36).slice(2, 8);
  @Input() required = false;
  @Output() picked = new EventEmitter<string>();

  text = ''; value: string | null = null; open = false; active = 0; invalid = false;
  list: Airport[] = [];
  private onChange: (v: string | null) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(private host: ElementRef<HTMLElement>, private cdr: ChangeDetectorRef, private i18n: I18nService, public mobile: MobileService) {}
  get lang() { return this.i18n.lang; }
  /** desktop: focus the input · phone: open the sheet */
  focus(): void { if (this.mobile.isMobile) this.openSheet(); else this.host.nativeElement.querySelector('input')?.focus(); }

  /* ----- phone sheet ----- */
  sheetOpen = false; query = ''; sheetList: Airport[] = []; private justClosed = false;
  onTap(): void { if (this.mobile.isMobile) this.openSheet(); }
  openSheet(): void {
    if (this.sheetOpen || this.justClosed) return;
    this.query = ''; this.sheetList = searchAirports(''); this.sheetOpen = true;
    setTimeout(() => document.getElementById(this.inputId + '-sq')?.focus(), 60);
  }
  closeSheet(): void { this.sheetOpen = false; this.justClosed = true; setTimeout(() => (this.justClosed = false), 400); } // native <dialog> hands focus back to the input; don't reopen
  onQuery(v: string): void { this.query = v; this.sheetList = searchAirports(v); }
  pickFirst(e: Event): void { e.preventDefault(); if (this.sheetList.length) this.pickFromSheet(this.sheetList[0]); }
  pickFromSheet(a: Airport): void { this.select(a, false); this.closeSheet(); this.picked.emit(a.code); }

  writeValue(v: string | null): void { this.value = v; this.text = v ?? ''; this.invalid = false; this.cdr.markForCheck(); }
  registerOnChange(fn: (v: string | null) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }

  onFocus(e: FocusEvent): void { if (this.mobile.isMobile) return; /* phones open on tap only: the native <dialog> hands focus back here on close and must not re-open it */ (e.target as HTMLInputElement).select(); this.list = searchAirports(''); this.active = 0; this.open = true; }
  onInput(v: string): void {
    this.text = v; this.invalid = false; this.list = searchAirports(v); this.active = 0; this.open = true;
    if (this.value) { this.value = null; this.onChange(null); }
  }
  onKey(e: KeyboardEvent): void {
    switch (e.key) {
      case 'ArrowDown': case 'ArrowUp': {
        e.preventDefault();
        if (!this.open) { this.open = true; this.list = searchAirports(this.value ? '' : this.text); return; }
        const n = this.list.length; if (!n) return;
        this.active = (this.active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
        setTimeout(() => document.getElementById(`${this.inputId}-o${this.active}`)?.scrollIntoView({ block: 'nearest' }));
        return;
      }
      case 'Enter':
        e.preventDefault();
        if (this.open && this.list.length && (!this.value || this.text.toUpperCase() !== this.value)) this.select(this.list[this.active], true);
        else if (this.value) this.picked.emit(this.value);
        return;
      case 'Tab':
        if (this.open && this.list.length && this.text.trim() && this.text.toUpperCase() !== this.value) this.select(this.list[this.active], false);
        return;
      case 'Escape': if (this.open) { e.stopPropagation(); this.open = false; } return;
    }
  }
  onBlur(): void {
    if (this.mobile.isMobile) { this.onTouched(); return; }
    this.open = false;
    const q = this.text.trim();
    if (!q) { if (this.value) { this.value = null; this.onChange(null); } this.invalid = this.required; }
    else if (!this.value) {
      const exact = AIRPORTS.find((a) => a.code === q.toUpperCase());
      const hits = exact ? [exact] : searchAirports(q);
      if (hits.length === 1) this.select(hits[0], false); else this.invalid = true;
    } else this.text = this.value;
    this.onTouched();
  }
  select(a: Airport, announce: boolean): void {
    this.value = a.code; this.text = a.code; this.invalid = false; this.open = false;
    this.onChange(a.code);
    if (announce) this.picked.emit(a.code);
  }
  clear(): void { this.text = ''; this.value = null; this.onChange(null); this.list = searchAirports(''); this.open = true; this.focus(); }
}
