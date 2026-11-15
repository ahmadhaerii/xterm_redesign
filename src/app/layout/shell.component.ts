import { Component, HostListener } from '@angular/core';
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

interface NavItem { label: string; icon: string; link?: string; children?: { label: string; link: string }[]; }

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [NgIf, NgFor, AsyncPipe, RouterOutlet, RouterLink, RouterLinkActive, IconComponent, PnrPanelComponent, TranslatePipe, LangSwitchComponent, ThemeSwitchComponent, SheetComponent],
  template: `
<div class="min-h-screen bg-page text-ink-900">

  <!-- ===== Sidebar (desktop ≥ lg) ===== -->
  <aside class="hidden lg:flex fixed start-3 top-3 bottom-3 w-[208px] flex-col rounded-xl p-3 text-white shadow-float overflow-hidden
                bg-gradient-to-b from-brand-800 to-brand-900" [attr.aria-label]="'nav.main' | t">
    <img src="assets/img/sidebar-sky.webp" alt="" aria-hidden="true" width="356" height="400"
         class="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[52%] w-full object-cover object-top"
         style="-webkit-mask-image:linear-gradient(to bottom,transparent,#000 40%);mask-image:linear-gradient(to bottom,transparent,#000 40%)" />
    <a routerLink="/" class="flex items-center gap-3 relative z-10 h-10 px-2 mb-2 font-extrabold text-base">
      <app-icon name="plane" [size]="22" /> Nira X-Term
    </a>
    <nav class="relative z-10 flex flex-col gap-1">
      <ng-container *ngFor="let n of nav">
        <ng-container *ngIf="!n.children; else group">
          <a [routerLink]="n.link" routerLinkActive="!bg-brand-500 !text-white shadow-lg" class="navlink"><app-icon [name]="n.icon" />{{ n.label | t }}</a>
        </ng-container>
        <ng-template #group>
          <button type="button" [class]="resOpen ? 'navlink w-full !bg-white/10' : 'navlink w-full'" (click)="resOpen = !resOpen" [attr.aria-expanded]="resOpen">
            <app-icon [name]="n.icon" />{{ n.label | t }}
            <app-icon name="chevron-down" [size]="16" class="ms-auto transition-transform" [class.rotate-180]="resOpen" />
          </button>
          <div *ngIf="resOpen" class="ms-5 ps-3 border-s border-white/20 flex flex-col gap-1">
            <a *ngFor="let c of n.children" [routerLink]="c.link" routerLinkActive="!bg-brand-500 !text-white" class="navlink !h-9 !text-sm">{{ c.label | t }}</a>
          </div>
        </ng-template>
      </ng-container>
    </nav>
    <a routerLink="/login" class="navlink navlink--logout relative z-10 mt-auto"><app-icon name="log-out" />{{ 'nav.logout' | t }}</a>
  </aside>

  <div class="lg:ps-[232px]">

    <!-- ===== Header ===== -->
    <header class="sticky top-0 z-30 px-3 lg:px-5 pt-3">
      <div class="flex items-center gap-3 h-[52px] px-3 rounded-lg bg-surface border border-ink-100 shadow-card">
        <a routerLink="/" class="lg:hidden flex items-center gap-2 font-extrabold text-brand-ink shrink-0" aria-label="Nira X-Term"><app-icon name="plane" [size]="26" /><span class="hidden min-[440px]:inline whitespace-nowrap">Nira X-Term</span></a>

        <label class="input !min-h-[36px] hidden sm:flex flex-1 min-w-0 max-w-[560px] lg:ms-0 !bg-brand-50 !border-transparent">
          <app-icon name="search" [size]="18" /><span class="sr-only">{{ 'header.search' | t }}</span>
          <input type="search" [placeholder]="'header.searchPlaceholder' | t" />
        </label>

        <div class="ms-auto flex items-center gap-2 shrink-0">
        <button type="button" class="sm:hidden w-9 h-9 grid place-items-center rounded-full hover:bg-brand-50 shrink-0" [attr.aria-label]="'header.search' | t"><app-icon name="search" /></button>
        <app-theme-switch /><app-lang-switch />
        <button class="relative w-9 h-9 grid place-items-center rounded-full hover:bg-brand-50" [attr.aria-label]="'header.notifications' | t">
          <app-icon name="bell" /><span class="absolute top-1.5 end-1.5 w-2.5 h-2.5 rounded-full bg-err-600 ring-2 ring-[var(--surface)]"></span>
        </button>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span class="w-9 h-9 grid place-items-center rounded-full bg-brand-800 text-white text-sm font-bold" aria-hidden="true">{{ initials }}</span>
          <a routerLink="/login" class="hidden md:inline text-sm font-semibold text-ink-700 hover:text-brand-link">{{ 'nav.logout' | t }}</a>
        </div>
      </div>
    </header>

    <!-- ===== Content + PNR panel (xl) ===== -->
    <div class="grid gap-4 px-3 lg:px-5 pt-3 pb-[calc(var(--bottomnav-h)+80px)] lg:pb-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <main id="main" class="min-w-0"><router-outlet /></main>
      <aside class="hidden xl:block sticky top-[76px] self-start max-h-[calc(100vh-88px)] overflow-y-auto"><app-pnr-panel /></aside>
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

  <!-- ===== Bottom nav (< lg) ===== -->
  <nav class="lg:hidden fixed inset-x-0 bottom-0 z-40 h-[var(--bottomnav-h)] grid grid-cols-4 bg-surface border-t border-ink-100 pb-[env(safe-area-inset-bottom)]" [attr.aria-label]="'nav.quick' | t">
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
    .navlink{display:flex;align-items:center;gap:10px;height:38px;padding:0 10px;border-radius:12px;color:rgba(255,255,255,.85);font-weight:600;font-size:13px;transition:background .16s}
    .navlink--logout{background:rgba(6,26,70,.55);backdrop-filter:blur(6px)}
    .navlink:hover{background:rgba(255,255,255,.12);color:#fff}
  `],
})
export class ShellComponent {
  resOpen = true; pnrOpen = false; moreOpen = false;
  user = { name: 'Agent' };
  get initials(): string { return this.user.name.slice(0, 2).toUpperCase(); }

  nav: NavItem[] = [
    { label: 'nav.reservation', icon: 'plane', children: [
      { label: 'nav.makeReservation', link: '/reservation/new' },
      { label: 'nav.reservationControl', link: '/reservation/control' } ] },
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
}
