export interface Airport { code: string; en: string; fa: string; }

/** STUB list — replace with your airport API/data (same shape). TTQ/UGT are the test codes from the current system. */
export const AIRPORTS: Airport[] = [
  { code: 'ABD', en: 'Abadan', fa: 'آبادان' }, { code: 'ACP', en: 'Maragheh', fa: 'مراغه' }, { code: 'ACZ', en: 'Zabol', fa: 'زابل' },
  { code: 'ADU', en: 'Ardebil', fa: 'اردبیل' }, { code: 'AWZ', en: 'Ahvaz', fa: 'اهواز' }, { code: 'BND', en: 'Bandar Abbas', fa: 'بندرعباس' },
  { code: 'IFN', en: 'Isfahan', fa: 'اصفهان' }, { code: 'IKA', en: 'Tehran Imam Khomeini', fa: 'تهران امام خمینی' },
  { code: 'KER', en: 'Kerman', fa: 'کرمان' }, { code: 'KIH', en: 'Kish Island', fa: 'کیش' }, { code: 'MHD', en: 'Mashhad', fa: 'مشهد' },
  { code: 'RAS', en: 'Rasht', fa: 'رشت' }, { code: 'SYZ', en: 'Shiraz', fa: 'شیراز' }, { code: 'TBZ', en: 'Tabriz', fa: 'تبریز' },
  { code: 'THR', en: 'Tehran Mehrabad', fa: 'تهران مهرآباد' }, { code: 'TTQ', en: 'Ttq (Test)', fa: 'تی‌تی‌کیو (تست)' },
  { code: 'UGT', en: 'Ugt (Test)', fa: 'یو‌جی‌تی (تست)' }, { code: 'ZAH', en: 'Zahedan', fa: 'زاهدان' },
];

const norm = (s: string) => s.toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').trim();

/** Code-prefix matches first, then name matches (English or Persian). */
export function searchAirports(q: string, limit = 50): Airport[] {
  const n = norm(q);
  if (!n) return AIRPORTS.slice(0, limit);
  const starts = AIRPORTS.filter((a) => a.code.toLowerCase().startsWith(n));
  const rest = AIRPORTS.filter((a) => !starts.includes(a) && (norm(a.en).includes(n) || norm(a.fa).includes(n)));
  return [...starts, ...rest].slice(0, limit);
}
