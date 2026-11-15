import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { EN, I18nKey } from './en';
import { FA } from './fa';

export type Lang = 'en' | 'fa';
const DICT: Record<Lang, Record<I18nKey, string>> = { en: EN, fa: FA };
const STORE_KEY = 'nira.lang';

/** Language state. Default = English. Sets <html lang dir> so Tailwind logical/rtl: utilities flip the layout. */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly _lang = new BehaviorSubject<Lang>('en');
  readonly lang$ = this._lang.asObservable();

  constructor() {
    let saved: string | null = null;
    try { saved = localStorage.getItem(STORE_KEY); } catch { /* storage blocked */ }
    this.set(saved === 'fa' ? 'fa' : 'en');
  }

  get lang(): Lang { return this._lang.value; }
  get dir(): 'ltr' | 'rtl' { return this.lang === 'fa' ? 'rtl' : 'ltr'; }

  set(lang: Lang): void {
    this._lang.next(lang);
    const el = document.documentElement;
    el.lang = lang; el.dir = this.dir;
    try { localStorage.setItem(STORE_KEY, lang); } catch { /* ignore */ }
  }
  toggle(): void { this.set(this.lang === 'en' ? 'fa' : 'en'); }

  t(key: I18nKey, params?: Record<string, string | number>): string {
    let s = DICT[this.lang][key] ?? EN[key] ?? key;
    if (params) for (const k of Object.keys(params)) s = s.replace(`{${k}}`, String(params[k]));
    return s;
  }
}
