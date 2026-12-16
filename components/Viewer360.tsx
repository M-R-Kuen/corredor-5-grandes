"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Stop } from "@/lib/stops";

/* Visor 360 para panorámicas (imagen equirectangular) y videos 360.
   Si el punto todavía no tiene material, genera un 360 de prueba. */

function placeholder(stop: Stop) {
  const c = document.createElement("canvas");
  c.width = 4096;
  c.height = 2048;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 1024);
  sky.addColorStop(0, "#5f7fa6");
  sky.addColorStop(1, "#dfe7ee");
  g.fillStyle = sky;
  g.fillRect(0, 0, 4096, 1024);
  const sea = g.createLinearGradient(0, 1024, 0, 2048);
  sea.addColorStop(0, "#5a86ad");
  sea.addColorStop(1, "#0b2a52");
  g.fillStyle = sea;
  g.fillRect(0, 1024, 4096, 1024);
  // olas
  g.strokeStyle = "rgba(255,255,255,0.18)";
  for (let i = 0; i < 60; i++) {
    const y = 1030 + i * i * 0.28;
    g.lineWidth = 1 + i * 0.05;
    g.beginPath();
    for (let x = 0; x <= 4096; x += 16) g.lineTo(x, y + Math.sin((x / 4096) * Math.PI * 2 * 7 + i) * (2 + i * 0.15));
    g.stroke();
  }
  // barda / costa: se levanta y baja suave para no dejar costuras
  g.fillStyle = "#c9a878";
  g.beginPath();
  g.moveTo(200, 1024);
  for (let x = 200; x <= 2200; x += 16) {
    const t = (x - 200) / 2000;
    const env = Math.sin(Math.PI * t);
    g.lineTo(x, 1024 - env * (70 + 40 * Math.sin(x * 0.004) + 20 * Math.sin(x * 0.017)));
  }
  g.lineTo(2200, 1024);
  g.fill();
  // rótulos alrededor
  g.fillStyle = "rgba(255,255,255,0.9)";
  g.font = "500 54px Geist Mono, monospace";
  g.textAlign = "center";
  for (let i = 0; i < 4; i++) g.fillText(`360 DE PRUEBA · ${stop.name.toUpperCase()}`, 512 + i * 1024, 760);
  g.font = "400 34px Geist Mono, monospace";
  for (let i = 0; i < 4; i++) g.fillText("reemplazar por el material de Bordato", 512 + i * 1024, 820);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default function Viewer360({ stop }: { stop: Stop }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
    const geo = new THREE.SphereGeometry(10, 64, 40);
    geo.scale(-1, 1, 1);

    let video: HTMLVideoElement | null = null;
    let tex: THREE.Texture;
    if (stop.src && stop.kind === "video") {
      video = document.createElement("video");
      video.src = stop.src;
      video.crossOrigin = "anonymous";
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.play().catch(() => {});
      tex = new THREE.VideoTexture(video);
    } else if (stop.src) {
      tex = new THREE.TextureLoader().load(stop.src);
    } else {
      tex = placeholder(stop);
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    scene.add(new THREE.Mesh(geo, mat));

    // arrastrar para mirar, rueda para zoom, deriva lenta si no se toca
    let lon = 0, lat = 0, vLon = 0.03, drag = false, px = 0, py = 0;
    const down = (e: PointerEvent) => { drag = true; px = e.clientX; py = e.clientY; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const k = camera.fov / el.clientHeight;
      vLon = -(e.clientX - px) * k;
      lon += vLon;
      lat = Math.max(-80, Math.min(80, lat + (e.clientY - py) * k));
      px = e.clientX; py = e.clientY;
    };
    const up = () => (drag = false);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.fov = Math.max(35, Math.min(95, camera.fov + e.deltaY * 0.04));
      camera.updateProjectionMatrix();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("wheel", wheel, { passive: false });

    const resize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let raf = 0;
    const tick = () => {
      if (!drag) { vLon += (0.03 - vLon) * 0.02; lon += vLon; }
      const phi = THREE.MathUtils.degToRad(90 - lat);
      const theta = THREE.MathUtils.degToRad(lon);
      camera.lookAt(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("wheel", wheel);
      video?.pause();
      geo.dispose();
      mat.dispose();
      tex.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [stop]);

  return <div ref={host} className="v360" />;
}
