import { Component } from '@angular/core';
import { IconComponent } from './icon.component';
import { ThemeService } from './theme.service';
import { TranslatePipe } from '../i18n/translate.pipe';

@Component({
  selector: 'app-theme-switch',
  standalone: true,
  imports: [IconComponent, TranslatePipe],
  template: `<button type="button" (click)="theme.toggle()" [attr.aria-label]="'header.theme' | t" [attr.aria-pressed]="theme.theme === 'dark'"
      class="w-9 h-9 grid place-items-center rounded-full border border-ink-200 bg-surface text-brand-ink hover:bg-brand-50 transition-colors">
      <app-icon [name]="theme.theme === 'dark' ? 'sun' : 'moon'" [size]="18" /></button>`,
})
export class ThemeSwitchComponent { constructor(public theme: ThemeService) {} }
