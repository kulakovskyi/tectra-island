import { Routes } from '@angular/router';

export const WORLD_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('../modules/world-layout/world-layout.component').then((m) => m.WorldLayoutComponent),
  },
];
