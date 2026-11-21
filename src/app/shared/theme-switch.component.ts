import { Component, ElementRef, HostListener } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { IconComponent } from './icon.component';
import { PALETTES, ThemeService } from './theme.service';
import { TranslatePipe } from '../i18n/translate.pipe';

/** Theme button: opens a small popover with light/dark and a palette picker. */
@Component({
  selector: 'app-theme-switch',
  standalone: true,
  imports: [NgFor, NgIf, IconComponent, TranslatePipe],
  template: `
<div class="relative">
  <button type="button" id="theme-btn" (click)="open = !open" [attr.aria-label]="'header.theme' | t" aria-haspopup="dialog" [attr.aria-expanded]="open"
    class="w-10 h-10 grid place-items-center rounded-full border border-[var(--edge-strong)] bg-surface text-brand-ink hover:bg-brand-50 transition-colors">
    <app-icon [name]="theme.theme === 'dark' ? 'moon' : 'sun'" [size]="19" />
  </button>
  <div *ngIf="open" class="tsw-pop" role="dialog" [attr.aria-label]="'header.theme' | t">
    <div class="seg" role="group">
      <button type="button" [attr.aria-pressed]="theme.theme === 'light'" (click)="theme.setTheme('light')"><app-icon name="sun" [size]="15" /> {{ 'theme.light' | t }}</button>
      <button type="button" [attr.aria-pressed]="theme.theme === 'dark'" (click)="theme.setTheme('dark')"><app-icon name="moon" [size]="15" /> {{ 'theme.dark' | t }}</button>
    </div>
    <div class="tsw-title">{{ 'theme.palette' | t }}</div>
    <div class="tsw-grid">
      <button type="button" *ngFor="let p of palettes" class="tsw-tile" [attr.aria-pressed]="theme.palette === p.id" (click)="theme.setPalette(p.id)">
        <span class="tsw-sw" [style.background]="'linear-gradient(135deg,' + p.a + ',' + p.b + ')'"><app-icon *ngIf="theme.palette === p.id" name="check" [size]="16" /></span>
        <span>{{ p.label }}</span>
      </button>
    </div>
  </div>
</div>`,
  styles: [`
    .tsw-dot{width:18px;height:18px;border-radius:50%;box-shadow:0 0 0 2px var(--surface),0 0 0 3px var(--ink-200)}
    .tsw-pop{position:absolute;z-index:60;top:calc(100% + 8px);inset-inline-end:0;width:288px;padding:12px;border-radius:var(--r-lg);background:var(--surface);
      border:1px solid var(--ink-100);box-shadow:var(--shadow-2);animation:tsw-in .18s var(--ease)}
    @media (max-width:767px){.tsw-pop{position:fixed;top:64px;inset-inline:12px;width:auto}}
    @keyframes tsw-in{from{opacity:0;transform:translateY(-6px) scale(.97)}}
    .tsw-title{margin:12px 2px 8px;font-size:12px;font-weight:700;color:var(--ink-500)}
    .tsw-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
    .tsw-tile{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 0;border-radius:10px;border:0;background:transparent;color:var(--ink-700);font-size:11px;font-weight:600;cursor:pointer}
    .tsw-tile:hover{background:var(--surface-2)}
    .tsw-tile[aria-pressed="true"]{background:var(--brand-100);color:var(--brand-ink)}
    .tsw-sw{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;color:#fff;border:2px solid transparent;cursor:pointer;transition:transform .18s var(--ease-spring)}
    .tsw-sw:hover{transform:scale(1.12)}
        .seg{display:flex}
    .seg button{flex:1;display:inline-flex;align-items:center;gap:6px;justify-content:center;padding:6px 10px;border-radius:8px;border:0;background:transparent;color:var(--ink-500);font-weight:600;font-size:12.5px;cursor:pointer;transition:background .15s,color .15s}
    .seg button[aria-pressed="true"]{background:var(--surface);color:var(--brand-ink);box-shadow:var(--shadow-1)}
  `],
})
export class ThemeSwitchComponent {
  open = false; palettes = PALETTES;
  constructor(public theme: ThemeService, private el: ElementRef<HTMLElement>) {}
  get cur() { return PALETTES.find((p) => p.id === this.theme.palette)!; }
  @HostListener('document:click', ['$event']) away(e: Event): void { if (this.open && !this.el.nativeElement.contains(e.target as Node)) this.open = false; }
  @HostListener('document:keydown.escape') esc(): void { this.open = false; }
}
