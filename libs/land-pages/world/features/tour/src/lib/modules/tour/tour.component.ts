import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy } from '@angular/core';
import { LAND_LINKS } from '@land-pages/shared/tokens';
import { WORLD_CHAPTERS, WorldContextService } from '@land-pages/world/shared/world-context';
import { TxIcon } from '@tectra-ng/icons';
import { TxButton } from '@tectra-ng/ui/button';
import { TxTag } from '@tectra-ng/ui/tag';
import { TxToastService } from '@tectra-ng/ui/toast';
import { INSTALL_COMMAND, INTRO_GRACE_MS, PAGER_IDLE_MS, PAGER_LOCK_MS, PAGER_SWIPE_PX, PAGER_WHEEL_THRESHOLD } from '../../data/tour.data';
import { CodeSampleComponent } from '../code-sample/code-sample.component';
import { LiveTelemetryComponent } from '../live-telemetry/live-telemetry.component';
import { ThemePickerComponent } from '../theme-picker/theme-picker.component';
import { WorldControlsComponent } from '../world-controls/world-controls.component';

@Component({
  selector: 'land-tour',
  imports: [TxButton, TxTag, TxIcon, WorldControlsComponent, LiveTelemetryComponent, CodeSampleComponent, ThemePickerComponent],
  templateUrl: './tour.component.html',
  styleUrl: './tour.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.tour--fresh]': 'fresh',
    '(window:wheel)': 'handleWheel($event)',
    '(window:keydown)': 'handleKey($event)',
    '(window:touchstart)': 'handleTouchStart($event)',
    '(window:touchend)': 'handleTouchEnd($event)',
  },
})
export class TourComponent implements OnDestroy {
  protected worldContextService = inject(WorldContextService);
  protected landLinks = inject(LAND_LINKS);
  private txToastService = inject(TxToastService);
  protected chapters = WORLD_CHAPTERS;
  protected installCommand = INSTALL_COMMAND;
  protected activeChapter = computed(() => this.worldContextService.chapter());
  protected isLastChapter = computed(() => this.activeChapter() === WORLD_CHAPTERS.length - 1);
  private wheelDelta = 0;
  private lockedUntil = 0;
  private idleTimer = 0;
  private wheelLocked = false;
  private touchStartY: number | null = null;
  protected fresh = performance.now() - this.worldContextService.startedAt() < INTRO_GRACE_MS;

  ngOnDestroy(): void {
    clearTimeout(this.idleTimer);
  }

  protected goToChapter(index: number): void {
    this.worldContextService.goToChapter(index);
  }

  protected handleWheel(event: WheelEvent): void {
    if (this.canScrollInside(event.target, event.deltaY)) return;
    clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => {
      this.wheelLocked = false;
      this.wheelDelta = 0;
    }, PAGER_IDLE_MS);
    if (this.wheelLocked || performance.now() < this.lockedUntil) return;
    this.wheelDelta += event.deltaY;
    if (Math.abs(this.wheelDelta) < PAGER_WHEEL_THRESHOLD) return;
    this.stepChapter(Math.sign(this.wheelDelta));
    this.wheelDelta = 0;
    this.wheelLocked = true;
  }

  protected handleKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && target !== document.body && target !== document.documentElement) return;
    const steps: Record<string, number> = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 };
    if (event.key in steps) {
      event.preventDefault();
      this.stepChapter(steps[event.key]);
    } else if (event.key === 'Home') {
      this.goToChapter(0);
    } else if (event.key === 'End') {
      this.goToChapter(WORLD_CHAPTERS.length - 1);
    }
  }

  protected handleTouchStart(event: TouchEvent): void {
    this.touchStartY = event.touches[0]?.clientY ?? null;
  }

  protected handleTouchEnd(event: TouchEvent): void {
    if (this.touchStartY === null) return;
    const distance = this.touchStartY - (event.changedTouches[0]?.clientY ?? this.touchStartY);
    this.touchStartY = null;
    if (Math.abs(distance) > PAGER_SWIPE_PX && !this.canScrollInside(event.target, distance)) this.stepChapter(Math.sign(distance));
  }

  protected copyInstallCommand(): void {
    void navigator.clipboard?.writeText(INSTALL_COMMAND).then(
      () => this.txToastService.success('Command copied. Paste it into your terminal', { icon: 'copy' }),
      () => this.txToastService.error('Copy is blocked in this browser'),
    );
  }

  private stepChapter(direction: number): void {
    const next = this.activeChapter() + direction;
    if (next < 0 || next >= WORLD_CHAPTERS.length) return;
    this.lockedUntil = performance.now() + PAGER_LOCK_MS;
    this.goToChapter(next);
  }

  private canScrollInside(target: EventTarget | null, delta: number): boolean {
    const panel = target instanceof HTMLElement ? target.closest<HTMLElement>('.tour__panel, tx-dialog, .tx-dialog') : null;
    if (!panel) return false;
    if (panel.matches('tx-dialog, .tx-dialog')) return true;
    if (panel.scrollHeight <= panel.clientHeight) return false;
    return delta > 0 ? panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1 : panel.scrollTop > 0;
  }
}
