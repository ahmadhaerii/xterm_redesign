import { Injectable, NgZone } from '@angular/core';

/** True below Tailwind's `lg` breakpoint (1024px) — the same width where the bottom nav replaces the rail, so a narrow desktop window behaves like a phone. Components read `mobile.isMobile` to choose popover (desktop) vs bottom sheet (phone). */
@Injectable({ providedIn: 'root' })
export class MobileService {
  private readonly mq = window.matchMedia('(max-width: 1023.98px)');
  isMobile = this.mq.matches;
  constructor(zone: NgZone) {
    this.mq.addEventListener('change', (e) => zone.run(() => (this.isMobile = e.matches)));
  }
}
