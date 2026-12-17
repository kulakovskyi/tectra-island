import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TxButton } from '@tectra-ng/ui/button';
import { TxToastService } from '@tectra-ng/ui/toast';
import { TxTooltip } from '@tectra-ng/ui/tooltip';
import { CODE_SAMPLE } from '../../data/tour.data';
import { CodeHighlightPipe } from '../../pipes/code-highlight.pipe';

@Component({
  selector: 'land-code-sample',
  imports: [TxButton, TxTooltip, CodeHighlightPipe],
  templateUrl: './code-sample.component.html',
  styleUrl: './code-sample.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CodeSampleComponent {
  private txToastService = inject(TxToastService);
  protected codeSample = CODE_SAMPLE;

  protected copyCodeSample(): void {
    void navigator.clipboard?.writeText(CODE_SAMPLE).then(
      () => this.txToastService.success('Code copied', { icon: 'copy' }),
      () => this.txToastService.error('Copy is blocked in this browser'),
    );
  }
}
