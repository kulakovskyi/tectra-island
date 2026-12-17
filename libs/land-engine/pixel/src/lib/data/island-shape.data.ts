export const ISLAND_RADIUS = 82;

export const ISLAND_GLSL = `
  float islandRadius(float a) {
    return 82.0 + 6.0 * sin(3.0 * a + 0.4) + 4.0 * sin(5.0 * a + 1.3) + 2.5 * sin(9.0 * a + 2.1);
  }
`;
