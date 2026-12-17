import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { WorldContextService } from '@land-pages/world/shared/world-context';
import { TxKnob } from '@tectra-ng/ui/knob';
import { TxProgressBar } from '@tectra-ng/ui/progress-bar';

@Component({
  selector: 'land-live-telemetry',
  imports: [TxKnob, TxProgressBar, DecimalPipe],
  templateUrl: './live-telemetry.component.html',
  styleUrl: './live-telemetry.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LiveTelemetryComponent {
  protected worldContextService = inject(WorldContextService);
  protected framesPerSecond = computed(() => Math.round(this.worldContextService.telemetry()?.fps ?? 0));
}
