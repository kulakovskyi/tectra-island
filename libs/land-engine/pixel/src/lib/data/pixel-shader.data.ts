export const PIXEL_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const PIXEL_FRAGMENT_SHADER = `
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform sampler2D tNormal;
  uniform vec2 resolution;
  uniform float depthRange;
  uniform float levels;
  uniform float outline;
  uniform float highlight;
  uniform vec3 tint;
  uniform float vignette;
  varying vec2 vUv;

  float depthAt(vec2 uv) { return texture2D(tDepth, uv).r * depthRange; }
  vec3 normalAt(vec2 uv) { return texture2D(tNormal, uv).rgb * 2.0 - 1.0; }


  void main() {
    vec2 texel = 1.0 / resolution;
    vec4 color = texture2D(tColor, vUv);
    float depth = depthAt(vUv);
    vec3 normal = normalAt(vUv);
    float depthDiff = 0.0;
    float normalDiff = 0.0;
    vec2 offsets[4];
    offsets[0] = vec2(0.0, texel.y);
    offsets[1] = vec2(0.0, -texel.y);
    offsets[2] = vec2(texel.x, 0.0);
    offsets[3] = vec2(-texel.x, 0.0);
    for (int i = 0; i < 4; i++) {
      float d = depthAt(vUv + offsets[i]);
      depthDiff += clamp(d - depth, 0.0, 1.0);
      vec3 n = normalAt(vUv + offsets[i]);
      vec3 delta = normal - n;
      float bias = dot(delta, vec3(-0.577, 0.577, 0.577));
      float indicator = step(-0.05, depth - d) * 0.0 + step(d - depth, 0.05);
      normalDiff += clamp(smoothstep(-0.01, 0.01, bias) * length(delta) * indicator, 0.0, 1.0);
    }
    vec3 c = color.rgb;
    bool background = depth > depthRange * 0.999;
    if (!background) {
      if (depthDiff > 0.35) c *= outline;
      else if (normalDiff > 0.45) c *= highlight;
    }
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 g = gl_FragColor.rgb * tint;
    vec2 p = vUv - 0.5;
    g *= 1.0 - vignette * dot(p, p) * 1.6;
    g = floor(g * levels + 0.5) / levels;
    gl_FragColor = vec4(clamp(g, 0.0, 1.0), 1.0);
  }
`;
