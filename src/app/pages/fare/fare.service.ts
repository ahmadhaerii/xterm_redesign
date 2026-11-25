import { Injectable } from '@angular/core';

export interface FarePax { ad: number; ch: number; inf: number; }
export interface FsdRow { no: number; basis: string; oneWay: FarePax; roundTrip: FarePax; rbd: string; }
export interface FshQuery { origin: string; destination: string; date: string; cls: string; weight: string; salesDate: string; office: string; currency: string; aircraft: string; exception: string; }
export interface FshResult { limited: string; rows: { weight: string; rounded: number; fare: number; vat: number }[]; }
export interface FscResult { bsr: string; rate: string; fn: string; }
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

  /** FSD — fares by basis, one-way and round-trip, per passenger type (STUB). */
  async fsd(q: { origin: string; destination: string; date: string }): Promise<FsdRow[]> {
    await new Promise((r) => setTimeout(r, 350));
    const seed = (q.origin + q.destination).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const unit = 1_000_000 + (seed % 5) * 250_000;
    return [['Y', 10], ['N', 6], ['M', 5], ['K', 4], ['B', 3], ['L', 2]].map(([basis, k], i) => {
      const ad = unit * (k as number); return { no: i + 1, basis: basis as string, rbd: basis as string,
        oneWay: { ad, ch: ad / 2, inf: ad / 10 }, roundTrip: { ad: ad * 2, ch: ad, inf: ad / 5 } };
    });
  }

  /** FSH — fare history for a weight/sales-date combination (STUB). */
  async fsh(q: FshQuery): Promise<FshResult> {
    await new Promise((r) => setTimeout(r, 350));
    const w = Math.max(1, parseInt(q.weight, 10) || 1);
    return { limited: `365 Days 3 Hours UNTIL 0 Days 2 Hours FROM DEPARTURE ${q.cls || 'Y'}`, rows: [{ weight: `${w}KG`, rounded: 10000 * w, fare: 10000 * w, vat: 1000 * w }] };
  }

  /** FSC — currency conversion (STUB, fixed demo rate). */
  async fsc(amount: number, from: string, to: string): Promise<FscResult> {
    await new Promise((r) => setTimeout(r, 250));
    const rate = from === 'IRR' && to === 'USD' ? 1 / 2_700_000 : 1;
    const v = amount * rate, up = Math.ceil(v * 10) / 10;
    return { bsr: `1 ${from} = ${(rate).toFixed(2)} ${to}`, rate: `${amount} ${from} = ${Math.trunc(v * 10) / 10 || 0}${(Math.trunc(v * 10) / 10) % 1 ? '' : '.0'} ${to} TRUNCATED`, fn: `${up.toFixed(2)} ${to} ROUNDED UP TO NEXT 0.10 FARES` };
  }
}
