# Corredor de los 5 Grandes — hero WebGL

Hero de la web del Corredor de los 5 Grandes (Viedma, Río Negro), proyecto con Bordato 360.

- Agua en WebGL (three.js): superficie animada, cielo, cáusticas, rayos de luz, bruma, nieve marina, cardumen lejano.
- Burbujas de vidrio (ambiente + ráfaga al cambiar de animal).
- Los 5 grandes como nubes de partículas: al pasar el mouse sobre el animal se desarma y se rearma como el siguiente (lobo marino → delfín → orca → ballena franca → tiburón). En mobile, tocar.
- Arriba del agua las partículas son tinta azul, abajo son luz.

```bash
npm install
npm run dev
```

Las siluetas están en `public/species.bin` (9.000 puntos por especie: x, y, z, brillo).
Textos de las especies en `lib/species.ts` (borradores: confirmar con Bordato / Fundación).
