import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, OnDestroy, viewChild } from '@angular/core';
import { DriveHudComponent } from '@land-pages/world/drive';
import { IntroScreenComponent } from '@land-pages/world/intro';
import { MinimapComponent, SettingsModalComponent, TopbarComponent } from '@land-pages/world/shared/hud';
import { provideWorldContext, WorldContextService } from '@land-pages/world/shared/world-context';
import { TourComponent } from '@land-pages/world/tour';
import { TxToast } from '@tectra-ng/ui/toast';
import { TOAST_TOKENS } from '../../data/world-layout.data';

@Component({
  selector: 'land-world-layout',
  imports: [IntroScreenComponent, TourComponent, DriveHudComponent, TopbarComponent, MinimapComponent, SettingsModalComponent, TxToast],
  templateUrl: './world-layout.component.html',
  styleUrl: './world-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideWorldContext()],
  host: {
    '[class.world--photo]': 'worldContextService.photo()',
    '[class.world--live]': 'worldContextService.started()',
    '(window:keydown)': 'handleShortcut($event)',
  },
})
export class WorldLayoutComponent implements OnDestroy {
  protected worldContextService = inject(WorldContextService);
  protected toastTokens = TOAST_TOKENS;
  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    afterNextRender(() => void this.worldContextService.bootEngine(this.canvas().nativeElement));
  }

  ngOnDestroy(): void {
    this.worldContextService.destroyEngine();
  }

  protected handleShortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, [role="slider"], [contenteditable]')) return;
    if (!this.worldContextService.started()) {
      if ((event.key === 'Enter' || event.key === ' ') && this.worldContextService.ready()) {
        event.preventDefault();
        this.worldContextService.startWorld();
      }
      return;
    }
    if (event.key === 'Escape' && this.worldContextService.mode() === 'drive' && !this.worldContextService.settingsOpen())
      this.worldContextService.stopDriving();
    if (event.code === 'KeyP') this.worldContextService.photo.update((value) => !value);
    if (event.code === 'KeyG' && this.worldContextService.mode() === 'tour') this.worldContextService.startDriving();
  }
}
