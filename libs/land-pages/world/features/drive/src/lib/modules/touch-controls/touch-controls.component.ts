import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { VirtualControl } from '@land-engine/core';
import { WorldContextService } from '@land-pages/world/shared/world-context';
import { TxIcon } from '@tectra-ng/icons';

@Component({
  selector: 'land-touch-controls',
  imports: [TxIcon],
  templateUrl: './touch-controls.component.html',
  styleUrl: './touch-controls.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TouchControlsComponent {
  private worldContextService = inject(WorldContextService);

  protected pressControl(control: VirtualControl, event: PointerEvent): void {
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    this.worldContextService.setVirtualControl(control, 1);
  }

  protected releaseControl(control: VirtualControl): void {
    this.worldContextService.setVirtualControl(control, 0);
  }
}
