"""Procedural instruments for VAZANTE's score (all additive/physical, no samples).

Pitches are MIDI numbers (A4 = 69 = 440 Hz).  Functions return mono arrays;
music.py pans/places them.  When `L` (loop length in samples) is given,
continuous voices quantise frequencies to multiples of SR/L... (see drone()).
"""
import numpy as np

from dsp import *  # noqa: F401,F403


def mtof(m):
    return 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)


# ---------------------------------------------------------------- piano
def piano(m, dur, vel, rng, detune_cents=3.0, old=0.0, bright=0.5):
    """Additive piano: stiff-string inharmonicity, 3-string beating,
    double decay, hammer thump.  old>0 detunes the unison more (old upright)."""
    f0 = float(mtof(m))
    tail = 6.0 if f0 < 200 else 4.0
    n = ns(dur + tail)
    t = tt(n)
    y = np.zeros(n)
    B = 0.00012 * (f0 / 260) ** 0.8 + 0.00003
    kmax = int(min(40, 9000 / f0))
    hard = 0.6 + 0.4 * vel
    cut = (1500 + 4500 * vel * bright) / f0  # hammer spectral rolloff (in harmonics)
    for k in range(1, kmax + 1):
        fk = f0 * k * np.sqrt(1 + B * k * k)
        if fk > 12000:
            break
        a = (1 / k ** 0.7) * np.exp(-k / cut) * (1 if k % 7 else 0.3)  # hammer at ~1/7 kills 7th
        t1 = (1.2 + 6.0 * (110 / f0) ** 0.6) / (1 + 0.15 * (k - 1))
        t2 = t1 * 5
        env = 0.75 * np.exp(-6.9 * t / t1) + 0.25 * np.exp(-6.9 * t / t2)
        for s in range(3):
            c = (s - 1) * detune_cents * (1 + 3 * old) + rng.normal(0, 0.4 + 2 * old)
            fs = fk * 2 ** (c / 1200)
            y += a * env * np.sin(TAU * fs * t + rng.uniform(0, TAU)) / 3
    # damper: release after dur
    rel = np.ones(n)
    i = ns(dur)
    rel[i:] = np.exp(-tt(n - i) / 0.25)
    y *= rel
    att = np.minimum(1, t / (0.002 + 0.004 * (1 - hard)))
    y *= att
    th = lp(white(ns(0.05), rng) * expdec(ns(0.05), 0.02), 300 + 1500 * vel) * 0.15 * vel
    y[:len(th)] += th
    return y * (0.3 + 0.7 * vel)


# ---------------------------------------------------------------- viola caipira
def viola_course(m, rng, octave_pair=False, t60=3.0, bright=0.7):
    f0 = float(mtof(m))
    n = ns(t60 * 1.3)
    a = ks_fast(n, f0 * 2 ** (rng.normal(0, 3) / 1200), rng, t60, bright, rng.uniform(0.12, 0.2))
    if octave_pair:
        b = ks_fast(n, 2 * f0 * 2 ** (rng.normal(0, 4) / 1200), rng, t60 * 0.8, bright, rng.uniform(0.12, 0.2))
    else:
        b = ks_fast(n, f0 * 2 ** (rng.normal(0, 5) / 1200), rng, t60, bright, rng.uniform(0.12, 0.2))
    d = ns(rng.uniform(0.001, 0.004))
    y = a + np.concatenate([np.zeros(d), b[:-d]]) * 0.8
    # small body + steel brightness
    y = eq(y, [("peak", 210, 1.5, 5), ("peak", 480, 2, 3), ("peak", 1200, 1.5, 2), ("highshelf", 4000, 0.7, -4)])
    return y


def viola_strum(notes, rng, spread=0.03, t60=3.0, vel=1.0, up=False):
    """notes: list of MIDI (low->high). Lower courses doubled at octave."""
    seq = list(reversed(notes)) if up else list(notes)
    parts = []
    for i, m in enumerate(seq):
        parts.append((i * spread * rng.uniform(0.8, 1.2), viola_course(m, rng, octave_pair=(m < 57), t60=t60)))
    n = max(ns(p[0]) + len(p[1]) for p in parts)
    y = np.zeros(n)
    for t0, x in parts:
        place(y, x, t0, vel * rng.uniform(0.8, 1.0))
    return y


# ---------------------------------------------------------------- bowed strings
def bowed(m, dur, rng, att=0.8, rel=1.2, vib=0.003, bright=0.5, voices=3, cents=6.0, L=None, noise=0.04):
    """Ensemble bowed string tone (additive sawtooth + bow noise).
    If L (samples) is given the note is rendered for exactly L samples with
    frequencies/modulations periodic in L (for drones)."""
    f0 = float(mtof(m))
    n = L if L else ns(dur + rel)
    t = tt(n)
    y = np.zeros(n)
    kmax = int(min(30, 7000 / f0))
    for v in range(voices):
        c = (v - (voices - 1) / 2) * cents / max(1, voices - 1) * 2 + rng.normal(0, 1)
        fv = f0 * 2 ** (c / 1200)
        vr = rng.uniform(4.6, 5.6)
        if L:
            vr = round(vr * n / SR) / (n / SR)
        vdepth = vib * (smooth_rand(n, rng, 0.3, 0.3, 1.0) if L else np.minimum(1, t / 1.2))
        ph_mod = (vdepth * fv / vr) * np.sin(TAU * vr * t + rng.uniform(0, TAU))
        for k in range(1, kmax + 1):
            fk = fv * k
            if L:
                fk = round(fk * n / SR) / (n / SR)
            ak = (1 / k) * np.exp(-k * f0 / (1800 + 3500 * bright))
            am = smooth_rand(n, rng, 0.6, 0.6, 1.0)
            y += ak * am * np.sin(TAU * fk * t + k * ph_mod + rng.uniform(0, TAU))
    y /= voices
    # bow noise shaped by the string's own harmonics
    bn = spec_noise(n, rng, -2, f_lo=f0, f_hi=6000) if L else white(n, rng)
    bn = modal(bn, [f0 * k for k in range(1, 8)], [0.05] * 7, [0.08 / k for k in range(1, 8)], circular=bool(L))
    y += noise * bn / (np.std(bn) + 1e-9) * np.std(y)
    y = eq(y, [("peak", 280, 1.2, 4), ("peak", 900, 1.5, 2), ("peak", 2600, 1.5, -3)], circular=bool(L))
    if not L:
        env = np.minimum(1, t / att) ** 1.5
        i = ns(dur)
        env[i:] *= np.exp(-tt(n - i) * 6.9 / rel)
        y *= env
    return y


# ---------------------------------------------------------------- bowed metal / glass
def bowed_metal(f0, dur, rng, ratios=(1, 2.71, 5.15, 8.17, 11.9), t60=4.0, att=1.5, rel=2.5, L=None):
    """Noise-excited high-Q inharmonic modes (bowed cymbal / singing bowl)."""
    n = L if L else ns(dur + rel + 1)
    t = tt(n)
    ex = spec_noise(n, rng, -1, f_lo=100) if L else white(n, rng)
    if not L:
        env = np.minimum(1, t / att) ** 2
        i = ns(dur)
        env[i:] *= np.exp(-tt(n - i) * 6.9 / rel)
        ex *= env
    ex *= smooth_rand(n, rng, 0.8, 0.5, 1.0)
    fr = [f0 * r * rng.uniform(0.997, 1.003) for r in ratios]
    y = modal(ex, fr, [t60 / (1 + 0.3 * i) for i in range(len(fr))], [1 / (1 + 0.5 * i) for i in range(len(fr))], circular=bool(L))
    return y / (np.std(y) + 1e-9) * 0.1


# ---------------------------------------------------------------- drone
def drone(ms, L, rng, partials=10, bright=0.35, beat=0.08, swell_rate=0.03):
    """Exactly periodic additive drone over L samples (loops seamlessly)."""
    t = tt(L)
    T = L / SR
    y = np.zeros(L)
    for m in ms:
        f0 = float(mtof(m))
        for k in range(1, partials + 1):
            for d in (-1, 1):
                f = f0 * k * (1 + d * beat / (f0 * k) * rng.uniform(0.5, 1.5))
                f = round(f * T) / T
                a = (1 / k ** 1.2) * np.exp(-k * f0 / (400 + 3000 * bright))
                am = smooth_rand(L, rng, swell_rate * (1 + k * 0.3), 0.2, 1.0)
                y += a * am * np.sin(TAU * f * t + rng.uniform(0, TAU))
    return y / (np.std(y) + 1e-9) * 0.1


# ---------------------------------------------------------------- percussion
def felt_drum(f, rng, vel=1.0, dur=1.5):
    n = ns(dur)
    ex = click(n, rng, 0.0)
    ratios = [1, 1.59, 2.14, 2.30, 2.65, 2.92]
    y = modal(ex, [f * r for r in ratios], [0.9, 0.5, 0.4, 0.35, 0.3, 0.25], [1, 0.5, 0.35, 0.3, 0.2, 0.15])
    y += lp(white(n, rng) * expdec(n, 0.04, 0.003), 250) * 0.4
    y = y / (np.max(np.abs(y)) + 1e-9)
    return y * vel


def breath_puff(rng, dur=0.14, vel=1.0):
    n = ns(dur)
    t = tt(n)
    x = formants(white(n, rng), [(700, 200, 1.0), (1300, 250, 0.6), (2600, 400, 0.4)])
    x += bp(white(n, rng), 2000, 7000) * 0.3
    env = np.minimum(1, t / 0.012) * np.exp(-t / (dur * 0.35))
    return x * env * vel / 0.5


def lamp_hum(L, rng, f=60.0):
    t = tt(L)
    T = L / SR
    y = np.zeros(L)
    for k, a in [(1, 1.0), (2, 0.6), (3, 0.35), (4, 0.15), (5, 0.1), (7, 0.05)]:
        fk = round(f * k * T) / T
        y += a * np.sin(TAU * fk * t + rng.uniform(0, TAU))
    y *= smooth_rand(L, rng, 0.2, 0.7, 1.0)
    buzz = bp(spec_noise(L, rng, 0), 2000, 6000, circular=True) * (0.5 + 0.5 * np.sin(TAU * round(120 * T) / T * t)) ** 8 * 0.05
    return (y + buzz) * 0.05


def glass_tone(m, dur, rng):
    """Cold high sine with slight inharmonic overtone (glass harmonica-ish)."""
    f0 = float(mtof(m))
    n = ns(dur + 2)
    t = tt(n)
    env = np.minimum(1, t / 0.6) * np.exp(-np.maximum(0, t - dur) / 0.8)
    y = np.sin(TAU * f0 * t) + 0.08 * np.sin(TAU * f0 * 2.76 * t)
    y *= 1 + 0.03 * np.sin(TAU * 4.3 * t)
    return y * env * 0.2


def wow(x, depth_ms=1.5, rate=0.5, flutter_ms=0.15, frate=7.0, circular=True):
    """Tape wow & flutter via modulated delay; circular for loops (rates are
    snapped to the loop length)."""
    xs = x if x.ndim == 2 else x[None]
    n = xs.shape[-1]
    T = n / SR
    rate = round(rate * T) / T if circular else rate
    frate = round(frate * T) / T if circular else frate
    t = tt(n)
    d = (depth_ms * (1 + np.sin(TAU * rate * t)) + flutter_ms * (1 + np.sin(TAU * frate * t))) * SR / 1000
    pos = np.arange(n) - d
    out = []
    for c in xs:
        if circular:
            ext = np.concatenate([c, c, c])
            out.append(np.interp(pos + n, np.arange(3 * n), ext))
        else:
            out.append(np.interp(pos, np.arange(n), c, left=0))
    out = np.array(out)
    return out if x.ndim == 2 else out[0]
