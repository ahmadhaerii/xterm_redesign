import { Injectable } from '@angular/core';
import * as C from '../../shared/calendar';

export type ClassStatus = 'available' | 'closed';
export interface FlightClass { code: string; status: ClassStatus; price: number; }
export interface Flight {
  airline: string; number: string; origin: string; destination: string;
  date: string; depTime: string; arrTime: string; aircraft: string; meal: string; open: boolean; classes: FlightClass[];
}

export const RES_STATUSES = ['HK', 'NN', 'KK'];
export const MAX_PAX = 9;

/** minutes between "HH:mm" times, rolling over midnight */
export function durationMin(dep: string, arr: string): number {
  const m = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  return (m(arr) - m(dep) + 1440) % 1440;
}
/** Arrival date ("YYYY-MM-DD") — next day when the flight lands after midnight */
export function arrivalDate(f: Flight): string {
  const g = C.fromISO(f.date)!;
  return C.toISO(f.arrTime < f.depTime ? C.addDays(g, 1) : g);
}

/** STUB — replace search() with your flight-availability API call. Mock data mirrors the current system's screens. */
@Injectable({ providedIn: 'root' })
export class FlightService {
  async search(origin: string, destination: string, date: string): Promise<Flight[]> {
    await new Promise((r) => setTimeout(r, 450));
    const cls = (code: string, status: ClassStatus, price: number): FlightClass => ({ code, status, price });
    const base = { origin, destination, date, aircraft: '310-Airbus', meal: 'NO SERVICE', open: true };
    return [
      { ...base, airline: 'YY', number: '1001', depTime: '20:00', arrTime: '21:00',
        classes: [cls('Y', 'available', 11270000), cls('N', 'closed', 166670000), cls('M', 'closed', 55670000), cls('L', 'closed', 0), cls('H', 'closed', 111170000), cls('D', 'closed', 11270000)] },
      { ...base, airline: 'YY', number: '1002', depTime: '23:30', arrTime: '00:35',
        classes: [cls('Y', 'available', 12500000), cls('M', 'available', 14800000), cls('N', 'closed', 0)] },
    ];
  }
}
