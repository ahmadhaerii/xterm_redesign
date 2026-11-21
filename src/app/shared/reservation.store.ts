import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface PassengerItem { last: string; first: string; title: string; ageType: 'Adult' | 'Child' | 'Infant'; }
/** One added SSR. `segment` / `passenger` = 'ALL' or the index (as string). `data` holds the type-specific fields (see ssr-types.ts). */
export interface SsrEntry { id: number; code: string; resStatus: string; segment: string; passenger: string; data: Record<string, string>; }
export interface SegmentItem { departure: string; arrival: string; route: string; flightClass: string; flightNumber: string; resStatus?: string; }

export interface ReservationState {
  passengerCount: number;
  /** adults / children / infants chosen on the Segment page (preselects the age type on each passenger card) */
  paxMix?: { adult: number; child: number; infant: number };
  passengers: PassengerItem[];
  segments: SegmentItem[];
  timeLimit?: string;
  ssrs?: SsrEntry[];
  pnr?: string;
  contact?: { phone: string; email: string; name: string };
}

/** Single source of truth for the in-progress PNR; the right-hand PNR panel and every step page read from it. */
@Injectable({ providedIn: 'root' })
export class ReservationStore {
  private readonly _state = new BehaviorSubject<ReservationState>({ passengerCount: 0, passengers: [], segments: [] });
  readonly state$ = this._state.asObservable();
  get value(): ReservationState { return this._state.value; }
  patch(p: Partial<ReservationState>): void { this._state.next({ ...this._state.value, ...p }); }
  reset(): void { this._state.next({ passengerCount: 0, passengers: [], segments: [] }); }
}
