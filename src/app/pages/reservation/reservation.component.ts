import { Component, HostListener } from '@angular/core';
import { AsyncPipe, NgFor, NgIf } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from '../../shared/icon.component';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { ReservationState, ReservationStore } from '../../shared/reservation.store';

const STEPS = [
  { key: 'segment', link: 'segment', icon: 'plane', label: 'step.segment' },
  { key: 'passenger', link: 'passenger', icon: 'user-plus', label: 'step.passenger' },
  { key: 'contact', link: 'contact', icon: 'phone', label: 'step.contact' },
  { key: 'timeLimit', link: 'time-limit', icon: 'clock', label: 'step.timeLimit' },
  { key: 'ssr', link: 'ssr', icon: 'file-plus', label: 'step.ssr' },
  { key: 'eot', link: 'eot', icon: 'check-square', label: 'step.eot' },
];

/** Make-reservation wrapper: the six step tabs + Alt+1…6 shortcuts. Each step is a child route. */
@Component({
  selector: 'app-reservation',
  standalone: true,
  imports: [NgIf, NgFor, AsyncPipe, RouterOutlet, RouterLink, RouterLinkActive, IconComponent, TranslatePipe],
  template: `
<div class="flex flex-col gap-4" *ngIf="store.state$ | async as state">
  <section class="hero2" aria-labelledby="page-title">
    <div class="hero2__img" aria-hidden="true"></div>
    <div><h1 id="page-title" class="hero2__title">{{ 'nav.makeReservation' | t }}</h1><p class="hero2__sub">{{ 'hero.tagline' | t }}</p></div>
  </section>
  <nav class="steps card !p-0 !px-5 !py-3.5" [attr.aria-label]="'step.nav' | t">
    <ng-container *ngFor="let s of steps; let i = index; let last = last">
      <a class="step" [routerLink]="s.link" routerLinkActive #rla="routerLinkActive"
         [attr.aria-current]="rla.isActive ? 'step' : null" [attr.data-done]="isDone(s.key, state)" [title]="'Alt+' + (i + 1)">
        <span class="step__dot"><app-icon [name]="s.icon" [size]="19" /></span><span class="step__label">{{ s.label | t }}</span>
      </a>
      <i *ngIf="!last" class="step__line" [class.is-done]="isDone(s.key, state)" aria-hidden="true"></i>
    </ng-container>
  </nav>
  <router-outlet />
  <div class="card tipbar"><span class="tipbar__i"><app-icon name="info" [size]="17" /></span><span>{{ 'tip.shortcuts' | t }} {{ 'tip.press' | t }} <kbd class="kbd">?</kbd> {{ 'tip.forHelp' | t }}</span></div>
</div>`,
})
export class ReservationComponent {
  steps = STEPS;
  constructor(public store: ReservationStore, private router: Router) {}

  doneCount(s: ReservationState): number { return STEPS.filter((x) => this.isDone(x.key, s)).length; }
  isDone(key: string, s: ReservationState): boolean {
    switch (key) {
      case 'segment': return s.segments.length > 0;
      case 'passenger': return s.passengerCount > 0 && s.passengers.length >= s.passengerCount;
      case 'contact': return !!s.contact?.phone;
      case 'ssr': return !!s.ssrs && s.ssrs.length > 0;
      case 'eot': return !!s.pnr;
      case 'timeLimit': return !!s.timeLimit;
      default: return false;
    }
  }
  @HostListener('document:keydown', ['$event'])
  shortcut(e: KeyboardEvent): void {
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    const m = /^Digit([1-6])$/.exec(e.code);
    if (!m) return;
    e.preventDefault();
    this.router.navigate(['/reservation/new', STEPS[+m[1] - 1].link]);
  }
}
