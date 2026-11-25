import { Routes } from '@angular/router';
import { ShellComponent } from './layout/shell.component';
import { PlaceholderComponent } from './pages/placeholder.component';
import { LoginComponent } from './pages/login.component';
import { ReservationComponent } from './pages/reservation/reservation.component';
import { PassengerComponent } from './pages/reservation/passenger.component';
import { ContactComponent } from './pages/reservation/contact.component';
import { TimeLimitComponent } from './pages/reservation/time-limit.component';
import { SsrComponent } from './pages/reservation/ssr.component';
import { EotComponent } from './pages/reservation/eot.component';
import { TicketingComponent } from './pages/ticketing/ticketing.component';
import { FareComponent } from './pages/fare/fare.component';
import { ControlComponent } from './pages/control/control.component';
import { SegmentComponent } from './pages/reservation/segment.component';

const page = (title: string) => ({ component: PlaceholderComponent, data: { title } });

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: '',
    component: ShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'reservation/new' },
      {
        path: 'reservation/new',
        component: ReservationComponent,
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'segment' },
          { path: 'segment', component: SegmentComponent },                 // S4
          { path: 'passenger', component: PassengerComponent },                      // S5
          { path: 'contact', component: ContactComponent },                          // S6
          { path: 'time-limit', component: TimeLimitComponent },                    // S6
          { path: 'ssr', component: SsrComponent },                              // S7
          { path: 'eot', component: EotComponent },                                  // S7
        ],
      },
      { path: 'reservation/control', component: ControlComponent },
      { path: 'ticketing', component: TicketingComponent },
      { path: 'fare', component: FareComponent },                               // S8
      { path: 'terminal', ...page('nav.terminal') },
      { path: 'import-excel', ...page('nav.importExcel') },
      { path: 'settings', ...page('nav.settings') },
    ],
  },
  { path: '**', redirectTo: '' },
];
