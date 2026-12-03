// Shaders del hero: agua (fondo), partículas de las especies y burbujas.
// La función `surf` (altura de la superficie del mar en coordenadas de
// pantalla) es la misma en los tres, así todo sabe de qué lado del agua está.

export const SURF = /* glsl */ `
uniform float uWL;      // nivel del mar (0 = abajo, 1 = arriba de la pantalla)
uniform float uAspect;
float surf(float x, float t){
  return uWL
    - 0.022*(x/uAspect - 0.5)          // leve inclinación de cámara (como Convex)
    + 0.0105*sin(x*4.6 + t*0.85)
    + 0.0060*sin(x*10.5 - t*1.35 + 1.3)
    + 0.0032*sin(x*22.0 + t*2.2)
    + 0.0018*sin(x*47.0 - t*3.0);
}
`;

export const waterVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const waterFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uMouse;   // puntero en uv
${SURF}

// cáusticas (iteración clásica de "water turbulence")
float caustic(vec2 p, float t){
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++){
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=a*vnoise(p); p*=2.03; a*=0.5; } return v; }

// cielo de día, frío (también se usa para el reflejo en la superficie)
const float HZ = 0.80; // horizonte (uv.y)
vec3 sky(float x, float y, float t){
  float k = clamp((y - HZ) / (1.0 - HZ), 0.0, 1.0);
  vec3 c = mix(vec3(0.82, 0.88, 0.93), vec3(0.55, 0.70, 0.86), smoothstep(0.0, 0.5, k));
  c = mix(c, vec3(0.30, 0.47, 0.70), smoothstep(0.45, 1.0, k));
  vec2 cp = vec2(x * 1.4 + t * 0.006, y * 7.0);
  float n = fbm(cp * 1.6) * 0.7 + fbm(cp * 4.0 + 7.0) * 0.3;
  float cl = smoothstep(0.45, 0.75, n);
  vec3 cloud = mix(vec3(0.95, 0.97, 1.0), vec3(0.62, 0.70, 0.80), smoothstep(0.65, 0.85, n) * k);
  c = mix(c, cloud, cl * 0.75);
  // resplandor del sol (sin disco)
  float sd = length(vec2(x - uAspect * 0.66, y - HZ - 0.06));
  c += vec3(1.0, 0.97, 0.9) * exp(-sd * 7.0) * 0.35;
  return c;
}

void main(){
  vec2 uv = vUv;
  float x = uv.x * uAspect;
  float h = surf(x, uTime);
  vec3 col;

  if (uv.y > HZ) {
    // ── cielo
    col = sky(x, uv.y, uTime);
  } else if (uv.y > h) {
    // ── superficie del mar vista en perspectiva hasta el horizonte (reflejos del cielo)
    float v = clamp((HZ - uv.y) / max(HZ - h, 0.001), 0.0, 1.0); // 0 horizonte → 1 cerca
    float dist = 1.0 / (v * 1.6 + 0.04);
    vec2 wp = vec2((x - uAspect * 0.5) * dist, dist);
    float n1 = fbm(vec2(wp.x * 0.9 + uTime * 0.05, wp.y * 2.6 - uTime * 0.25));
    float n2 = fbm(vec2(wp.x * 2.3 - uTime * 0.08, wp.y * 6.0 + uTime * 0.4));
    float wave = n1 * 0.65 + n2 * 0.35;
    // reflejo: el cielo cerca del horizonte, más alto en las crestas
    float ry = HZ + 0.01 + (1.0 - v) * 0.05 + wave * 0.12 * (0.4 + v);
    vec3 refl = sky(x + (wave - 0.5) * 0.15, ry, uTime);
    vec3 trough = vec3(0.16, 0.30, 0.48);
    col = mix(refl, trough, smoothstep(0.42, 0.25, wave) * (0.35 + 0.5 * v));
    // camino de luz del sol
    float sx = x - uAspect * 0.66;
    float path = exp(-pow(sx / (0.025 + 0.32 * v), 2.0));
    col += vec3(1.0, 0.98, 0.94) * path * pow(smoothstep(0.45, 0.85, n2), 2.0) * 1.1;
    // bruma en el horizonte
    col = mix(col, sky(x, HZ + 0.01, uTime), (1.0 - smoothstep(0.0, 0.18, v)) * 0.6);
    // cerca de la cámara, la superficie se ve gruesa y vidriosa
    col *= 0.9 + 0.2 * smoothstep(0.75, 1.0, v) * (wave - 0.3);
  } else {
    // ── bajo el agua: azul profundo, bruma y luz muy suave (Convex)
    float d = clamp((h - uv.y) / h, 0.0, 1.0);
    vec3 top  = vec3(0.07, 0.20, 0.47);
    vec3 mid  = vec3(0.04, 0.13, 0.36);
    vec3 deep = vec3(0.015, 0.05, 0.18);
    col = mix(top, mid, smoothstep(0.0, 0.5, d));
    col = mix(col, deep, smoothstep(0.4, 1.0, d));

    vec2 hp = vec2(x * 1.3 + uTime * 0.015, uv.y * 1.8 - uTime * 0.01);
    float haze = fbm(hp * 2.0);
    col += vec3(0.12, 0.25, 0.55) * (haze - 0.45) * 0.30;

    // rayos tenues
    float ang = (x - uAspect * 0.62) + (h - uv.y) * 0.5;
    float rn = fbm(vec2(ang * 3.0, uTime * 0.05));
    float rays = pow(0.5 + 0.5 * sin(ang * 6.0 + rn * 2.5 + uTime * 0.12), 6.0);
    rays *= (1.0 - smoothstep(0.0, 0.7, d)) * 0.10;
    col += vec3(0.55, 0.70, 1.0) * rays;

    // cáusticas apenas, pegadas a la superficie
    vec2 cp = vec2(x, uv.y) * 4.6 + (uMouse - 0.5) * 0.15;
    float cs = caustic(mod(cp * 6.2831, 6.2831) - 250.0, uTime * 0.38);
    col += vec3(0.6, 0.75, 1.0) * cs * 0.06 * (1.0 - smoothstep(0.0, 0.25, d));

    // cara inferior de la superficie: refleja el atardecer (franja naranja) y se oscurece
    float under = h - uv.y;
    float glow = exp(-under * 70.0);
    col = mix(col, vec3(0.55, 0.72, 0.92), glow * 0.55);
    col *= 1.0 - 0.35 * exp(-under * 400.0);
  }

  // línea de la superficie: oscura y fina con brillo cálido
  float ad = abs(uv.y - h);
  col = mix(col, vec3(0.05, 0.09, 0.18), (1.0 - smoothstep(0.0, 0.0025, ad)) * 0.7);
  col += vec3(0.8, 0.9, 1.0) * (1.0 - smoothstep(0.0025, 0.006, ad)) * step(uv.y, h) * 0.25;

  // viñeta + grano
  vec2 q = uv - 0.5;
  col *= 1.0 - 0.38 * dot(q * vec2(1.0, 1.2), q * vec2(1.0, 1.2)) * 1.8;
  col += (hash(uv * 900.0 + uTime) - 0.5) * 0.022;
  gl_FragColor = vec4(col, 1.0);
}
`;

export const particleVert = /* glsl */ `
attribute vec4 aFrom;   // xyz + brillo (especie de origen)
attribute vec4 aTo;     // xyz + brillo (especie destino)
attribute vec3 aRand;
uniform float uTime;
uniform float uMix;     // 0 → 1 durante el morph
uniform vec4 uXfA;      // x, y, ancho, inclinación
uniform vec4 uXfB;
uniform float uFlipA;
uniform float uFlipB;
uniform float uRotY;    // paralaje con el mouse
uniform vec2 uMouse;    // puntero en coordenadas de mundo
uniform float uRepel;
uniform float uSize;
uniform float uPixelRatio;
varying float vB;
varying float vAbove;
varying float vFade;
${SURF}

vec3 place(vec4 p, vec4 xf, float flip){
  vec3 q = vec3(p.x * flip, p.y, p.z) * xf.z;
  float c = cos(uRotY), s = sin(uRotY);
  q = vec3(c * q.x + s * q.z, q.y, -s * q.x + c * q.z);
  float ct = cos(xf.w), st = sin(xf.w);
  q.xy = mat2(ct, st, -st, ct) * q.xy;
  return q + vec3(xf.xy, 0.0);
}

void main(){
  // cada partícula arranca con un retraso distinto → el animal se desarma en ola
  float delay = aRand.x * 0.42;
  float t = smoothstep(delay, delay + 0.58, uMix);
  float e = t * t * (3.0 - 2.0 * t);

  vec3 a = place(aFrom, uXfA, uFlipA);
  vec3 b = place(aTo,   uXfB, uFlipB);
  vec3 p = mix(a, b, e);

  // en el medio del viaje se dispersan hacia arriba, como burbujas
  vec3 dir = normalize(aRand * 2.0 - 1.0 + vec3(0.0, 0.9, 0.0));
  float burst = sin(3.14159 * t);
  p += dir * burst * (0.45 + aRand.y * 1.1);
  p.x += burst * 0.25 * sin(uTime * 3.0 + aRand.z * 20.0);

  // nado / respiración en reposo
  p.x += 0.022 * sin(uTime * 1.1 + p.y * 2.6 + aRand.z * 6.28);
  p.y += 0.018 * sin(uTime * 0.8 + p.x * 1.7);

  // el puntero aparta las partículas
  vec2 dm = p.xy - uMouse;
  float dd = length(dm);
  float f = smoothstep(0.6, 0.0, dd) * uRepel;
  p.xy += (dm / max(dd, 0.0001)) * f * 0.32;
  p.z  += f * 0.5 * (aRand.y - 0.5);

  vB = mix(aFrom.w, aTo.w, e);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  // ¿está arriba o abajo del agua? (en pantalla)
  vec2 sUv = (gl_Position.xy / gl_Position.w) * 0.5 + 0.5;
  float h = surf(sUv.x * uAspect, uTime);
  vAbove = smoothstep(-0.003, 0.003, sUv.y - h);
  // refracción: bajo el agua la imagen ondula un poco
  gl_Position.x += (1.0 - vAbove) * 0.0045 * sin(uTime * 2.1 + sUv.y * 38.0) * gl_Position.w;

  vFade = 1.0 - 0.25 * burst;
  gl_PointSize = uSize * (0.55 + 0.85 * vB) * uPixelRatio * (10.0 / -mv.z);
}
`;

export const particleFrag = /* glsl */ `
precision highp float;
uniform vec3 uInk;
varying float vB;
varying float vAbove;
varying float vFade;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float soft = smoothstep(0.5, 0.12, d);
  // bajo el agua: puntos claros (más brillo = más opacos)
  // contraste alto para que se lean los patrones (manchas de la orca, callosidades)
  float k = mix(vB, vB * vB, 0.6);
  vec3 under = mix(vec3(0.50, 0.70, 0.95), vec3(1.0), k);
  float aUnder = 0.42 + 0.58 * k;
  // sobre el agua: tinta azul (más sombra = más opaca)
  float aAbove = 0.55 + 0.45 * (1.0 - vB);
  vec3 col = mix(under, uInk, vAbove);
  float a = soft * mix(aUnder, aAbove, vAbove) * vFade;
  gl_FragColor = vec4(col, a);
}
`;

export const bubbleVert = /* glsl */ `
attribute vec4 aSeed;   // x0, velocidad, tamaño (px), fase
attribute float aBurst; // 1 = burbuja de la ráfaga al cambiar de animal
uniform float uTime;
uniform float uPixelRatio;
uniform float uBottom;
uniform float uTop;
uniform float uHalfW;
uniform float uBurstT;
uniform vec4 uBurstBox; // cx, cy, w, h
varying float vAbove;
varying float vAlpha;
varying float vBlur;
varying float vWob;
varying float vRad;
${SURF}
void main(){
  vec3 p;
  float alpha = 1.0;
  float t = uTime;
  if (aBurst > 0.5) {
    float age = t - uBurstT - aSeed.w * 1.2;
    if (age < 0.0 || age > 4.0) { alpha = 0.0; age = 0.0; }
    p.x = uBurstBox.x + (aSeed.x - 0.5) * uBurstBox.z + 0.08 * sin(age * 2.2 + aSeed.w * 30.0);
    p.y = uBurstBox.y + (aSeed.y - 0.5) * uBurstBox.w + age * (0.35 + aSeed.y * 0.45);
    p.z = 0.8;
    alpha *= smoothstep(0.0, 0.4, age) * (1.0 - smoothstep(3.0, 4.0, age));
  } else {
    float range = uTop - uBottom;
    float y = mod(aSeed.w * range + t * aSeed.y, range);
    p.x = (aSeed.x * 2.0 - 1.0) * uHalfW + 0.12 * sin(t * 0.6 + aSeed.w * 40.0);
    p.y = uBottom + y;
    p.z = 1.0 + aSeed.w * 3.0;           // algunas muy cerca de cámara
    alpha *= smoothstep(0.0, 0.08, y / range);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vec2 sUv = (gl_Position.xy / gl_Position.w) * 0.5 + 0.5;
  // se desvanece al llegar a la superficie
  float h = surf(sUv.x * uAspect, uTime);
  vAbove = step(h, sUv.y);
  alpha *= smoothstep(0.0, 0.05, h - sUv.y);
  vAlpha = alpha;
  // más cerca = más grande y más desenfocada (profundidad de campo)
  float near = clamp((p.z - 1.0) / 3.0, 0.0, 1.0);
  vBlur = aBurst > 0.5 ? 0.0 : near * near;
  vWob = sin(t * 3.0 + aSeed.w * 50.0);
  gl_PointSize = aSeed.z * uPixelRatio * (10.0 / -mv.z);
  vRad = gl_PointSize * 0.5;
}
`;

export const bubbleFrag = /* glsl */ `
precision highp float;
uniform sampler2D uScene;   // la escena ya renderizada (para la refracción)
uniform vec2 uRes;
varying float vAbove;
varying float vAlpha;
varying float vBlur;
varying float vWob;
varying float vRad;
vec3 sceneAt(vec2 uv, float blur){
  if (blur < 0.01) return texture2D(uScene, uv).rgb;
  vec3 c = vec3(0.0);
  float r = blur * 0.012;
  for (int i = 0; i < 8; i++){
    float a = float(i) * 0.785398;
    c += texture2D(uScene, uv + vec2(cos(a), sin(a)) * r).rgb;
  }
  return c / 8.0;
}
void main(){
  if (vAbove > 0.5 || vAlpha <= 0.001) discard;
  vec2 c = gl_PointCoord - 0.5;
  c.y = -c.y;
  // leve deformación, como una burbuja real
  c.x *= 1.0 + 0.05 * vWob;
  c.y *= 1.0 - 0.05 * vWob;
  float r = length(c) * 2.0;
  float edge = mix(0.03, 0.35, vBlur);
  float mask = 1.0 - smoothstep(1.0 - edge, 1.0, r);
  if (mask <= 0.0) discard;

  // normal de la esfera
  vec3 n = vec3(c * 2.0, sqrt(max(0.0, 1.0 - r * r)));
  // refracción: la burbuja muestra la escena de atrás, invertida y comprimida
  vec2 suv = gl_FragCoord.xy / uRes;
  vec2 off = -n.xy * (vRad / uRes) * 0.9;
  vec3 refr = sceneAt(suv + off, vBlur) * 1.06 + vec3(0.015, 0.03, 0.05);

  float fres = pow(1.0 - n.z, 2.5);
  float rim = smoothstep(0.80, 0.97, r) * (1.0 - smoothstep(0.97, 1.0, r));
  // reflejo de la superficie arriba (franja clara) y brillo puntual suave
  float topRim = smoothstep(0.1, 0.9, n.y) * fres;
  float spec = pow(max(dot(normalize(n), normalize(vec3(-0.4, 0.6, 0.7))), 0.0), 40.0);
  float spec2 = smoothstep(0.16, 0.0, length(c - vec2(0.22, -0.26))) * 0.35;
  // luz concentrada abajo adentro (cáustica)
  float caus = smoothstep(0.5, 0.0, length(vec2(c.x * 1.3, c.y + 0.24))) * 0.22;

  vec3 col = refr;
  col = mix(col, vec3(0.80, 0.90, 1.0), fres * 0.45);
  col += vec3(0.92, 0.98, 1.0) * (rim * 0.55 + topRim * 0.6 + spec * 1.1 + spec2 + caus);
  float a = mask * vAlpha * mix(1.0, 0.75, vBlur);
  gl_FragColor = vec4(col, a);
}
`;

// nieve marina: partículas mínimas que derivan
export const snowVert = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uPixelRatio;
uniform vec3 uBox; // halfW, bottom, top
varying float vAbove;
varying float vA;
${SURF}
void main(){
  float range = uBox.z - uBox.y;
  vec3 p;
  p.x = (aSeed.x * 2.0 - 1.0) * uBox.x + 0.15 * sin(uTime * 0.2 + aSeed.w * 30.0) + uTime * 0.02;
  p.x = mod(p.x + uBox.x, 2.0 * uBox.x) - uBox.x;
  p.y = uBox.y + mod(aSeed.y * range - uTime * (0.02 + aSeed.z * 0.03), range);
  p.z = -2.0 + aSeed.w * 6.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vec2 sUv = (gl_Position.xy / gl_Position.w) * 0.5 + 0.5;
  vAbove = step(surf(sUv.x * uAspect, uTime), sUv.y);
  vA = 0.25 + 0.5 * aSeed.z;
  gl_PointSize = (1.0 + aSeed.z * 2.2) * uPixelRatio * (10.0 / -mv.z);
}
`;
export const snowFrag = /* glsl */ `
precision highp float;
varying float vAbove;
varying float vA;
void main(){
  if (vAbove > 0.5) discard;
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vec3(0.85, 0.94, 1.0), smoothstep(0.5, 0.0, d) * vA);
}
`;
