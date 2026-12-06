"""Breath / voice-like sources (no recorded voices; everything synthetic)."""
import numpy as np

from dsp import *  # noqa: F401,F403

# female neutral-ish vocal tract (schwa), and nasal tract
TRACT_MOUTH = [(620, 140, 1.0), (1650, 180, 0.55), (2850, 260, 0.35), (4100, 400, 0.2)]
TRACT_OPEN = [(800, 160, 1.0), (1350, 170, 0.6), (2800, 250, 0.35), (4000, 400, 0.18)]
TRACT_NOSE = [(270, 90, 1.0), (1050, 200, 0.35), (2300, 300, 0.25), (3600, 600, 0.12)]
TRACT_OLD = [(560, 150, 1.0), (1250, 200, 0.5), (2500, 300, 0.3), (3400, 450, 0.15)]


def glottal(n, f0, rng, jitter=0.01, shimmer=0.06, oq=0.6):
    """Rosenberg glottal flow derivative with jitter/shimmer. f0 scalar or array."""
    f0 = np.broadcast_to(np.asarray(f0, float), (n,)).copy()
    f0 *= 1 + jitter * smooth_rand(n, rng, 30, -1, 1)
    ph = np.cumsum(f0) / SR
    p = ph % 1.0
    tp, tn = oq * 0.7, oq * 0.3
    g = np.where(p < tp, 0.5 * (1 - np.cos(np.pi * p / tp)),
                 np.where(p < tp + tn, np.cos(np.pi * (p - tp) / (2 * tn)), 0.0))
    cyc = np.floor(ph).astype(int)
    amp = 1 + shimmer * rng.standard_normal(cyc.max() + 2)
    g = g * amp[cyc]
    d = np.diff(g, prepend=0.0)
    return d / (np.std(d) + 1e-9)


def turbulence(n, rng, rough=0.5, tilt=-2.0):
    """Aspiration noise with natural micro-fluctuation (gently pink-tilted)."""
    x = spec_noise(n, rng, tilt, f_lo=80) if n > 64 else white(n, rng)
    am = 1 + rough * smooth_rand(n, rng, 45, -1, 1)
    return x * am


def breath_phase(n, rng, kind="ex", tract=None, nose=False, bright=0.5, voiced=0.0, f0=210.0):
    """One inhale or exhale with a natural envelope (unit peak-ish)."""
    t = tt(n)
    d = n / SR
    src = turbulence(n, rng, 0.6)
    tract = tract or (TRACT_NOSE if nose else TRACT_MOUTH)
    jit = [(f * rng.normal(1, 0.04), bw, g) for f, bw, g in tract]
    y = formants(src, jit)
    # broadband part (turbulence at lips / nostrils / teeth)
    if kind == "in":
        y = 0.6 * y + (0.3 + 0.5 * bright) * bp(src, 2200, 7500 if not nose else 5000) * 0.45
        env = np.minimum(1, t / (0.25 * d)) ** 1.5 * np.minimum(1, (d - t) / (0.18 * d)) ** 0.8
    else:
        y = 0.9 * y + bright * bp(src, 1200, 5000) * 0.2
        y = lp(y, 5500, 1)
        env = np.minimum(1, t / (0.08 * d)) ** 0.8 * np.exp(-2.2 * t / d) * np.minimum(1, (d - t) / (0.15 * d))
    if nose:
        y = lp(y, 3500, 2) + 0.15 * hp(src, 4000) * 0.3
    if voiced > 0:
        v = formants(glottal(n, f0 * (1 - 0.08 * t / d), rng), jit) * voiced
        venv = np.exp(-((t - 0.25 * d) / (0.25 * d)) ** 2)
        y = y + v * venv
    return y * env


def breath_cycle(rng, t_in, t_out, nose=False, level_in=0.7, level_out=1.0, voiced=0.0, bright=0.5, f0=210.0, tract=None):
    a = breath_phase(ns(t_in), rng, "in", tract=tract, nose=nose, bright=bright)
    b = breath_phase(ns(t_out), rng, "ex", tract=tract, nose=nose, bright=bright * 0.6, voiced=voiced, f0=f0)
    gap = ns(rng.uniform(0.02, 0.08))
    out = np.zeros(len(a) + gap + len(b))
    out[:len(a)] += level_in * a / (np.max(np.abs(a)) + 1e-9)
    out[len(a) + gap:] += level_out * b / (np.max(np.abs(b)) + 1e-9)
    return out


def lip_smack(rng):
    n = ns(0.02)
    x = bp(white(n, rng) * expdec(n, 0.003), 1500, 5000)
    return x / (np.max(np.abs(x)) + 1e-9)
