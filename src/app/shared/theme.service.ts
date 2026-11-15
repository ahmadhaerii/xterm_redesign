import { Injectable } from '@angular/core';

export type Theme = 'light' | 'dark';
const KEY = 'nira.theme';

/** Light/dark. First visit follows the OS; the toggle then stores an explicit choice on <html data-theme>. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  theme: Theme = 'light';
  constructor() {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* blocked */ }
    const system: Theme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    this.apply(saved === 'dark' || saved === 'light' ? saved : system, false);
  }
  toggle(): void { this.apply(this.theme === 'dark' ? 'light' : 'dark', true); }
  private apply(t: Theme, persist: boolean): void {
    this.theme = t;
    document.documentElement.dataset['theme'] = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#08112a' : '#0b3d91');
    if (persist) { try { localStorage.setItem(KEY, t); } catch { /* ignore */ } }
  }
}
