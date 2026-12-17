import { EnvironmentProviders, makeEnvironmentProviders, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { LAND_LINKS } from '@land-pages/shared/tokens';
import { provideTxBrandIcons } from '@tectra-ng/brand-icons';
import { provideTectra } from '@tectra-ng/core/config';
import { provideTxIcons, TX_ICONS } from '@tectra-ng/icons';
import { LAND_PRESET, LAND_STYLES } from '../data/land-theme.data';
import { LandCoreConfig } from '../types/land-core.interface';

export function provideLandCore(config: LandCoreConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideBrowserGlobalErrorListeners(),
    provideRouter(config.routes, withComponentInputBinding()),
    provideTectra({ preset: LAND_PRESET, styles: LAND_STYLES, mode: 'dark', ripple: true }),
    provideTxIcons(TX_ICONS),
    provideTxBrandIcons(),
    { provide: LAND_LINKS, useValue: config.links },
  ]);
}
