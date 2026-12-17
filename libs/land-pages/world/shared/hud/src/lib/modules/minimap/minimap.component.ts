import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, OnDestroy, viewChild } from '@angular/core';
import { WorldContextService } from '@land-pages/world/shared/world-context';
import { MINIMAP_COLORS, MINIMAP_SIZE } from '../../data/minimap.data';

@Component({
  selector: 'land-minimap',
  templateUrl: './minimap.component.html',
  styleUrl: './minimap.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MinimapComponent implements OnDestroy {
  protected worldContextService = inject(WorldContextService);
  protected size = MINIMAP_SIZE / 2;
  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('map');
  private frame = 0;

  constructor() {
    afterNextRender(() => this.drawMinimap());
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }

  private drawMinimap = (): void => {
    this.frame = requestAnimationFrame(this.drawMinimap);
    const engine = this.worldContextService.readEngine();
    const context = this.canvas().nativeElement.getContext('2d');
    if (!engine || !context) return;
    const size = this.size;
    const pose = engine.pose();
    const scale = pose.driving ? 0.9 : 0.5;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--land-accent').trim() || '#22d3ee';
    context.imageSmoothingEnabled = false;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#1d3f7a';
    context.fillRect(0, 0, size, size);
    context.translate(size / 2, size / 2);
    context.rotate(-Math.PI / 2 + pose.heading);
    context.scale(scale, scale);
    context.translate(-pose.x, -pose.z);
    context.fillStyle = '#f3d39b';
    context.beginPath();
    engine.outline.forEach((point, index) => (index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
    context.closePath();
    context.fill();
    context.fillStyle = '#78c26a';
    context.beginPath();
    engine.outline.forEach((point, index) =>
      index ? context.lineTo(point.x * 0.9, point.y * 0.9) : context.moveTo(point.x * 0.9, point.y * 0.9),
    );
    context.closePath();
    context.fill();
    context.fillStyle = '#3d3a52';
    context.fillRect(-46, -46, 92, 92);
    context.fillStyle = '#a0764d';
    const pier = engine.pier;
    context.fillRect(pier.minX, pier.minZ, pier.maxX - pier.minX, pier.maxZ - pier.minZ);
    for (const block of engine.mapBlocks) {
      context.fillStyle = MINIMAP_COLORS[block.kind];
      context.fillRect(block.x - block.w / 2, block.z - block.d / 2, block.w, block.d);
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    const angle = -Math.PI / 2 + pose.heading;
    for (const beacon of engine.beacons) {
      const dx = (beacon.x - pose.x) * scale;
      const dz = (beacon.z - pose.z) * scale;
      let x = dx * Math.cos(angle) - dz * Math.sin(angle);
      let y = dx * Math.sin(angle) + dz * Math.cos(angle);
      const distance = Math.hypot(x, y);
      const edge = size / 2 - 6;
      if (distance > edge) {
        x = (x / distance) * edge;
        y = (y / distance) * edge;
      }
      context.fillStyle = '#0b0614';
      context.fillRect(Math.round(size / 2 + x) - 3, Math.round(size / 2 + y) - 3, 6, 6);
      context.fillStyle = beacon.discovered ? '#7dff9a' : accent;
      context.fillRect(Math.round(size / 2 + x) - 2, Math.round(size / 2 + y) - 2, 4, 4);
    }
    const c = size / 2;
    context.fillStyle = '#0b0614';
    context.fillRect(c - 4, c - 3, 9, 8);
    context.fillStyle = '#ffffff';
    context.fillRect(c, c - 4, 1, 2);
    context.fillRect(c - 1, c - 2, 3, 2);
    context.fillRect(c - 2, c, 5, 2);
    context.fillRect(c - 3, c + 2, 2, 1);
    context.fillRect(c + 2, c + 2, 2, 1);
  };
}
