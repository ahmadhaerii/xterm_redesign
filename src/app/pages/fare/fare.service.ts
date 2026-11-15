import { Injectable } from '@angular/core';

export type FareCmd = 'FSP' | 'FSD' | 'FSH' | 'FSC';
export interface FareQuery { cmd: FareCmd; origin: string; destination: string; date: string; returnDate?: string; airline?: string; cls?: string; }
export interface Fare { cls: string; basis: string; price: number; baggage: string; refundable: 'yes' | 'no' | 'partial'; airline: string; date: string; }

/** STUB — replace `search()` with your fare API (same Fare shape). Deterministic fake prices so the UI can be reviewed. */
@Injectable({ providedIn: 'root' })
export class FareService {
  async search(q: FareQuery): Promise<Fare[]> {
    await new Promise((r) => setTimeout(r, 350));
    const seed = (q.origin + q.destination).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const base = 2_000_000 + (seed % 7) * 150_000;
    const rows: Fare[] = [
      { cls: 'Y', basis: 'YOW', price: base * 1.6, baggage: '30 KG', refundable: 'partial', airline: q.airline || 'W5', date: q.date },
      { cls: 'W', basis: 'WOW', price: base * 1.35, baggage: '30 KG', refundable: 'partial', airline: q.airline || 'W5', date: q.date },
      { cls: 'M', basis: 'MOW', price: base * 1.15, baggage: '25 KG', refundable: 'no', airline: q.airline || 'W5', date: q.date },
      { cls: 'B', basis: 'BOW', price: base, baggage: '20 KG', refundable: 'no', airline: q.airline || 'W5', date: q.date },
    ];
    let out = rows.map((r) => ({ ...r, price: Math.round(r.price / 1000) * 1000 }));
    const want = q.cls?.toUpperCase(); if (want) out = out.filter((r) => r.cls === want);
    if (q.cmd === 'FSD' || q.cmd === 'FSH') {   // one row per day around the date
      const d0 = new Date(q.date + 'T00:00:00');
      const best = out[out.length - 1];
      if (!best) return [];
      out = [-3, -2, -1, 0, 1, 2, 3].map((k, i) => {
        const d = new Date(d0); d.setDate(d.getDate() + (q.cmd === 'FSH' ? -i : k));
        return { ...best, date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, price: best.price + ((i * 37) % 5) * 90_000 };
      });
    }
    return q.cmd === 'FSC' || q.cmd === 'FSP' ? out.sort((a, b) => a.price - b.price) : out;
  }
}
