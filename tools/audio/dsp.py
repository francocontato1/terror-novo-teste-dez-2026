"""Core DSP helpers for VAZANTE procedural audio.

Everything here is plain NumPy/SciPy. All generators work at 48 kHz, float64.
Conventions:
  * mono signals are 1-D arrays, stereo signals are (2, n) arrays;
  * "loop" helpers are circular: noise is generated in the frequency domain
    (periodic by construction), events wrap around the loop end, filters and
    reverbs are run in steady-state over two periods.  The result loops with
    no seam at all, so no crossfade is needed for most beds.
"""
from __future__ import annotations

import numpy as np
from scipy import signal as sps
from scipy.ndimage import minimum_filter1d

SR = 48000
TAU = 2 * np.pi

# --------------------------------------------------------------------------
# registry
# --------------------------------------------------------------------------
REG: dict[str, dict] = {}


def register(sid, fn, kind, loop=False, stereo=False, gain_db=0.0, lufs=None, folder="sfx"):
    REG[sid] = dict(id=sid, fn=fn, kind=kind, loop=loop, stereo=stereo,
                    gain_db=gain_db, lufs=lufs, folder=folder)


def sound(sid, kind, **kw):
    def deco(fn):
        register(sid, fn, kind, **kw)
        return fn
    return deco


def ns(sec):
    return int(round(sec * SR))


def tt(n):
    return np.arange(n) / SR


def rng_for(name, variant=0):
    h = 0
    for ch in f"{name}:{variant}":
        h = (h * 131 + ord(ch)) % (2 ** 31)
    return np.random.default_rng(h)


# --------------------------------------------------------------------------
# noise
# --------------------------------------------------------------------------
def spec_noise(n, rng, slope_db_oct=0.0, f_lo=None, f_hi=None, shape=None):
    """Periodic coloured noise generated in the frequency domain (unit RMS).

    slope_db_oct: 0 white, -3 pink, -6 brown.  shape(f)->amplitude optional.
    """
    nf = n // 2 + 1
    f = np.fft.rfftfreq(n, 1 / SR)
    amp = np.ones(nf)
    fz = np.maximum(f, 5.0)
    amp *= (fz / 1000.0) ** (slope_db_oct / 6.0206)
    if f_lo:
        amp *= 1 / np.sqrt(1 + (f_lo / fz) ** 8)
    if f_hi:
        amp *= 1 / np.sqrt(1 + (fz / f_hi) ** 8)
    if shape is not None:
        amp *= shape(f)
    amp[0] = 0
    ph = rng.uniform(0, TAU, nf)
    mag = rng.rayleigh(1.0, nf)
    X = amp * mag * np.exp(1j * ph)
    x = np.fft.irfft(X, n)
    s = np.std(x)
    return x / s if s > 0 else x


def white(n, rng):
    return rng.standard_normal(n)


def pink(n, rng):
    return spec_noise(n, rng, -3)


def brown(n, rng):
    return spec_noise(n, rng, -6, f_lo=15)


def smooth_rand(n, rng, rate_hz, lo=0.0, hi=1.0, periodic=True):
    """Smooth random control curve, periodic over n samples.
    rate_hz ~ highest meaningful fluctuation rate.  Computed at a reduced
    control rate and interpolated (cheap for long buffers)."""
    dec = 1
    if rate_hz < 60 and n > 4096:
        dec = 48 if rate_hz < 20 else 8
    m = max(16, n // dec)
    sr_c = SR * m / n
    nf = m // 2 + 1
    f = np.fft.rfftfreq(m, 1 / sr_c)
    amp = np.exp(-(f / rate_hz) ** 2)
    amp[0] = 0
    X = amp * rng.standard_normal(nf) * np.exp(1j * rng.uniform(0, TAU, nf))
    x = np.fft.irfft(X, m)
    if m != n:
        xp = np.arange(m + 1) * (n / m)
        x = np.interp(np.arange(n), xp, np.concatenate([x, x[:1]]))
    x = (x - x.min()) / (x.max() - x.min() + 1e-12)
    return lo + (hi - lo) * x


# --------------------------------------------------------------------------
# filters
# --------------------------------------------------------------------------
def _sos(kind, f, order=2):
    if kind == "bp":
        lo, hi = f
        hi = min(hi, SR / 2 * 0.98)
        return sps.butter(order, [lo, hi], "bandpass", fs=SR, output="sos")
    f = min(f, SR / 2 * 0.98) if np.isscalar(f) else f
    return sps.butter(order, f, {"lp": "lowpass", "hp": "highpass"}[kind], fs=SR, output="sos")


def _apply(sos, x, circular=False):
    if x.ndim == 2:
        return np.stack([_apply(sos, c, circular) for c in x])
    if circular:
        y = sps.sosfilt(sos, np.concatenate([x, x]))
        return y[len(x):]
    return sps.sosfilt(sos, x)


def lp(x, f, order=2, circular=False):
    return _apply(_sos("lp", f, order), x, circular)


def hp(x, f, order=2, circular=False):
    return _apply(_sos("hp", f, order), x, circular)


def bp(x, lo, hi, order=2, circular=False):
    return _apply(_sos("bp", (lo, hi), order), x, circular)


def biquad(kind, f, q=0.707, db=0.0):
    """RBJ cookbook biquad -> (b, a)."""
    A = 10 ** (db / 40)
    w = TAU * f / SR
    cw, sw = np.cos(w), np.sin(w)
    al = sw / (2 * q)
    if kind == "bp":  # constant 0 dB peak
        b = [al, 0, -al]
        a = [1 + al, -2 * cw, 1 - al]
    elif kind == "peak":
        b = [1 + al * A, -2 * cw, 1 - al * A]
        a = [1 + al / A, -2 * cw, 1 - al / A]
    elif kind == "lowshelf":
        sA = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) - (A - 1) * cw + sA), 2 * A * ((A - 1) - (A + 1) * cw), A * ((A + 1) - (A - 1) * cw - sA)]
        a = [(A + 1) + (A - 1) * cw + sA, -2 * ((A - 1) + (A + 1) * cw), (A + 1) + (A - 1) * cw - sA]
    elif kind == "highshelf":
        sA = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) + (A - 1) * cw + sA), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - sA)]
        a = [(A + 1) - (A - 1) * cw + sA, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - sA]
    else:
        raise ValueError(kind)
    b = np.array(b) / a[0]
    a = np.array(a) / a[0]
    return b, a


def bq(x, kind, f, q=0.707, db=0.0, circular=False):
    b, a = biquad(kind, f, q, db)
    if x.ndim == 2:
        return np.stack([bq(c, kind, f, q, db, circular) for c in x])
    if circular:
        return sps.lfilter(b, a, np.concatenate([x, x]))[len(x):]
    return sps.lfilter(b, a, x)


def eq(x, bands, circular=False):
    """bands: list of (kind, f, q, db)."""
    for k, f, q, db in bands:
        x = bq(x, k, f, q, db, circular)
    return x


def formants(x, fmts, circular=False):
    """Parallel bank of band-pass resonances. fmts: list of (f, bw, gain)."""
    y = np.zeros_like(x)
    for f, bw, g in fmts:
        y += g * bq(x, "bp", f, f / bw, circular=circular)
    return y


def tv_lowpass(x, fc):
    """Time-varying 1-pole lowpass, fc array (Hz)."""
    a = np.exp(-TAU * np.clip(fc, 5, SR / 2.2) / SR)
    y = np.empty_like(x)
    s = 0.0
    for i in range(len(x)):  # used only on short signals
        s = a[i] * s + (1 - a[i]) * x[i]
        y[i] = s
    return y


def tv_bp(x, fc, q, block=256):
    """Block-wise time-varying band-pass (state carried across blocks)."""
    y = np.zeros_like(x)
    zi = np.zeros(2)
    for s in range(0, len(x), block):
        e = min(len(x), s + block)
        f = float(np.mean(fc[s:e]))
        b, a = biquad("bp", max(20, min(f, SR * 0.45)), q)
        y[s:e], zi = sps.lfilter(b, a, x[s:e], zi=zi)
    return y


def tv_lp2(x, fc, q=0.7, block=128):
    y = np.zeros_like(x)
    zi = np.zeros(2)
    for s in range(0, len(x), block):
        e = min(len(x), s + block)
        f = float(np.mean(fc[s:e]))
        w = TAU * max(20, min(f, SR * 0.45)) / SR
        al = np.sin(w) / (2 * q)
        cw = np.cos(w)
        b = np.array([(1 - cw) / 2, 1 - cw, (1 - cw) / 2]) / (1 + al)
        a = np.array([1, -2 * cw / (1 + al), (1 - al) / (1 + al)])
        y[s:e], zi = sps.lfilter(b, a, x[s:e], zi=zi)
    return y


# --------------------------------------------------------------------------
# modal / physical building blocks
# --------------------------------------------------------------------------
def modal(exc, freqs, t60s, amps, circular=False):
    """Bank of 2-pole resonators excited by exc.  t60 in seconds."""
    y = np.zeros(len(exc))
    src = np.concatenate([exc, exc]) if circular else exc
    for f, t60, a in zip(freqs, t60s, amps):
        if f >= SR / 2 * 0.95:
            continue
        r = np.exp(-6.9078 / (t60 * SR))
        w = TAU * f / SR
        out = sps.lfilter([0, a * np.sin(w)], [1, -2 * r * np.cos(w), r * r], src)
        y += out[len(exc):] if circular else out
    return y


def modal_ring(n, freqs, t60s, amps, phases=None):
    """Closed-form sum of exponentially decaying sines (impulse response)."""
    t = tt(n)
    y = np.zeros(n)
    for i, (f, t60, a) in enumerate(zip(freqs, t60s, amps)):
        ph = 0 if phases is None else phases[i]
        y += a * np.exp(-6.9078 * t / t60) * np.sin(TAU * f * t + ph)
    return y


def click(n_len, rng, hard=1.0):
    """Short broadband impact excitation (raised-cosine contact pulse + grit).
    hard 0..1: 1 -> ~0.15 ms contact, 0 -> ~3 ms (soft/fleshy)."""
    tc = 0.00015 + (1 - hard) * 0.003
    m = max(2, ns(tc))
    p = np.zeros(n_len)
    w = 0.5 - 0.5 * np.cos(TAU * np.arange(m) / m)
    p[:m] = w[: min(m, n_len)]
    return p / (np.sum(p) + 1e-12) * 4.0  # unit-ish area: soft hits are dull, not louder


def bubble(n, f0, t60, rise=0.1, amp=1.0, rng=None):
    """Minnaert bubble (van den Doel): decaying sine with rising pitch."""
    t = tt(n)
    tau = t60 / 6.9078
    f = f0 * (1 + rise * np.minimum(t / max(tau, 1e-4), 3.0))
    ph = TAU * np.cumsum(f) / SR
    return amp * np.exp(-t / tau) * np.sin(ph)


def friction(n, rng, rate_curve, jitter=0.25, pulse_shape=None):
    """Stick-slip pulse train (creaks/squeaks). rate_curve in Hz per sample."""
    out = np.zeros(n)
    ph = 0.0
    idx = []
    i = 0
    rate = np.asarray(rate_curve)
    while i < n:
        r = max(rate[i], 1.0)
        period = SR / r * (1 + jitter * rng.standard_normal() * 0.5)
        i += max(1, int(period))
        if i < n:
            idx.append(i)
    idx = np.array(idx, dtype=int)
    if len(idx):
        amps = 1 + jitter * rng.standard_normal(len(idx))
        out[idx] = np.clip(amps, 0.2, 2.0)
    if pulse_shape is not None:
        out = np.convolve(out, pulse_shape)[:n]
    return out


def ks_string(n, f0, rng, decay=0.996, bright=0.5, pick_pos=0.2, detune=0.0):
    """Karplus-Strong plucked string with fractional delay (all-pass)."""
    f = f0 * (1 + detune)
    d = SR / f - 0.5
    N = int(np.floor(d))
    frac = d - N
    c = (1 - frac) / (1 + frac)
    exc = rng.uniform(-1, 1, N)
    exc = lp(exc, 800 + bright * 9000, 1)
    # pick position comb
    pp = max(1, int(N * pick_pos))
    exc = exc - np.roll(exc, pp) * 0.9
    buf = np.zeros(n + N + 2)
    buf[:N] = exc
    y = np.zeros(n)
    # vectorised in blocks of N (loop delay) using recurrence
    ap_x1 = 0.0
    ap_y1 = 0.0
    g = decay
    s = 0.5 * (1 - bright * 0.4)
    prev = 0.0
    line = list(exc)
    from collections import deque
    dl = deque(line, maxlen=N)
    for i in range(n):
        x = dl[0]
        # loop filter: one-zero lowpass blend
        lpout = g * ((1 - s) * x + s * prev)
        prev = x
        # all-pass fractional delay
        apo = c * lpout + ap_x1 - c * ap_y1
        ap_x1 = lpout
        ap_y1 = apo
        y[i] = x
        dl.append(apo)
    return y


def ks_fast(n, f0, rng, t60=3.0, bright=0.5, pick_pos=0.18, body=True):
    """Additive approximation of a plucked steel string (fast, no python loop).
    Partials with pick-position comb weighting and freq-dependent decay."""
    t = tt(n)
    y = np.zeros(n)
    B = 0.00008  # stiffness
    kmax = int(min(60, (SR * 0.45) / f0))
    for k in range(1, kmax + 1):
        fk = f0 * k * np.sqrt(1 + B * k * k)
        if fk > SR * 0.45:
            break
        w = abs(np.sin(np.pi * k * pick_pos)) / k ** (1.3 - 0.6 * bright)
        tk = t60 / (1 + (k - 1) * (0.25 + 0.6 * (1 - bright)))
        ph = rng.uniform(0, TAU)
        y += w * np.exp(-6.9078 * t / tk) * np.sin(TAU * fk * t + ph)
    att = np.minimum(1, t / 0.0015)
    return y * att


# --------------------------------------------------------------------------
# envelopes
# --------------------------------------------------------------------------
def env_pts(n, pts, curve=None):
    """Piecewise-linear envelope from (time_sec, value) points."""
    ts = np.array([p[0] for p in pts]) * SR
    vs = np.array([p[1] for p in pts], dtype=float)
    e = np.interp(np.arange(n), ts, vs)
    if curve:
        e = e ** curve
    return e


def expdec(n, t60, attack=0.0005):
    t = tt(n)
    a = np.minimum(1, t / max(attack, 1e-5))
    return a * np.exp(-6.9078 * t / t60)


def fade(x, fin=0.005, fout=0.02):
    x = x.copy()
    n = x.shape[-1]
    a, b = ns(fin), ns(fout)
    if a > 0:
        x[..., :a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b > 0:
        x[..., n - b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


def db(x):
    return 10 ** (x / 20)


# --------------------------------------------------------------------------
# placement / mixing
# --------------------------------------------------------------------------
def place(buf, x, t0, gain=1.0, wrap=False):
    """Add x into buf at time t0 (s). buf mono (n,) or stereo (2,n)."""
    i0 = ns(t0)
    n = buf.shape[-1]
    m = x.shape[-1]
    if wrap:
        i0 %= n
        idx = (np.arange(m) + i0) % n
        if buf.ndim == 2 and x.ndim == 1:
            buf[:, idx] += gain * x  # np.add.at not needed: idx unique if m<=n
        elif buf.ndim == 2:
            buf[:, idx] += gain * x
        else:
            buf[idx] += gain * x
        return buf
    if i0 >= n:
        return buf
    e = min(n, i0 + m)
    if i0 < 0:
        x = x[..., -i0:]
        i0 = 0
        e = min(n, x.shape[-1])
    if buf.ndim == 2 and x.ndim == 1:
        buf[:, i0:e] += gain * x[: e - i0]
    else:
        buf[..., i0:e] += gain * x[..., : e - i0]
    return buf


def pan(x, p):
    """Equal-power pan, p in [-1, 1]."""
    a = (p + 1) * np.pi / 4
    return np.stack([np.cos(a) * x, np.sin(a) * x])


def distance(x, d, ref=1.0, air=True):
    """Crude distance model: 1/r gain + air absorption low-pass."""
    g = ref / max(d, ref)
    y = x * g
    if air and d > 5:
        fc = float(np.clip(20000 * (8 / d) ** 0.6, 1200, 18000))
        y = lp(y, fc, 2)
    return y


def to_stereo(x):
    return x if x.ndim == 2 else np.stack([x, x])


# --------------------------------------------------------------------------
# reverb
# --------------------------------------------------------------------------
def make_ir(t60=1.0, dur=None, stereo=True, seed=1, predelay=0.0, damp=0.5,
            early=None, lo_cut=60, hi_cut=12000, density=1.0):
    """Synthetic room impulse response: frequency-dependent exponential decay
    over decorrelated noise, plus optional sparse early reflections.
    damp: how much faster highs decay (0..1)."""
    rng = np.random.default_rng(seed)
    dur = dur or min(t60 * 1.2, 8.0)
    n = ns(dur)
    t = tt(n)
    chans = []
    bands = [(lo_cut, 250), (250, 1000), (1000, 4000), (4000, hi_cut)]
    for c in range(2 if stereo else 1):
        acc = np.zeros(n)
        for bi, (a, b) in enumerate(bands):
            b = min(b, hi_cut)
            if a >= b * 0.9:
                continue
            nb = rng.standard_normal(n)
            if density < 1:
                mask = rng.random(n) < density
                nb = nb * mask / np.sqrt(density)
            nb = bp(nb, a, min(b, SR * 0.45), 2)
            tb = t60 * (1 - damp * bi / 3 * 0.75)
            acc += nb * np.exp(-6.9078 * t / tb)
        acc *= np.minimum(1, t / 0.004)
        if early:
            for (te, ge) in early:
                j = ns(te + (rng.uniform(-0.0015, 0.0015) if c else 0))
                if j < n:
                    acc[j] += ge * (1 if rng.random() > 0.3 else -1) * 8
        pd = ns(predelay)
        if pd:
            acc = np.concatenate([np.zeros(pd), acc])[:n]
        chans.append(acc)
    ir = np.stack(chans) if stereo else chans[0]
    ir /= np.sqrt(np.sum(ir ** 2) / (2 if stereo else 1)) + 1e-12
    return ir


def early_refs(rng, n=12, span=0.05, decay=0.5):
    ts = np.sort(rng.uniform(0.003, span, n))
    return [(t, (1 - decay * t / span) * rng.uniform(0.2, 0.6)) for t in ts]


def convolve(x, ir):
    """x mono or stereo, ir mono or stereo -> output (same len + tail)."""
    if x.ndim == 1 and ir.ndim == 1:
        return sps.fftconvolve(x, ir)
    xs = to_stereo(x)
    irs = to_stereo(ir)
    return np.stack([sps.fftconvolve(xs[i], irs[i]) for i in range(2)])


def reverb(x, ir, wet=0.3, dry=1.0, tail=True):
    y = convolve(x, ir)
    if not tail:
        y = y[..., : x.shape[-1]]
    xd = x if (x.ndim == y.ndim) else to_stereo(x)
    out = wet * y
    out[..., : xd.shape[-1]] += dry * xd
    return out


def creverb(x, ir, wet=0.3, dry=1.0):
    """Circular (loop-safe) reverb: tail wraps to the loop start."""
    n = x.shape[-1]
    xs = to_stereo(x) if ir.ndim == 2 else x
    m = ir.shape[-1]
    if m > n:
        ir = ir[..., :n]
    L = n

    def cconv(a, h):
        A = np.fft.rfft(a, L)
        H = np.fft.rfft(h, L)
        return np.fft.irfft(A * H, L)

    if xs.ndim == 2:
        irs = to_stereo(ir)
        y = np.stack([cconv(xs[i], irs[i]) for i in range(2)])
    else:
        y = cconv(xs, ir)
    return dry * xs + wet * y


# --------------------------------------------------------------------------
# loudness (ITU-R BS.1770 / EBU R128) and peak control
# --------------------------------------------------------------------------
_K1 = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
_K2 = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def kweight(x):
    y = sps.lfilter(*_K1, x, axis=-1)
    return sps.lfilter(*_K2, y, axis=-1)


def loudness(x):
    """Gated integrated loudness. Block = min(400 ms, length)."""
    xs = x if x.ndim == 2 else x[None, :]
    y = kweight(xs)
    n = y.shape[-1]
    blk = min(ns(0.4), n)
    hop = max(1, blk // 4)
    starts = range(0, max(1, n - blk + 1), hop)
    z = np.array([np.sum(np.mean(y[:, s:s + blk] ** 2, axis=1)) for s in starts])
    lk = -0.691 + 10 * np.log10(z + 1e-20)
    g = z[lk > -70]
    if len(g) == 0:
        return -99.0
    lr = -0.691 + 10 * np.log10(np.mean(g)) - 10
    g2 = z[(lk > -70) & (lk > lr)]
    return float(-0.691 + 10 * np.log10(np.mean(g2) + 1e-20))


def limit(x, ceil_db=-1.5, max_gr_db=8.0, release=0.06):
    """Look-ahead peak limiter (smooth gain).  Returns limited signal."""
    thr = db(ceil_db)
    pk = np.max(np.abs(x), axis=0) if x.ndim == 2 else np.abs(x)
    req = np.minimum(1.0, thr / (pk + 1e-12))
    if req.min() >= 1.0:
        return x
    la = ns(0.0015)
    g = minimum_filter1d(req, 2 * la + 1)
    # release smoothing (one pole forward), then attack via backward pass
    a = np.exp(-1 / (release * SR))
    g1 = sps.lfilter([1 - a], [1, -a], g - 1, zi=[0.0])[0] + 1
    g1 = np.minimum(g1, g)
    a2 = np.exp(-1 / (0.0008 * SR))
    g2 = sps.lfilter([1 - a2], [1, -a2], (g1 - 1)[::-1], zi=[0.0])[0][::-1] + 1
    g2 = np.minimum(g2, g)
    y = x * g2
    # safety
    p = np.max(np.abs(y))
    if p > thr:
        y *= thr / p
    return y


def loop_xfade(x, n_loop, xf):
    """Turn a buffer of length >= n_loop+xf into a seamless loop of n_loop by
    equal-power crossfading the overhang into the start."""
    out = x[..., :n_loop].copy()
    tail = x[..., n_loop:n_loop + xf]
    k = tail.shape[-1]
    ph = np.linspace(0, np.pi / 2, k)
    out[..., :k] = out[..., :k] * np.sin(ph) + tail * np.cos(ph)
    return out


def msum(xs):
    """Sum signals of different lengths (zero-padded)."""
    xs = list(xs)
    n = max(x.shape[-1] for x in xs)
    out = np.zeros(xs[0].shape[:-1] + (n,))
    for x in xs:
        out[..., :x.shape[-1]] += x
    return out
