import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { AsyncPipe, NgFor, NgIf } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DateFieldComponent } from '../shared/date-field.component';
import * as C from '../shared/calendar';
import { IconComponent } from '../shared/icon.component';
import { ReservationStore, SegmentItem } from '../shared/reservation.store';
import { TranslatePipe } from '../i18n/translate.pipe';

@Component({
  selector: 'app-pnr-panel',
  standalone: true,
  imports: [NgIf, NgFor, AsyncPipe, RouterLink, FormsModule, IconComponent, TranslatePipe, DateFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <section class="card panel-glow pnr !p-4 flex flex-col gap-4" *ngIf="store.state$ | async as s" aria-label="PNR">
    <!-- tabs -->
    <div class="flex items-center gap-1 text-sm font-bold" role="tablist">
      <button *ngFor="let t of tabs" type="button" role="tab" [attr.aria-selected]="tab === t" (click)="tab = t"
        class="h-9 px-3 rounded-full" [class]="tab === t ? 'bg-accent-100 text-accent-600' : 'text-brand-link hover:bg-brand-50'"><span dir="ltr">{{ t.toUpperCase() }}</span></button>
      <button class="ms-auto h-9 w-9 grid place-items-center rounded-full hover:bg-brand-50 xl:hidden" (click)="close.emit()" [attr.aria-label]="'pnr.close' | t"><app-icon name="x" /></button>
    </div>

    <!-- ETR: retrieve an e-ticket by number -->
    <form *ngIf="tab === 'etr'" class="flex items-end gap-2" (submit)="$event.preventDefault(); goEtr()">
      <div class="field flex-1">
        <label for="etr-q">{{ 'pnr.ticketNo' | t }}</label>
        <div class="input"><input id="etr-q" dir="ltr" inputmode="numeric" maxlength="13" autocomplete="off" placeholder="0002400046576" [ngModel]="etrNo" (ngModelChange)="etrNo = $event.replace(NON_DIGIT, '')" name="etr" /></div>
      </div>
      <button class="btn btn--primary !px-0 w-12" [disabled]="etrNo.length !== 13" [attr.aria-label]="'pnr.search' | t"><app-icon name="search" /></button>
    </form>
    <p *ngIf="tab === 'etr' && etrNo && etrNo.length !== 13" class="hint -mt-2">{{ 'tk.errNo' | t }}</p>

    <!-- FQT: frequent-traveller / fare quote options for the current PNR -->
    <form *ngIf="tab === 'fqt'" class="flex flex-col gap-3" (submit)="$event.preventDefault(); runFqt(!!s.pnr)">
      <label class="pchk"><input type="checkbox" [(ngModel)]="fqt.fqt" name="fqt" /><span class="box"></span><span>FQT</span></label>
      <label class="pchk"><input type="checkbox" [(ngModel)]="fqt.disc" name="disc" /><span class="box"></span><span>{{ 'pnr.disc' | t }}</span></label>
      <div class="input" *ngIf="fqt.disc"><input dir="ltr" class="uppercase" maxlength="8" [attr.aria-label]="'pnr.disc' | t" autocomplete="off" [(ngModel)]="fqt.discCode" name="discCode" /></div>
      <label class="pchk"><input type="checkbox" [(ngModel)]="fqt.cur" name="cur" /><span class="box"></span><span>{{ 'pnr.cur' | t }}</span></label>
      <div class="input" *ngIf="fqt.cur"><input dir="ltr" class="uppercase" maxlength="3" [attr.aria-label]="'pnr.cur' | t" autocomplete="off" [(ngModel)]="fqt.curCode" name="curCode" /></div>
      <button class="btn btn--primary btn--block" [disabled]="!s.pnr || !(fqt.fqt || fqt.disc || fqt.cur)"><app-icon name="search" [size]="16" /> {{ 'pnr.search' | t }}</button>
      <p *ngIf="!s.pnr" class="hint">{{ 'pnr.needPnr' | t }}</p>
      <p *ngIf="cmdline" class="cmdp" dir="ltr"><span>{{ 'fare.command' | t }}</span><code>{{ cmdline }}</code></p>
    </form>

    <!-- RO: class inventory of a flight (opens the RO tab of Reservation Control) -->
    <form *ngIf="tab === 'ro'" class="flex flex-col gap-3" (submit)="$event.preventDefault(); goRo()">
      <div class="field"><label for="pro-no">{{ 'rc.flightNo' | t }}</label>
        <div class="input"><input id="pro-no" dir="ltr" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="1000" [(ngModel)]="roNo" name="rono" /></div></div>
      <app-date-field inputId="pro-date" [label]="'rc.depDate' | t" [ngModel]="roDate" (ngModelChange)="roDate = $event" [ngModelOptions]="{ standalone: true }" />
      <label class="pchk"><input type="checkbox" [(ngModel)]="roPrice" name="roprice" /><span class="box"></span><span>{{ 'pnr.showTotal' | t }}</span></label>
      <button class="btn btn--primary btn--block" [disabled]="!roNo.trim() || !roDate">{{ 'pnr.send' | t }}</button>
    </form>

    <ng-container *ngIf="tab === 'rt'">
    <!-- retrieve -->
    <form class="flex items-end gap-2" (submit)="$event.preventDefault()">
      <div class="field flex-1">
        <label for="pnr-q" class="!text-accent-600">PNR</label>
        <div class="input"><input id="pnr-q" [placeholder]="'pnr.enter' | t" autocomplete="off" maxlength="8" class="uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal" /></div>
      </div>
      <button class="btn btn--primary !px-0 w-12" [attr.aria-label]="'pnr.retrieveAria' | t"><app-icon name="search" /></button>
    </form>
    <button type="button" class="self-start -mt-2 text-xs font-semibold text-brand-link hover:underline">{{ 'pnr.recent' | t }}</button>

    <!-- counts -->
    <div class="flex items-center gap-3 rounded-2xl bg-brand-100 p-3 text-sm">
      <app-icon name="users" class="text-brand-link" />
      <div class="text-ink-700 leading-5">
        <div>{{ 'pnr.passengers' | t }}: <b class="text-brand-ink">{{ s.passengerCount }}</b></div>
        <div>{{ 'pnr.segments' | t }}: <b class="text-brand-ink">{{ s.segments.length }}</b></div>
        <div *ngIf="s.pnr" class="flex items-center gap-2">PNR: <b class="text-accent-600 font-mono tracking-widest" dir="ltr">{{ s.pnr }}</b> <span class="chip chip--ok">{{ 'pnr.active' | t }}</span></div>
      </div>
    </div>

    <!-- passengers -->
    <div *ngIf="s.passengers.length" class="rounded-2xl bg-surface-2 border border-ink-100 p-3">
      <h3 class="text-xs font-bold text-ink-500 mb-2 flex items-center">{{ 'pnr.passengers' | t }}<a routerLink="/reservation/new/passenger" class="ms-auto text-brand-link hover:underline">{{ 'pnr.edit' | t }}</a></h3>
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
      <h3 class="text-xs font-bold text-ink-500 mb-2 flex items-center gap-1"><app-icon name="plane" [size]="14" /> {{ 'pnr.segment' | t }}
        <button type="button" class="ms-auto w-6 h-6 grid place-items-center rounded-full hover:bg-err-100 hover:text-err-600" (click)="removeSegment(g)" [attr.aria-label]="'pnr.remove' | t"><app-icon name="x" [size]="14" /></button></h3>
      <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        <dt class="text-ink-500">{{ 'pnr.route' | t }}</dt><dd class="font-semibold">{{ g.route }}</dd>
        <dt class="text-ink-500">{{ 'pnr.departure' | t }}</dt><dd>{{ g.departure }}</dd>
        <dt class="text-ink-500">{{ 'pnr.arrival' | t }}</dt><dd>{{ g.arrival }}</dd>
        <dt class="text-ink-500">{{ 'pnr.classFlight' | t }}</dt><dd>{{ g.flightClass }} · {{ g.flightNumber }}</dd>
      </dl>
    </div>

    <!-- SSR -->
    <div *ngIf="s.ssrs?.length" class="rounded-2xl bg-surface-2 border border-ink-100 p-3 text-sm">
      <h3 class="text-xs font-bold text-ink-500 mb-2">SSR</h3>
      <ul class="flex flex-col gap-1.5">
        <li *ngFor="let e of s.ssrs" class="flex items-center gap-2" dir="ltr">
          <span class="font-mono font-bold text-brand-ink">{{ e.code }}</span><span class="chip chip--info">{{ e.resStatus }}</span>
          <span class="text-ink-500 text-xs truncate">{{ e.segment === 'ALL' ? 'ALL' : '#' + e.segment }}/{{ e.passenger === 'ALL' ? 'ALL' : 'P' + e.passenger }}</span>
          <button type="button" class="ms-auto w-6 h-6 grid place-items-center rounded-full hover:bg-err-100 hover:text-err-600" (click)="removeSsr(e.id)" [attr.aria-label]="'pnr.remove' | t"><app-icon name="x" [size]="14" /></button>
        </li>
      </ul>
    </div>

    <!-- contact -->
    <div *ngIf="s.contact?.phone || s.contact?.email" class="rounded-2xl bg-surface-2 border border-ink-100 p-3 text-sm">
      <h3 class="text-xs font-bold text-ink-500 mb-2">{{ 'pnr.contact' | t }}</h3>
      <div *ngIf="s.contact?.phone" class="flex items-center gap-2" dir="ltr"><app-icon name="smartphone" [size]="15" class="text-brand-link" /> {{ s.contact?.phone }}</div>
      <div *ngIf="s.contact?.email" class="flex items-center gap-2 truncate" dir="ltr"><app-icon name="mail" [size]="15" class="text-brand-link" /> {{ s.contact?.email }}</div>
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
    </ng-container>
    <div class="pnr__sky" aria-hidden="true"></div>
  </section>`,
  styles: [`
    .pnr{position:relative;overflow:hidden;padding-bottom:0!important}
    .pnr__sky{height:96px;margin:4px -16px 0;background:url(../../assets/img/sky-day.webp) center bottom/cover no-repeat;filter:var(--art-filter);-webkit-mask-image:linear-gradient(to bottom,transparent,#000 45%);mask-image:linear-gradient(to bottom,transparent,#000 45%)}
    .pchk{position:relative;display:flex;align-items:center;gap:10px;cursor:pointer;min-height:32px;font-weight:600;color:var(--ink-700)}
    .pchk input{position:absolute;opacity:0;width:20px;height:20px;margin:0}
    .pchk .box{width:22px;height:22px;flex:none;border-radius:7px;border:2px solid var(--ink-300);background:var(--surface);display:grid;place-items:center;transition:all var(--t)}
    .pchk input:checked+.box{background:var(--primary-grad);border-color:transparent;box-shadow:var(--primary-glow)}
    .pchk input:checked+.box::after{content:"";width:10px;height:5px;border:2.5px solid #fff;border-top:0;border-inline-end:0;transform:translateY(-1px) rotate(-45deg)}
    .pchk input:focus-visible+.box{box-shadow:var(--shadow-focus)}
    .cmdp{display:flex;gap:8px;align-items:center;margin:0;padding:8px 10px;border-radius:var(--r-md);background:var(--surface-2);font-size:12px}
    .cmdp span{color:var(--ink-500);font-weight:700}.cmdp code{font-weight:700;color:var(--brand-ink)}
    :host-context(html[data-theme="dark"]) .pnr__sky{background-image:url(../../assets/img/sky-night.webp)}
  `],
})
export class PnrPanelComponent {
  @Input() embedded = false;
  @Output() close = new EventEmitter<void>();
  readonly tabs = ['rt', 'etr', 'fqt', 'ro'] as const;
  readonly NON_DIGIT = /\D/g;
  tab: 'rt' | 'etr' | 'fqt' | 'ro' = 'rt';
  etrNo = '';
  fqt = { fqt: true, disc: false, cur: false, discCode: '', curCode: '' };
  cmdline = '';
  roNo = ''; roDate: string | null = C.toISO(C.today()); roPrice = false;
  constructor(public store: ReservationStore, private router: Router) {}
  goEtr(): void { if (this.etrNo.length === 13) void this.router.navigate(['/ticketing'], { queryParams: { no: this.etrNo } }); }
  goRo(): void { void this.router.navigate(['/reservation/control'], { queryParams: { tab: 'ro', no: this.roNo.trim(), date: this.roDate, price: this.roPrice ? 1 : null } }); this.close.emit(); }
  /** STUB — builds the terminal command; wire to your FQT service when its shape is known. */
  runFqt(hasPnr: boolean): void {
    if (!hasPnr) return;
    const f = this.fqt, parts = ['FQT'];
    if (f.disc && f.discCode.trim()) parts.push('DC' + f.discCode.trim().toUpperCase());
    if (f.cur && f.curCode.trim()) parts.push('CUR' + f.curCode.trim().toUpperCase());
    this.cmdline = parts.join('/');
  }
  removeSegment(g: SegmentItem): void { this.store.patch({ segments: this.store.value.segments.filter((x) => x !== g) }); }
  removeSsr(id: number): void { this.store.patch({ ssrs: (this.store.value.ssrs ?? []).filter((x) => x.id !== id) }); }
}
