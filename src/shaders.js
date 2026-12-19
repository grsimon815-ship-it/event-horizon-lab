export const VERTEX_SHADER = `#version 300 es
precision highp float;

const vec2 QUAD[4] = vec2[](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0,  1.0)
);

out vec2 vUv;

void main() {
  vec2 pos = QUAD[gl_VertexID];
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uCamPos;
uniform mat3 uCamMat;
uniform float uMass;
uniform float uSpin;
uniform float uDensity;
uniform float uDoppler;
uniform vec3 uTintHot;
uniform vec3 uTintCool;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.05 + vec3(13.1, 7.7, 5.3);
    a *= 0.5;
  }
  return v;
}

vec3 starfield(vec3 dir) {
  vec3 p = dir * 140.0;
  float s = pow(max(0.0, noise(p) * 1.12 - 0.12), 26.0);
  float s2 = pow(max(0.0, noise(dir * 65.0 + 9.2)), 18.0);
  vec3 nebula = mix(vec3(0.02, 0.04, 0.09), vec3(0.08, 0.05, 0.14), fbm(dir * 3.0));
  vec3 starCol = mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.85, 0.65), hash(floor(p)));
  return nebula * 0.45 + starCol * (s * 4.5 + s2 * 1.2);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
  vec3 ro = uCamPos;
  vec3 rd = normalize(uCamMat * vec3(uv, 1.35));

  float rs = uMass;
  float diskInner = rs * 2.15;
  float diskOuter = rs * 7.8;

  vec3 pos = ro;
  vec3 vel = rd;
  vec3 accum = vec3(0.0);
  float transmittance = 1.0;
  bool absorbed = false;

  const int STEPS = 140;
  for (int i = 0; i < STEPS; i++) {
    float r = length(pos);
    if (r < rs * 1.02) {
      absorbed = true;
      break;
    }
    if (r > 36.0 && dot(pos, vel) > 0.0) {
      break;
    }

    // Geodesic light bending approximation
    float stepSize = clamp(r * 0.075, 0.04, 0.45);
    vec3 accel = -1.5 * rs * pos / pow(max(r, 0.1), 3.0);
    vel = normalize(vel + accel * stepSize);
    vec3 nextPos = pos + vel * stepSize;

    // Accretion disk volumetric slab around y = 0
    float diskHeight = 0.18 * rs * (1.0 + 0.12 * r);
    if (abs(pos.y) < diskHeight * 2.5 && r > diskInner && r < diskOuter) {
      float radialFade = smoothstep(diskInner, diskInner + 0.6 * rs, r) *
                         (1.0 - smoothstep(diskOuter - 2.0 * rs, diskOuter, r));
      float verticalFade = exp(-pow(pos.y / diskHeight, 2.0));

      float angle = atan(pos.z, pos.x);
      float kepler = uSpin * 1.4 / pow(max(r, 0.5), 0.75);
      float swirl = angle + uTime * kepler + 2.8 / (r * 0.45 + 0.3);

      vec3 sampleCoord = vec3(cos(swirl) * r * 0.75, pos.y * 2.0, sin(swirl) * r * 0.75);
      float turb = fbm(sampleCoord * 1.35);
      float rings = 0.65 + 0.35 * sin(r * 5.2 - uTime * 1.4 + turb * 3.0);
      float density = radialFade * verticalFade * turb * rings * uDensity;

      // Relativistic Doppler beaming
      vec3 tangent = normalize(vec3(-pos.z, 0.0, pos.x));
      float vDot = dot(tangent, -vel);
      float doppler = clamp(1.0 + uDoppler * 0.55 * vDot, 0.25, 2.2);

      float temp = clamp(1.0 - (r - diskInner) / (diskOuter - diskInner), 0.0, 1.0);
      vec3 diskCol = mix(uTintCool, uTintHot, pow(temp, 1.4));
      diskCol *= pow(doppler, 2.2);

      float alpha = clamp(density * stepSize * 2.4, 0.0, 0.9);
      accum += transmittance * diskCol * alpha * 1.9;
      transmittance *= (1.0 - alpha * 0.75);
      if (transmittance < 0.02) break;
    }

    // Subtle photon-ring glow near 1.5 * rs
    float photonDist = abs(r - 1.52 * rs);
    accum += transmittance * uTintHot * exp(-photonDist * 7.5) * 0.022 * stepSize;

    pos = nextPos;
  }

  vec3 bg = absorbed ? vec3(0.0) : starfield(vel);
  vec3 color = accum + transmittance * bg;

  // ACES-inspired tone mapping + gamma
  color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));

  fragColor = vec4(color, 1.0);
}
`;
