export const RAIN_VERTEX_SHADER = `
  attribute float tail;
  uniform float time;
  uniform vec3 center;
  varying float vTail;
  void main() {
    vTail = tail;
    vec3 base = center - vec3(45.0, 0.0, 45.0);
    vec3 w;
    w.x = base.x + mod(position.x - base.x - time * 2.0, 90.0);
    w.y = mod(position.y - time * 34.0, 46.0);
    w.z = base.z + mod(position.z - base.z, 90.0);
    w.y += tail * 1.6;
    w.x += tail * 0.3;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;

export const RAIN_FRAGMENT_SHADER = `
  uniform float opacity;
  varying float vTail;
  void main() {
    gl_FragColor = vec4(0.75, 0.82, 1.0, opacity * (0.3 + 0.7 * vTail));
  }
`;
