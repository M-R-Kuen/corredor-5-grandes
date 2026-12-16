"""Relieve sombreado (tierra) + batimetría sombreada (mar) para /recorrido.
Estilo: Islas Canarias (Very Good Maps) + capas escalonadas con curvas punteadas (Tahoe).
El terreno es sintético (modelo + ruido), con la costa real del mapa."""
import re, math, sys, numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter

SRC = '/home/claude/corredor-5-grandes/lib/geo.ts'
OUT = '/home/claude/corredor-5-grandes/public/map-relief.jpg'
src = open(SRC).read()
def arr(name):
    t = src[src.index(f'export const {name}'):]
    t = t[:t.index('];')]
    return [(float(a), float(b)) for a, b in re.findall(r'\[(-?\d+\.?\d*),\s*(-?\d+\.?\d*)\]', t)]
COAST, RIVER = arr('COAST'), arr('RIVER')

W, H = 1600, 900
SC = 2                      # raster a 2x
RW, RH = W * SC, H * SC
LON0, LAT0 = -65.3, -40.3
c41 = math.cos(math.radians(41)); K = W / ((65.3 - 62.45) * c41)
proj = lambda la, lo: ((lo - LON0) * c41 * K * SC, (LAT0 - la) * K * SC)
PX_KM = K * SC / 111.0       # px de raster por km
CELL = 1000 / PX_KM          # metros por px

def cr(P, n=16):
    Q = [P[0]] + P + [P[-1]]; out = []
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = map(np.array, (Q[i-1], Q[i], Q[i+1], Q[i+2]))
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * ((2*p1) + (-p0+p2)*t + (2*p0-5*p1+4*p2-p3)*t*t + (-p0+3*p1-3*p2+p3)*t**3))
    out.append(np.array(P[-1])); return np.array(out)

C = cr([proj(*p) for p in COAST])
poly = [tuple(p) for p in C] + [(-40, RH + 40), (-40, -40), (RW + 40, -40), (RW + 40, C[0][1])]
m = Image.new('L', (RW, RH), 0); ImageDraw.Draw(m).polygon(poly, fill=255)
land = np.array(m) > 127
dl = ndimage.distance_transform_edt(land) / PX_KM      # km tierra adentro
ds = ndimage.distance_transform_edt(~land) / PX_KM     # km mar afuera

yy, xx = np.mgrid[0:RH, 0:RW].astype(np.float32)
lon = LON0 + xx / (c41 * K * SC); lat = LAT0 - yy / (K * SC)

rng = np.random.default_rng(11)
def noise(cells_x, aniso=1.0, order=3):
    """ruido de valor suave: cells_x celdas a lo ancho (aniso>1 estira en x)."""
    gx = max(2, int(cells_x / aniso)); gy = max(2, int(cells_x * RH / RW))
    n = rng.random((gy + 3, gx + 3)).astype(np.float32)
    z = ndimage.zoom(n, ((RH + 1) / gy, (RW + 1) / gx), order=order)
    return z[1:RH + 1, 1:RW + 1] - 0.5
def fbm(base, octs, aniso=1.0, gain=0.5):
    out = np.zeros((RH, RW), np.float32); a = 1.0; tot = 0
    for o in range(octs):
        out += a * noise(base * 2**o, aniso); tot += a; a *= gain
    return out / tot
def ridged(base, octs):
    out = np.zeros((RH, RW), np.float32); a = 1.0; tot = 0
    for o in range(octs):
        out += a * (1 - np.abs(noise(base * 2**o) * 2)) ** 2; tot += a; a *= 0.5
    return out / tot

print('noise…', flush=True)
N1 = fbm(6, 3); N2 = fbm(20, 4); NR = ridged(40, 5); NF = fbm(160, 4)
NR2 = ridged(120, 3)
SAND = fbm(30, 5, aniso=3.5)      # bancos de arena estirados E-O
SAND2 = fbm(110, 4, aniso=2.5)
CANY = ridged(18, 4)

# ── tierra ──────────────────────────────────────────────
# bardas: acantilado entre La Lobería y Punta Mejillón; más bajo cerca de SAE y El Cóndor
cliff_w = np.clip(1 - np.abs((lon + 63.6) / 0.62) ** 4, 0, 1)
cliff = (35 + 30 * cliff_w) * (1 - np.exp(-dl / (0.35 + 0.5 * (1 - cliff_w))))
plateau = 55 * (1 - np.exp(-dl / 30)) + 30 * (1 - np.exp(-dl / 90))
h = cliff * (0.55 + 0.45 * cliff_w) + plateau + 38 * N1 + 16 * N2 + 9 * NR * np.tanh(dl / 3) + 2.5 * NR2 * np.tanh(dl / 2) + 1.5 * NF
# cañadones que bajan al mar (cárcavas perpendiculares a la costa)
gull = (1 - np.abs(noise(220, aniso=0.25) * 2)) ** 6
h -= 26 * gull * np.exp(-dl / 6) * cliff_w
# valle del río Negro (planicie irrigada)
R = cr([proj(*p) for p in RIVER], 20)
rmi = Image.new('L', (RW, RH), 0); ImageDraw.Draw(rmi).line([tuple(p) for p in R], fill=255, width=3)
rm = np.array(rmi) > 0
rd = ndimage.distance_transform_edt(~rm) / PX_KM
valley = 1 / (1 + np.exp((rd - 3.5) / 0.9))
h = h * (1 - valley) + (4 + 2 * N2) * valley
# Salina del Gualicho
sal_d = np.hypot((lon + 65.16) / 0.09, (lat + 40.43) / 0.04) * (1 + 0.25 * N2)
salt = 1 / (1 + np.exp(np.clip((sal_d - 1) / 0.03, -50, 50)))
salt = salt * 0
h = np.where(land, np.maximum(h, 1), 0)

# ── mar ─────────────────────────────────────────────────
shelf = 55 * (1 - np.exp(-ds / 22)) + 25 * (1 - np.exp(-ds / 70))
gulf = 150 * np.exp(-(((lat + 41.65) / 0.45) ** 2 + ((lon + 64.55) / 0.55) ** 2))
flats = np.exp(-np.hypot((lon + 64.78) / 0.12, (lat + 40.78) / 0.06) ** 2)   # bahía San Antonio
d = shelf + gulf + 22 * SAND * np.tanh(ds / 4) + 7 * SAND2 * np.tanh(ds / 2) + 8 * N1 + 25 * CANY * np.tanh(ds / 25) ** 2
d = d * (1 - 0.8 * flats)
d = np.where(land, 0, np.maximum(d, 0.5))

# ── sombreado ───────────────────────────────────────────
def shade(z, ex):
    gy, gx = np.gradient(z * ex, CELL)
    slope = np.pi / 2 - np.arctan(np.hypot(gx, gy))
    asp = np.arctan2(-gx, gy)
    alt = np.radians(42); out = 0
    for az, w in ((315, 0.6), (270, 0.2), (0, 0.2)):
        out = out + w * (np.sin(alt) * np.sin(slope) + np.cos(alt) * np.cos(slope) * np.cos(np.radians(az) - asp))
    return np.clip(out, 0, 1)

print('shade…', flush=True)
hs_l = shade(ndimage.gaussian_filter(h, 0.8), 16)
hs_s = shade(ndimage.gaussian_filter(-d, 1.0), 40)
flat = np.sin(np.radians(42))   # valor de un plano

def ramp(v, stops):
    xs = np.array([s[0] for s in stops], np.float32)
    cols = np.array([[int(c[i:i+2], 16) for i in (1, 3, 5)] for _, c in stops], np.float32) / 255
    return np.stack([np.interp(v, xs, cols[:, k]) for k in range(3)], -1)

# mar: continuo + escalonado (capas tipo Tahoe)
LV = [0, 6, 14, 26, 42, 62, 90, 125, 170, 230]
sea_stops = [(0, '#c9f1f4'), (6, '#9ee2ee'), (14, '#6ccbe6'), (26, '#45b0dc'), (42, '#3196cf'),
             (62, '#2a7ec2'), (90, '#2368b1'), (125, '#1c559e'), (170, '#16458a'), (230, '#123a78')]
step = np.array(LV)[np.clip(np.searchsorted(LV, d, side='right') - 1, 0, len(LV) - 1)].astype(np.float32)
dmix = 0.55 * d + 0.45 * step
sea = ramp(dmix, sea_stops)
sea *= (0.62 + 0.46 * (hs_s / flat))[..., None]

land_stops = [(0, '#e3d6aa'), (20, '#d2bf8a'), (50, '#c1a974'), (90, '#a99262'), (140, '#8f7a52'), (200, '#7a6644')]
lc = ramp(h, land_stops)
lc = lc * (1 - 0.45 * valley[..., None]) + np.array([0.55, 0.62, 0.40]) * 0.45 * valley[..., None]   # valle verde
lc = lc * (1 - salt[..., None]) + np.array([0.95, 0.94, 0.90]) * salt[..., None]
lc *= (0.3 + 0.82 * (hs_l / flat))[..., None]
lc = np.zeros_like(lc) + np.array([10, 21, 50], np.float32) / 255   # tierra como antes: azul noche plano

img = np.where(land[..., None], lc, sea)
# borde de costa claro (espuma) del lado del mar
foam = np.exp(-ds / 0.35) * (~land)
img = img * (1 - 0.5 * foam[..., None]) + 0.5 * foam[..., None]
img = np.clip(img, 0, 1)
im = Image.fromarray((img * 255).astype(np.uint8))

# curvas punteadas en el mar
print('contours…', flush=True)
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
fig = plt.figure(figsize=(RW / 100, RH / 100), dpi=100)
ax = fig.add_axes([0, 0, 1, 1]); ax.set_xlim(0, RW); ax.set_ylim(RH, 0); ax.axis('off')
fig.patch.set_alpha(0)
dsm = ndimage.gaussian_filter(np.where(land, -2, d), 3)
ax.contour(dsm, levels=LV[1:], colors='white', linewidths=1.3, alpha=0.45, linestyles='dashed')
hsm = ndimage.gaussian_filter(h, 4)
hl = np.where(land, ndimage.gaussian_filter(h, 2.5), np.nan)
lv = np.linspace(np.nanpercentile(hl, 2), np.nanpercentile(hl, 99.5), 36)
ax.contour(hl, levels=[v for i, v in enumerate(lv) if i % 5 != 4], colors='#9fb6e8', linewidths=1.1, alpha=0.32)
ax.contour(hl, levels=[v for i, v in enumerate(lv) if i % 5 == 4], colors='#d6e2ff', linewidths=1.6, alpha=0.6)
fig.canvas.draw()
ov = Image.frombuffer('RGBA', fig.canvas.get_width_height(), fig.canvas.buffer_rgba()).convert('RGBA')
im = Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB')
im.save(OUT, quality=84, optimize=True, progressive=True)
im.resize((W, H), Image.LANCZOS).save('/tmp/claude-0/-home-claude/4162810a-3c52-5701-98d8-9f544b05a902/scratchpad/topo/relief-preview.jpg', quality=80)
import os; print(os.path.getsize(OUT) // 1024, 'KB')
