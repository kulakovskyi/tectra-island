import { ISLAND_RADIUS } from '../data/island-shape.data';

export function islandRadius(theta: number): number {
  return ISLAND_RADIUS + 6 * Math.sin(3 * theta + 0.4) + 4 * Math.sin(5 * theta + 1.3) + 2.5 * Math.sin(9 * theta + 2.1);
}
