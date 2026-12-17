import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ACCENT_OPTIONS, STYLE_OPTIONS, WorldContextService } from '@land-pages/world/shared/world-context';
import { TxButton } from '@tectra-ng/ui/button';
import { TxProgressBar } from '@tectra-ng/ui/progress-bar';
import { TxSelectButton, TxSelectButtonItemTemplate } from '@tectra-ng/ui/select-button';
import { TxTag } from '@tectra-ng/ui/tag';
import { TxTooltip } from '@tectra-ng/ui/tooltip';

@Component({
  selector: 'land-theme-picker',
  imports: [TxSelectButton, TxSelectButtonItemTemplate, TxTooltip, TxButton, TxTag, TxProgressBar],
  templateUrl: './theme-picker.component.html',
  styleUrl: './theme-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemePickerComponent {
  protected worldContextService = inject(WorldContextService);
  protected accentOptions = ACCENT_OPTIONS;
  protected styleOptions = STYLE_OPTIONS;

  protected selectAccent(value: unknown): void {
    const option = ACCENT_OPTIONS.find((item) => item.value === value);
    if (option) this.worldContextService.accent.set(option.value);
  }

  protected selectStyle(value: unknown): void {
    const option = STYLE_OPTIONS.find((item) => item.value === value);
    if (option) this.worldContextService.style.set(option.value);
  }
}
