import { Injectable } from '@angular/core';
import * as C from '../../shared/calendar';

export type FlightState = 'open' | 'closed' | 'cancelled';
export interface CtlFlight {
  id: string; airline: string; number: string; origin: string; destination: string;
  date: string; depTime: string; arrTime: string; aircraft: string; maker: string; state: FlightState;
  cfg: string; mode: string; register: string; meal: string; depPlace: string; arrPlace: string; classes: string[];
}
export interface CtlQuery { mode: 'all' | 'flight' | 'route'; from: string; to: string; days: number[]; flightNo: string; origin: string | null; destination: string | null; }

export interface FlightRef { airline?: string; flightNo: string; date: string; origin?: string | null; destination?: string | null; }
export interface RoClass { cls: string; opn: number; max: number; cap: number; book: number; blk: number; sa: number; grp: number; wl: number; stat: 'A' | 'C'; par: string; pos: number; }
export interface RoResult {
  airline: string; number: string; depDate: string; depTime: string; arrDate: string; arrTime: string; route: string; days: string; aircraft: string; classes: string;
  office: string; capacity: number; cfg: string; state: FlightState; rows: RoClass[]; request: number; mode: string;
  dcs: { type: string; lines: { k: string; v: string }[]; address: string };
}
export interface MlRow { no: number; name: string; pnr: string; status: string; age: 'adult' | 'child' | 'infant'; office: string; date: string; time: string; cpn: string; }
export interface MlResult { total: number; adult: number; child: number; infant: number; rows: MlRow[]; }
export interface RhEntry { date: string; time: string; user: string; office: string; action: string; detail: string; }

/** STUB — replace search() and run() with your API calls. */
@Injectable({ providedIn: 'root' })
export class ControlService {
  async search(q: CtlQuery): Promise<CtlFlight[]> {
    await new Promise((r) => setTimeout(r, 400));
    const base = [
      ['3550', 'THR', 'SYZ', '04:00', '05:30', '320', 'closed'], ['2005', 'PGU', 'RAS', '09:00', '10:30', '310', 'closed'],
      ['2004', 'PGU', 'THR', '11:00', '12:30', '310', 'open'], ['1002', 'THR', 'TBZ', '12:00', '13:00', '320', 'open'],
      ['5613', 'THR', 'MHD', '14:00', '14:20', '320', 'cancelled'],
    ] as const;
    const out: CtlFlight[] = [];
    let d = C.fromISO(q.from), end = C.fromISO(q.to);
    if (!d || !end) return out;
    for (let n = 0; n < 62 && C.toISO(d) <= C.toISO(end); n++, d = C.addDays(d, 1)) {
      const iso = C.toISO(d);
      const dow = new Date(iso + 'T00:00:00Z').getUTCDay();
      if (!q.days.includes(dow)) continue;
      base.forEach(([number, origin, destination, depTime, arrTime, aircraft, state], i) => {
        if (q.mode === 'flight' && q.flightNo && number !== q.flightNo.trim()) return;
        if (q.mode === 'route' && ((q.origin && origin !== q.origin) || (q.destination && destination !== q.destination))) return;
        out.push({ id: `YY${number}-${iso}`, airline: 'YY', number, origin, destination, date: iso, depTime, arrTime, aircraft, maker: 'Airbus', state,
          cfg: '14', mode: 'NESTING-2', register: 'EP-FFF', meal: 'NO SERVICE', depPlace: '1', arrPlace: '1', classes: ['YA', 'NC', 'MC', 'HC', 'BC', 'GAC', 'GHC', 'GWC'] });
        void i;
      });
    }
    return out;
  }
  async run(command: string, flights: CtlFlight[]): Promise<{ ok: boolean }> {
    await new Promise((r) => setTimeout(r, 350));
    void command; void flights;
    return { ok: true };
  }

  async ro(q: FlightRef): Promise<RoResult> {
    await new Promise((r) => setTimeout(r, 450));
    const row = (cls: string, opn: number, stat: 'A' | 'C', par: string): RoClass => ({ cls, opn, max: opn, cap: opn, book: 0, blk: 0, sa: 0, grp: 0, wl: 0, stat, par, pos: 1 });
    const rows = [row('Y', 50, 'A', 'D'), row('N', 0, 'C', 'H'), row('M', 0, 'C', 'N'), row('L', 0, 'C', 'M'), row('H', 0, 'C', 'B'), row('D', 10, 'A', ''), row('B', 0, 'C', 'Y'), row('G', 0, 'C', ''), row('GC', 0, 'C', '')];
    rows[0].book = 12; rows[0].sa = 38; rows[5].book = 2; rows[5].sa = 8;
    return { airline: q.airline || 'YY', number: q.flightNo, depDate: q.date, depTime: '19:00', arrDate: q.date, arrTime: '20:00', route: 'UGT-TTQ', days: '0', aircraft: '310',
      classes: 'YNMLHDBG{GC}', office: 'NSTHR007', capacity: 200, cfg: '1', state: 'open', rows, request: 0, mode: 'NORMAL',
      dcs: { type: '', lines: [{ k: 'STB', v: 'THR 23NOV/1900 LOCAL 23NOV/1900 (0 MINS)' }, { k: 'PNL', v: '' }, { k: 'ADL1', v: '' }, { k: 'ADL2', v: '' }, { k: 'PVA', v: '' }], address: '' } };
  }
  async ml(q: FlightRef & { title: string }): Promise<MlResult> {
    await new Promise((r) => setTimeout(r, 450));
    void q;
    return { total: 1, adult: 1, child: 0, infant: 0, rows: [{ no: 1, name: 'TEST/TESTMR', pnr: 'NBBWW', status: 'HK 1', age: 'adult', office: 'NSTHR007', date: '2026-11-23', time: '10:33', cpn: 'E' }] };
  }
  async rh(q: FlightRef & { action: string }): Promise<RhEntry[]> {
    await new Promise((r) => setTimeout(r, 450));
    void q;
    return [
      { date: '2026-11-23', time: '10:41', user: 'agent01', office: 'NSTHR007', action: 'Change max', detail: 'Y 50 → 60' },
      { date: '2026-11-23', time: '09:15', user: 'agent01', office: 'NSTHR007', action: 'Open RBD', detail: 'Y,M' },
      { date: '2026-11-22', time: '16:02', user: 'system', office: 'HQ', action: 'Open flight', detail: '' },
    ];
  }
}
