"""1994 newspaper reproduction of a render: grayscale, press tone curve, 45-degree round-dot halftone screen with dot gain,
yellowed newsprint, then a photocopy pass (toner speckle, uneven contrast, dark edges).

python3 -I halftone.py <src.png> <dst.webp> [width=512] [height=640] [cell_px=3.4]
"""
import sys, math
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 512
Hh = int(sys.argv[4]) if len(sys.argv) > 4 else 640
cell_final = float(sys.argv[5]) if len(sys.argv) > 5 else 3.4
SS = 3                                   # work at 3x, downsample at the end
w, h = W * SS, Hh * SS
cell = cell_final * SS
rng = np.random.default_rng(1994)


def blur(a, r):
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255.0


def smooth_noise(cells):
    """Float low-frequency noise in [-1, 1]-ish (no 8-bit quantisation): random grid upscaled bicubically."""
    g = Image.fromarray(rng.standard_normal((max(2, h // cells), max(2, w // cells))).astype(np.float32), mode='F')
    return np.asarray(g.resize((w, h), Image.BICUBIC), np.float32)


im = Image.open(src).convert('RGB')
# crop to the target aspect ratio (centre)
sw, sh = im.size; ar = W / Hh
if sw / sh > ar:
    nw = int(sh * ar); im = im.crop(((sw - nw) // 2, 0, (sw - nw) // 2 + nw, sh))
else:
    nh = int(sw / ar); im = im.crop((0, (sh - nh) // 2, sw, (sh - nh) // 2 + nh))
im = im.resize((w, h), Image.LANCZOS)
a = np.asarray(im, np.float32) / 255.0
L = a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11      # orthochromatic-ish (blue/ochre chita separates)

# press tone curve: lift shadows a bit (newsprint can't hold deep blacks), crush highlights to paper, add contrast
L = blur(L, 0.8 * SS)                                          # lens + plate softness
L = np.clip((L - 0.04) / 0.86, 0, 1)
L = L ** 1.2                                                    # dark skin stays dark; ochre chita reads mid-grey
L = 0.5 + (L - 0.5) * 1.1
L = np.clip(L, 0.0, 1.0)
dark = 1.0 - L
dark = 0.06 + dark * 0.86                                      # min dot (paper never pure) / max dot (no solid black)

# 45-degree screen
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
ang = math.radians(45)
u = (xx * math.cos(ang) + yy * math.sin(ang)) / cell
v = (-xx * math.sin(ang) + yy * math.cos(ang)) / cell
spot = 0.5 + 0.25 * (np.cos(2 * math.pi * u) + np.cos(2 * math.pi * v))   # 1 at dot centre, 0 between dots
spot = spot + (rng.random((h, w)).astype(np.float32) - 0.5) * 0.08       # paper tooth: ragged dot edges
ink = np.clip((dark - (1 - spot)) * 6.0 + 0.5, 0, 1)                    # soft threshold
ink = blur(ink, 0.6 * SS)                                               # dot gain
ink = np.clip((ink - 0.35) * 2.2, 0, 1)
# ink density varies (worn rollers), slight mottling
mott = smooth_noise(40 * SS)
ink *= np.clip(0.96 + 0.025 * mott, 0.9, 1.0)

paper = np.array([0.86, 0.83, 0.74], np.float32)
fib = blur(rng.random((h, w)).astype(np.float32), 1.2 * SS)
fib = (fib - fib.mean()) / (fib.std() + 1e-6)
paper_img = paper[None, None, :] * (1 + 0.025 * fib[..., None])
ink_col = np.array([0.1, 0.095, 0.09], np.float32)
out = paper_img * (1 - ink[..., None]) + ink_col[None, None, :] * ink[..., None]

# photocopy of the clipping: toner speckles, faint streak, darker uneven edges, slight overall grey cast
spk = rng.random((h, w)) < 0.0009
spk = blur(spk.astype(np.float32), 0.7 * SS) > 0.08
out[spk] = out[spk] * 0.35
streak_x = int(w * 0.82)
sx = np.exp(-((xx - streak_x) / (2.5 * SS)) ** 2) * np.clip(0.6 + 0.3 * smooth_noise(60 * SS), 0, 1)
out *= (1 - 0.12 * sx[..., None])
r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
out *= (1 - 0.16 * np.clip(r - 0.75, 0, 1) ** 1.5)[..., None]
out = np.clip(out * 0.97, 0, 1)

img = Image.fromarray((out * 255).astype(np.uint8)).resize((W, Hh), Image.LANCZOS)
img.save(dst, 'WEBP', quality=88, method=6)
img.save(dst.rsplit('.', 1)[0] + '_preview.png') if '--png' in sys.argv else None
print('[halftone]', dst, img.size)
