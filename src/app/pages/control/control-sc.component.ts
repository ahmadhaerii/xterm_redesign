import { Component, EventEmitter, HostListener, NgZone, OnDestroy, Output } from '@angular/core';
import { NgClass, NgFor, NgIf, NgTemplateOutlet } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { AirportFieldComponent } from '../../shared/airport-field.component';
import { DateFieldComponent } from '../../shared/date-field.component';
import { SelectFieldComponent, SelectOption } from '../../shared/select-field.component';
import { SheetComponent } from '../../shared/sheet.component';
import { MobileService } from '../../shared/mobile.service';
import * as C from '../../shared/calendar';
import { CTL_GROUPS, CtlAction, CtlField, CtlGroup } from './control-actions';
import { ControlService, CtlFlight, FlightState } from './control.service';

type Val = string | boolean;
interface EditOpt { id: string; cmd: string; en: string; fa: string; tone: string; danger?: boolean; }

/**
 * Reservation Control — search flights, tick the ones to change, run an operation on them.
 * UX: (1) search is always visible, not hidden behind panels; (2) whole card = checkbox, Shift+click selects a range, day headers select a day;
 * (3) the operation panel sits beside the results (sticky) and shows ONE operation at a time, with a find box and a live command preview;
 * (4) dangerous operations (cancel/remove) need a second confirming click; (5) phones get a selection bar + bottom sheet.
 */
@Component({
  selector: 'app-control-sc',
  standalone: true,
  imports: [NgIf, NgFor, NgClass, NgTemplateOutlet, FormsModule, ReactiveFormsModule, TranslatePipe, IconComponent, AirportFieldComponent, DateFieldComponent, SheetComponent, SelectFieldComponent],
  template: `
<div class="flex flex-col gap-4">

  <!-- ===== search ===== -->
  <form class="card flex flex-col gap-4 !p-4 sm:!p-5" [formGroup]="form" (ngSubmit)="search()">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5"><span class="card__ico"><app-icon name="search" [size]="18" /></span><h2 class="card__title">{{ 'rc.find' | t }}</h2></div>
      <div class="seg2" role="radiogroup" [attr.aria-label]="'rc.findBy' | t">
        <button type="button" role="radio" *ngFor="let m of modes" [attr.aria-checked]="form.value.mode === m" (click)="form.patchValue({ mode: m })">{{ 'rc.mode.' + m | t }}</button>
      </div>
    </header>

    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.4fr] items-start">
      <app-date-field formControlName="from" inputId="rc-from" [label]="'rc.from' | t" [required]="true" />
      <app-date-field formControlName="to" inputId="rc-to" [label]="'rc.to' | t" [required]="true" [min]="form.value.from ?? null" />
      <div class="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-1 xl:pt-6" role="group" [attr.aria-label]="'rc.quickRange' | t">
        <button type="button" class="pill" (click)="range(0)">{{ 'rc.today' | t }}</button>
        <button type="button" class="pill" (click)="range(1, 1)">{{ 'rc.tomorrow' | t }}</button>
        <button type="button" class="pill" (click)="range(0, 6)">{{ 'rc.next7' | t }}</button>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between gap-2">
        <span class="lbl">{{ 'rc.days' | t }}</span>
        <span class="flex gap-1">
          <button type="button" class="link" (click)="setDays('all')">{{ 'rc.all' | t }}</button><span class="text-ink-300">·</span>
          <button type="button" class="link" (click)="setDays('work')">{{ 'rc.workdays' | t }}</button><span class="text-ink-300">·</span>
          <button type="button" class="link" (click)="setDays('none')">{{ 'rc.none' | t }}</button>
        </span>
      </div>
      <div class="flex flex-wrap gap-1.5" role="group" [attr.aria-label]="'rc.days' | t">
        <button type="button" *ngFor="let d of dayOrder" class="day" [attr.aria-pressed]="days.has(d)" (click)="toggleDay(d)">{{ dayName(d) }}</button>
      </div>
    </div>

    <div class="grid gap-3 sm:grid-cols-2 items-start" *ngIf="form.value.mode === 'flight'">
      <div class="field"><label for="rc-no">{{ 'rc.flightNo' | t }}</label>
        <div class="input"><input id="rc-no" dir="ltr" inputmode="numeric" maxlength="5" autocomplete="off" formControlName="flightNo" placeholder="3550" /></div></div>
    </div>
    <div class="grid gap-3 sm:grid-cols-2 items-start" *ngIf="form.value.mode === 'route'">
      <app-airport-field formControlName="origin" inputId="rc-origin" [label]="'seg.origin' | t" />
      <app-airport-field formControlName="destination" inputId="rc-dest" [label]="'seg.destination' | t" />
    </div>

    <footer class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-ink-500">{{ summary() }}</p>
      <button class="btn btn--primary px-6" type="submit" [disabled]="loading || !days.size">
        <app-icon name="search" [size]="18" /> {{ (loading ? 'rc.searching' : 'rc.search') | t }}
      </button>
    </footer>
  </form>

  <!-- ===== results + panel ===== -->
  <div class="grid gap-4 items-start" [ngClass]="{ 'xl:grid-cols-[minmax(0,1fr)_352px]': !compact }">
    <section [attr.aria-busy]="loading" aria-labelledby="rc-res">
      <div *ngIf="!searched && !loading" class="card empty">
        <span class="empty__ico"><app-icon name="plane" [size]="26" /></span>
        <h2>{{ 'rc.idleTitle' | t }}</h2><p>{{ 'rc.idleSub' | t }}</p>
      </div>

      <div *ngIf="loading" class="flex flex-col gap-3" aria-hidden="true"><div class="card sk" *ngFor="let i of [1,2,3]"></div></div>

      <div *ngIf="searched && !loading && !flights.length" class="card empty">
        <span class="empty__ico"><app-icon name="search" [size]="26" /></span>
        <h2>{{ 'rc.noneTitle' | t }}</h2><p>{{ 'rc.noneSub' | t }}</p>
      </div>

      <ng-container *ngIf="flights.length && !loading">
        <div class="bar card !p-3">
          <label class="chk"><input type="checkbox" [checked]="allSel" [indeterminate]="!allSel && sel.size > 0" (change)="toggleAll()" /><span class="box"></span>
            <span id="rc-res" class="font-bold">{{ 'rc.flightsN' | t: { n: view.length } }}</span></label>
          <div class="flex flex-wrap gap-1.5 ms-auto" role="group" [attr.aria-label]="'rc.status' | t">
            <button type="button" class="pill" *ngFor="let s of statusFilters" [attr.aria-pressed]="filter === s" (click)="filter = s">
              {{ 'rc.st.' + s | t }} <b dir="ltr">{{ countOf(s) }}</b></button>
          </div>
        </div>

        <ng-container *ngFor="let g of groups; trackBy: trackDate">
          <div class="dayhead">
            <label class="chk"><input type="checkbox" [checked]="dayState(g.items) === 'all'" [indeterminate]="dayState(g.items) === 'some'" (change)="toggleMany(g.items)" /><span class="box"></span>
              <span class="font-bold">{{ dayLabel(g.date) }}</span></label>
            <span class="text-xs text-ink-500" dir="ltr">{{ g.date }}</span>
          </div>
          <article *ngFor="let f of g.items; trackBy: trackId" class="fl" [class.is-sel]="sel.has(f.id)" (click)="rowClick(f, $event)">
            <label class="chk fl__chk" (click)="$event.stopPropagation()"><input type="checkbox" [checked]="sel.has(f.id)" (click)="pick(f, $event)" [attr.aria-label]="f.airline + f.number" /><span class="box"></span></label>
            <div class="fl__main">
              <div class="fl__no" dir="ltr"><b>{{ f.airline }} {{ f.number }}</b><span class="ep" (click)="$event.stopPropagation()">
                <button type="button" class="chip chip--btn" [ngClass]="stateChip(f.state)" aria-haspopup="dialog" [attr.aria-expanded]="isEdit(f, 'status')" (click)="openEdit('status', f)">{{ 'rc.st.' + f.state | t }}<app-icon name="chevron-down" [size]="12" /></button>
                <div class="pop" *ngIf="isEdit(f, 'status') && !mobile.isMobile" role="dialog" [attr.aria-label]="'rc.e.status' | t"><ng-container *ngTemplateOutlet="editTpl" /></div>
              </span></div>
              <div class="fl__route" dir="ltr"><b>{{ f.origin }}</b><span class="fl__line"><app-icon name="plane" [size]="14" /></span><b>{{ f.destination }}</b></div>
              <div class="fl__times" dir="ltr"><span>{{ f.depTime }}</span><span class="text-ink-300">→</span><span>{{ f.arrTime }}</span></div>
              <div class="fl__ac" dir="ltr"><b>{{ f.aircraft }}</b><span>{{ f.maker }}</span></div>
            </div>
            <div class="fl__tools" (click)="$event.stopPropagation()">
              <button type="button" class="mini" *ngFor="let q of quick" (click)="quickCmd(q, f)" [attr.title]="'rc.q.' + q | t">{{ q }}</button>
              <button type="button" class="mini mini--more" [attr.aria-expanded]="open.has(f.id)" (click)="toggleOpen(f)">
                {{ (open.has(f.id) ? 'rc.less' : 'rc.more') | t }}<app-icon name="chevron-down" [size]="14" /></button>
            </div>
            <div class="fl__more" *ngIf="open.has(f.id)" (click)="$event.stopPropagation()">
              <dl class="kv3">
                <div><dt>CFG</dt><dd dir="ltr">{{ f.cfg }}</dd></div>
                <div><dt>{{ 'rc.d.mode' | t }}</dt><dd dir="ltr">{{ f.mode }}</dd></div>
                <div><dt>{{ 'rc.d.meal' | t }}</dt><dd dir="ltr"><span class="ep" (click)="$event.stopPropagation()">
                  <button type="button" class="vbtn" aria-haspopup="dialog" [attr.aria-expanded]="isEdit(f, 'meal')" (click)="openEdit('meal', f)">{{ f.meal }}<app-icon name="chevron-down" [size]="13" /></button>
                  <div class="pop" *ngIf="isEdit(f, 'meal') && !mobile.isMobile" role="dialog" [attr.aria-label]="'rc.e.meal' | t"><ng-container *ngTemplateOutlet="editTpl" /></div></span></dd></div>
                <div><dt>{{ 'rc.d.register' | t }}</dt><dd dir="ltr">{{ f.register || '—' }}</dd></div>
                <div><dt>{{ 'rc.d.depPlace' | t }}</dt><dd dir="ltr">{{ f.depPlace }}</dd></div>
                <div><dt>{{ 'rc.d.arrPlace' | t }}</dt><dd dir="ltr">{{ f.arrPlace }}</dd></div>
              </dl>
              <div class="flex flex-wrap gap-1.5" dir="ltr"><span class="ep" *ngFor="let c of f.classes" (click)="$event.stopPropagation()">
                  <button type="button" class="cls" [attr.aria-label]="('rc.e.class' | t: { c: c.slice(0, -1) })" aria-haspopup="dialog" [attr.aria-expanded]="isEdit(f, 'class', c)" (click)="openEdit('class', f, c)"><b>{{ c.slice(0, -1) }}</b><i [class.on]="c.endsWith('A')">{{ c.slice(-1) }}</i></button>
                  <div class="pop" *ngIf="isEdit(f, 'class', c) && !mobile.isMobile" role="dialog" [attr.aria-label]="'rc.e.class' | t: { c: c.slice(0, -1) }"><ng-container *ngTemplateOutlet="editTpl" /></div></span></div>
              <div class="flex flex-wrap items-center gap-2">
                <div class="input !min-h-9 grow max-w-[220px]"><input dir="ltr" [placeholder]="'rc.officeCode' | t" [attr.aria-label]="'rc.officeCode' | t" autocomplete="off" /></div>
                <button type="button" class="btn btn--soft !min-h-9" (click)="quickCmd('CCF', f)">CCF</button>
                <button type="button" class="btn btn--ghost !min-h-9" (click)="quickCmd('HIST', f)"><app-icon name="history" [size]="16" /> {{ 'rc.history' | t }}</button>
              </div>
            </div>
          </article>
        </ng-container>
      </ng-container>
    </section>

    <aside *ngIf="!compact" class="ap-wrap"><ng-container *ngTemplateOutlet="panel" /></aside>
  </div>
</div>

<!-- ===== phone / tablet: selection bar + sheet ===== -->
<div *ngIf="compact && sel.size" class="selbar" role="region" [attr.aria-label]="'rc.selected' | t">
  <span class="selbar__n" dir="ltr">{{ sel.size }}</span>
  <span class="text-sm font-semibold grow truncate">{{ 'rc.selectedN' | t: { n: sel.size } }}</span>
  <button type="button" class="link" (click)="clear()">{{ 'rc.clear' | t }}</button>
  <button type="button" class="btn btn--primary !min-h-10 px-4" (click)="sheet = true"><app-icon name="settings" [size]="16" /> {{ 'rc.actions' | t }}</button>
</div>
<app-sheet *ngIf="compact" [open]="sheet" [title]="'rc.actions' | t" [tall]="true" (closed)="sheet = false"><ng-container *ngIf="sheet"><ng-container *ngTemplateOutlet="panel" /></ng-container></app-sheet>

<app-sheet *ngIf="mobile.isMobile" [open]="!!edit" [title]="editTitle()" (closed)="edit = null"><ng-container *ngIf="edit"><ng-container *ngTemplateOutlet="editTpl" /></ng-container></app-sheet>

<ng-template #editTpl>
  <div *ngIf="edit as e" class="ed" (click)="$event.stopPropagation()" (keydown.escape)="edit = null">
    <p class="ed__t"><ng-container *ngIf="!mobile.isMobile">{{ editTitle() }} · </ng-container><span dir="ltr">{{ e.f.airline }}{{ e.f.number }} · {{ e.f.origin }}–{{ e.f.destination }}</span></p>

    <ul *ngIf="e.kind === 'status'" class="ed__list">
      <li *ngFor="let o of statusOpts">
        <button type="button" class="ed__opt" [ngClass]="'tone-' + o.tone" [class.is-cur]="o.id === e.f.state" (click)="pickStatus(o)">
          <span class="dot"></span><span class="grow">{{ label(o) }}</span><app-icon *ngIf="o.id === e.f.state" name="check" [size]="16" /></button>
        <div *ngIf="confirm === o.id" class="ed__warn" role="alert"><span>{{ 'rc.e.sure' | t: { a: label(o) } }}</span>
          <button type="button" class="btn btn--danger !min-h-9" [disabled]="busy" (click)="applyStatus(o)">{{ 'rc.e.confirm' | t }}</button></div>
      </li>
    </ul>

    <ul *ngIf="e.kind === 'meal'" class="ed__list ed__list--grid">
      <li *ngFor="let m of mealOpts">
        <button type="button" class="ed__opt" [ngClass]="'tone-' + m.tone" [class.is-cur]="m.id === e.f.meal" [disabled]="busy" (click)="pickMeal(m)">
          <span class="dot"></span><span class="grow">{{ label(m) }}</span><app-icon *ngIf="m.id === e.f.meal" name="check" [size]="16" /></button>
      </li>
    </ul>

    <form *ngIf="e.kind === 'class'" class="flex flex-col gap-3" (ngSubmit)="applyClass()" novalidate>
      <div class="opts" role="radiogroup" [attr.aria-label]="'rc.e.class' | t: { c: e.cls!.slice(0, -1) }">
        <button type="button" role="radio" *ngFor="let m of classModes" [attr.aria-checked]="clsMode === m" (click)="clsMode = m; clsVal = ''">{{ 'rc.e.m.' + m | t }}</button>
      </div>
      <div class="field" *ngIf="clsMode === 'max' || clsMode === 'pos' || clsMode === 'parent'">
        <label for="cls-val">{{ 'rc.e.h.' + clsMode | t }}</label>
        <div class="input"><input id="cls-val" dir="ltr" autocomplete="off" [inputMode]="clsMode === 'max' ? 'numeric' : 'text'" [attr.maxlength]="clsMode === 'parent' ? 2 : null" style="text-transform:uppercase" [value]="clsVal" (input)="clsVal = $any($event.target).value" /></div>
      </div>
      <button type="submit" class="btn btn--primary btn--block" [disabled]="busy || !classValid()">{{ 'rc.e.apply' | t }}</button>
    </form>
  </div>
</ng-template>

<div class="toast" *ngIf="toast" role="status" aria-live="polite"><app-icon name="check" [size]="18" /><span>{{ toast }}</span></div>

<!-- ===== operation panel ===== -->
<ng-template #panel>
  <section class="ap card !p-0" (keydown.escape)="onPanelEsc($event)" [attr.aria-label]="'rc.actions' | t">
    <header class="ap__head">
      <div class="flex items-center gap-2 min-w-0">
        <button type="button" *ngIf="act" class="icon-btn rtl:-scale-x-100" (click)="back()" [attr.aria-label]="'rc.back' | t"><app-icon name="chevron-left" [size]="18" /></button>
        <h2 class="truncate">{{ act ? label(act) : ('rc.actions' | t) }}</h2>
      </div>
      <span class="chip chip--info" *ngIf="sel.size" dir="ltr">{{ sel.size }}</span>
      <button type="button" class="link" *ngIf="sel.size" (click)="clear()">{{ 'rc.clear' | t }}</button>
    </header>

    <div *ngIf="!sel.size" class="ap__empty">
      <span class="empty__ico"><app-icon name="check-square" [size]="24" /></span>
      <h3>{{ 'rc.pickTitle' | t }}</h3><p>{{ 'rc.pickSub' | t }}</p>
      <p class="hint">{{ 'rc.pickTip' | t }}</p>
    </div>

    <!-- list of operations -->
    <div *ngIf="sel.size && !act" class="ap__body">
      <div class="input"><app-icon name="search" [size]="16" />
        <input id="ap-find" type="search" autocomplete="off" [placeholder]="'rc.findAction' | t" [attr.aria-label]="'rc.findAction' | t" [ngModel]="q" (ngModelChange)="q = $event" /></div>
      <div class="gtabs" role="tablist" *ngIf="!q.trim()">
        <button type="button" role="tab" *ngFor="let g of groupsDef" [attr.aria-selected]="g.id === gid" (click)="gid = g.id">
          <app-icon [name]="g.icon" [size]="20" /><span>{{ label(g) }}</span></button>
      </div>
      <ul class="alist">
        <li *ngFor="let x of shownActions()">
          <button type="button" class="arow" [class.arow--danger]="x.action.danger" (click)="choose(x.action)">
            <span class="arow__t">{{ label(x.action) }}</span>
            <span class="arow__g" *ngIf="q.trim()">{{ label(x.group) }}</span>
            <code dir="ltr">{{ x.action.cmd }}</code>
            <app-icon name="chevron-right" [size]="16" />
          </button>
        </li>
        <li *ngIf="!shownActions().length" class="p-4 text-sm text-ink-500 text-center">{{ 'rc.noAction' | t }}</li>
      </ul>
    </div>

    <!-- one operation -->
    <form *ngIf="sel.size && act" class="ap__body" (ngSubmit)="apply()" novalidate>
      <p class="apply-to"><app-icon name="plane" [size]="14" /> {{ 'rc.appliesTo' | t: { n: sel.size } }}
        <span dir="ltr" class="font-bold">{{ targets() }}</span></p>

      <ng-container *ngFor="let f of act.fields">
        <div class="field" *ngIf="f.kind === 'text' || f.kind === 'textarea' || f.kind === 'time' || f.kind === 'select'">
          <label [for]="'f-' + f.key">{{ label(f) }}<span class="req" *ngIf="f.req"> *</span><span class="hint" *ngIf="f.hint" dir="ltr"> · {{ f.hint }}</span></label>
          <div class="input" *ngIf="f.kind === 'text' || f.kind === 'time'">
            <input [id]="'f-' + f.key" [attr.dir]="f.ltr || f.kind === 'time' ? 'ltr' : null" [type]="f.kind === 'time' ? 'time' : 'text'" autocomplete="off"
                   [value]="str(f.key)" (input)="setVal(f, $any($event.target).value)" /></div>
          <div class="input !h-auto" *ngIf="f.kind === 'textarea'">
            <textarea [id]="'f-' + f.key" rows="3" class="w-full bg-transparent outline-none py-2 resize-y" [attr.dir]="f.ltr ? 'ltr' : null" [value]="str(f.key)" (input)="setVal(f, $any($event.target).value)"></textarea></div>
          <app-select *ngIf="f.kind === 'select'" [inputId]="'f-' + f.key" [title]="label(f)" [options]="fieldOptions(f)" [value]="str(f.key)" (valueChange)="setVal(f, $event)" />
        </div>

        <div class="field" *ngIf="f.kind === 'date'">
          <app-date-field [inputId]="'f-' + f.key" [label]="label(f)" [ngModel]="str(f.key) || null" (ngModelChange)="setVal(f, $event || '')" [ngModelOptions]="{ standalone: true }" /></div>

        <div class="field" *ngIf="f.kind === 'radio'" role="radiogroup" [attr.aria-label]="label(f)">
          <span class="lbl">{{ label(f) }}<span class="req" *ngIf="f.req"> *</span></span>
          <div class="opts"><button type="button" role="radio" *ngFor="let o of f.options" [attr.aria-checked]="vals[f.key] === o.value" (click)="setVal(f, vals[f.key] === o.value && !f.req ? '' : o.value)">{{ lang === 'fa' ? o.fa : o.en }}</button></div>
        </div>

        <label class="chk" *ngIf="f.kind === 'check'"><input type="checkbox" [checked]="vals[f.key] === true" (change)="setVal(f, $any($event.target).checked)" /><span class="box"></span><span>{{ label(f) }}</span></label>
      </ng-container>

      <p *ngIf="!act.fields.length" class="text-sm text-ink-500">{{ 'rc.noFields' | t }}</p>

      <div class="cmd" dir="ltr"><span>{{ 'fare.command' | t }}</span><code>{{ preview() }}</code></div>

      <div *ngIf="act.danger && armed" class="warn" role="alert"><app-icon name="info" [size]="16" /> {{ 'rc.confirmWarn' | t: { n: sel.size } }}</div>
      <div class="flex gap-2">
        <button type="button" class="btn btn--ghost" (click)="back()">{{ 'rc.cancelBtn' | t }}</button>
        <button type="submit" class="btn grow" [ngClass]="act.danger ? (armed ? 'btn--armed' : 'btn--danger') : 'btn--primary'" [disabled]="running || !valid()">
          {{ running ? ('rc.running' | t) : act.danger && armed ? ('rc.confirmRun' | t: { a: label(act), n: sel.size }) : ('rc.apply' | t: { a: label(act) }) }}</button>
      </div>
    </form>
  </section>
</ng-template>
  `,
  styles: [`
    :host{display:block}
    .card__title{font-size:var(--fs-lg);font-weight:800}
    .lbl{font-size:var(--fs-sm);font-weight:600;color:var(--ink-700)}
    .link{background:none;border:0;cursor:pointer;color:var(--brand-ink);font:700 12.5px var(--font);padding:4px 6px;border-radius:6px}
    .link:hover{background:var(--brand-50)}
    .seg2{display:inline-flex;padding:4px;gap:4px;border-radius:var(--r-pill);background:var(--glass);border:1px solid var(--edge)}
    .seg2 button{border:0;cursor:pointer;padding:7px 16px;border-radius:var(--r-pill);background:transparent;color:var(--ink-500);font:700 12.5px var(--font);transition:background var(--t),color var(--t)}
    .seg2 button[aria-checked="true"]{background:var(--primary-grad);color:#fff;box-shadow:var(--primary-glow)}
    .pill{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--ink-200);background:var(--surface);color:var(--ink-700);cursor:pointer;padding:6px 12px;border-radius:var(--r-pill);font:700 12.5px var(--font);transition:all var(--t)}
    .pill:hover{border-color:var(--brand-400);color:var(--brand-ink)}
    .pill[aria-pressed="true"]{background:var(--brand-100);border-color:var(--brand-400);color:var(--brand-ink)}
    .day{min-width:56px;min-height:38px;padding:0 12px;border-radius:var(--r-md);border:1.5px solid var(--ink-200);background:var(--surface);color:var(--ink-500);cursor:pointer;font:700 13px var(--font);transition:all var(--t)}
    .day[aria-pressed="true"]{background:var(--primary-grad);border-color:transparent;color:#fff;box-shadow:var(--primary-glow)}
    .day:focus-visible,.pill:focus-visible,.mini:focus-visible,.arow:focus-visible,.gtabs button:focus-visible,.opts button:focus-visible,.link:focus-visible,.icon-btn:focus-visible{outline:0;box-shadow:var(--shadow-focus)}

    .empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:48px 20px}
    .empty h2{font-size:var(--fs-lg);font-weight:800} .empty p{color:var(--ink-500);font-size:var(--fs-sm);max-width:380px}
    .empty__ico{width:52px;height:52px;border-radius:var(--r-lg);display:grid;place-items:center;background:var(--brand-100);color:var(--brand-ink)}
    .sk{height:112px;background:linear-gradient(100deg,var(--surface) 30%,var(--brand-50) 50%,var(--surface) 70%);background-size:200% 100%;animation:sk 1.2s linear infinite}
    @keyframes sk{to{background-position:-200% 0}}
    @media (prefers-reduced-motion:reduce){.sk{animation:none}}

    .bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:10px}
    .dayhead{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 6px 8px;position:sticky;top:var(--header-h);z-index:5;background:var(--bg)}

    .chk{display:inline-flex;align-items:center;gap:10px;cursor:pointer;min-height:32px;position:relative}
    .chk input{position:absolute;opacity:0;width:20px;height:20px;margin:0}
    .chk .box{width:22px;height:22px;flex:none;border-radius:7px;border:2px solid var(--ink-300);background:var(--surface);display:grid;place-items:center;transition:all var(--t)}
    .chk input:checked+.box,.chk input:indeterminate+.box{background:var(--primary-grad);border-color:transparent;box-shadow:var(--primary-glow)}
    .chk input:checked+.box::after{content:"";width:10px;height:5px;border:2.5px solid #fff;border-top:0;border-inline-end:0;transform:translateY(-1px) rotate(-45deg)}
    .chk input:indeterminate+.box::after{content:"";width:10px;height:2.5px;background:#fff;border-radius:2px}
    .chk input:focus-visible+.box{box-shadow:var(--shadow-focus)}

    .fl{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px 14px;align-items:center;padding:14px 16px;margin-bottom:10px;cursor:pointer;
      background:var(--glass);border:1.5px solid var(--edge);border-radius:var(--r-lg);transition:border-color var(--t),background var(--t),box-shadow var(--t)}
    .fl:hover{border-color:var(--edge-strong)}
    .fl.is-sel{border-color:var(--brand-500);background:color-mix(in srgb,var(--brand-100) 55%,var(--surface));box-shadow:0 0 0 3px color-mix(in srgb,var(--brand-500) 18%,transparent)}
    .fl__main{display:grid;gap:8px 18px;align-items:center;grid-template-columns:repeat(2,minmax(0,1fr))}
    .fl__no{display:flex;align-items:center;gap:8px;font-size:15px;white-space:nowrap;flex-wrap:wrap}
    .fl__route{display:flex;align-items:center;gap:10px;font-size:16px}
    .fl__line{flex:1;max-width:90px;height:2px;background:repeating-linear-gradient(90deg,var(--ink-300) 0 5px,transparent 5px 9px);display:grid;place-items:center;color:var(--brand-500);position:relative}
    .fl__line svg{background:var(--surface);padding:0 3px;box-sizing:content-box;transform:rotate(90deg)}
    [dir=rtl] .fl__line svg{transform:rotate(90deg)}
    .fl__times{display:flex;gap:8px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--ink-700)}
    .fl__ac{display:flex;gap:8px;font-size:var(--fs-sm);color:var(--ink-500)} .fl__ac b{color:var(--ink-900)}
    .fl__tools{grid-column:2;display:flex;flex-wrap:wrap;gap:6px}
    .mini{display:inline-flex;align-items:center;gap:4px;min-height:32px;padding:0 12px;border-radius:var(--r-pill);border:1.5px solid var(--ink-200);background:var(--surface);color:var(--brand-ink);font:700 12px var(--font);cursor:pointer;transition:all var(--t)}
    .mini:hover{border-color:var(--brand-500);background:var(--brand-50)}
    .mini--more{margin-inline-start:auto} .mini--more[aria-expanded="true"] svg{transform:rotate(180deg)}
    .fl__more{grid-column:1/-1;display:flex;flex-direction:column;gap:12px;padding-top:12px;border-top:1.5px dashed var(--edge-strong);cursor:default}
    .kv3{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px 14px}
    .kv3 dt{font-size:var(--fs-xs);color:var(--ink-500);font-weight:600} .kv3 dd{font-weight:700}
    @media (min-width:640px){.fl__main{grid-template-columns:minmax(150px,auto) 1.4fr 1fr 1fr}.fl__tools{grid-column:2}}

    .ap-wrap{position:sticky;top:calc(var(--header-h) + 12px);max-height:calc(100vh - var(--header-h) - 24px);display:flex}
    .ap-wrap .ap{width:100%}
    .ap{display:flex;flex-direction:column;overflow:hidden;min-height:0}
    .ap__head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--edge)}
    .ap__head>div{margin-inline-end:auto;min-width:0}
    .ap__head h2{font-size:var(--fs-md);font-weight:800;margin-inline-end:auto}
    .ap__body{display:flex;flex-direction:column;gap:12px;padding:14px;overflow-y:auto;min-height:0}
    .ap__empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:34px 22px}
    .ap__empty h3{font-weight:800} .ap__empty p{font-size:var(--fs-sm);color:var(--ink-500)}
    .icon-btn{width:34px;height:34px;border-radius:50%;border:0;background:transparent;display:grid;place-items:center;cursor:pointer;color:var(--ink-700)} .icon-btn:hover{background:var(--brand-50)}
    .gtabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
    .gtabs button{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:6px;min-height:68px;padding:11px 4px 8px;border-radius:var(--r-md);border:1.5px solid var(--ink-100);background:var(--surface);color:var(--ink-500);font:700 11.5px/1.2 var(--font);text-align:center;cursor:pointer;transition:all var(--t)}
    .gtabs button svg{width:20px;height:20px;color:var(--brand-500)}
    .gtabs button:hover{border-color:var(--brand-400);color:var(--brand-ink);background:var(--brand-50)}
    .gtabs button[aria-selected="true"]{background:var(--primary-grad);border-color:transparent;color:#fff;box-shadow:var(--primary-glow)}
    .gtabs button[aria-selected="true"] svg{color:#fff}
    .alist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
    .arow{width:100%;display:flex;align-items:center;gap:10px;padding:12px 12px;min-height:48px;border:1.5px solid var(--ink-100);border-radius:var(--r-md);background:var(--surface);color:var(--ink-900);cursor:pointer;text-align:start;font:600 14px var(--font);transition:all var(--t)}
    .arow:hover{border-color:var(--brand-400);background:var(--brand-50);transform:translateX(2px)}
    [dir=rtl] .arow:hover{transform:translateX(-2px)}
    .arow--danger .arow__t{color:var(--err-600)} .arow--danger:hover{border-color:var(--err-600);background:var(--err-100)}
    .arow__t{flex:1;min-width:0} .arow__g{font-size:var(--fs-xs);color:var(--ink-500)}
    .arow code{font-size:11px;color:var(--ink-500);background:var(--surface-2);padding:2px 6px;border-radius:6px}
    .arow svg{color:var(--ink-300)} [dir=rtl] .arow svg{transform:scaleX(-1)}
    .apply-to{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:var(--fs-sm);color:var(--ink-500);padding:8px 10px;border-radius:var(--r-md);background:var(--brand-50)}
    .opts{display:flex;flex-wrap:wrap;gap:6px}
    .opts button{min-height:38px;padding:0 14px;border-radius:var(--r-md);border:1.5px solid var(--ink-200);background:var(--surface);color:var(--ink-700);font:700 13px var(--font);cursor:pointer;transition:all var(--t)}
    .opts button[aria-checked="true"]{background:var(--primary-grad);border-color:transparent;color:#fff;box-shadow:var(--primary-glow)}
    .cmd{display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:var(--r-md);background:var(--surface-2);font-size:12px;overflow:hidden}
    .cmd span{color:var(--ink-500);font-weight:700;flex:none} .cmd code{font-weight:700;color:var(--brand-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .btn--armed{background:var(--err-600)!important;color:#fff!important;animation:pulse 1.2s ease-in-out infinite}
    @keyframes pulse{50%{box-shadow:0 0 0 5px color-mix(in srgb,var(--err-600) 30%,transparent)}}
    @media (prefers-reduced-motion:reduce){.btn--armed{animation:none}}
    .warn{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:var(--r-md);background:var(--err-100);color:var(--err-600);font-size:var(--fs-sm);font-weight:600}

    .selbar{position:fixed;z-index:35;inset-inline:12px;bottom:calc(var(--bottomnav-h) + 70px);max-width:560px;margin-inline:auto;display:flex;align-items:center;gap:10px;padding:10px 12px;
      background:var(--surface);border:1.5px solid var(--brand-500);border-radius:var(--r-xl);box-shadow:0 14px 34px -10px rgba(0,0,40,.45);animation:rise .22s var(--ease)}
    @media (min-width:1024px){.selbar{bottom:76px}}
    .selbar__n{min-width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--primary-grad);color:#fff;font-weight:800}
    @keyframes rise{from{opacity:0;transform:translateY(10px)}}
    .ep{position:relative;display:inline-flex;align-items:center}
    .chip--btn{border:0;cursor:pointer;gap:4px;font-family:inherit;transition:filter var(--t)} .chip--btn:hover{filter:brightness(.95)} .chip--btn:focus-visible,.vbtn:focus-visible,.cls:focus-visible,.ed__opt:focus-visible{outline:0;box-shadow:var(--shadow-focus)}
    .vbtn{display:inline-flex;align-items:center;gap:4px;border:1.5px dashed var(--ink-300);background:transparent;border-radius:var(--r-sm);padding:3px 8px;font:700 13px var(--font);color:var(--ink-900);cursor:pointer;min-height:32px}
    .vbtn:hover,.vbtn[aria-expanded="true"]{border-color:var(--brand-500);background:var(--brand-50)}
    .cls{display:inline-flex;align-items:center;gap:1px;min-height:32px;padding:0 10px;border-radius:var(--r-pill);border:1.5px solid var(--ink-200);background:var(--surface);cursor:pointer;font:700 13px var(--font-mono,monospace);color:var(--ink-900);transition:all var(--t)}
    .cls i{font-style:normal;color:var(--err-600)} .cls i.on{color:var(--ok-600)}
    .cls:hover,.cls[aria-expanded="true"]{border-color:var(--brand-500);background:var(--brand-50)}
    .pop{position:absolute;z-index:30;inset-inline-start:0;top:calc(100% + 6px);min-width:230px;padding:12px;border-radius:var(--r-lg);background:var(--surface);border:1.5px solid var(--edge-strong);box-shadow:0 18px 40px -12px rgba(0,0,40,.4);animation:rise .16s var(--ease);cursor:default;font-weight:400}
    .pop--up{top:auto;bottom:calc(100% + 6px)}
    .ed__t{font-weight:800;font-size:var(--fs-sm);margin:0 0 8px;color:var(--ink-700)} .ed__t span{color:var(--ink-500);font-weight:600}
    .ed__list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
    .ed__opt{width:100%;display:flex;align-items:center;gap:10px;min-height:46px;padding:0 12px;border-radius:var(--r-md);border:1.5px solid var(--ink-100);background:var(--surface);cursor:pointer;text-align:start;font:700 14px var(--font);color:var(--ink-900);transition:all var(--t)}
    .ed__opt:hover{border-color:var(--brand-400);background:var(--brand-50)} .ed__opt.is-cur{border-color:var(--brand-500);background:var(--brand-100)}
    .ed__opt .dot{width:10px;height:10px;border-radius:50%;background:var(--tone,var(--ink-300));flex:none}
    .tone-ok{--tone:var(--ok-600)} .tone-mute{--tone:var(--ink-400)} .tone-warn{--tone:var(--warn-600)} .tone-err{--tone:var(--err-600)} .tone-b{--tone:#c2410c} .tone-c{--tone:#2563eb} .tone-d{--tone:#9f1239} .tone-e{--tone:#a3a02a} .tone-f{--tone:#15803d}
    .ed__warn{display:flex;align-items:center;gap:10px;justify-content:space-between;margin-top:6px;padding:8px 10px;border-radius:var(--r-md);background:var(--err-100);color:var(--err-600);font-size:var(--fs-sm);font-weight:600}
    @media (min-width:768px){.ed__list--grid{display:grid;grid-template-columns:1fr 1fr}.pop:has(.ed__list--grid){min-width:340px}}
    .toast{position:fixed;z-index:60;inset-inline:16px;bottom:calc(var(--bottomnav-h) + 130px);margin-inline:auto;width:max-content;max-width:calc(100% - 32px);display:flex;gap:8px;align-items:center;padding:11px 16px;border-radius:var(--r-pill);
      background:var(--ink-900);color:var(--surface);font-weight:700;font-size:13px;box-shadow:0 12px 30px -8px rgba(0,0,0,.5);animation:rise .22s var(--ease)}
    @media (min-width:1024px){.toast{bottom:28px}}
    @media (prefers-reduced-motion:reduce){.selbar,.toast{animation:none}}
  `],
})
export class ControlScComponent implements OnDestroy {
  readonly modes = ['all', 'flight', 'route'] as const;
  readonly groupsDef: CtlGroup[] = CTL_GROUPS;
  readonly quick = ['ML', 'RO', 'ROP', 'RH'];
  readonly statusFilters: ('all' | FlightState)[] = ['all', 'open', 'closed', 'cancelled'];

  form = this.fb.group({
    mode: ['all' as 'all' | 'flight' | 'route'], from: [C.toISO(C.today()) as string | null], to: [C.toISO(C.addDays(C.today(), 2)) as string | null],
    flightNo: [''], origin: [null as string | null], destination: [null as string | null],
  });
  days = new Set<number>([0, 1, 2, 3, 4, 5, 6]);
  flights: CtlFlight[] = [];
  sel = new Set<string>();
  open = new Set<string>();
  filter: 'all' | FlightState = 'all';
  loading = false; searched = false;
  lastIdx = -1;

  gid = this.groupsDef[0].id; q = '';
  act: CtlAction | null = null; vals: Record<string, Val> = {};
  armed = false; running = false; sheet = false; toast = '';
  compact = false;
  private mq = window.matchMedia('(max-width: 1279.98px)');
  private onMq = (e: MediaQueryListEvent) => this.zone.run(() => (this.compact = e.matches));
  private toastT: ReturnType<typeof setTimeout> | undefined;
  private armT: ReturnType<typeof setTimeout> | undefined;

  // ----- inline edit: flight status, meal, class (tap-based; works on phones — popover on desktop, bottom sheet on phones) -----
  readonly statusOpts: EditOpt[] = [
    { id: 'open', cmd: 'OPEN', en: 'Open', fa: 'باز', tone: 'ok' }, { id: 'closed', cmd: 'CLOSE', en: 'Close', fa: 'بسته', tone: 'mute' },
    { id: 'cancelled', cmd: 'CNLF', en: 'XLD (cancel)', fa: 'XLD (کنسل)', tone: 'warn', danger: true }, { id: 'remove', cmd: 'RMVF', en: 'Remove', fa: 'حذف پرواز', tone: 'err', danger: true },
  ];
  readonly mealOpts: EditOpt[] = [
    { id: 'BREAKFAST', cmd: 'BKF', en: 'Breakfast', fa: 'صبحانه', tone: 'b' }, { id: 'LUNCH', cmd: 'LNC', en: 'Lunch', fa: 'ناهار', tone: 'warn' },
    { id: 'DINNER', cmd: 'DNR', en: 'Dinner', fa: 'شام', tone: 'd' }, { id: 'SNACK', cmd: 'SNK', en: 'Snack', fa: 'میان‌وعده', tone: 'e' },
    { id: 'COLD MEAL', cmd: 'CLD', en: 'Cold meal', fa: 'غذای سرد', tone: 'c' }, { id: 'HOT MEAL', cmd: 'HOT', en: 'Hot meal', fa: 'غذای گرم', tone: 'err' },
    { id: 'NON-SPECIFIC', cmd: 'NSP', en: 'Non-specific', fa: 'نامشخص', tone: 'mute' }, { id: 'REFRESHMENT', cmd: 'REF', en: 'Refreshment', fa: 'پذیرایی', tone: 'f' },
    { id: 'NO SERVICE', cmd: 'NOS', en: 'No service', fa: 'بدون سرویس', tone: 'mute' },
  ];
  readonly classModes = ['open', 'close', 'max', 'pos', 'parent'] as const;
  edit: { kind: 'status' | 'meal' | 'class'; f: CtlFlight; cls?: string } | null = null;
  confirm: string | null = null; busy = false;
  clsMode: 'open' | 'close' | 'max' | 'pos' | 'parent' = 'open'; clsVal = '';
  trackDate = (_: number, g: { date: string }): string => g.date;
  trackId = (_: number, f: CtlFlight): string => f.id;
  isEdit(f: CtlFlight, kind: string, cls?: string): boolean { const e = this.edit; return !!e && e.f === f && e.kind === kind && e.cls === cls; }
  openEdit(kind: 'status' | 'meal' | 'class', f: CtlFlight, cls?: string): void {
    if (this.isEdit(f, kind, cls)) { this.edit = null; return; }
    this.edit = { kind, f, cls }; this.confirm = null; this.clsMode = 'open'; this.clsVal = '';
    // open upward when the popover would run past the bottom of the screen
    setTimeout(() => {
      const el = document.querySelector('.pop') as HTMLElement | null; if (!el) return;
      const r = el.getBoundingClientRect();
      el.classList.toggle('pop--up', r.bottom > innerHeight - 8 && el.parentElement!.getBoundingClientRect().top > r.height + 16);
    }, 0);
  }
  editTitle(): string {
    const e = this.edit; if (!e) return '';
    return e.kind === 'status' ? this.i18n.t('rc.e.status') : e.kind === 'meal' ? this.i18n.t('rc.e.meal') : this.i18n.t('rc.e.class', { c: e.cls!.slice(0, -1) });
  }
  pickStatus(o: EditOpt): void { if (o.danger) this.confirm = this.confirm === o.id ? null : o.id; else void this.applyStatus(o); }
  async applyStatus(o: EditOpt): Promise<void> {
    const f = this.edit?.f; if (!f || this.busy) return;
    this.busy = true;
    try {
      await this.svc.run(`${o.cmd} ${f.airline}${f.number}/${f.date}`, [f]);
      if (o.id === 'remove') { this.flights = this.flights.filter((x) => x !== f); this.sel.delete(f.id); this.open.delete(f.id); }
      else f.state = o.id as FlightState;
      this.edit = null; this.confirm = null;
      this.say(this.i18n.t('rc.e.done', { a: this.label(o), f: f.airline + f.number }));
    } finally { this.busy = false; }
  }
  async pickMeal(m: EditOpt): Promise<void> {
    const f = this.edit?.f; if (!f || this.busy) return;
    this.busy = true;
    try {
      await this.svc.run(`CHGM ${f.airline}${f.number}/${f.date} ${m.cmd}`, [f]);
      f.meal = m.id; this.edit = null;
      this.say(this.i18n.t('rc.e.done', { a: this.label(m), f: f.airline + f.number }));
    } finally { this.busy = false; }
  }
  classValid(): boolean { return this.clsMode === 'open' || this.clsMode === 'close' || this.clsVal.trim().length > 0; }
  async applyClass(): Promise<void> {
    const e = this.edit; if (!e || !e.cls || this.busy || !this.classValid()) return;
    const letter = e.cls.slice(0, -1), f = e.f;
    this.busy = true;
    try {
      await this.svc.run(`CLS ${f.airline}${f.number}/${f.date} ${letter} ${this.clsMode.toUpperCase()}${this.clsVal.trim() ? ' ' + this.clsVal.trim().toUpperCase() : ''}`, [f]);
      if (this.clsMode === 'open' || this.clsMode === 'close') f.classes = f.classes.map((c) => (c === e.cls ? letter + (this.clsMode === 'open' ? 'A' : 'C') : c));
      this.edit = null;
      this.say(this.i18n.t('rc.e.done', { a: this.i18n.t('rc.e.class', { c: letter }), f: f.airline + f.number }));
    } finally { this.busy = false; }
  }
  /** tap/click outside an open popover closes it */
  private onDocDown = (ev: Event): void => {
    if (this.edit && !this.mobile.isMobile && !(ev.target as HTMLElement).closest('.ep')) this.zone.run(() => (this.edit = null));
  };

  constructor(private fb: FormBuilder, private svc: ControlService, private i18n: I18nService, private zone: NgZone, public mobile: MobileService) {
    this.compact = this.mq.matches;
    this.zone.runOutsideAngular(() => document.addEventListener('pointerdown', this.onDocDown, true));   // capture: cards stop click propagation, so listen before it
    this.mq.addEventListener('change', this.onMq);
  }
  ngOnDestroy(): void { this.mq.removeEventListener('change', this.onMq); document.removeEventListener('pointerdown', this.onDocDown, true); clearTimeout(this.toastT); clearTimeout(this.armT); }

  get lang(): 'en' | 'fa' { return this.i18n.lang; }
  label(x: { en: string; fa: string }): string { return this.lang === 'fa' ? x.fa : x.en; }
  get dayOrder(): number[] { return this.lang === 'fa' ? [6, 0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 0]; }
  dayName(d: number): string { return C.weekdayName(d, this.lang, 'short'); }
  dayLabel(iso: string): string {
    const d = new Date(iso + 'T00:00:00Z').getUTCDay();
    const t = C.toISO(C.today());
    const rel = iso === t ? this.i18n.t('rc.today') + ' · ' : iso === C.toISO(C.addDays(C.today(), 1)) ? this.i18n.t('rc.tomorrow') + ' · ' : '';
    return rel + C.weekdayName(d, this.lang, 'long');
  }

  // ----- search -----
  toggleDay(d: number): void { this.days.has(d) ? this.days.delete(d) : this.days.add(d); }
  setDays(k: 'all' | 'work' | 'none'): void {
    this.days = new Set(k === 'all' ? [0, 1, 2, 3, 4, 5, 6] : k === 'work' ? (this.lang === 'fa' ? [6, 0, 1, 2, 3] : [1, 2, 3, 4, 5]) : []);
  }
  range(from: number, len = 0): void {
    const t = C.today();
    this.form.patchValue({ from: C.toISO(C.addDays(t, from)), to: C.toISO(C.addDays(t, from + len)) });
  }
  summary(): string {
    const v = this.form.value; if (!v.from || !v.to) return this.i18n.t('rc.pickDates');
    const n = this.days.size;
    return `${v.from} → ${v.to} · ${n === 7 ? this.i18n.t('rc.everyDay') : n ? this.i18n.t('rc.daysN', { n }) : this.i18n.t('rc.noDays')}`;
  }
  async search(): Promise<void> {
    const v = this.form.value;
    if (!v.from || !v.to || !this.days.size || this.loading) return;
    this.loading = true; this.sel.clear(); this.open.clear(); this.act = null; this.filter = 'all'; this.lastIdx = -1;
    try {
      this.flights = await this.svc.search({ mode: v.mode!, from: v.from, to: v.to, days: [...this.days], flightNo: v.flightNo ?? '', origin: v.origin ?? null, destination: v.destination ?? null });
    } finally { this.loading = false; this.searched = true; }
  }

  // ----- results -----
  get view(): CtlFlight[] { return this.filter === 'all' ? this.flights : this.flights.filter((f) => f.state === this.filter); }
  get groups(): { date: string; items: CtlFlight[] }[] {
    const m = new Map<string, CtlFlight[]>();
    for (const f of this.view) (m.get(f.date) ?? m.set(f.date, []).get(f.date)!).push(f);
    return [...m].map(([date, items]) => ({ date, items }));
  }
  countOf(s: 'all' | FlightState): number { return s === 'all' ? this.flights.length : this.flights.filter((f) => f.state === s).length; }
  stateChip(s: FlightState): string { return s === 'open' ? 'chip--ok' : s === 'cancelled' ? 'chip--err' : 'chip--warn'; }
  get allSel(): boolean { return this.view.length > 0 && this.view.every((f) => this.sel.has(f.id)); }
  dayState(items: CtlFlight[]): 'all' | 'some' | 'none' {
    const n = items.filter((f) => this.sel.has(f.id)).length; return n === 0 ? 'none' : n === items.length ? 'all' : 'some';
  }
  toggleAll(): void { this.allSel ? this.view.forEach((f) => this.sel.delete(f.id)) : this.view.forEach((f) => this.sel.add(f.id)); this.onSelChange(); }
  toggleMany(items: CtlFlight[]): void { const all = items.every((f) => this.sel.has(f.id)); items.forEach((f) => (all ? this.sel.delete(f.id) : this.sel.add(f.id))); this.onSelChange(); }
  /** checkbox click (supports Shift for a range) */
  pick(f: CtlFlight, ev: Event): void { ev.stopPropagation(); this.select(f, (ev as MouseEvent).shiftKey); }
  /** click anywhere on the card */
  rowClick(f: CtlFlight, ev: Event): void {
    if ((ev.target as HTMLElement).closest('button,input,a,select,textarea')) return;
    this.select(f, (ev as MouseEvent).shiftKey);
  }
  private select(f: CtlFlight, range: boolean): void {
    const v = this.view; const i = v.indexOf(f);
    if (range && this.lastIdx >= 0) {
      const [a, b] = [Math.min(i, this.lastIdx), Math.max(i, this.lastIdx)];
      for (let k = a; k <= b; k++) this.sel.add(v[k].id);
    } else this.sel.has(f.id) ? this.sel.delete(f.id) : this.sel.add(f.id);
    this.lastIdx = i; this.onSelChange();
  }
  clear(): void { this.sel.clear(); this.act = null; this.sheet = false; this.lastIdx = -1; }
  private onSelChange(): void { if (!this.sel.size) { this.act = null; this.sheet = false; } }
  toggleOpen(f: CtlFlight): void { this.open.has(f.id) ? this.open.delete(f.id) : this.open.add(f.id); }
  /** ML / ROP → passenger list, RO → class overview, RH / HIST → history: open that tab with this flight filled in */
  quickCmd(cmd: string, f: CtlFlight): void {
    const tab = cmd === 'RO' ? 'ro' : cmd === 'RH' || cmd === 'HIST' ? 'rh' : cmd === 'ML' || cmd === 'ROP' ? 'ml' : null;
    if (tab) this.openTab.emit({ tab, f }); else this.say(`${cmd} ${f.airline}${f.number}/${f.date}`);
  }
  @Output() openTab = new EventEmitter<{ tab: 'ro' | 'ml' | 'rh'; f: CtlFlight }>();

  // ----- operation panel -----
  get chosen(): CtlFlight[] { return this.flights.filter((f) => this.sel.has(f.id)); }
  shownActions(): { group: CtlGroup; action: CtlAction }[] {
    const q = this.q.trim().toLowerCase();
    const all = this.groupsDef.flatMap((group) => group.actions.map((action) => ({ group, action })));
    if (!q) return all.filter((x) => x.group.id === this.gid);
    return all.filter((x) => `${x.action.en} ${x.action.fa} ${x.action.cmd} ${x.group.en} ${x.group.fa}`.toLowerCase().includes(q));
  }
  choose(a: CtlAction): void {
    this.act = a; this.armed = false; this.vals = {};
    for (const f of a.fields) if (f.kind === 'radio' && f.req) this.vals[f.key] = f.options![0].value;
    setTimeout(() => (document.querySelector('.ap form input:not([type=checkbox]),.ap form textarea,.ap form select') as HTMLElement | null)?.focus({ preventScroll: true }), 30);
  }
  back(): void { this.act = null; this.armed = false; }
  onPanelEsc(ev: Event): void { if (this.act) { ev.stopPropagation(); this.back(); } }
  fieldOptions(f: CtlField): SelectOption[] { return [{ value: '', label: '—' }, ...(f.options ?? []).map((o) => ({ value: o.value, label: this.lang === 'fa' ? o.fa : o.en }))]; }
  str(k: string): string { const v = this.vals[k]; return typeof v === 'string' ? v : ''; }
  setVal(f: CtlField, v: Val): void { this.vals[f.key] = typeof v === 'string' && f.upper ? v.toUpperCase() : v; this.armed = false; }
  valid(): boolean { return !!this.act && this.act.fields.every((f) => !f.req || (f.kind === 'check' ? true : !!this.str(f.key).trim())); }
  targets(): string {
    const c = this.chosen; const s = c.slice(0, 3).map((f) => `${f.airline}${f.number}`);
    return s.join(', ') + (c.length > 3 ? ` +${c.length - 3}` : '');
  }
  preview(): string {
    if (!this.act) return '';
    const flights = this.chosen.slice(0, 2).map((f) => `${f.airline}${f.number}/${f.date}`).join(',') + (this.sel.size > 2 ? `,+${this.sel.size - 2}` : '');
    const args = this.act.fields.map((f) => this.vals[f.key]).filter((v) => v !== undefined && v !== '' && v !== false).map((v) => (v === true ? 'Y' : String(v))).join(' ');
    return `${this.act.cmd} ${flights}${args ? ' ' + args : ''}`;
  }
  async apply(): Promise<void> {
    if (!this.act || !this.valid() || this.running) return;
    if (this.act.danger && !this.armed) {
      this.armed = true; clearTimeout(this.armT); this.armT = setTimeout(() => (this.armed = false), 5000); return;
    }
    this.running = true;
    const name = this.label(this.act), n = this.sel.size;
    try {
      await this.svc.run(this.preview(), this.chosen);
      this.act = null; this.armed = false; this.sheet = false;
      this.say(this.i18n.t('rc.done', { a: name, n }));
    } finally { this.running = false; }
  }
  private say(msg: string): void {
    this.toast = msg; clearTimeout(this.toastT); this.toastT = setTimeout(() => (this.toast = ''), 3800);
  }

  /** Esc outside the panel clears the selection */
  @HostListener('document:keydown.escape', ['$event'])
  onEsc(ev: Event): void {
    const t = ev.target as HTMLElement;
    if (this.edit) { this.edit = null; return; }
    if (this.sel.size && !this.sheet && !t.closest('.ap,dialog,[role=listbox],input,textarea,select')) this.clear();
  }
}
