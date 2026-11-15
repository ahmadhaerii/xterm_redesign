import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, ViewChild } from '@angular/core';
import { IconComponent } from './icon.component';
import { TranslatePipe } from '../i18n/translate.pipe';

/**
 * Bottom sheet (phones). Built on the native <dialog>: focus trap, Esc, inert background and top-layer come for free.
 *   <app-sheet [open]="x" [title]="'…'" (closed)="x = false"> …content… </app-sheet>
 * Render the content only while open (`*ngIf="x"` inside) — projected content is otherwise created even when closed.
 * `tall` = fixed 85% height (use for searchable lists so the layout does not jump while filtering).
 */
@Component({
  selector: 'app-sheet',
  standalone: true,
  imports: [IconComponent, TranslatePipe],
  template: `
<dialog #d class="sheet" [class.sheet--tall]="tall" [attr.aria-label]="title" (close)="onNativeClose()" (click)="onBackdrop($event)">
  <div class="sheet__handle" aria-hidden="true"></div>
  <header class="sheet__head">
    <h2 class="text-base font-extrabold truncate">{{ title }}</h2>
    <button type="button" class="w-9 h-9 grid place-items-center rounded-full hover:bg-brand-50 shrink-0" (click)="requestClose()" [attr.aria-label]="'date.close' | t"><app-icon name="x" /></button>
  </header>
  <div class="sheet__body"><ng-content /></div>
</dialog>`,
})
export class SheetComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input() open = false;
  @Input() title = '';
  @Input() tall = false;
  @Output() closed = new EventEmitter<void>();
  @ViewChild('d', { static: true }) dlg!: ElementRef<HTMLDialogElement>;
  private locked = false;

  ngOnChanges(): void { this.sync(); }
  ngAfterViewInit(): void { this.sync(); }
  ngOnDestroy(): void { this.unlock(); }

  /** showModal()/close() move focus synchronously (blur/focus events). Doing that inside change detection makes forms
   *  mark controls touched mid-check (NG0100), so apply the state in a microtask instead. */
  private sync(): void { queueMicrotask(() => this.apply()); }
  private apply(): void {
    const d = this.dlg?.nativeElement; if (!d) return;
    if (this.open && !d.open) { d.showModal(); this.locked = true; document.documentElement.classList.add('sheet-lock'); }
    else if (!this.open && d.open) d.close();
  }
  private unlock(): void { if (this.locked) { this.locked = false; document.documentElement.classList.remove('sheet-lock'); } }

  requestClose(): void { this.dlg.nativeElement.close(); }
  /** fires for Esc, the X button, backdrop tap AND programmatic close; only user-initiated ones (open still true) are reported */
  onNativeClose(): void { this.unlock(); if (this.open) this.closed.emit(); }
  /** tap on the dimmed backdrop (the dialog element itself). Must return void — see Angular preventDefault gotcha. */
  onBackdrop(e: MouseEvent): void { if (e.target === this.dlg.nativeElement) this.requestClose(); }
}
