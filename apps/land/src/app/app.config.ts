import { ApplicationConfig } from '@angular/core';
import { provideLandCore } from '@land-pages/shared/app-core';
import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [provideLandCore({ routes: appRoutes, links: environment.links })],
};
