import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { AsyncPipe, NgFor, NgIf } from '@angular/common';
import { IconComponent } from '../shared/icon.component';
import { ReservationStore } from '../shared/reservation.store';
import { TranslatePipe } from '../i18n/translate.pipe';

@Component({
  selector: 'app-pnr-panel',
  standalone: true,
  imports: [NgIf, NgFor, AsyncPipe, IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <section class="card !p-3 flex flex-col gap-3 relative overflow-hidden" *ngIf="store.state$ | async as s" aria-label="PNR">
    <!-- tabs -->
    <div class="flex items-center gap-1 text-sm font-bold" role="tablist">
      <button *ngFor="let t of tabs; let i = index" role="tab" [attr.aria-selected]="i === 0"
        class="h-8 px-3 rounded-full" [class]="i === 0 ? 'bg-accent-100 text-accent-600' : 'text-brand-link hover:bg-brand-50'">{{ t }}</button>
      <button *ngIf="!embedded" class="ms-auto h-8 w-8 grid place-items-center rounded-full hover:bg-brand-50 xl:hidden" (click)="close.emit()" [attr.aria-label]="'pnr.close' | t"><app-icon name="x" /></button>
    </div>

    <!-- retrieve -->
    <form class="flex items-end gap-2" (submit)="$event.preventDefault()">
      <div class="field flex-1">
        <label for="pnr-q" class="!text-accent-600">PNR</label>
        <div class="input"><input id="pnr-q" [placeholder]="'pnr.enter' | t" autocomplete="off" maxlength="8" class="uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal" /></div>
      </div>
      <button class="btn btn--primary !px-0 w-10" [attr.aria-label]="'pnr.retrieveAria' | t"><app-icon name="search" /></button>
    </form>
    <button type="button" class="self-start -mt-2 text-xs font-semibold text-brand-link hover:underline">{{ 'pnr.recent' | t }}</button>

    <!-- counts -->
    <div class="flex items-center gap-3 rounded-2xl bg-brand-100 p-3 text-sm">
      <app-icon name="users" class="text-brand-link" />
      <div class="text-ink-700 leading-5">
        <div>{{ 'pnr.passengers' | t }}: <b class="text-brand-ink">{{ s.passengerCount }}</b></div>
        <div>{{ 'pnr.segments' | t }}: <b class="text-brand-ink">{{ s.segments.length }}</b></div>
      </div>
    </div>

    <!-- passengers -->
    <div *ngIf="s.passengers.length" class="rounded-2xl bg-surface-2 border border-ink-100 p-3">
      <h3 class="text-xs font-bold uppercase tracking-wide text-ink-500 mb-2">{{ 'pnr.passengers' | t }}</h3>
      <ol class="flex flex-col gap-1 text-sm">
        <li *ngFor="let p of s.passengers; let i = index" class="flex items-center gap-2">
          <span class="w-6 h-6 grid place-items-center rounded-full bg-brand-600 text-white text-xs font-bold">{{ i + 1 }}</span>
          <span class="font-semibold truncate">{{ p.last }}/{{ p.first }} {{ p.title }}</span>
          <span class="chip chip--info ms-auto">{{ p.ageType }}</span>
        </li>
      </ol>
    </div>

    <!-- segments -->
    <div *ngFor="let g of s.segments" class="rounded-2xl bg-surface-2 border border-ink-100 p-3 text-sm">
      <h3 class="text-xs font-bold uppercase tracking-wide text-ink-500 mb-2 flex items-center gap-1"><app-icon name="plane" [size]="14" /> {{ 'pnr.segment' | t }}</h3>
      <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        <dt class="text-ink-500">{{ 'pnr.route' | t }}</dt><dd class="font-semibold">{{ g.route }}</dd>
        <dt class="text-ink-500">{{ 'pnr.departure' | t }}</dt><dd>{{ g.departure }}</dd>
        <dt class="text-ink-500">{{ 'pnr.arrival' | t }}</dt><dd>{{ g.arrival }}</dd>
        <dt class="text-ink-500">{{ 'pnr.classFlight' | t }}</dt><dd>{{ g.flightClass }} · {{ g.flightNumber }}</dd>
      </dl>
    </div>

    <!-- time limit -->
    <div *ngIf="s.timeLimit" class="rounded-2xl bg-warn-100 text-warn-600 p-3 text-sm font-semibold flex items-center gap-2">
      <app-icon name="clock" [size]="18" /> {{ 'pnr.timeLimit' | t }}: <span dir="ltr">{{ s.timeLimit }}</span>
    </div>

    <!-- actions -->
    <div class="flex flex-col gap-2">
      <button class="btn !justify-start !text-accent-600 !bg-accent-100" (click)="store.reset()"><app-icon name="ban" /> {{ 'pnr.ignore' | t }}</button>
      <button class="btn btn--ghost !justify-start"><app-icon name="refresh-cw" /> {{ 'pnr.retrieve' | t }}</button>
      <button class="btn btn--ghost !justify-start"><app-icon name="history" /> {{ 'pnr.history' | t }}</button>
    </div>

    <!-- decorative skyline: multiply keeps it transparent on any card colour (light & dark) -->
    <img src="assets/img/tehran-skyline.webp" alt="" aria-hidden="true" width="718" height="418"
         class="pointer-events-none -mx-3 -mb-3 mt-1 w-[calc(100%+1.5rem)] max-w-none select-none"
         style="mix-blend-mode:multiply;-webkit-mask-image:linear-gradient(to bottom,transparent,#000 45%);mask-image:linear-gradient(to bottom,transparent,#000 45%)" />
  </section>`,
})
export class PnrPanelComponent {
  @Input() embedded = false;   // inside a bottom sheet: the sheet already has its own header/close
  @Output() close = new EventEmitter<void>();
  tabs = ['RT', 'ETR', 'FQT', 'RO'];
  constructor(public store: ReservationStore) {}
}
