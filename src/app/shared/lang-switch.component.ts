import { Component } from '@angular/core';
import { I18nService } from '../i18n/i18n.service';
import { TranslatePipe } from '../i18n/translate.pipe';

/** Compact EN / فا toggle. Shows the language you will switch TO. */
@Component({
  selector: 'app-lang-switch',
  standalone: true,
  imports: [TranslatePipe],
  template: `<button type="button" (click)="i18n.toggle()" [attr.aria-label]="'header.language' | t"
      class="h-9 min-w-[40px] px-3 rounded-full border border-ink-200 bg-surface text-sm font-bold text-brand-ink hover:bg-brand-50 transition-colors">
      {{ i18n.lang === 'en' ? 'فا' : 'EN' }}</button>`,
})
export class LangSwitchComponent { constructor(public i18n: I18nService) {} }
