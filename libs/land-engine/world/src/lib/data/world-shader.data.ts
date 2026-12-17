import { ISLAND_GLSL } from '@land-engine/pixel';

export const WATER_VERTEX_SHADER = `
  varying vec3 vWorld;
  #include <fog_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

export const WATER_FRAGMENT_SHADER = `
  uniform float time;
  uniform float night;
  uniform vec3 deep;
  uniform vec3 shallow;
  uniform vec3 foam;
  uniform vec3 glint;
  varying vec3 vWorld;
  #include <fog_pars_fragment>
  ${ISLAND_GLSL}
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 p = vWorld.xz;
    float d = length(p) - islandRadius(atan(p.y, p.x));
    vec3 color = mix(shallow, deep, smoothstep(0.0, 26.0, d));
    vec2 cellSize = vec2(7.0, 2.2);
    vec2 cell = floor(p / cellSize);
    vec2 local = fract(p / cellSize);
    float seed = hash(cell);
    float life = sin(time * (0.8 + seed) + seed * 40.0);
    float dash = step(0.2, local.x) * step(local.x, 0.2 + 0.35 * max(life, 0.0)) * step(0.42, local.y) * step(local.y, 0.58);
    if (seed > 0.82 && dash > 0.0) color = mix(color, glint, 0.75);
    float band = sin(d * 1.3 - time * 1.8);
    if (d < 5.0 && band > 0.55) color = mix(color, foam, 0.85 * (1.0 - d / 5.0) + 0.15);
    if (d < 1.1) color = foam;
    float star = hash(floor(p * 0.8));
    if (night > 0.3 && star > 0.996 && sin(time * 3.0 + star * 100.0) > 0.2) color = mix(color, vec3(1.0, 0.95, 0.8), night);
    gl_FragColor = vec4(color, 1.0);
    #include <fog_fragment>
  }
`;

export const BEAM_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const BEAM_FRAGMENT_SHADER = `
  uniform vec3 color;
  uniform float opacity;
  uniform float time;
  varying vec2 vUv;
  void main() {
    float fade = pow(1.0 - vUv.y, 1.6);
    float bands = step(0.5, fract(vUv.y * 24.0 - time * 1.5)) * 0.35 + 0.65;
    gl_FragColor = vec4(color, fade * bands * opacity);
  }
`;

export const LIGHT_FRAGMENT_SHADER = `
  uniform vec3 color;
  uniform float opacity;
  varying vec2 vUv;
  void main() {
    float along = pow(vUv.y, 1.5);
    gl_FragColor = vec4(color, along * opacity);
  }
`;

export const XRAY_FRAGMENT_PARS = `
  varying vec3 vXrayWorld;
  uniform vec3 xrayCenter;
  uniform vec3 xrayDirection;
  uniform float xrayStrength;
`;

export const XRAY_FRAGMENT_MAIN = `
  if (xrayStrength > 0.5) {
    vec3 rel = vXrayWorld - xrayCenter;
    float along = dot(rel, xrayDirection);
    float side = length(rel - xrayDirection * along);
    if (along > 1.2 && side < 6.0 && vXrayWorld.y > xrayCenter.y + 1.1) discard;
  }
`;

export const XRAY_VERTEX_PARS = `
  varying vec3 vXrayWorld;
`;

export const XRAY_VERTEX_MAIN = `
  vec4 xrayLocal = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    xrayLocal = instanceMatrix * xrayLocal;
  #endif
  vXrayWorld = (modelMatrix * xrayLocal).xyz;
`;
