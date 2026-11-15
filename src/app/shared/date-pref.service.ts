import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { I18nService } from '../i18n/i18n.service';
import { CalMode } from './calendar';

const KEY = 'nira.calmode';

/** Which calendar the date fields show. Follows the language (fa → Jalali) until the agent picks one explicitly. */
@Injectable({ providedIn: 'root' })
export class DatePrefService {
  private explicit = false;
  private readonly _mode = new BehaviorSubject<CalMode>('gregorian');
  readonly mode$ = this._mode.asObservable();
  get mode(): CalMode { return this._mode.value; }

  constructor(i18n: I18nService) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* blocked */ }
    if (saved === 'jalali' || saved === 'gregorian') { this.explicit = true; this._mode.next(saved); }
    else this._mode.next(i18n.lang === 'fa' ? 'jalali' : 'gregorian');
    i18n.lang$.subscribe((l) => { if (!this.explicit) this._mode.next(l === 'fa' ? 'jalali' : 'gregorian'); });
  }
  set(mode: CalMode): void {
    this.explicit = true; this._mode.next(mode);
    try { localStorage.setItem(KEY, mode); } catch { /* ignore */ }
  }
}
