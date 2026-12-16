"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { SPECIES } from "@/lib/species";
import type { OceanHandle } from "./Ocean";
import Nav from "./Nav";

const Ocean = dynamic(() => import("./Ocean"), { ssr: false });

// Profundímetro: 0 m en la superficie (44 % desde arriba) hasta −40 m abajo.
const WL_TOP = 44;
const depthTop = (m: number) => `${WL_TOP + (m / 40) * (100 - WL_TOP - 6)}%`;

export default function Hero() {
  const api = useRef<OceanHandle | null>(null);
  const [cur, setCur] = useState(0);
  const [over, setOver] = useState(false);
  const s = SPECIES[cur];

  return (
    <section className={`hero ${over ? "is-over" : ""}`} aria-label="Corredor de los 5 Grandes">
      <Ocean onChange={setCur} onHover={setOver} apiRef={api} />

      <div className="hud">
        <Nav />

        {/* especie actual: chico, arriba a la izquierda */}
        <button
          className="species mono"
          onClick={() => api.current?.goTo((cur + 1) % SPECIES.length)}
          aria-live="polite"
          title="Ver la siguiente especie"
        >
          <span key={s.id} className="swap">
            {s.n} / {s.sci}
            <br />
            {s.where}
            <br />
            {s.coords}
          </span>
          <span className="hint">↻ Pasá el mouse sobre el animal</span>
        </button>

        <h1 className="title">
          Un corredor,
          <br />5 grandes, 130 km.
        </h1>

        <div className="meter mono" aria-hidden>
          <span className="lab sea" style={{ top: `calc(${WL_TOP}% - 22px)` }}>Nivel del mar</span>
          {Array.from({ length: 21 }, (_, i) => i * 2).map((m) => (
            <span key={m} className="tick" style={{ top: depthTop(m), width: m % 10 === 0 ? 16 : 8 }} />
          ))}
          {[10, 20, 30, 40].map((m) => (
            <span key={m} className="lab" style={{ top: depthTop(m) }}>{`−${m}`}</span>
          ))}
          <span className="mark" style={{ top: depthTop(s.depth) }} />
        </div>

        <div className="foot mono">Área natural protegida · 2.730 km²</div>
        <div className="scroll mono" aria-hidden>↓&nbsp;&nbsp;Sumergite</div>
      </div>
    </section>
  );
}
