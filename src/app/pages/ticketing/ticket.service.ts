import { Injectable } from '@angular/core';

export interface Coupon { cpn: number; route: string; flt: string; date: string; time: string; cls: string; basis: string; status: string; pax: string; }
export interface Ticket { etr: string; nrs: number; number: string; name: string; coupons: Coupon[]; }

/** STUB — replace `retrieve()` with the real ETR call (same Ticket shape). Any 13-digit number returns a demo ticket. */
@Injectable({ providedIn: 'root' })
export class TicketService {
  async retrieve(number: string): Promise<Ticket | null> {
    await new Promise((r) => setTimeout(r, 400));
    if (!/^\d{13}$/.test(number)) return null;
    return {
      etr: 'PG TKT 1 of 1 ** YY DATABASE ** NSTHR007/NSTHR007/YY/NBBVS', nrs: 0, number, name: 'TEST/TESTMR',
      coupons: [{ cpn: 1, route: 'UGT - TTQ', flt: 'YY 1000', date: '22NOV26', time: '19:00', cls: 'D', basis: 'D', status: 'OPEN FOR USE', pax: 'Adult' }],
    };
  }
}
