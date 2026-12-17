import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LAND_LINKS } from '@land-pages/shared/tokens';
import { WORLD_CHAPTERS, WorldContextService } from '@land-pages/world/shared/world-context';
import { TxIcon } from '@tectra-ng/icons';
import { TxButton } from '@tectra-ng/ui/button';
import { TxTooltip } from '@tectra-ng/ui/tooltip';

@Component({
  selector: 'land-topbar',
  imports: [TxButton, TxTooltip, TxIcon],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopbarComponent {
  protected worldContextService = inject(WorldContextService);
  protected landLinks = inject(LAND_LINKS);
  protected chapters = WORLD_CHAPTERS;

  protected goToChapter(index: number): void {
    this.worldContextService.goToChapter(index);
  }

  protected toggleSound(): void {
    this.worldContextService.sound.update((value) => !value);
  }
}
