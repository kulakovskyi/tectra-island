import { Routes } from '@angular/router';

export const appRoutes: Routes = [
  { path: '', loadChildren: () => import('@land-pages/world/shell').then((m) => m.WORLD_ROUTES) },
  { path: '**', redirectTo: '' },
];
