import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CAMERA_VIEW_LABELS, WorldContextService } from '@land-pages/world/shared/world-context';
import { TxIcon } from '@tectra-ng/icons';
import { TxButton } from '@tectra-ng/ui/button';
import { TxKnob } from '@tectra-ng/ui/knob';
import { TxProgressBar } from '@tectra-ng/ui/progress-bar';
import { DRIVE_KEYS, MAX_GAUGE_SPEED } from '../../data/drive.data';
import { TouchControlsComponent } from '../touch-controls/touch-controls.component';

@Component({
  selector: 'land-drive-hud',
  imports: [TxKnob, TxProgressBar, TxButton, TxIcon, TouchControlsComponent],
  templateUrl: './drive-hud.component.html',
  styleUrl: './drive-hud.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriveHudComponent {
  protected worldContextService = inject(WorldContextService);
  protected driveKeys = DRIVE_KEYS;
  protected maxGaugeSpeed = MAX_GAUGE_SPEED;
  protected cameraLabel = computed(() => CAMERA_VIEW_LABELS[this.worldContextService.cameraView()]);
  protected speed = computed(() => Math.round(this.worldContextService.telemetry()?.speed ?? 0));
  protected discoveredPercent = computed(() => {
    const telemetry = this.worldContextService.telemetry();
    return telemetry ? (telemetry.discovered / telemetry.total) * 100 : 0;
  });
  protected waypointDistance = computed(() => Math.round(this.worldContextService.telemetry()?.waypointDistance ?? 0));
  protected waypointRotation = computed(() => `rotate(${-(this.worldContextService.telemetry()?.waypointBearing ?? 0)}rad)`);
}
