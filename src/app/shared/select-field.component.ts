import { ChangeDetectorRef, Component, EventEmitter, forwardRef, Input, Output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from './icon.component';
import { SheetComponent } from './sheet.component';
import { MobileService } from './mobile.service';
import { TranslatePipe } from '../i18n/translate.pipe';

export interface SelectOption { value: string; label: string; sub?: string; }

/**
 * Dropdown that adapts: native <select> on desktop, bottom sheet on phones.
 * Works with forms (formControlName / ngModel) or standalone: [value] + (valueChange).
 * `searchable` adds a filter box in the sheet (long lists: countries, airlines…). `variant="pill"` = compact version for dense cards.
 */
@Component({
  selector: 'app-select',
  standalone: true,
  imports: [NgIf, NgFor, IconComponent, SheetComponent, TranslatePipe],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectFieldComponent), multi: true }],
  template: `
<ng-container *ngIf="!mobile.isMobile; else mob">
  <select class="sel" [class.sel--pill]="variant === 'pill'" [id]="inputId" [disabled]="disabled" [attr.aria-label]="title" dir="ltr"
          (change)="choose($any($event.target).value)" (blur)="onTouched()">
    <option *ngFor="let o of options" [value]="o.value" [selected]="o.value === current">{{ o.label }}</option>
  </select>
</ng-container>

<ng-template #mob>
  <button type="button" class="sel" [class.sel--pill]="variant === 'pill'" [id]="inputId" [disabled]="disabled" aria-haspopup="listbox" [attr.aria-label]="title" (click)="openSheet()">
    <span class="flex-1 truncate text-start">{{ currentLabel }}</span><app-icon name="chevron-down" [size]="14" />
  </button>
  <app-sheet [open]="sheet" [title]="title" [tall]="searchable" (closed)="sheet = false">
    <ng-container *ngIf="sheet">
      <label *ngIf="searchable" class="input mb-2"><app-icon name="search" /><span class="sr-only">{{ title }}</span>
        <input type="search" [value]="q" (input)="q = $any($event.target).value" autocomplete="off" spellcheck="false" /></label>
      <ul role="listbox" class="flex flex-col gap-1" [attr.aria-label]="title">
        <li *ngFor="let o of filtered" role="presentation">
          <button type="button" class="opt" role="option" [attr.aria-selected]="o.value === current" (click)="pickFromSheet(o)">
            <span class="flex-1 min-w-0 truncate">{{ o.label }} <small *ngIf="o.sub" class="text-ink-500 font-normal">{{ o.sub }}</small></span>
            <app-icon *ngIf="o.value === current" name="check" [size]="18" />
          </button>
        </li>
      </ul>
    </ng-container>
  </app-sheet>
</ng-template>`,
})
export class SelectFieldComponent implements ControlValueAccessor {
  @Input() options: SelectOption[] = [];
  @Input() title = '';
  @Input() variant: 'field' | 'pill' = 'field';
  @Input() searchable = false;
  @Input() inputId = 'sel-' + Math.random().toString(36).slice(2, 8);
  @Input() set value(v: string | null) { this.current = v ?? ''; }
  @Output() valueChange = new EventEmitter<string>();

  current = ''; disabled = false; sheet = false; q = '';
  private onChange: (v: string) => void = () => {};
  onTouched: () => void = () => {};

  constructor(public mobile: MobileService, private cdr: ChangeDetectorRef) {}

  get currentLabel(): string { return this.options.find((o) => o.value === this.current)?.label ?? ''; }
  get filtered(): SelectOption[] {
    const n = this.q.trim().toLowerCase();
    return n ? this.options.filter((o) => (o.label + ' ' + (o.sub ?? '')).toLowerCase().includes(n)) : this.options;
  }

  writeValue(v: string | null): void { this.current = v ?? ''; this.cdr.markForCheck(); }
  registerOnChange(fn: (v: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(d: boolean): void { this.disabled = d; this.cdr.markForCheck(); }

  choose(v: string): void { this.current = v; this.onChange(v); this.valueChange.emit(v); }
  openSheet(): void { this.q = ''; this.sheet = true; }
  pickFromSheet(o: SelectOption): void { this.choose(o.value); this.sheet = false; this.onTouched(); }
}
