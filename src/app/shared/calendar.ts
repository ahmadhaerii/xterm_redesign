/**
 * Calendar maths for Gregorian <-> Jalali (Persian). Values are stored/sent as Gregorian ISO "YYYY-MM-DD".
 * Uses the browser's built-in Persian calendar (Intl) so leap years are always right; all dates are handled in UTC.
 */
export interface YMD { y: number; m: number; d: number; }
export type CalMode = 'gregorian' | 'jalali';

const J_FMT = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const DAY = 86400000;

export const pad = (n: number, l = 2) => String(n).padStart(l, '0');
export const toISO = (g: YMD) => `${pad(g.y, 4)}-${pad(g.m)}-${pad(g.d)}`;
export function fromISO(iso: string): YMD | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return null;
  const g = { y: +m[1], m: +m[2], d: +m[3] };
  const t = utc(g.y, g.m, g.d);
  return t.getUTCFullYear() === g.y && t.getUTCMonth() + 1 === g.m && t.getUTCDate() === g.d ? g : null;
}
export function fromDate(t: Date): YMD { return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; }
export function today(): YMD { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }; } // local "today"
export const addDays = (g: YMD, n: number): YMD => fromDate(new Date(utc(g.y, g.m, g.d).getTime() + n * DAY));
export const cmp = (a: YMD, b: YMD) => (a.y - b.y) || (a.m - b.m) || (a.d - b.d);
export const weekday = (g: YMD) => utc(g.y, g.m, g.d).getUTCDay(); // 0 = Sunday

export function gToJ(g: YMD): YMD {
  const p = J_FMT.formatToParts(utc(g.y, g.m, g.d));
  const get = (t: string) => +(p.find((x) => x.type === t)?.value ?? 0);
  return { y: get('year'), m: get('month'), d: get('day') };
}
const ord = (j: YMD) => j.y * 372 + (j.m - 1) * 31 + j.d; // monotonic ordering key, not a real day count

/** Jalali -> Gregorian. Returns null for a date that does not exist (e.g. 30 Esfand in a non-leap year). */
export function jToG(j: YMD): YMD | null {
  let t = utc(j.y + 621, 3, 21 + (j.m <= 6 ? (j.m - 1) * 31 : 186 + (j.m - 7) * 30) + j.d - 1); // good first guess (Nowruz ≈ 21 Mar)
  for (let i = 0; i < 12; i++) {
    const c = gToJ(fromDate(t));
    if (c.y === j.y && c.m === j.m && c.d === j.d) return fromDate(t);
    t = new Date(t.getTime() + (ord(c) < ord(j) ? DAY : -DAY));
  }
  return null;
}
export function jMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return jToG({ y: jy, m: 12, d: 30 }) ? 30 : 29;
}
export function gMonthLength(y: number, m: number): number { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

/** Year/month/day of a Gregorian date, expressed in the chosen calendar. */
export const view = (g: YMD, mode: CalMode): YMD => (mode === 'jalali' ? gToJ(g) : g);
/** Convert a date in the chosen calendar back to Gregorian. */
export const toGregorian = (v: YMD, mode: CalMode): YMD | null => (mode === 'jalali' ? jToG(v) : (fromISO(toISO(v)) ? v : null));

/** Show a date in the chosen calendar: Gregorian 2026-11-08, Jalali 1405/08/17. */
export function format(g: YMD, mode: CalMode): string {
  const v = view(g, mode);
  return mode === 'jalali' ? `${pad(v.y, 4)}/${pad(v.m)}/${pad(v.d)}` : `${pad(v.y, 4)}-${pad(v.m)}-${pad(v.d)}`;
}
const DIGITS: Record<string, string> = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' };
/** Parse what an agent types: "20261108", "2026-11-08", "1405/8/17", Persian digits… -> Gregorian, or null. */
export function parse(text: string, mode: CalMode): YMD | null {
  const t = text.replace(/[۰-۹٠-٩]/g, (c) => DIGITS[c]).trim();
  let y: number, m: number, d: number;
  const sep = /^(\d{4})\D+(\d{1,2})\D+(\d{1,2})$/.exec(t);
  const flat = /^(\d{4})(\d{2})(\d{2})$/.exec(t);
  const r = sep ?? flat;
  if (!r) return null;
  [y, m, d] = [+r[1], +r[2], +r[3]];
  return toGregorian({ y, m, d }, mode);
}

export function monthName(y: number, m: number, mode: CalMode, lang: 'en' | 'fa'): string {
  const g = mode === 'jalali' ? jToG({ y, m, d: 15 }) : { y, m, d: 15 };
  const cal = mode === 'jalali' ? 'persian' : 'gregory';
  return new Intl.DateTimeFormat(`${lang === 'fa' ? 'fa-IR' : 'en-US'}-u-ca-${cal}-nu-latn`, { timeZone: 'UTC', month: 'long' }).format(utc(g!.y, g!.m, g!.d));
}
export function weekdayName(dow: number, lang: 'en' | 'fa', style: 'long' | 'short' | 'narrow' = 'long'): string {
  return new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-US', { timeZone: 'UTC', weekday: style }).format(utc(2023, 1, 1 + dow)); // 2023-01-01 is a Sunday
}
