"""Texture generation / grading for VAZANTE characters (system Python: numpy + Pillow).

All output is procedural or derived from CC0 MakeHuman system textures.
Usage: python3 -I textex.py <job> [args]   (see main())
"""
import sys, os, json, math
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
BUILD = os.environ.get('VZ_BUILD', os.path.join(HERE, '.build'))
os.makedirs(BUILD, exist_ok=True)
MPFB_USER = os.path.expanduser('~/.config/blender/4.5/extensions/.user/user_default/mpfb/data')
MPFB_SYS = os.path.expanduser('~/.config/blender/4.5/extensions/user_default/mpfb/data')


def load(p):
    return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255.0


def save(a, p, mode='RGB'):
    a = np.clip(a, 0, 1)
    if mode == 'RGB':
        a = a[..., :3]
    elif mode == 'L':
        a = a if a.ndim == 2 else a[..., 0]
    Image.fromarray((a * 255 + 0.5).astype(np.uint8), mode).save(p)
    print('[tex]', p)


def rgb2hsv(c):
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    mx = np.max(c[..., :3], -1); mn = np.min(c[..., :3], -1); d = mx - mn + 1e-8
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6.0
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-8), 0)
    return np.stack([h, s, mx], -1)


def hsv2rgb(h):
    H, S, V = h[..., 0] * 6, h[..., 1], h[..., 2]
    i = np.floor(H).astype(int) % 6; f = H - np.floor(H)
    p = V * (1 - S); q = V * (1 - S * f); t = V * (1 - S * (1 - f))
    out = np.zeros(h.shape)
    for k, (a, b, c) in enumerate([(V, t, p), (q, V, p), (p, V, t), (p, q, V), (t, p, V), (V, p, q)]):
        m = i == k
        out[..., 0][m] = a[m]; out[..., 1][m] = b[m]; out[..., 2][m] = c[m]
    return out


def blur(a, r):
    if r <= 0:
        return a
    if a.ndim == 3:
        return np.stack([blur(a[..., i], r) for i in range(a.shape[-1])], -1)
    # three passes of a separable box blur ~ gaussian (sigma r), edge-clamped
    w = max(1, int(round(math.sqrt(12 * r * r / 3 + 1))))
    h = w // 2
    out = a.astype(np.float32)
    for _ in range(3):
        for ax in (0, 1):
            p = np.pad(out, [(h + 1, h) if i == ax else (0, 0) for i in range(2)], mode='edge')
            c = np.cumsum(p, axis=ax, dtype=np.float64)
            n = out.shape[ax]
            if ax == 0:
                out = ((c[w:w + n] - c[0:n]) / w).astype(np.float32)
            else:
                out = ((c[:, w:w + n] - c[:, 0:n]) / w).astype(np.float32)
    return out


def lum(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


def fbm(shape, scale, octaves=5, seed=0):
    rng = np.random.default_rng(seed)
    H, W = shape; out = np.zeros(shape, np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        s = max(2, int(scale * 2 ** o))
        g = rng.random((s + 1, s + 1)).astype(np.float32)
        im = Image.fromarray(g, 'F').resize((W, H), Image.BICUBIC)
        out += amp * np.asarray(im); tot += amp; amp *= 0.5
    out /= tot
    return (out - out.min()) / (out.max() - out.min() + 1e-8)


def normal_from_height(h, strength):
    gy, gx = np.gradient(h)
    n = np.stack([-gx * strength, gy * strength, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def resize(a, size):
    chans = a.shape[-1] if a.ndim == 3 else 0
    if chans:
        return np.stack([resize(a[..., i], size) for i in range(chans)], -1)
    return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize(size, Image.LANCZOS))


def fill_masked(rgb, m, radii=(2, 4, 8, 16, 32, 64)):
    """push-pull style fill of pixels where m>0.5 from their surroundings"""
    keep = (m < 0.5).astype(np.float32); out = rgb.copy()
    for r in radii:
        bc = blur(out * keep[..., None], r); bk = blur(keep, r)
        fill = bc / (bk[..., None] + 1e-6)
        sel = (keep < 0.5) & (bk > 0.02)
        out[sel] = fill[sel]; keep = np.maximum(keep, sel.astype(np.float32))
    return out


def remove_painted_hair(a, seed=1):
    """MakeHuman 'old' skins have a short afro painted on the scalp: replace it with scalp skin."""
    H, W = a.shape[:2]
    L = lum(a)
    m = (blur(L, W / 170.0) < 0.14).astype(np.float32)
    m[:, :int(0.6 * W)] = 0
    m = np.clip(blur(m, W / 512.0) * 2.0, 0, 1)  # dilation over the fringe
    yy, xx = np.mgrid[0:H, 0:W]
    face = ((xx / W - 0.875) / 0.075) ** 2 + ((yy / H - 0.5) / 0.15) ** 2
    m *= np.clip(face - 0.6, 0, 1)  # keep eyes / brows / nose / mouth untouched
    src_bad = np.maximum((m > 0.2).astype(np.float32), (L < 0.12).astype(np.float32))
    f = fill_masked(a, src_bad, radii=(4, 8, 16, 32, 64, 128))
    n = fbm((H, W), 40, 4, seed + 11)[..., None]
    f = f * (0.93 + 0.14 * n)
    return a * (1 - m[..., None]) + f * m[..., None]


def grade_skin(src, dst_prefix, sat=0.75, val=1.0, hue_shift=0.0, tint=(1, 1, 1), size=2048, detail=1.0, nstrength=2.5,
               pallor=0.0, pallor_col=(0.42, 0.45, 0.47), pallor_lift=1.0, mud=None, marble=0.0, seed=1, gamma=1.0, base_rough=0.6,
               dehair=False, freckles=0.0, stubble=0.0):
    a = load(src)[..., :3]
    a = resize(a, (size, size)) if a.shape[0] != size else a
    if dehair:
        a = remove_painted_hair(a, seed)
    hsv = rgb2hsv(a)
    hsv[..., 0] = (hsv[..., 0] + hue_shift) % 1.0
    hsv[..., 1] *= sat
    hsv[..., 2] = np.clip(hsv[..., 2] * val, 0, 1) ** gamma
    c = hsv2rgb(hsv) * np.array(tint)
    L = lum(a)
    # detail height from high-pass of luminance (pores, painted wrinkles) + fine noise
    hp = L - blur(L, 6)
    rng = np.random.default_rng(seed)
    pores = blur(rng.random(L.shape).astype(np.float32), 0.8) - 0.5
    pores = pores / (np.abs(pores).max() + 1e-6)
    height = hp * detail + pores * 0.025
    if pallor > 0:
        # drowned pallor: desaturate toward ashen grey-blue, keep luminance structure
        g = lum(c)[..., None]
        pc = np.array(pallor_col); pc = pc / (pc.mean() + 1e-6)   # pallor_col = hue only, luminance preserved
        ash = g * pc * pallor_lift
        c = c * (1 - pallor) + ash * pallor
    if marble > 0:
        v = fbm(L.shape, 10, 6, seed + 3)
        veins = np.exp(-((v - 0.5) ** 2) / 0.0009)  # thin iso-lines = venous marbling
        c = c * (1 - marble * veins[..., None] * np.array([0.35, 0.25, 0.1]))
    rough = np.clip(base_rough + hp * 1.2 + (pores * 0.05), 0.3, 0.9)
    save(c, dst_prefix + '_base.png')
    save(normal_from_height(height, nstrength), dst_prefix + '_normal.png')
    r = np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], -1)  # glTF: G=roughness, B=metal
    save(r, dst_prefix + '_rough.png')
    return c


def hair_strand_atlas(dst, color, size=(1024, 1024), cols=8, seed=0, curl=0.0, wet=0.0, root_dark=0.25, density=1.0):
    """Hair card texture atlas: `cols` vertical strips, each a different clump of strands.
    RGBA: RGB colour, A coverage. V=0 root (top), V=1 tip (bottom)."""
    W, H = size; rng = np.random.default_rng(seed)
    col = np.zeros((H, W, 3), np.float32); A = np.zeros((H, W), np.float32)
    sw = W // cols
    yy = np.arange(H)[:, None] / H
    for k in range(cols):
        x0 = k * sw
        n = int((60 + 40 * rng.random()) * density)
        for s in range(n):
            cx = x0 + sw * (0.12 + 0.76 * rng.random())
            amp = (0.8 + 2.5 * rng.random()) + curl * sw * 0.18
            freq = rng.uniform(1.5, 4) + curl * 10
            ph = rng.random() * 6.28
            length = rng.uniform(0.6, 1.0)
            wdt = rng.uniform(0.6, 1.4)
            xs = cx + amp * np.sin(yy[:, 0] * freq * 6.28 + ph) + (yy[:, 0] ** 1.5) * rng.normal(0, sw * 0.12)
            taper = np.clip((length - yy[:, 0]) / 0.25, 0, 1)
            shade = rng.uniform(0.7, 1.15)
            for y in range(H):
                if taper[y] <= 0:
                    continue
                x = xs[y]; xi = int(x)
                for dx in range(-2, 3):
                    xx = xi + dx
                    if x0 <= xx < x0 + sw:
                        d = abs(xx + 0.5 - x)
                        a = max(0.0, 1 - d / wdt) * taper[y]
                        if a > A[y, xx] * 0.5:
                            col[y, xx] = np.array(color) * shade * (1 - root_dark * (1 - yy[y, 0]) ** 3)
                        A[y, xx] = min(1.0, A[y, xx] + a * 0.9)
    rgba = np.concatenate([col, A[..., None]], -1)
    # bleed colour into transparent areas to avoid halos
    rgb = rgba[..., :3]; m = (A > 0.02).astype(np.float32)
    for r in (2, 6, 16):
        bc = blur(rgb * m[..., None], r); bm = blur(m, r)
        fill = bc / (bm[..., None] + 1e-6)
        rgb = np.where(m[..., None] > 0, rgb, fill); m = np.maximum(m, (bm > 0.01).astype(np.float32))
    rgba[..., :3] = rgb
    Image.fromarray((np.clip(rgba, 0, 1) * 255).astype(np.uint8), 'RGBA').save(dst)
    print('[tex]', dst)


def recolor(src, dst, sat=1.0, val=1.0, tint=(1, 1, 1), lift=0.0, size=None, alpha_mul=1.0, keep_alpha=True, gamma=1.0):
    a = load(src)
    if size:
        a = resize(a, (size, size))
    hsv = rgb2hsv(a[..., :3]); hsv[..., 1] *= sat; hsv[..., 2] = np.clip(hsv[..., 2] * val, 0, 1) ** gamma
    c = hsv2rgb(hsv) * np.array(tint) + lift
    out = np.concatenate([np.clip(c, 0, 1), np.clip(a[..., 3:4] * alpha_mul, 0, 1)], -1)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA' if keep_alpha else 'RGBA').save(dst)
    print('[tex]', dst)


def eye_texture(src, dst, milky=0.0, iris_tint=(1, 1, 1), sclera=(0.92, 0.88, 0.82), size=512, seed=4,
                cloud=(0.52, 0.56, 0.58), iris_r=0.125):
    """MakeHuman eye texture -> graded. milky>0: cloudy corneas (drowned) - pale grey-blue haze over iris and pupil."""
    a = load(src)[..., :3]
    a = resize(a, (size, size))
    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W] / H
    c = a.copy()
    # iris centres in MH eye atlas (u,v): (0.735,0.29) and (0.29,0.71) in image coords, radius ~0.115
    for cx, cy in ((0.705, 0.297), (0.289, 0.707)):
        r = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
        iris = np.clip((iris_r - r) / 0.02, 0, 1)
        c = c * (1 - iris[..., None]) + c * np.array(iris_tint) * iris[..., None]
        if milky:
            haze = fbm((H, W), 6, 4, seed) * 0.25 + 0.75
            cloud_c = np.array(cloud) * haze[..., None]
            m = np.clip((0.15 - r) / 0.04, 0, 1)[..., None] * milky
            c = c * (1 - m) + cloud_c * m
    # sclera tint (outside irises): yellowed / greyed
    L = lum(c)
    scl = np.clip((L - 0.45) / 0.25, 0, 1)[..., None] * 0.7
    c = c * (1 - scl) + c * np.array(sclera) * scl
    save(c, dst)


def hair_clump_atlas(dst, color, size=(512, 1024), cols=8, seed=0, curl=0.0, curl_freq=9.0, wet=0.0, root_dark=0.25,
                     strands=(70, 130), tip_converge=None, mud=None, mud_cols=0, spread=0.85, thick=(0.7, 1.4),
                     len_range=(0.55, 1.0), shade=(0.72, 1.12)):
    """Hair-card atlas v2: each column is one CLUMP of strands that tapers (wet hair converges to pointed tips).
    V=0 root (top row of the image), V=1 tip.  RGBA, colour bled into transparent texels (no halo)."""
    W, H = size; rng = np.random.default_rng(seed)
    col = np.zeros((H, W, 3), np.float32); A = np.zeros((H, W), np.float32)
    sw = W / cols
    y = np.arange(H) / H
    conv = (0.25 if wet else 0.7) if tip_converge is None else tip_converge
    for k in range(cols):
        x0c = k * sw; cx = x0c + sw * 0.5
        n = int(rng.integers(strands[0], strands[1]))
        mudk = (k < mud_cols) and mud is not None
        for s_ in range(n):
            r0 = (rng.random() - 0.5) * spread * sw
            L = rng.uniform(*len_range)
            ph = rng.uniform(0, 6.28)
            t = np.clip(y / L, 0, 1)
            xr = cx + r0 * (1 - (1 - conv) * t ** 0.8)
            xr += rng.normal(0, 0.8) * np.sin(y * rng.uniform(2, 5) * 6.28 + ph)
            if curl:
                xr += curl * sw * 0.32 * np.sin(y * curl_freq * 6.28 * rng.uniform(0.85, 1.15) + ph) * np.clip(y * 6, 0, 1)
            xr = np.clip(xr, x0c + 1.5, x0c + sw - 2.5)
            w = rng.uniform(*thick)
            taper = np.clip((L - y) / (0.18 * L), 0, 1) * np.clip(y * 40, 0.3, 1)
            sh = rng.uniform(*shade)
            c = np.array(color, np.float32) * sh
            if mudk:
                c = c * (1 - 0.6) + np.array(mud, np.float32) * 0.6
            rootd = 1 - root_dark * np.clip(1 - y * 3, 0, 1)
            xi = np.floor(xr).astype(int)
            for dx in (-2, -1, 0, 1, 2):
                xx = xi + dx
                d = np.abs(xx + 0.5 - xr)
                a = np.clip(1 - d / w, 0, 1) * taper
                sel = a > 0.01
                rows = np.nonzero(sel)[0]
                cc = xx[sel]
                prev = A[rows, cc]
                upd = a[sel] > prev * 0.6
                col[rows[upd], cc[upd]] = c[None, :] * rootd[rows[upd], None]
                A[rows, cc] = np.minimum(1.0, prev + a[sel] * 0.85)
    rgba = np.concatenate([col, A[..., None]], -1)
    rgb = rgba[..., :3]; m = (A > 0.02).astype(np.float32)
    for r in (2, 6, 16, 40):
        bc = blur(rgb * m[..., None], r); bm = blur(m, r)
        fill = bc / (bm[..., None] + 1e-6)
        rgb = np.where(m[..., None] > 0, rgb, fill); m = np.maximum(m, (bm > 0.01).astype(np.float32))
    rgba[..., :3] = rgb
    Image.fromarray((np.clip(rgba, 0, 1) * 255).astype(np.uint8), 'RGBA').save(dst)
    print('[tex]', dst)


def suit_recolor(src, dst, jacket=(0.17, 0.20, 0.11), shirt=(0.03, 0.03, 0.032), pants=(0.50, 0.44, 0.33), size=1024,
                 contrast=0.8):
    """MakeHuman male_casualsuit05 atlas -> new colours.  Regions: jeans (blue hue), shirt (the red/black striped
    panels, found by dilating the red stripes), jacket (everything else).  Luminance detail (seams, folds, AO) kept."""
    a = load(src)[..., :3]
    a = np.clip(resize(a, (size, size)), 0, 1)
    hsv = rgb2hsv(a)
    h, s_, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    L = lum(a)
    covered = (L > 0.02).astype(np.float32)
    jeans = ((h > 0.50) & (h < 0.72) & (s_ > 0.12)).astype(np.float32)
    jeans = np.clip(blur(jeans, 3) * 1.6, 0, 1)
    red = (((h < 0.04) | (h > 0.92)) & (s_ > 0.35)).astype(np.float32)
    shirtm = np.clip(blur(red, size / 180) * 6, 0, 1) * (1 - jeans)
    jack = np.clip(1 - jeans - shirtm, 0, 1)
    out = np.zeros_like(a)
    Lb = blur(L, size / 256)
    for m, col, Lr, k in ((jeans, pants, L * 0.4 + Lb * 0.6, contrast * 0.6), (shirtm, shirt, blur(L, size / 128), 0.5),
                          (jack, jacket, L, contrast)):
        sel = m > 0.5
        mean = (Lr[sel & (covered > 0)].mean() if (sel & (covered > 0)).any() else 0.5)
        detail = (np.maximum(Lr, 0) / (mean + 1e-6)) ** k
        out += m[..., None] * np.array(col)[None, None, :] * detail[..., None]
    out = out * covered[..., None]
    save(np.clip(out, 0, 1), dst)
    save(np.stack([jeans, shirtm, jack], -1), dst.replace('.png', '_regions.png'))


def curly_tile(dst, color=(0.05, 0.036, 0.027), size=512, seed=3, n=420, normal_strength=4.0, amp=(6, 11), wl=(20, 30),
               length=(60, 150), per=(5, 9), spread=0.35, var=(0.6, 1.3), edge_alpha=0.0):
    """Tileable texture of ringlet curls (opaque, for a hair-volume shell): RGB + separate tangent normal map.
    Scale: one tile ~ 15 cm of hair, ringlets ~ 1 cm wide, falling downwards (+v)."""
    rng = np.random.default_rng(seed)
    H = np.zeros((size, size), np.float32); Cc = np.zeros((size, size), np.float32)
    for _ in range(n):
        x0, y0 = rng.uniform(0, size, 2)
        L = rng.uniform(*length); ang = rng.normal(np.pi / 2, spread)
        a_ = rng.uniform(*amp); w_ = rng.uniform(*wl)
        ph = rng.uniform(0, 6.28); br = rng.uniform(*var)
        for k in range(rng.integers(per[0], per[1])):                                 # strands of one ringlet
            t = np.linspace(0, L, int(L * 4))
            ca, sa = np.cos(ang), np.sin(ang)
            o2 = rng.normal(0, 1.6); p2 = ph + rng.normal(0, 0.25)
            off = a_ * np.sin(2 * np.pi * t / w_ + p2) + o2
            xs = x0 + t * ca - off * sa; ys = y0 + t * sa + off * ca
            hgt = 0.55 + 0.45 * np.cos(2 * np.pi * t / w_ + p2)            # front/back of the coil
            taper = np.clip(np.minimum(t, L - t) / 10, 0, 1)
            sb = br * rng.uniform(0.8, 1.2)
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    w = 1.0 if dx == 0 and dy == 0 else 0.4
                    xi = (np.round(xs).astype(int) + dx) % size; yi = (np.round(ys).astype(int) + dy) % size
                    np.maximum.at(H, (yi, xi), hgt * w * taper)
                    np.maximum.at(Cc, (yi, xi), sb * hgt * w * taper)
    H = blur(H, 1.0); Cc = blur(Cc, 0.7)
    base = np.array(color, np.float32)
    rgb = base[None, None, :] * (0.25 + 1.0 * Cc[..., None])
    if edge_alpha > 0:
        # ragged lower edge for a hair shell: top rows of the image (v -> 1) fade out through the strands
        E = int(size * edge_alpha); y = np.arange(size)[:, None] / max(1, E)
        cov = Cc / (Cc.max() + 1e-6)
        rng2 = np.random.default_rng(seed + 11)
        thr = np.clip(1.15 - y * 1.0, 0, 1)
        jitter = blur(rng2.random((size, size)).astype(np.float32), 6) * 0.5
        A = np.where(y >= 1.0, 1.0, (cov + jitter * 0.6 > thr + 0.15).astype(np.float32))
        rgba = np.concatenate([np.clip(rgb, 0, 1), A[..., None]], -1)
        save(rgba, dst, 'RGBA')
    else:
        save(np.clip(rgb, 0, 1), dst)
    save(normal_from_height(H, normal_strength), dst.replace('.png', '_normal.png'))
    print('[tex]', dst)

if __name__ == '__main__':
    job = sys.argv[1]
    if job == 'grade':
        kw = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
        grade_skin(sys.argv[2], sys.argv[3], **kw)
    elif job == 'recolor':
        kw = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
        recolor(sys.argv[2], sys.argv[3], **kw)
    elif job == 'eye':
        kw = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
        eye_texture(sys.argv[2], sys.argv[3], **kw)
    elif job == 'hair':
        kw = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
        hair_strand_atlas(sys.argv[2], **kw)
    elif job == 'blend':   # blend two same-layout skins: dst a b weight_of_b
        A = load(sys.argv[3])[..., :3]; Bm = load(sys.argv[4])[..., :3]
        if Bm.shape != A.shape:
            Bm = resize(Bm, A.shape[:2])
        w = float(sys.argv[5]); save(A * (1 - w) + Bm * w, sys.argv[2])
    elif job == 'suit':
        kw = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
        suit_recolor(sys.argv[2], sys.argv[3], **kw)
    elif job == 'curly':
        kw = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
        curly_tile(sys.argv[2], **kw)
    elif job == 'hair2':
        kw = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
        hair_clump_atlas(sys.argv[2], **kw)
