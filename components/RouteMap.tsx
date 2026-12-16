"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { STOPS, type Stop } from "@/lib/stops";
import { VIEW, PX_PER_KM, coastPath, corredorPath, fmtLat, fmtLon, project, riverPath, routePath, VIEDMA } from "@/lib/geo";

const Viewer360 = dynamic(() => import("./Viewer360"), { ssr: false });

/* Recorrido 360: mapa ilustrado de la costa con los puntos del Camino de la
   Costa. Cada punto abre su panorámica o video 360 (o el tour de 3DVista).
   La ruta se dibuja sola cuando la sección entra en pantalla. */

const LATS = [-40.75, -41, -41.25];
const LONS = [-65, -64.5, -64, -63.5, -63];
const num = (i: number) => String(i + 1).padStart(2, "0");

export default function RouteMap() {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  const [hover, setHover] = useState<Stop | null>(null);
  const [open, setOpen] = useState<Stop | null>(null);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setInView(true), { threshold: 0.25 });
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

  return (
    <section id="recorrido" ref={ref} className={`route ${inView ? "in" : ""}`}>
      <header className="route-head">
        <div>
          <div className="mono dim">Recorrido 360°</div>
          <h2>La costa,<br />punto por punto.</h2>
        </div>
        <div className="route-intro">
          <p>Del km 0 en Viedma al km 210 en San Antonio Este. Elegí un punto del Camino de la Costa y entrá en 360°.</p>
          <ul className="legend mono">
            <li><i className="lg-pano" /> Panorama 360°</li>
            <li><i className="lg-video" /> Video 360°</li>
            <li><i className="lg-soon" /> Próximamente</li>
            <li><i className="lg-anp" /> Área natural protegida</li>
            <li><i className="lg-trail" /> Camino de la Costa</li>
          </ul>
        </div>
      </header>

      <div className="map">
        <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label="Mapa del Camino de la Costa, de Viedma a San Antonio Este">
          <defs>
            <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,90,69,0.55)" strokeWidth="1.2" />
            </pattern>
            <mask id="routeDraw">
              <path d={routePath} className="route-draw" pathLength={1} />
            </mask>
          </defs>

          {/* relieve + batimetría (generado: scratchpad topo/gen.py → public/map-topo.svg) */}
          <image href="/map-topo.svg" x="0" y="0" width={VIEW.w} height={VIEW.h} />

          {/* retícula de coordenadas */}
          <g className="grat">
            {LATS.map((la) => {
              const y = project(la, 0)[1];
              return <g key={la}><line x1="0" x2={VIEW.w} y1={y} y2={y} /><text x="10" y={y - 6}>{fmtLat(la)}</text></g>;
            })}
            {LONS.map((lo) => {
              const x = project(0, lo)[0];
              return <g key={lo}><line y1="0" y2={VIEW.h} x1={x} x2={x} /><text x={x + 6} y="18">{fmtLon(lo)}</text></g>;
            })}
          </g>

          {/* área protegida */}
          <path d={corredorPath} className="anp" fill="url(#hatch)" />
          <path d={corredorPath} className="anp-line" fill="none" />

          {/* río, costa y ruta */}
          <path d={riverPath} fill="none" stroke="#6f9be0" strokeWidth="4" strokeLinecap="round" />
          <path d={coastPath} className="coast" pathLength={1} />
          <path d={routePath} className="trail" mask="url(#routeDraw)" />

          {/* rótulos */}
          <text x="770" y="505" className="geo">Océano Atlántico</text>
          <text x="128" y="420" className="geo" transform="rotate(-80 128 420)">Golfo San Matías</text>
          <text x="700" y="455" className="geo small">Corredor de los 5 Grandes · ANP</text>
          <circle cx={vx} cy={vy} r="4.5" fill="#fff" />
          <text x={vx + 12} y={vy - 8} className="lbl">Viedma</text>
          <text x={vx + 12} y={vy + 8} className="km">km 0</text>

          {/* norte + escala */}
          <g className="hud-svg" transform={`translate(${VIEW.w - 70} ${VIEW.h - 120})`}>
            <circle r="22" />
            <path d="M0 -17 L6 4 L0 0 L-6 4Z" className="n" />
            <text y="-28" textAnchor="middle">N</text>
          </g>
          <g className="hud-svg" transform={`translate(${VIEW.w - 40 - 20 * PX_PER_KM} ${VIEW.h - 34})`}>
            {[0, 1, 2, 3].map((i) => (
              <rect key={i} x={(i * 5 * PX_PER_KM).toFixed(1)} y="0" width={(5 * PX_PER_KM).toFixed(1)} height="5" className={i % 2 ? "b" : "w"} />
            ))}
            <text x="0" y="20">0</text>
            <text x={(10 * PX_PER_KM).toFixed(1)} y="20" textAnchor="middle">10</text>
            <text x={(20 * PX_PER_KM).toFixed(1)} y="20" textAnchor="end">20 km</text>
          </g>

          <rect x="0.5" y="0.5" width={VIEW.w - 1} height={VIEW.h - 1} className="frame" />
        </svg>

        {/* puntos (HTML encima del SVG para que sean accesibles) */}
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

        {/* tarjeta al pasar el mouse */}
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

      {/* tabla de puntos (también es la navegación en mobile) */}
      <div className="stops-table mono" role="list">
        <div className="th"><span>N°</span><span>Punto</span><span>Km</span><span>Tipo</span></div>
        <div className="th"><span>N°</span><span>Punto</span><span>Km</span><span>Tipo</span></div>
        {STOPS.map((s, i) => (
          <button key={s.id} role="listitem" disabled={s.soon} onClick={() => enter(s)}
            onMouseEnter={() => setHover(s)} onMouseLeave={() => setHover(null)}
            className={`${s.kind} ${s.soon ? "soon" : ""} ${hover?.id === s.id ? "on" : ""}`}
            style={{ gridRow: (i % 4) + 2, gridColumn: i < 4 ? 1 : 2 }}>
            <span>{num(i)}</span><span>{s.name}</span><span>{s.km}</span>
            <span>{s.soon ? "Próximamente" : s.kind === "video" ? "▶ Video 360°" : "Panorama 360°"}</span>
          </button>
        ))}
      </div>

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
