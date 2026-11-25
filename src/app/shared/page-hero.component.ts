import { Component, Input } from '@angular/core';
import { TranslatePipe } from '../i18n/translate.pipe';

/** Page banner used on every page: gradient + photo on the end side, title with a white bar. `title` / `sub` are i18n keys. */
@Component({
  selector: 'app-page-hero',
  standalone: true,
  imports: [TranslatePipe],
  template: `
<section class="hero2" aria-labelledby="page-title">
  <div class="hero2__img" aria-hidden="true"></div>
  <div><h1 id="page-title" class="hero2__title">{{ title | t }}</h1><p class="hero2__sub">{{ sub | t }}</p></div>
</section>`,
})
export class PageHeroComponent {
  @Input({ required: true }) title = '';
  @Input() sub = 'hero.tagline';
}
