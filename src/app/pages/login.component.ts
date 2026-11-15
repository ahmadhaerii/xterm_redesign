import { Component, ElementRef, HostListener, ViewChild, AfterViewInit } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { AuthService } from '../shared/auth.service';
import { TranslatePipe } from '../i18n/translate.pipe';
import { LangSwitchComponent } from '../shared/lang-switch.component';
import { ThemeSwitchComponent } from '../shared/theme-switch.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [NgIf, FormsModule, RouterLink, IconComponent, TranslatePipe, LangSwitchComponent, ThemeSwitchComponent],
  template: `
<main class="relative min-h-screen bg-page grid lg:grid-cols-[1.1fr_1fr]">

  <div class="absolute top-4 end-4 z-10 flex gap-2"><app-theme-switch /><app-lang-switch /></div>

  <!-- Brand panel (desktop only) -->
  <section class="hidden lg:flex relative overflow-hidden flex-col justify-between p-10 text-white bg-gradient-to-br from-brand-800 to-brand-900" aria-hidden="true">
    <div class="flex items-center gap-3 text-xl font-extrabold"><app-icon name="plane" [size]="28" /> Nira X-Term</div>
    <div class="relative z-10 max-w-md">
      <h2 class="text-3xl font-extrabold leading-tight">{{ 'login.hero1' | t }}<br/>{{ 'login.hero2' | t }}</h2>
      <p class="mt-4 text-white/75 text-lg">{{ 'login.heroSub' | t }}</p>
    </div>
    <!-- soft clouds + plane -->
    <svg class="absolute -end-16 bottom-0 w-[640px] max-w-none" viewBox="0 0 560 460" fill="none">
      <ellipse cx="140" cy="430" rx="250" ry="80" fill="#fff" fill-opacity=".09"/>
      <ellipse cx="430" cy="440" rx="230" ry="90" fill="#fff" fill-opacity=".07"/>
      <ellipse cx="290" cy="470" rx="300" ry="70" fill="#fff" fill-opacity=".11"/>
      <path d="M40 330 C 140 330, 200 250, 300 215" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>
      <g transform="translate(250 60) rotate(-22) scale(10)" stroke="#fff" stroke-width=".6" stroke-linejoin="round" fill="#fff" fill-opacity=".95">
        <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>
      </g>
    </svg>
  </section>

  <!-- Form -->
  <section class="flex items-center justify-center p-4 sm:p-8">
    <form class="card w-full max-w-[400px] !p-5 sm:!p-7 shadow-float flex flex-col gap-5" (ngSubmit)="submit()" #f="ngForm" novalidate>
      <div class="flex flex-col items-center gap-3 text-center">
        <span class="grid place-items-center w-12 h-12 rounded-xl bg-gradient-to-b from-brand-600 to-brand-800 text-white shadow-lg"><app-icon name="plane" [size]="24" /></span>
        <div>
          <h1 class="text-xl font-extrabold">{{ 'login.welcome' | t }}</h1>
          <p class="text-ink-500 text-sm">{{ 'login.subtitle' | t }}</p>
        </div>
      </div>

      <div *ngIf="error" class="rounded-xl bg-err-100 text-err-600 text-sm font-semibold px-4 py-3" role="alert">{{ error | t }}</div>

      <div class="field">
        <label for="u">{{ 'login.username' | t }}</label>
        <div class="input" [attr.aria-invalid]="touched && !username">
          <app-icon name="user" />
          <input #uname id="u" name="username" [(ngModel)]="username" dir="ltr" autocomplete="username" autocapitalize="characters" spellcheck="false" required />
        </div>
      </div>

      <div class="field">
        <label for="p">{{ 'login.password' | t }}</label>
        <div class="input" [attr.aria-invalid]="touched && !password">
          <app-icon name="lock" />
          <input id="p" name="password" [(ngModel)]="password" [type]="show ? 'text' : 'password'" dir="ltr" autocomplete="current-password" required
                 (keyup)="caps = $any($event).getModifierState?.('CapsLock')" />
          <button type="button" class="text-xs font-bold text-brand-link px-2 h-8 rounded-lg hover:bg-brand-50" (click)="show = !show" [attr.aria-pressed]="show">{{ (show ? 'login.hide' : 'login.show') | t }}</button>
        </div>
        <p *ngIf="caps" class="hint !text-warn-600">{{ 'login.caps' | t }}</p>
      </div>

      <div class="flex items-center justify-between text-sm">
        <label class="inline-flex items-center gap-2 cursor-pointer select-none">
          <input type="checkbox" name="remember" [(ngModel)]="remember" class="w-5 h-5 rounded-md accent-[var(--brand-600)]" /> {{ 'login.remember' | t }}
        </label>
        <a routerLink="/login" class="font-semibold text-brand-link hover:underline">{{ 'login.forgot' | t }}</a>
      </div>

      <button class="btn btn--primary btn--block !min-h-[44px]" [disabled]="loading">
        <span *ngIf="!loading">{{ 'login.submit' | t }}</span><span *ngIf="loading">{{ 'login.submitting' | t }}</span>
      </button>
    </form>
  </section>
</main>`,
})
export class LoginComponent implements AfterViewInit {
  @ViewChild('uname') uname!: ElementRef<HTMLInputElement>;
  username = ''; password = ''; remember = false;
  show = false; caps = false; loading = false; touched = false; error = '';

  constructor(private auth: AuthService, private router: Router) {}
  ngAfterViewInit(): void { this.uname.nativeElement.focus(); }

  async submit(): Promise<void> {
    this.touched = true; this.error = '';
    if (!this.username || !this.password) { this.error = 'login.errMissing'; return; }
    this.loading = true;
    try {
      await this.auth.login(this.username.trim(), this.password, this.remember);
      this.router.navigateByUrl('/reservation/new');
    } catch {
      this.error = 'login.errBad';
    } finally { this.loading = false; }
  }
}
