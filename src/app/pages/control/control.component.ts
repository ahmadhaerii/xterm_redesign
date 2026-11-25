import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgFor, NgIf } from '@angular/common';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { PageHeroComponent } from '../../shared/page-hero.component';
import { FlightRef, CtlFlight } from './control.service';
import { ControlScComponent } from './control-sc.component';
import { ControlRoComponent } from './control-ro.component';
import { ControlMlComponent } from './control-ml.component';
import { ControlRhComponent } from './control-rh.component';

type Tab = 'sc' | 'ro' | 'ml' | 'rh';

/** Reservation Control — four tools: SC (find & operate on flights), RO (class inventory), ML (passenger list), RH (history).
 *  Tabs stay alive once opened (selection and results are kept). Flight cards in SC jump to RO / ML / RH with the flight filled in. */
@Component({
  selector: 'app-control',
  standalone: true,
  imports: [NgIf, NgFor, TranslatePipe, PageHeroComponent, ControlScComponent, ControlRoComponent, ControlMlComponent, ControlRhComponent],
  template: `
<div class="flex flex-col gap-4">
  <app-page-hero title="nav.reservationControl" />
  <div class="tabs" role="tablist" [attr.aria-label]="'rc.tools' | t">
    <button type="button" *ngFor="let t of tabs" role="tab" class="tab" [attr.aria-selected]="tab === t" (click)="show(t)">
      <span dir="ltr" class="font-extrabold">{{ t.toUpperCase() }}</span><span class="tab__n"> {{ 'rc.tab.' + t | t }}</span></button>
  </div>
  <div [hidden]="tab !== 'sc'"><app-control-sc (openTab)="jump($event.tab, $event.f)" /></div>
  <div [hidden]="tab !== 'ro'" *ngIf="seen.has('ro')"><app-control-ro [prefill]="ref" /></div>
  <div [hidden]="tab !== 'ml'" *ngIf="seen.has('ml')"><app-control-ml [prefill]="ref" /></div>
  <div [hidden]="tab !== 'rh'" *ngIf="seen.has('rh')"><app-control-rh [prefill]="ref" /></div>
</div>`,
  styles: [`.tab__n{font-weight:600;opacity:.85} @media (max-width:520px){.tab__n{display:none}}`],
})
export class ControlComponent {
  constructor(route: ActivatedRoute) {
    route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      const tab = q.get('tab'), no = q.get('no'), date = q.get('date');
      if ((tab === 'ro' || tab === 'ml' || tab === 'rh') && no && date) { this.seen.add(tab); this.tab = tab; this.ref = { flightNo: no, date }; }
    });
  }
  readonly tabs: Tab[] = ['sc', 'ro', 'ml', 'rh'];
  tab: Tab = 'sc';
  seen = new Set<Tab>(['sc']);
  ref: FlightRef | null = null;
  show(t: Tab): void { this.tab = t; this.seen.add(t); this.ref = null; window.scrollTo({ top: 0 }); }
  jump(t: Tab, f: CtlFlight): void { this.seen.add(t); this.tab = t; this.ref = { airline: f.airline, flightNo: f.number, date: f.date }; window.scrollTo({ top: 0 }); }
}
