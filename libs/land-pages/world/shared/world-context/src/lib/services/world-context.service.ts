import { DOCUMENT } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { computed, effect, inject, Injectable, isDevMode, signal, untracked } from '@angular/core';
import { CameraView, Quality, Telemetry, VirtualControl, Weather } from '@land-engine/core';
import { CityEngine, DEFAULT_QUALITY } from '@land-engine/runtime';
import { TxThemeService } from '@tectra-ng/core/config';
import { TECTRA_STYLES } from '@tectra-ng/themes';
import { ACCENT_PALETTES, TectraAccent } from '@tectra-ng/tokens';
import { TxToastService } from '@tectra-ng/ui/toast';
import { CRASH_WORDS, CRASH_WORDS_HEAVY, DEFAULT_TRAFFIC, SITE_TAGLINE, SITE_TITLE, WORLD_CHAPTERS } from '../data/world-options.data';
import { StyleName } from '../types/world-context.interface';

@Injectable()
export class WorldContextService {
  private txThemeService = inject(TxThemeService);
  private txToastService = inject(TxToastService);
  private document = inject(DOCUMENT);
  private title = inject(Title);
  private engine: CityEngine | null = null;

  readonly progress = signal(0);
  readonly loadingLabel = signal('Booting the engine');
  readonly ready = signal(false);
  readonly started = signal(false);
  readonly startedAt = signal(0);
  readonly failed = signal('');
  readonly mode = signal<'tour' | 'drive'>('tour');
  readonly chapter = signal(0);
  readonly telemetry = signal<Telemetry | null>(null);
  readonly quality = signal<Quality>(DEFAULT_QUALITY);
  readonly weather = signal<Weather>('clear');
  readonly autoTime = signal(true);
  readonly hour = signal(18.5);
  readonly traffic = signal(DEFAULT_TRAFFIC);
  readonly neon = signal(true);
  readonly sound = signal(true);
  readonly accent = signal<TectraAccent>('cyan');
  readonly style = signal<StyleName>('edge');
  readonly photo = signal(false);
  readonly settingsOpen = signal(false);
  readonly cameraView = signal<CameraView>('chase');
  readonly crashWord = signal('');
  readonly pageTitle = computed(() => {
    if (!this.started() || this.chapter() === 0) return `${SITE_TITLE} — ${SITE_TAGLINE}`;
    if (this.mode() === 'drive') return `Free roam — ${SITE_TITLE}`;
    return `${WORLD_CHAPTERS[this.chapter()].district} — ${SITE_TITLE}`;
  });
  readonly crashCount = signal(0);
  private crashTimer = 0;

  constructor() {
    effect(() => {
      const weather = this.weather();
      untracked(() => this.engine?.setWeather(weather));
    });
    effect(() => {
      const hour = this.autoTime() ? null : this.hour();
      untracked(() => this.engine?.setHour(hour));
    });
    effect(() => {
      const traffic = this.traffic();
      untracked(() => this.engine?.setTraffic(traffic));
    });
    effect(() => {
      const neon = this.neon();
      untracked(() => this.engine?.setNeon(neon));
    });
    effect(() => {
      const sound = this.sound();
      untracked(() => this.engine?.setSound(sound));
    });
    effect(() => {
      const view = this.cameraView();
      untracked(() => this.engine?.setCameraView(view));
    });
    effect(() => {
      const quality = this.quality();
      untracked(() => {
        if (this.ready()) this.engine?.setQuality(quality);
      });
    });
    effect(() => {
      const accent = this.accent();
      untracked(() => this.applyAccent(accent));
    });
    effect(() => {
      const style = TECTRA_STYLES[this.style()];
      untracked(() => this.txThemeService.updateTheme({ style }));
    });
    effect(() => {
      const pageTitle = this.pageTitle();
      untracked(() => this.title.setTitle(pageTitle));
    });
    effect(() => {
      const driving = this.mode() === 'drive';
      untracked(() => this.document.documentElement.classList.toggle('land-driving', driving));
    });
  }

  async bootEngine(canvas: HTMLCanvasElement): Promise<void> {
    try {
      const engine = new CityEngine(canvas, {
        telemetry: (data) => this.telemetry.set(data),
        discovered: (district, count, total) => this.announceDistrict(district.caption, count, total),
        qualityChanged: (quality) => this.syncQuality(quality),
        crashed: (strength) => this.announceCrash(strength),
      });
      this.engine = engine;
      if (isDevMode()) Object.assign(this.document.defaultView ?? {}, { landEngine: engine });
      engine.setAccent(ACCENT_PALETTES[this.accent()][400]);
      engine.setTraffic(this.traffic());
      await engine.init((value, label) => {
        this.progress.set(Math.round(value * 100));
        this.loadingLabel.set(label);
      });
      this.ready.set(true);
    } catch (error) {
      console.error(error);
      this.failed.set('Your browser could not start WebGL. Try a recent Chrome, Edge, Safari or Firefox with hardware acceleration on.');
    }
  }

  startWorld(): void {
    if (!this.engine || this.started()) return;
    this.started.set(true);
    this.startedAt.set(performance.now());
    this.engine.start();
    this.engine.setSound(this.sound());
  }

  startDriving(): void {
    if (!this.engine) return;
    this.mode.set('drive');
    this.engine.enterDrive();
    const remaining = this.engine.beacons.filter((beacon) => !beacon.discovered).length;
    if (this.document.defaultView?.matchMedia('(max-width: 760px)').matches) return;
    this.txToastService.show({
      severity: 'info',
      title: 'Free roam',
      text: remaining ? `Find ${remaining} light beams. W A S D to drive, Shift to boost.` : 'Every district found. Enjoy the ride.',
      icon: 'car',
      life: 5000,
    });
  }

  stopDriving(): void {
    if (!this.engine) return;
    this.mode.set('tour');
    this.engine.exitDrive();
  }

  rotateCamera(direction: number): void {
    this.engine?.rotateView(direction);
  }

  goToChapter(index: number): void {
    const chapter = Math.max(0, Math.min(WORLD_CHAPTERS.length - 1, index));
    this.chapter.set(chapter);
    this.engine?.setTourProgress(chapter);
  }

  cycleCameraView(): void {
    if (this.engine) this.cameraView.set(this.engine.cycleCamera());
  }

  setVirtualControl(control: VirtualControl, value: number): void {
    this.engine?.setVirtual(control, value);
  }

  resetDistricts(): void {
    this.engine?.resetDiscoveries();
    this.txToastService.info('Districts reset. Go find them again.', { icon: 'flag' });
  }

  enterPhotoMode(): void {
    this.settingsOpen.set(false);
    this.photo.set(true);
    this.txToastService.info('Photo mode. Press P to bring the interface back.', { icon: 'image' });
  }

  readEngine(): CityEngine | null {
    return this.engine;
  }

  destroyEngine(): void {
    this.engine?.dispose();
    this.engine = null;
  }

  private applyAccent(accent: TectraAccent): void {
    const hex = ACCENT_PALETTES[accent][400];
    this.txThemeService.updateTheme({ primary: accent });
    this.engine?.setAccent(hex);
    this.document.documentElement.style.setProperty('--land-accent', hex);
    this.document.documentElement.style.setProperty('--land-accent-soft', `${hex}40`);
  }

  private announceDistrict(caption: string, count: number, total: number): void {
    this.txToastService.success(caption, { title: `District found · ${count}/${total}`, icon: 'flag', life: 4500 });
    if (count === total) {
      this.txToastService.show({
        severity: 'info',
        title: 'Island complete',
        text: 'Every district found. Next stop: ng add tectra-ng',
        icon: 'star',
        life: 7000,
      });
    }
  }

  private announceCrash(strength: number): void {
    this.crashCount.update((count) => count + 1);
    const words = strength > 9 ? CRASH_WORDS_HEAVY : CRASH_WORDS;
    this.crashWord.set(words[Math.floor(Math.random() * words.length)]);
    clearTimeout(this.crashTimer);
    this.crashTimer = window.setTimeout(() => this.crashWord.set(''), 900);
  }

  private syncQuality(quality: Quality): void {
    if (this.ready() && quality !== this.quality())
      this.txToastService.info(`Pixels set to ${quality} to keep it smooth`, { icon: 'gauge' });
    this.quality.set(quality);
  }
}
