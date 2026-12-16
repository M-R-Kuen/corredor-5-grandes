"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { STOPS, type Stop } from "@/lib/stops";
import { VIEW, coastPath, corredorPath, landPath, project, riverPath, VIEDMA } from "@/lib/geo";

const Viewer360 = dynamic(() => import("./Viewer360"), { ssr: false });

/* Recorrido 360: mapa ilustrado de la costa con los puntos del Camino de la
   Costa. Cada punto abre su panorámica o video 360 (o el tour de 3DVista).
   La ruta se dibuja sola cuando la sección entra en pantalla. */

const CONTOURS = [12, 26, 44, 66, 94, 128, 170];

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
          </ul>
        </div>
      </header>

      <div className="map">
        <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label="Mapa del Camino de la Costa, de Viedma a San Antonio Este">
          <defs>
            <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="1" fill="rgba(255,255,255,0.09)" />
            </pattern>
            <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,90,69,0.55)" strokeWidth="1.2" />
            </pattern>
            <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1d4f9a" />
              <stop offset="1" stopColor="#0a2456" />
            </linearGradient>
            <mask id="seaMask">
              <rect x="-50" y="-50" width={VIEW.w + 100} height={VIEW.h + 100} fill="#fff" />
              <path d={landPath} fill="#000" />
            </mask>
            <mask id="landMask">
              <path d={landPath} fill="#fff" />
            </mask>
          </defs>

          {/* mar con curvas batimétricas */}
          <rect width={VIEW.w} height={VIEW.h} fill="url(#sea)" />
          <g mask="url(#seaMask)" fill="none" stroke="#bcd6ff">
            {CONTOURS.map((d, i) => (
              <path key={d} d={coastPath} transform={`translate(${-d * 0.15} ${d})`} strokeOpacity={0.22 - i * 0.025} strokeWidth="1" />
            ))}
          </g>

          {/* tierra */}
          <path d={landPath} fill="#0c1a36" />
          <path d={landPath} fill="url(#dots)" />

          {/* área protegida */}
          <path d={corredorPath} className="anp" fill="url(#hatch)" />
          <path d={corredorPath} className="anp-line" fill="none" />

          {/* río y ruta */}
          <path d={riverPath} fill="none" stroke="#5f8fd6" strokeWidth="5" strokeLinecap="round" />
          <g mask="url(#landMask)">
            <path d={coastPath} transform="translate(2 -9)" className="road" pathLength={1} />
          </g>
          <path d={coastPath} className="coast" pathLength={1} />

          {/* rótulos */}
          <text x="980" y="510" className="geo">Océano Atlántico</text>
          <text x="150" y="430" className="geo" transform="rotate(-80 150 430)">Golfo San Matías</text>
          <text x="760" y="470" className="geo small">Corredor de los 5 Grandes</text>
          <circle cx={vx} cy={vy} r="5" fill="#fff" />
          <text x={vx + 12} y={vy - 8} className="lbl">Viedma</text>
          <text x={vx + 12} y={vy + 8} className="km">km 0</text>
        </svg>

        {/* puntos (HTML encima del SVG para que sean accesibles) */}
        {STOPS.map((s, i) => (
          <button
            key={s.id}
            className={`pin ${s.kind} ${s.soon ? "soon" : ""}`}
            style={{ ...pct(s), transitionDelay: `${0.9 + i * 0.12}s` }}
            onMouseEnter={() => setHover(s)}
            onMouseLeave={() => setHover((h) => (h?.id === s.id ? null : h))}
            onFocus={() => setHover(s)}
            onBlur={() => setHover(null)}
            onClick={() => enter(s)}
            aria-label={`${s.name}, km ${s.km}${s.soon ? ", próximamente" : `, ver ${s.kind === "video" ? "video" : "panorama"} 360`}`}
            disabled={s.soon}
          >
            <span className="dot">{s.kind === "video" && !s.soon ? <svg viewBox="0 0 10 10"><path d="M3 2l5 3-5 3z" /></svg> : null}</span>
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
              <div className="mono dim">km {hover.km}</div>
              <h3>{hover.name}</h3>
              {hover.species && <div className="chips">{hover.species.map((x) => <span key={x}>{x}</span>)}</div>}
              <div className="cta mono">Entrar en 360° →</div>
            </div>
          </div>
        )}
      </div>

      {/* lista (mobile y teclado) */}
      <ol className="stops">
        {STOPS.map((s) => (
          <li key={s.id}>
            <button disabled={s.soon} onClick={() => enter(s)} className="mono">
              <span>km {s.km}</span> {s.name} <em>{s.soon ? "Próximamente" : s.kind === "video" ? "Video 360°" : "Panorama 360°"}</em>
            </button>
          </li>
        ))}
      </ol>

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
