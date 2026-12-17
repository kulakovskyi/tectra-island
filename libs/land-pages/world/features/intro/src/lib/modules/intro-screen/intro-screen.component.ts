import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { LOADING_TIPS, WorldContextService } from '@land-pages/world/shared/world-context';
import { TxIcon } from '@tectra-ng/icons';
import { TxButton } from '@tectra-ng/ui/button';
import { TxProgressBar } from '@tectra-ng/ui/progress-bar';

@Component({
  selector: 'land-intro-screen',
  imports: [TxProgressBar, TxButton, TxIcon],
  templateUrl: './intro-screen.component.html',
  styleUrl: './intro-screen.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IntroScreenComponent implements OnDestroy {
  protected worldContextService = inject(WorldContextService);
  protected titleLetters = 'TECTRA'.split('');
  private tipIndex = signal(Math.floor(Math.random() * LOADING_TIPS.length));
  protected tip = computed(() => LOADING_TIPS[this.tipIndex() % LOADING_TIPS.length]);
  private tipTimer = setInterval(() => this.tipIndex.update((index) => index + 1), 3800);

  ngOnDestroy(): void {
    clearInterval(this.tipTimer);
  }
}
