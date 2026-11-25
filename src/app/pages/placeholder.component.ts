import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '../i18n/translate.pipe';
import { PageHeroComponent } from '../shared/page-hero.component';
import { IconComponent } from '../shared/icon.component';

/** Temporary page body — replaced stage by stage (S3…S8). */
@Component({
  standalone: true,
  selector: 'app-placeholder',
  imports: [TranslatePipe, IconComponent, PageHeroComponent],
  template: `<div class="flex flex-col gap-4"><app-page-hero [title]="title" />
  <div class="card flex flex-col items-center text-center gap-2 py-12">
    <span class="w-12 h-12 rounded-2xl bg-brand-100 text-brand-ink grid place-items-center"><app-icon name="plane" [size]="22" /></span>
    <h2 class="text-xl font-bold">{{ title | t }}</h2>
    <p class="text-ink-500 text-sm max-w-sm">{{ 'ph.soon' | t }}</p>
  </div></div>`,
})
export class PlaceholderComponent {
  title = this.route.snapshot.data['title'] ?? '';
  constructor(private route: ActivatedRoute) {}
}
