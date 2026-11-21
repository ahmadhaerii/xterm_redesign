import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { AsyncPipe, NgFor, NgIf } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { PnrPanelComponent } from './pnr-panel.component';
import { TranslatePipe } from '../i18n/translate.pipe';
import { LangSwitchComponent } from '../shared/lang-switch.component';
import { ThemeSwitchComponent } from '../shared/theme-switch.component';
import { SheetComponent } from '../shared/sheet.component';
import { MobileService } from '../shared/mobile.service';
import { ReservationStore } from '../shared/reservation.store';

interface NavItem { label: string; icon: string; link: string; exact?: boolean; }

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [NgIf, NgFor, AsyncPipe, RouterOutlet, RouterLink, RouterLinkActive, IconComponent, PnrPanelComponent, TranslatePipe, LangSwitchComponent, ThemeSwitchComponent, SheetComponent],
  template: `
<div class="min-h-screen bg-page text-ink-900 shell" [style.--rail-cur]="railOpen ? 'var(--rail-w-open)' : 'var(--rail-w)'">

  <!-- ===== Rail (desktop ≥ lg): flat list, no accordions — every destination is one click/keystroke away ===== -->
  <aside class="rail hidden lg:flex" [class.is-min]="!railOpen" [attr.aria-label]="'nav.main' | t">
    <a routerLink="/" class="rail__brand" aria-label="Nira X-Term">
      <span class="rail__mark"><app-icon name="plane" [size]="22" /></span>
      <span class="rail__label leading-tight"><b class="block text-[17px] font-extrabold tracking-tight">Nira X-Term</b><small class="block text-[10.5px] font-medium opacity-70">{{ 'brand.sub' | t }}</small></span>
    </a>
    <nav class="flex flex-col gap-1 mt-3">
      <a *ngFor="let n of nav; let i = index" [routerLink]="n.link" routerLinkActive="is-active" [routerLinkActiveOptions]="{ exact: n.exact === true }" class="rail__item" [attr.title]="railOpen ? null : (n.label | t)">
        <app-icon [name]="n.icon" [size]="19" /><span class="rail__label">{{ n.label | t }}</span><kbd class="rail__kbd">{{ i + 1 }}</kbd>
      </a>
    </nav>
    <div class="rail__art" aria-hidden="true"></div>
    <div class="mt-auto flex flex-col gap-1 relative">
      <a routerLink="/settings" routerLinkActive="is-active" class="rail__item" [attr.title]="railOpen ? null : ('nav.settings' | t)"><app-icon name="settings" [size]="19" /><span class="rail__label">{{ 'nav.settings' | t }}</span></a>
      <a routerLink="/login" class="rail__item" [attr.title]="railOpen ? null : ('nav.logout' | t)"><app-icon name="log-out" [size]="19" /><span class="rail__label">{{ 'nav.logout' | t }}</span></a>
      <button type="button" class="rail__item" (click)="toggleRail()" [attr.aria-label]="railOpen ? 'Collapse' : 'Expand'" [attr.aria-expanded]="railOpen">
        <app-icon name="chevron-left" [size]="19" class="transition-transform duration-300 rtl:-scale-x-100" [class.rotate-180]="!railOpen" /><span class="rail__label">{{ 'nav.collapse' | t }}</span>
      </button>
    </div>
  </aside>

  <div class="content">

    <!-- ===== Header: flat bar, command field in the middle ===== -->
    <header class="sticky top-0 z-30 bg-page/70 backdrop-blur-md">
      <div class="flex items-center gap-3 h-[var(--header-h)] px-3 lg:px-5">
        <a routerLink="/" class="lg:hidden flex items-center gap-2 font-extrabold shrink-0" aria-label="Nira X-Term"><span class="rail__mark"><app-icon name="plane" [size]="19" /></span></a>

        <label class="input cmd hidden sm:flex flex-1 min-w-0 max-w-[520px]">
          <app-icon name="search" [size]="17" /><span class="sr-only">{{ 'header.search' | t }}</span>
          <input #cmd id="cmd" type="search" [placeholder]="'header.searchPlaceholder' | t" autocomplete="off" />
          <kbd class="kbd kbd--plain hidden md:inline">Ctrl + K</kbd>
        </label>

        <div class="ms-auto flex items-center gap-1.5 shrink-0">
          <button type="button" class="sm:hidden w-9 h-9 grid place-items-center rounded-md hover:bg-surface-2 shrink-0" (click)="cmd.focus()" [attr.aria-label]="'header.search' | t"><app-icon name="search" /></button>
          <app-theme-switch /><app-lang-switch />
          <button class="relative w-9 h-9 grid place-items-center rounded-md hover:bg-surface-2" [attr.aria-label]="'header.notifications' | t">
            <app-icon name="bell" [size]="18" /><span class="absolute top-2 end-2 w-2 h-2 rounded-full bg-accent-500 ring-2 ring-[var(--bg)]"></span>
          </button>
          <span class="flex items-center gap-1 ms-1 text-ink-500"><span class="avatar" aria-hidden="true">{{ initials }}</span><app-icon name="chevron-down" [size]="14" class="hidden sm:block" /></span>
        </div>
      </div>
    </header>

    <!-- ===== Content + PNR record (xl) ===== -->
    <div class="grid gap-5 px-3 lg:px-5 pt-4 pb-[calc(var(--bottomnav-h)+80px)] lg:pb-6 xl:grid-cols-[minmax(0,1fr)_316px]">
      <main id="main" class="min-w-0"><router-outlet /></main>
      <aside class="hidden xl:block sticky top-[calc(var(--header-h)+16px)] self-start max-h-[calc(100vh-var(--header-h)-32px)] overflow-y-auto"><app-pnr-panel /></aside>
    </div>
  </div>

  <!-- ===== PNR floating button + drawer (< xl) ===== -->
  <button class="xl:hidden fixed end-4 bottom-[calc(var(--bottomnav-h)+16px)] lg:bottom-6 z-40 h-11 ps-4 pe-5 rounded-full btn--primary btn shadow-float"
          (click)="pnrOpen = true" [attr.aria-label]="'pnr.open' | t">
    <app-icon name="list" /> PNR
    <span *ngIf="(store.state$ | async) as s" class="min-w-[22px] h-[22px] px-1 grid place-items-center rounded-full bg-white text-brand-ink text-xs font-extrabold">{{ s.passengerCount }}</span>
  </button>
  <app-sheet [open]="pnrOpen && mobile.isMobile" title="PNR" [tall]="true" (closed)="pnrOpen = false">
    <app-pnr-panel *ngIf="pnrOpen && mobile.isMobile" [embedded]="true" />
  </app-sheet>
  <div *ngIf="pnrOpen && !mobile.isMobile" class="xl:hidden fixed inset-0 z-50 flex items-stretch justify-end">
    <div class="absolute inset-0 bg-black/45 backdrop-blur-[3px]" (click)="pnrOpen = false"></div>
    <div class="relative w-[380px] max-w-full overflow-y-auto bg-page p-3 shadow-float">
      <app-pnr-panel (close)="pnrOpen = false" />
    </div>
  </div>

  <dialog #help class="dialog" (click)="helpBackdrop($event)" aria-labelledby="help-title">
    <div class="dialog__head"><span id="help-title">{{ 'sc.title' | t }}</span>
      <button type="button" class="w-9 h-9 grid place-items-center rounded-full hover:bg-white/15" (click)="help.close()" [attr.aria-label]="'date.close' | t"><app-icon name="x" /></button></div>
    <ul class="dialog__body shortcuts text-sm">
      <li><span>{{ 'sc.enter' | t }}</span><kbd>Enter</kbd></li>
      <li><span>{{ 'sc.steps' | t }}</span><kbd>Alt + 1…6</kbd></li>
      <li><span>{{ 'sc.search' | t }}</span><kbd>/</kbd> <kbd>Ctrl + K</kbd></li>
      <li><span>{{ 'sc.ssr' | t }}</span><kbd>Ctrl + Enter</kbd></li>
      <li><span>{{ 'sc.help' | t }}</span><kbd>?</kbd></li>
      <li><span>{{ 'sc.esc' | t }}</span><kbd>Esc</kbd></li>
    </ul>
  </dialog>

  <!-- ===== Bottom nav (< lg) ===== -->
  <nav class="lg:hidden fixed inset-x-0 bottom-0 z-40 h-[var(--bottomnav-h)] grid grid-cols-4 bg-surface border-t border-ink-100 pb-[env(safe-area-inset-bottom)] bottom-nav" [attr.aria-label]="'nav.quick' | t">
    <a *ngFor="let b of bottom" [routerLink]="b.link" routerLinkActive="!text-brand-link font-bold" class="flex flex-col items-center justify-center gap-0.5 text-[11px] text-ink-500">
      <app-icon [name]="b.icon" />{{ b.label | t }}
    </a>
    <button class="flex flex-col items-center justify-center gap-0.5 text-[11px] text-ink-500" (click)="moreOpen = true"><app-icon name="more" />{{ 'nav.more' | t }}</button>
  </nav>
  <app-sheet [open]="moreOpen" [title]="'nav.more' | t" (closed)="moreOpen = false">
    <a *ngFor="let m of more" [routerLink]="m.link" (click)="moreOpen = false" class="opt"><app-icon [name]="m.icon" class="text-brand-link" />{{ m.label | t }}</a>
  </app-sheet>
</div>`,
  styles: [`
    :host{display:block}
    .shortcuts li{display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-bottom:1px solid var(--ink-100)}
    .shortcuts kbd{font:600 11px var(--mono);padding:2px 7px;border-radius:6px;background:var(--surface-2);border:1px solid var(--ink-200)}
    .bottom-nav{transform:translateZ(0);will-change:transform;box-shadow:0 -8px 24px -12px rgba(0,0,40,.25)}
    .rail{position:fixed;inset-block:0;inset-inline-start:0;z-index:40;width:var(--rail-cur);flex-direction:column;padding:16px 12px;overflow:hidden;
      background:var(--rail-bg);color:var(--rail-ink);transition:width .28s var(--ease);border-inline-end:1px solid var(--edge-strong);box-shadow:8px 0 40px -18px var(--edge-glow),inset -1px 0 0 rgba(255,255,255,.04)}
    .rail__art{position:absolute;inset-inline:0;bottom:158px;height:156px;pointer-events:none;background:url(../../assets/img/rail-day.webp) center/cover no-repeat;filter:var(--art-filter);transition:opacity .25s;
      -webkit-mask-image:linear-gradient(to bottom,transparent,#000 22%,#000 78%,transparent);mask-image:linear-gradient(to bottom,transparent,#000 22%,#000 78%,transparent)}
    :host-context(html[data-theme="dark"]) .rail__art{background-image:url(../../assets/img/rail-night.webp)}
    .rail.is-min .rail__art{opacity:0}
    .content{transition:padding .28s var(--ease)}
    @media (min-width:1024px){.content{padding-inline-start:var(--rail-cur)}}
    .rail__brand{display:flex;align-items:center;gap:12px;height:52px;padding-inline-start:2px;color:#fff;white-space:nowrap}
    .rail__mark{flex:none;width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:var(--primary-grad);color:#fff;box-shadow:var(--primary-glow),inset 0 0 0 1px rgba(255,255,255,.28)}
    .rail__item{position:relative;display:flex;align-items:center;gap:12px;height:46px;padding-inline:8px;border-radius:13px;white-space:nowrap;font-weight:600;font-size:14px;
      color:var(--rail-ink);transition:background var(--t),color var(--t),box-shadow var(--t)}
    .rail__item:hover{background:rgba(255,255,255,.07);color:#fff}
    .rail__item app-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,.09);transition:transform .2s var(--ease-spring),background .2s}
    .rail__item:hover app-icon{transform:scale(1.08)}
    .rail__item.is-active{background:var(--primary-grad);color:#fff;box-shadow:0 10px 24px -10px var(--edge-glow),inset 0 0 0 1px rgba(255,255,255,.22)}
    .rail__item.is-active app-icon{background:transparent}
    .rail__label{flex:1;text-align:start;opacity:1;transition:opacity .2s .05s}
    .avatar{width:38px;height:38px;display:grid;place-items:center;margin-inline-start:4px;border-radius:50%;background:var(--primary-grad);color:#fff;box-shadow:var(--primary-glow);font-size:12px;font-weight:700}
    .rail__kbd{font:600 10px var(--mono);padding:1px 5px;border-radius:4px;border:1px solid rgba(255,255,255,.18);opacity:0;transition:opacity .15s}
    .rail__item:hover .rail__kbd{opacity:.7}
    .rail.is-min .rail__label,.rail.is-min .rail__kbd{opacity:0;pointer-events:none}
    .cmd{min-height:46px;border-radius:14px;background:var(--surface);border-color:var(--edge-strong)}
    .cmd .kbd{font:600 11px var(--mono);padding:3px 8px;border-radius:7px;background:var(--surface-2);border:1px solid var(--edge);color:var(--ink-500)}
  `],
})
export class ShellComponent {
  railOpen = this.initRail(); pnrOpen = false; moreOpen = false;
  @ViewChild('cmd') cmd!: ElementRef<HTMLInputElement>;
  @ViewChild('help') help!: ElementRef<HTMLDialogElement>;
  helpBackdrop(e: MouseEvent): void { if (e.target === this.help.nativeElement) this.help.nativeElement.close(); }
  private initRail(): boolean { try { const v = localStorage.getItem('nira.rail'); if (v) return v === '1'; } catch { /* storage blocked */ } return window.innerWidth >= 1440; }
  toggleRail(): void { this.railOpen = !this.railOpen; try { localStorage.setItem('nira.rail', this.railOpen ? '1' : '0'); } catch { /* ignore */ } }
  user = { name: 'Agent' };
  get initials(): string { return this.user.name.slice(0, 2).toUpperCase(); }

  nav: NavItem[] = [
    { label: 'nav.makeReservation', icon: 'plane', link: '/reservation/new', exact: false },
    { label: 'nav.reservationControl', icon: 'list', link: '/reservation/control' },
    { label: 'nav.ticketing', icon: 'ticket', link: '/ticketing' },
    { label: 'nav.fare', icon: 'tag', link: '/fare' },
    { label: 'nav.terminal', icon: 'terminal', link: '/terminal' },
    { label: 'nav.importExcel', icon: 'upload', link: '/import-excel' },
  ];
  bottom = [
    { label: 'nav.reserve', icon: 'plane', link: '/reservation/new' },
    { label: 'nav.ticketing', icon: 'ticket', link: '/ticketing' },
    { label: 'nav.fare', icon: 'tag', link: '/fare' },
  ];
  more = [
    { label: 'nav.reservationControl', icon: 'list', link: '/reservation/control' },
    { label: 'nav.terminal', icon: 'terminal', link: '/terminal' },
    { label: 'nav.importExcel', icon: 'upload', link: '/import-excel' },
    { label: 'nav.logout', icon: 'log-out', link: '/login' },
  ];

  constructor(public store: ReservationStore, public mobile: MobileService) {}
  @HostListener('document:keydown.escape') esc(): void { this.pnrOpen = this.moreOpen = false; }
  /** "/" or Ctrl/⌘+K jumps to the command field from anywhere (unless the person is typing) */
  @HostListener('document:keydown', ['$event']) keys(e: KeyboardEvent): void {
    const t = e.target as HTMLElement; const typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t.isContentEditable;
    if (e.key === '?' && !typing) { e.preventDefault(); this.help.nativeElement.showModal(); return; }
    if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); this.cmd?.nativeElement.focus(); this.cmd?.nativeElement.select(); }
  }
}
