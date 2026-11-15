import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { I18nService } from './i18n/i18n.service';
import { ThemeService } from './shared/theme.service';

@Component({ selector: 'app-root', standalone: true, imports: [RouterOutlet], template: `<router-outlet />` })
export class AppComponent {
  constructor(_i18n: I18nService, _theme: ThemeService) {} // instantiates the service early so <html lang/dir/data-theme> are set before first paint
}
