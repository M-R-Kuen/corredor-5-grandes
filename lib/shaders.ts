// Shaders del hero: agua (fondo), partículas de las especies y burbujas.
// La función `surf` (altura de la superficie del mar en coordenadas de
// pantalla) es la misma en los tres, así todo sabe de qué lado del agua está.

export const SURF = /* glsl */ `
uniform float uWL;      // nivel del mar (0 = abajo, 1 = arriba de la pantalla)
uniform float uAspect;
float surf(float x, float t){
  return uWL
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

void main(){
  vec2 uv = vUv;
  float x = uv.x * uAspect;
  float h = surf(x, uTime);
  vec3 col;

  if (uv.y > h) {
    // ── aire: cielo claro y una franja vidriosa de la superficie vista de canto
    float k = (uv.y - h) / max(1.0 - h, 0.001);
    col = mix(vec3(0.86, 0.90, 0.93), vec3(0.965, 0.957, 0.94), smoothstep(0.0, 0.75, k));
    float band = 1.0 - smoothstep(0.0, 0.05, uv.y - h);
    float shimmer = 0.5 + 0.5 * sin(x * 38.0 + uTime * 1.6 + 3.0 * sin(x * 7.0 - uTime * 0.7));
    vec3 surfCol = mix(vec3(0.55, 0.69, 0.78), vec3(0.88, 0.94, 0.97), shimmer * shimmer);
    col = mix(col, surfCol, band * band * 0.9);
  } else {
    // ── bajo el agua (paleta y luz estilo Convex: cobalto, bruma, rayos suaves)
    float d = clamp((h - uv.y) / h, 0.0, 1.0); // 0 en la superficie, 1 al fondo
    vec3 top  = vec3(0.30, 0.62, 0.90);
    vec3 mid  = vec3(0.09, 0.32, 0.70);
    vec3 deep = vec3(0.02, 0.07, 0.24);
    col = mix(top, mid, smoothstep(0.0, 0.42, d));
    col = mix(col, deep, smoothstep(0.32, 1.0, d));

    // bruma que se mueve lento (fbm)
    vec2 hp = vec2(x * 1.6 + uTime * 0.02, uv.y * 2.2 - uTime * 0.015);
    float haze = fbm(hp * 2.0);
    col += vec3(0.20, 0.42, 0.75) * (haze - 0.45) * 0.34 * (1.0 - d * 0.6);

    // cáusticas cerca de la superficie
    vec2 cp = vec2(x, uv.y) * 4.6 + (uMouse - 0.5) * 0.15;
    float cs = caustic(mod(cp * 6.2831, 6.2831) - 250.0, uTime * 0.38);
    col += vec3(0.70, 0.90, 1.0) * cs * 0.16 * (1.0 - smoothstep(0.0, 0.42, d));

    // rayos volumétricos desde arriba a la derecha, anchos y suaves
    float ang = (x - uAspect * 0.78) + (h - uv.y) * 0.55;
    float n = fbm(vec2(ang * 3.0, uTime * 0.06));
    float rays = pow(0.5 + 0.5 * sin(ang * 6.0 + n * 2.5 + uTime * 0.15), 5.0);
    rays += 0.6 * pow(0.5 + 0.5 * sin(ang * 11.0 - uTime * 0.22 + 1.7 + n * 3.0), 7.0);
    rays *= (1.0 - smoothstep(0.0, 0.9, d)) * smoothstep(-0.4, 0.6, uv.x) * 0.32;
    col += vec3(0.78, 0.92, 1.0) * rays;

    // ventana de Snell: brillo bajo la superficie
    col += vec3(0.55, 0.80, 1.0) * pow(1.0 - d, 6.0) * 0.25;

    // cara inferior de la superficie: banda plateada (reflexión total)
    float mir = 1.0 - smoothstep(0.0, 0.03, h - uv.y);
    float mirWave = 0.5 + 0.5 * sin(x * 60.0 - uTime * 2.4 + sin(x * 13.0) * 2.0);
    col = mix(col, vec3(0.66, 0.84, 0.92) + 0.12 * mirWave, mir * 0.6);
  }

  // línea de la superficie
  float line = 1.0 - smoothstep(0.0, 0.0022, abs(uv.y - h));
  col += vec3(1.0) * line * 0.85;

  // viñeta + grano
  vec2 q = uv - 0.5;
  col *= 1.0 - 0.42 * dot(q * vec2(1.0, 1.25), q * vec2(1.0, 1.25)) * 1.8;
  col += (hash(uv * 900.0 + uTime) - 0.5) * 0.025;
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
attribute vec4 aSeed;   // x0, velocidad, tamaño, fase
uniform float uTime;
uniform float uPixelRatio;
uniform float uBottom;
uniform float uTop;
uniform float uHalfW;
// ráfaga que sale del animal cuando cambia
attribute float aBurst; // 1 = burbuja de ráfaga
uniform float uBurstT;
uniform vec4 uBurstBox; // cx, cy, w, h
varying float vAbove;
varying float vAlpha;
varying float vBlur;
${SURF}
void main(){
  vec3 p;
  float alpha = 1.0;
  if (aBurst > 0.5) {
    float age = uTime - uBurstT - aSeed.w * 0.9;
    if (age < 0.0 || age > 3.2) { alpha = 0.0; age = 0.0; }
    p.x = uBurstBox.x + (aSeed.x - 0.5) * uBurstBox.z + 0.06 * sin(age * 5.0 + aSeed.w * 30.0);
    p.y = uBurstBox.y + (aSeed.y - 0.5) * uBurstBox.w + age * (0.5 + aSeed.y * 0.8);
    p.z = 0.4;
    alpha *= 1.0 - smoothstep(2.2, 3.2, age);
  } else {
    float range = uTop - uBottom;
    float y = mod(aSeed.w * range + uTime * aSeed.y, range);
    float big = step(26.0, aSeed.z);
    p.x = mix((aSeed.x * 2.0 - 1.0) * uHalfW, aSeed.x * uHalfW, big) + 0.05 * sin(uTime * 1.7 + aSeed.w * 40.0);
    p.y = uBottom + y;
    p.z = 0.6 + aSeed.w + (aSeed.z > 26.0 ? 2.2 : 0.0);
  }
  vBlur = smoothstep(16.0, 60.0, aSeed.z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vec2 sUv = (gl_Position.xy / gl_Position.w) * 0.5 + 0.5;
  float h = surf(sUv.x * uAspect, uTime);
  vAbove = step(h, sUv.y);
  vAlpha = alpha;
  gl_PointSize = aSeed.z * uPixelRatio * (10.0 / -mv.z);
}
`;

export const bubbleFrag = /* glsl */ `
precision highp float;
varying float vAbove;
varying float vAlpha;
varying float vBlur;
void main(){
  if (vAbove > 0.5 || vAlpha <= 0.0) discard;
  vec2 c = gl_PointCoord - 0.5;
  c.y *= -1.0;
  float d = length(c) * 2.0;           // 0 centro, 1 borde
  float edge = mix(0.04, 0.22, vBlur);  // las grandes (cerca) van desenfocadas
  float mask = 1.0 - smoothstep(1.0 - edge, 1.0, d);
  if (mask <= 0.0) discard;
  // esfera de vidrio: borde fresnel, cuerpo apenas teñido, reflejo y cáustica interna
  float fres = pow(smoothstep(0.35, 1.0, d), 3.0);
  vec3 body = vec3(0.35, 0.62, 0.95);
  float spec = smoothstep(0.32, 0.0, length(c - vec2(-0.18, 0.2))) ;
  float crescent = smoothstep(0.5, 0.95, d) * smoothstep(0.0, 0.5, -c.y - c.x * 0.3 + 0.1);
  vec3 col = body * 0.25 + vec3(0.85, 0.95, 1.0) * (fres * 0.9 + spec * 1.2 + crescent * 0.6);
  float a = (0.10 + fres * 0.7 + spec * 0.9 + crescent * 0.35) * mask * vAlpha * mix(1.0, 0.65, vBlur);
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

// cardumen lejano: siluetas de peces dibujadas en el sprite
export const fishVert = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uPixelRatio;
uniform vec3 uBox; // halfW, yCenter, yRange
varying float vDir;
varying float vAbove;
varying float vTail;
${SURF}
void main(){
  float dir = aSeed.w > 0.5 ? 1.0 : -1.0;
  float speed = 0.25 + aSeed.z * 0.25;
  float span = uBox.x * 2.0 + 2.0;
  float x = mod(aSeed.x * span + uTime * speed * dir, span) - span * 0.5;
  vec3 p;
  p.x = x;
  p.y = uBox.y + (aSeed.y - 0.5) * uBox.z + 0.12 * sin(x * 1.3 + aSeed.x * 20.0);
  p.z = -6.0 + aSeed.z * 2.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vec2 sUv = (gl_Position.xy / gl_Position.w) * 0.5 + 0.5;
  vAbove = step(surf(sUv.x * uAspect, uTime) - 0.02, sUv.y);
  vDir = dir;
  vTail = sin(uTime * 9.0 + aSeed.x * 40.0);
  gl_PointSize = (26.0 + aSeed.z * 16.0) * uPixelRatio * (10.0 / -mv.z);
}
`;
export const fishFrag = /* glsl */ `
precision highp float;
varying float vDir;
varying float vAbove;
varying float vTail;
void main(){
  if (vAbove > 0.5) discard;
  vec2 c = gl_PointCoord - 0.5;
  c.x *= vDir;
  // cuerpo: elipse; cola: triángulo detrás
  float body = length(vec2((c.x + 0.05) / 0.32, c.y / 0.085));
  vec2 t = vec2(c.x - 0.3, c.y - vTail * 0.03);
  float tail = step(0.0, t.x) * step(t.x, 0.16) * step(abs(t.y), t.x * 0.75 + 0.01);
  float m = max(1.0 - smoothstep(0.85, 1.0, body), tail);
  if (m <= 0.0) discard;
  gl_FragColor = vec4(vec3(0.04, 0.12, 0.30), m * 0.55);
}
`;
