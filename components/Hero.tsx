"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { SPECIES } from "@/lib/species";
import type { OceanHandle } from "./Ocean";

const Ocean = dynamic(() => import("./Ocean"), { ssr: false });

// Profundímetro: 0 m en la superficie (56 % desde abajo) hasta −40 m abajo.
const WL_TOP = 44; // % desde arriba
const depthTop = (m: number) => `${WL_TOP + (m / 40) * (100 - WL_TOP - 8)}%`;

export default function Hero() {
  const api = useRef<OceanHandle | null>(null);
  const [cur, setCur] = useState(0);
  const [over, setOver] = useState(false);
  const s = SPECIES[cur];

  return (
    <section className={`hero ${over ? "is-over" : ""}`} aria-label="Corredor de los 5 Grandes">
      <Ocean onChange={setCur} onHover={setOver} apiRef={api} />

      <div className="hud">
        <nav className="nav">
          <a href="#" className="logo">CORREDOR ·5· GRANDES</a>
          <ul>
            <li><a href="#corredor">El corredor</a></li>
            <li><a href="#especies">Los 5 grandes</a></li>
            <li><a href="#recorrido">Recorrido 360°</a></li>
            <li><a href="#visitar">Visitar</a></li>
          </ul>
          <span className="mono">ES / EN</span>
        </nav>

        <div className="title">
          <h1>Cinco gigantes,<br />130 km de mar.</h1>
          <p className="mono">Área natural protegida · 2.730 km² · Río Negro</p>
          <div className="hint mono" aria-hidden>
            <i /> Pasá el mouse sobre el animal
          </div>
        </div>

        <div className="card" aria-live="polite">
          <div key={s.id} className="swap">
            <div className="mono n">{s.n} / 05 · Los 5 grandes</div>
            <h2>{s.name}</h2>
            <div className="sci">{s.sci}</div>
            <p className="fact">{s.fact}</p>
          </div>
        </div>

        <div className="index" role="tablist" aria-label="Especies">
          {SPECIES.map((sp, i) => (
            <button
              key={sp.id}
              role="tab"
              aria-current={i === cur}
              aria-selected={i === cur}
              className="mono"
              onClick={() => api.current?.goTo(i)}
            >
              <i />
              {sp.n} <span>{sp.name.split(" ")[0]}</span>
            </button>
          ))}
        </div>

        <div className="meter mono" aria-hidden>
          <span className="lab sea" style={{ top: `calc(${WL_TOP}% - 22px)` }}>Nivel del mar</span>
          {Array.from({ length: 21 }, (_, i) => i * 2).map((m) => (
            <span key={m} className="tick" style={{ top: depthTop(m), width: m % 10 === 0 ? 16 : 8 }} />
          ))}
          {[0, 10, 20, 30, 40].map((m) => (
            <span key={m} className="lab" style={{ top: depthTop(m) }}>{m === 0 ? "0 m" : `−${m}`}</span>
          ))}
          <span className="mark" style={{ top: depthTop(s.depth) }} />
        </div>

        <div className="scroll mono" aria-hidden>↓ Sumergite</div>
      </div>
    </section>
  );
}
