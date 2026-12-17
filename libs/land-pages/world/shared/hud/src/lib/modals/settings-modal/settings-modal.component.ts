import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { QUALITY_OPTIONS, WEATHER_OPTIONS, WorldContextService } from '@land-pages/world/shared/world-context';
import { TxButton } from '@tectra-ng/ui/button';
import { TxDialog } from '@tectra-ng/ui/dialog';
import { TxSelectButton } from '@tectra-ng/ui/select-button';
import { TxSlider } from '@tectra-ng/ui/slider';
import { TxToggleSwitch } from '@tectra-ng/ui/toggle-switch';

@Component({
  selector: 'land-settings-modal',
  imports: [FormsModule, TxDialog, TxSelectButton, TxSlider, TxToggleSwitch, TxButton],
  templateUrl: './settings-modal.component.html',
  styleUrl: './settings-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsModalComponent {
  protected worldContextService = inject(WorldContextService);
  protected weatherOptions = WEATHER_OPTIONS;
  protected qualityOptions = QUALITY_OPTIONS;

  protected selectQuality(value: unknown): void {
    const option = QUALITY_OPTIONS.find((item) => item.value === value);
    if (option) this.worldContextService.quality.set(option.value);
  }

  protected selectWeather(value: unknown): void {
    const option = WEATHER_OPTIONS.find((item) => item.value === value);
    if (option) this.worldContextService.weather.set(option.value);
  }

  protected changeHour(value: unknown): void {
    if (typeof value === 'number') this.worldContextService.hour.set(value);
  }

  protected changeTraffic(value: unknown): void {
    if (typeof value === 'number') this.worldContextService.traffic.set(value);
  }
}
