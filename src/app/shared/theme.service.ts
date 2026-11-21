import { Injectable } from '@angular/core';

export type Theme = 'light' | 'dark';
export type Palette = 'sky' | 'sunset' | 'emerald' | 'grape' | 'ocean' | 'sand' | 'graphite';
export const PALETTES: { id: Palette; label: string; a: string; b: string }[] = [
  { id: 'sky', label: 'Sky', a: '#2f5bff', b: '#7c5cff' },
  { id: 'sunset', label: 'Sunset', a: '#e83e78', b: '#ff8a1f' },
  { id: 'emerald', label: 'Emerald', a: '#10a878', b: '#0ea5c6' },
  { id: 'grape', label: 'Grape', a: '#9333ea', b: '#ec4899' },
  { id: 'ocean', label: 'Ocean', a: '#0aa3c9', b: '#3b6df0' },
  { id: 'sand', label: 'Sand', a: '#c98a1a', b: '#e0562b' },
  { id: 'graphite', label: 'Graphite', a: '#3d4a5c', b: '#5f7a99' },
];
const KEY = 'nira.theme', PKEY = 'nira.palette';

/** Per-user look: mode (light/dark; first visit follows the OS) + colour palette. Both stored locally and set on <html>. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  theme: Theme = 'light';
  palette: Palette = 'sky';
  constructor() {
    let saved: string | null = null, p: string | null = null;
    try { saved = localStorage.getItem(KEY); p = localStorage.getItem(PKEY); } catch { /* blocked */ }
    const system: Theme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    this.apply(saved === 'dark' || saved === 'light' ? saved : system, false);
    this.setPalette(PALETTES.some((x) => x.id === p) ? (p as Palette) : 'sky', false);
  }
  toggle(): void { this.apply(this.theme === 'dark' ? 'light' : 'dark', true); }
  setTheme(t: Theme): void { this.apply(t, true); }
  setPalette(p: Palette, persist = true): void {
    this.palette = p;
    if (p === 'sky') delete document.documentElement.dataset['palette']; else document.documentElement.dataset['palette'] = p;
    if (persist) { try { localStorage.setItem(PKEY, p); } catch { /* ignore */ } }
  }
  private apply(t: Theme, persist: boolean): void {
    this.theme = t;
    document.documentElement.dataset['theme'] = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0a0f24' : '#f4f6ff');
    if (persist) { try { localStorage.setItem(KEY, t); } catch { /* ignore */ } }
  }
}
