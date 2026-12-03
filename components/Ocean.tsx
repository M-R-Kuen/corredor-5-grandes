"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { SPECIES } from "@/lib/species";
import { SHAPES } from "@/lib/shapes";
import { bubbleFrag, bubbleVert, particleFrag, particleVert, snowFrag, snowVert, waterFrag, waterVert } from "@/lib/shaders";

/* Escena WebGL del hero:
   - fondo: superficie del mar animada, cielo, cáusticas, rayos de luz
   - partículas: el animal actual; al pasar el mouse se desarma y se rearma
     como la especie siguiente (5 en loop)
   - burbujas: ambiente + ráfaga cuando cambia el animal */

const WL = 0.56; // nivel del mar en la pantalla (0 abajo, 1 arriba)
const MORPH_S = 2.4;
const N_AMBIENT = 9;
const N_BURST = 26;
// proporciones (ancho, alto) de cada nube normalizada, en el orden de SPECIES
const SHAPE = SHAPES;

export type OceanHandle = { goTo: (i: number) => void };

type Props = {
  onChange: (i: number) => void;
  onHover: (over: boolean) => void;
  apiRef: React.MutableRefObject<OceanHandle | null>;
};

export default function Ocean({ onChange, onHover, apiRef }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cbs = useRef({ onChange, onHover });
  cbs.current = { onChange, onHover };

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x0b2232, 1);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 0, 10);
    const visH = 2 * 10 * Math.tan(THREE.MathUtils.degToRad(17.5));

    const common = { uTime: { value: 0 }, uWL: { value: WL }, uAspect: { value: 1 } };

    // ── fondo (agua)
    const waterMat = new THREE.ShaderMaterial({
      vertexShader: waterVert,
      fragmentShader: waterFrag,
      uniforms: { ...common, uMouse: { value: new THREE.Vector2(0.5, 0.5) } },
      depthTest: false,
      depthWrite: false,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), waterMat);
    water.frustumCulled = false;
    water.renderOrder = -1;
    scene.add(water);

    // ── burbujas
    const nb = N_AMBIENT + N_BURST;
    const bSeed = new Float32Array(nb * 4);
    const bBurst = new Float32Array(nb);
    for (let i = 0; i < nb; i++) {
      const burst = i >= N_AMBIENT;
      bBurst[i] = burst ? 1 : 0;
      const r = Math.random();
      bSeed[i * 4 + 0] = Math.random();
      bSeed[i * 4 + 1] = burst ? Math.random() : 0.06 + Math.random() * 0.1;
      bSeed[i * 4 + 2] = burst ? 8 + r * r * 26 : 26 + r * r * 100;
      bSeed[i * 4 + 3] = Math.random();
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nb * 3), 3));
    bGeo.setAttribute("aSeed", new THREE.BufferAttribute(bSeed, 4));
    bGeo.setAttribute("aBurst", new THREE.BufferAttribute(bBurst, 1));
    const bubbleMat = new THREE.ShaderMaterial({
      vertexShader: bubbleVert,
      fragmentShader: bubbleFrag,
      uniforms: {
        ...common,
        uPixelRatio: { value: dpr },
        uBottom: { value: -visH / 2 - 0.3 },
        uTop: { value: (WL - 0.5) * visH + 0.3 },
        uHalfW: { value: 6 },
        uBurstT: { value: -100 },
        uBurstBox: { value: new THREE.Vector4(0, 0, 1, 1) },
      },
      transparent: true,
      depthWrite: false,
    });
    const bubbles = new THREE.Points(bGeo, bubbleMat);
    bubbles.frustumCulled = false;
    // las burbujas refractan la escena: primero se renderiza todo a una textura
    // y después se dibujan encima leyendo esa textura
    const rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4 });
    const front = new THREE.Scene();
    const copy = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: waterVert,
        fragmentShader: `varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, vUv); }`,
        uniforms: { t: { value: rt.texture } },
        depthTest: false,
        depthWrite: false,
      }),
    );
    copy.frustumCulled = false;
    copy.renderOrder = -1;
    front.add(copy);
    bubbleMat.uniforms.uScene = { value: rt.texture };
    bubbleMat.uniforms.uRes = { value: new THREE.Vector2(1, 1) };
    front.add(bubbles);

    // ── nieve marina y cardumen lejano
    const seedGeo = (n: number, fn: (i: number) => number[]) => {
      const g = new THREE.BufferGeometry();
      const a = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) a.set(fn(i), i * 4);
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute("aSeed", new THREE.BufferAttribute(a, 4));
      return g;
    };
    const snowGeo = seedGeo(700, () => [Math.random(), Math.random(), Math.random() ** 2, Math.random()]);
    const snowMat = new THREE.ShaderMaterial({
      vertexShader: snowVert,
      fragmentShader: snowFrag,
      uniforms: { ...common, uPixelRatio: { value: dpr }, uBox: { value: new THREE.Vector3(7, -visH / 2 - 1, (WL - 0.5) * visH + 0.4) } },
      transparent: true,
      depthWrite: false,
    });
    const snow = new THREE.Points(snowGeo, snowMat);
    snow.frustumCulled = false;
    snow.renderOrder = 1;
    scene.add(snow);

    // ── partículas de las especies
    let N = 0;
    let data: Float32Array[] = [];
    const pMat = new THREE.ShaderMaterial({
      vertexShader: particleVert,
      fragmentShader: particleFrag,
      uniforms: {
        ...common,
        uMix: { value: 0 },
        uXfA: { value: new THREE.Vector4() },
        uXfB: { value: new THREE.Vector4() },
        uFlipA: { value: 1 },
        uFlipB: { value: 1 },
        uRotY: { value: 0 },
        uMouse: { value: new THREE.Vector2(99, 99) },
        uRepel: { value: 0 },
        uSize: { value: 2.9 },
        uPixelRatio: { value: dpr },
        uInk: { value: new THREE.Color("#10204A") },
      },
      transparent: true,
      depthWrite: false,
    });
    const pGeo = new THREE.BufferGeometry();
    let particles: THREE.Points | null = null;

    // ubicación de cada especie (se adapta a pantallas angostas)
    let aspect = 1;
    const xf = (i: number) => {
      const p = SPECIES[i].place;
      const narrow = aspect < 1.05;
      const k = narrow ? Math.max(0.5, aspect * 0.72) : 1;
      return new THREE.Vector4(narrow ? 0 : p.x, narrow ? p.y - 0.35 : p.y, p.width * k, p.tilt);
    };
    const box = (i: number) => {
      const v = xf(i);
      return { cx: v.x, cy: v.y, hw: (SHAPE[i].w * v.z) / 2, hh: (SHAPE[i].h * v.z) / 2 };
    };

    let cur = 0;
    let next = 0;
    let morphT = -1; // <0 = sin morph
    const setPair = (a: number, b: number) => {
      if (!particles) return;
      (pGeo.getAttribute("aFrom") as THREE.BufferAttribute).set(data[a]);
      (pGeo.getAttribute("aTo") as THREE.BufferAttribute).set(data[b]);
      pGeo.getAttribute("aFrom").needsUpdate = true;
      pGeo.getAttribute("aTo").needsUpdate = true;
      pMat.uniforms.uXfA.value.copy(xf(a));
      pMat.uniforms.uXfB.value.copy(xf(b));
      pMat.uniforms.uFlipA.value = SPECIES[a].place.flip;
      pMat.uniforms.uFlipB.value = SPECIES[b].place.flip;
    };
    const startMorph = (to: number) => {
      if (!particles || morphT >= 0 || to === cur) return;
      next = to;
      setPair(cur, next);
      morphT = 0;
      const b = box(cur);
      bubbleMat.uniforms.uBurstT.value = clock.elapsedTime;
      bubbleMat.uniforms.uBurstBox.value.set(b.cx, b.cy, b.hw * 1.6, b.hh * 1.4);
      cbs.current.onChange(next);
    };
    apiRef.current = { goTo: (i: number) => startMorph(i) };

    fetch("/species.bin")
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        const raw = new Int16Array(buf);
        N = raw.length / SPECIES.length / 4;
        data = SPECIES.map((_, s) => {
          const out = new Float32Array(N * 4);
          for (let i = 0; i < N * 4; i++) {
            const v = raw[s * N * 4 + i];
            out[i] = i % 4 === 3 ? v / 32767 : v / 32000;
          }
          return out;
        });
        const rand = new Float32Array(N * 3);
        for (let i = 0; i < rand.length; i++) rand[i] = Math.random();
        pGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        pGeo.setAttribute("aFrom", new THREE.BufferAttribute(new Float32Array(N * 4), 4));
        pGeo.setAttribute("aTo", new THREE.BufferAttribute(new Float32Array(N * 4), 4));
        pGeo.setAttribute("aRand", new THREE.BufferAttribute(rand, 3));
        particles = new THREE.Points(pGeo, pMat);
        particles.frustumCulled = false;
        particles.renderOrder = 2;
        scene.add(particles);
        setPair(0, 0);
        // entrada: el lobo se arma desde las burbujas
        pMat.uniforms.uMix.value = 1;
        intro = 0;
        (window as unknown as { __oceanReady?: boolean }).__oceanReady = true;
      });
    let intro = -1;

    // ── puntero
    const ndc = new THREE.Vector2(0, 0);
    const ndcS = new THREE.Vector2(0, 0);
    const world = new THREE.Vector2(99, 99);
    let pointerIn = false;
    let armed = true;
    let dwell = 0;
    let over = false;
    const tmp = new THREE.Vector3();
    const toWorld = () => {
      tmp.set(ndc.x, ndc.y, 0.5).unproject(camera).sub(camera.position).normalize();
      const dist = -camera.position.z / tmp.z;
      world.set(camera.position.x + tmp.x * dist, camera.position.y + tmp.y * dist);
    };
    const onMove = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      pointerIn = e.clientY >= r.top && e.clientY <= r.bottom;
    };
    const onLeave = () => (pointerIn = false);
    const onTap = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        onMove(e);
        toWorld();
        startMorph((cur + 1) % SPECIES.length);
      }
    };
    window.addEventListener("pointermove", onMove);
    document.addEventListener("pointerleave", onLeave);
    renderer.domElement.addEventListener("pointerdown", onTap);

    // ── tamaño
    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      aspect = w / h;
      renderer.setSize(w, h, false);
      rt.setSize(Math.round(w * dpr), Math.round(h * dpr));
      bubbleMat.uniforms.uRes.value.set(Math.round(w * dpr), Math.round(h * dpr));
      renderer.domElement.style.width = w + "px";
      renderer.domElement.style.height = h + "px";
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      common.uAspect.value = aspect;
      bubbleMat.uniforms.uHalfW.value = (visH * aspect) / 2 + 0.5;
      snowMat.uniforms.uBox.value.x = (visH * aspect) / 2 + 2;
      if (particles) setPair(morphT >= 0 ? cur : cur, morphT >= 0 ? next : cur);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // ── loop
    const clock = new THREE.Clock();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      common.uTime.value = reduce ? t * 0.35 : t;

      ndcS.lerp(ndc, 0.06);
      camera.position.x = ndcS.x * 0.18;
      camera.position.y = ndcS.y * 0.1;
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      toWorld();
      waterMat.uniforms.uMouse.value.set(ndcS.x * 0.5 + 0.5, ndcS.y * 0.5 + 0.5);
      pMat.uniforms.uRotY.value += (ndcS.x * 0.35 - pMat.uniforms.uRotY.value) * 0.05;
      pMat.uniforms.uMouse.value.copy(pointerIn ? world : new THREE.Vector2(99, 99));
      pMat.uniforms.uRepel.value += ((pointerIn ? 1 : 0) - pMat.uniforms.uRepel.value) * 0.08;

      // intro: armar el primer animal
      if (intro >= 0) {
        intro += dt / 2.2;
        // mismo animal en origen y destino: arranca disperso (mix 0.5) y se arma
        pMat.uniforms.uMix.value = 0.5 + 0.5 * Math.min(intro, 1);
        if (intro >= 1) {
          intro = -1;
          pMat.uniforms.uMix.value = 0;
        }
      }

      // morph
      if (morphT >= 0) {
        morphT += dt / MORPH_S;
        pMat.uniforms.uMix.value = Math.min(morphT, 1);
        if (morphT >= 1) {
          cur = next;
          setPair(cur, cur);
          pMat.uniforms.uMix.value = 0;
          morphT = -1;
          armed = false; // hay que salir y volver a entrar para el siguiente
        }
      }

      // hover sobre el animal → siguiente especie
      if (particles && intro < 0) {
        const b = box(cur);
        const inside =
          pointerIn && Math.abs(world.x - b.cx) < b.hw * 0.85 && Math.abs(world.y - b.cy) < b.hh * 0.9;
        if (inside !== over) {
          over = inside;
          cbs.current.onHover(inside);
        }
        if (!inside) {
          armed = true;
          dwell = 0;
        } else if (armed && morphT < 0) {
          dwell += dt;
          if (dwell > 0.18) {
            armed = false;
            startMorph((cur + 1) % SPECIES.length);
          }
        }
      }

      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(front, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      renderer.domElement.removeEventListener("pointerdown", onTap);
      pGeo.dispose();
      bGeo.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      pMat.dispose();
      bubbleMat.dispose();
      rt.dispose();
      waterMat.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      apiRef.current = null;
    };
  }, [apiRef]);

  return <div ref={host} style={{ position: "absolute", inset: 0 }} aria-hidden />;
}
