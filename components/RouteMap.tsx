"use client";

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { STOPS, type Stop } from "@/lib/stops";
import { VIEW, PX_PER_KM, coastPath, corredorPath, fmtLat, fmtLon, project, riverPath, routePath, VIEDMA } from "@/lib/geo";

const Viewer360 = dynamic(() => import("./Viewer360"), { ssr: false });

/* Recorrido 360: mapa a pantalla completa (relieve + batimetría sombreados)
   con los puntos del Camino de la Costa. Cada punto abre su panorámica o
   video 360 (o el tour de 3DVista). El mapa "cubre" la pantalla como un
   background-size: cover, centrado en el tramo de los puntos. */

const LATS = [-40.5, -40.75, -41, -41.25];
const LONS = [-65, -64.5, -64, -63.5, -63, -62.5];
const FOCUS = { x: 840, y: 470 }; // punto del mapa que queda centrado al recortar
const num = (i: number) => String(i + 1).padStart(2, "0");

type Fit = { s: number; left: number; top: number; w: number; h: number };

export default function RouteMap() {
  const ref = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [hover, setHover] = useState<Stop | null>(null);
  const [open, setOpen] = useState<Stop | null>(null);
  const [fit, setFit] = useState<Fit | null>(null);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (window.innerWidth < 860) return setFit(null); // mobile: mapa a lo ancho, sin recorte
      const s = Math.max(w / VIEW.w, h / VIEW.h);
      const mw = VIEW.w * s, mh = VIEW.h * s;
      const left = Math.min(0, Math.max(w - mw, w / 2 - FOCUS.x * s));
      const top = Math.min(0, Math.max(h - mh, h / 2 - FOCUS.y * s));
      setFit({ s, left, top, w: mw, h: mh });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setInView(true), { threshold: 0.2 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open]);

  const [vx, vy] = project(...VIEDMA);
  const pct = (s: Stop) => {
    const [x, y] = project(s.lat, s.lon);
    return { left: `${(x / VIEW.w) * 100}%`, top: `${(y / VIEW.h) * 100}%` };
  };
  const enter = (s: Stop) => !s.soon && setOpen(s);
  const halo = { paintOrder: "stroke" as const };

  return (
    <section id="recorrido" ref={ref} className={`route ${inView ? "in" : ""} ${fit ? "fs" : "flow"}`}>
      <header className="route-head">
        <div className="mono dim">Recorrido 360° · Camino de la Costa</div>
        <h2>La costa,<br />punto por punto.</h2>
        <p>Del km 0 en Viedma al km 210 en San Antonio Este. Elegí un punto y entrá en 360°.</p>
      </header>

      <div className="map-stage" ref={stage}>
        <div className="map" style={fit ? { width: fit.w, height: fit.h, left: fit.left, top: fit.top } : undefined}>
          <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label="Mapa del Camino de la Costa, de Viedma a San Antonio Este">
            <defs>
              <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,72,48,0.6)" strokeWidth="1.3" />
              </pattern>
              <mask id="routeDraw">
                <path d={routePath} className="route-draw" pathLength={1} />
              </mask>
            </defs>

            {/* relieve + batimetría sombreados (generado: scratchpad topo/relief.py → public/map-relief.jpg) */}
            <image href="/map-relief.jpg" x="0" y="0" width={VIEW.w} height={VIEW.h} preserveAspectRatio="none" />

            <g className="grat">
              {LATS.map((la) => { const y = project(la, 0)[1]; return <line key={la} x1="0" x2={VIEW.w} y1={y} y2={y} />; })}
              {LONS.map((lo) => { const x = project(0, lo)[0]; return <line key={lo} y1="0" y2={VIEW.h} x1={x} x2={x} />; })}
            </g>

            <path d={corredorPath} className="anp" fill="url(#hatch)" />
            <path d={corredorPath} className="anp-line" fill="none" />

            <path d={riverPath} fill="none" stroke="#4f9fd0" strokeWidth="3" strokeLinecap="round" />
            <path d={coastPath} className="coast" pathLength={1} />
            <path d={routePath} className="trail" mask="url(#routeDraw)" />

            <text x="1060" y="780" className="geo" style={halo}>Océano Atlántico</text>
            <text x="175" y="478" className="geo" style={halo}>Golfo San Matías</text>
            <text x="840" y="700" className="geo small" style={halo}>Corredor de los 5 Grandes · ANP</text>
            <circle cx={vx} cy={vy} r="4.5" fill="#fff" stroke="#0b1e3d" strokeWidth="1.5" />
            <text x={vx + 12} y={vy - 6} className="lbl" style={halo}>Viedma</text>
            <text x={vx + 12} y={vy + 10} className="km" style={halo}>km 0</text>
          </svg>

          {STOPS.map((s, i) => (
            <button
              key={s.id}
              className={`pin ${s.kind} ${s.soon ? "soon" : ""}`}
              style={{ ...pct(s), transitionDelay: `${1.2 + i * 0.12}s` }}
              onMouseEnter={() => setHover(s)}
              onMouseLeave={() => setHover((h) => (h?.id === s.id ? null : h))}
              onFocus={() => setHover(s)}
              onBlur={() => setHover(null)}
              onClick={() => enter(s)}
              aria-label={`${s.name}, km ${s.km}${s.soon ? ", próximamente" : `, ver ${s.kind === "video" ? "video" : "panorama"} 360`}`}
              disabled={s.soon}
            >
              <span className="dot mono">{num(i)}</span>
              <span className={`tag mono ${s.label ?? "above"}`}>
                <b>{s.name}</b>
                <em>{s.soon ? "Próximamente" : `km ${s.km}`}</em>
              </span>
            </button>
          ))}

          {hover && !hover.soon && (
            <div className="card" style={pct(hover)} key={hover.id}>
              <div className={`thumb ${hover.kind}`}>
                <span className="mono">{hover.kind === "video" ? "▶ Video 360°" : "Panorama 360°"}</span>
              </div>
              <div className="body">
                <div className="row mono dim"><span>N° {num(STOPS.indexOf(hover))}</span><span>km {hover.km}</span></div>
                <h3>{hover.name}</h3>
                <div className="mono coords">{fmtLat(hover.lat)} · {fmtLon(hover.lon)}</div>
                {hover.species && <div className="chips">{hover.species.map((x) => <span key={x}>{x}</span>)}</div>}
                <div className="cta mono">Entrar en 360° →</div>
              </div>
            </div>
          )}
        </div>

        {/* marco + coordenadas en el borde (como un mapa impreso) */}
        {fit && (
          <div className="map-frame mono" aria-hidden>
            {LATS.map((la) => {
              const y = fit.top + project(la, 0)[1] * fit.s;
              return y > 90 && y < fit.h + fit.top - 40 ? <span key={la} className="tick l" style={{ top: y }}>{fmtLat(la)}</span> : null;
            })}
            {LONS.map((lo) => {
              const x = fit.left + project(0, lo)[0] * fit.s;
              return x > 60 && x < (stage.current?.clientWidth ?? 9999) - 60 ? <span key={lo} className="tick t" style={{ left: x }}>{fmtLon(lo)}</span> : null;
            })}
            <div className="hud-br">
              <div className="north"><svg viewBox="-12 -16 24 30"><path d="M0 -14 L7 10 L0 5 L-7 10Z" /></svg>N</div>
              <div className="scale" style={{ width: 20 * PX_PER_KM * fit.s }}>
                <i />
                <span>0</span><span>10</span><span>20 km</span>
              </div>
            </div>
          </div>
        )}
      </div>


      <aside className="route-panel mono">
        <ul className="legend">
          <li><i className="lg-pano" /> Panorama</li>
          <li><i className="lg-video" /> Video</li>
          <li><i className="lg-soon" /> Próximamente</li>
          <li><i className="lg-anp" /> Área protegida</li>
        </ul>
        <div className="stops-table" role="list">
          <div className="th"><span>N°</span><span>Punto</span><span>Km</span><span>Tipo</span></div>
          {STOPS.map((s, i) => (
            <button key={s.id} role="listitem" disabled={s.soon} onClick={() => enter(s)}
              onMouseEnter={() => setHover(s)} onMouseLeave={() => setHover(null)}
              className={`${s.kind} ${s.soon ? "soon" : ""} ${hover?.id === s.id ? "on" : ""}`}>
              <span>{num(i)}</span><span>{s.name}</span><span>{s.km}</span>
              <span>{s.soon ? "Pronto" : s.kind === "video" ? "▶ Video" : "Pano"}</span>
            </button>
          ))}
        </div>
      </aside>

      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={`${open.name} en 360°`}>
          {open.tourUrl ? (
            <iframe src={open.tourUrl} title={open.name} allow="fullscreen; xr-spatial-tracking; gyroscope; accelerometer" allowFullScreen />
          ) : (
            <Viewer360 stop={open} />
          )}
          <div className="modal-hud">
            <div>
              <div className="mono dim">km {open.km} · {open.kind === "video" ? "Video 360°" : "Panorama 360°"}</div>
              <h3>{open.name}</h3>
            </div>
            <button className="close mono" onClick={() => setOpen(null)}>Cerrar ✕</button>
          </div>
          <div className="drag mono">⟷ Arrastrá para mirar</div>
        </div>
      )}
    </section>
  );
}
