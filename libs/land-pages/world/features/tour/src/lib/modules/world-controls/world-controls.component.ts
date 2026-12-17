import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WEATHER_OPTIONS, WorldContextService } from '@land-pages/world/shared/world-context';
import { TxIcon } from '@tectra-ng/icons';
import { TxSelectButton } from '@tectra-ng/ui/select-button';
import { TxSlider } from '@tectra-ng/ui/slider';
import { TxToggleSwitch } from '@tectra-ng/ui/toggle-switch';

@Component({
  selector: 'land-world-controls',
  imports: [FormsModule, TxSlider, TxSelectButton, TxToggleSwitch, TxIcon],
  templateUrl: './world-controls.component.html',
  styleUrl: './world-controls.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorldControlsComponent {
  protected worldContextService = inject(WorldContextService);
  protected weatherOptions = WEATHER_OPTIONS;
  protected clockLabel = computed(() => {
    const hour = this.worldContextService.autoTime() ? (this.worldContextService.telemetry()?.hour ?? 18) : this.worldContextService.hour();
    const h = Math.floor(hour) % 24;
    const m = Math.floor((hour % 1) * 60);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  });

  protected changeHour(value: unknown): void {
    if (typeof value === 'number') this.worldContextService.hour.set(value);
  }

  protected changeTraffic(value: unknown): void {
    if (typeof value === 'number') this.worldContextService.traffic.set(value);
  }

  protected selectWeather(value: unknown): void {
    const option = WEATHER_OPTIONS.find((item) => item.value === value);
    if (option) this.worldContextService.weather.set(option.value);
  }
}
