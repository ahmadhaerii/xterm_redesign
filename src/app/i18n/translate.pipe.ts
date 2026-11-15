import { ChangeDetectorRef, OnDestroy, Pipe, PipeTransform } from '@angular/core';
import { Subscription } from 'rxjs';
import { I18nService } from './i18n.service';
import { I18nKey } from './en';

/** {{ 'nav.fare' | t }}  or  {{ 'x.key' | t: { n: 3 } }}. Re-renders on language change, also inside OnPush components. */
@Pipe({ name: 't', standalone: true, pure: false })
export class TranslatePipe implements PipeTransform, OnDestroy {
  private sub: Subscription;
  constructor(private i18n: I18nService, cdr: ChangeDetectorRef) {
    this.sub = i18n.lang$.subscribe(() => cdr.markForCheck());
  }
  transform(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key as I18nKey, params);
  }
  ngOnDestroy(): void { this.sub.unsubscribe(); }
}
