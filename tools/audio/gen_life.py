"""Distant life: dogs across the water, a tropical screech owl, wing flaps."""
import numpy as np

from dsp import *  # noqa: F401,F403
from voice import glottal
from gen_player import norm, grains


def far_ir(seed, t60=1.8):
    rng = np.random.default_rng(seed)
    er = [(t, g) for t, g in zip(np.sort(rng.uniform(0.08, 0.6, 6)), rng.uniform(0.1, 0.35, 6))]
    return make_ir(t60, stereo=False, seed=seed, damp=0.9, early=er, density=0.4, hi_cut=6000)


DOG = [(650, 160, 1.0), (1500, 220, 0.7), (2600, 300, 0.35), (3600, 400, 0.15)]


def bark(rng, f0=520, dur=0.2):
    n = ns(dur)
    t = tt(n)
    f = f0 * (1 + 0.25 * np.sin(np.pi * np.minimum(1, t / (dur * 0.6)))) * (1 - 0.3 * t / dur)
    g = glottal(n, f, rng, jitter=0.04, shimmer=0.25, oq=0.45)
    sub = glottal(n, f / 2, rng, 0.05, 0.3, 0.5) * 0.3  # rough subharmonic
    src = g + sub + white(n, rng) * 0.6
    y = formants(src, [(fr * rng.normal(1, 0.03), bw, a) for fr, bw, a in DOG])
    env = np.minimum(1, t / 0.006) * np.exp(-t / (dur * 0.45))
    return y * env


@sound("dog_far_1", "sfx", gain_db=-8)
def dog_far_1(rng):
    n = ns(3.0)
    y = np.zeros(n)
    t = 0.0
    for k in range(rng.integers(3, 5)):
        place(y, norm(bark(rng, rng.uniform(470, 560), rng.uniform(0.16, 0.24))), t, rng.uniform(0.7, 1.0))
        t += rng.uniform(0.35, 0.6) if k % 2 == 0 else rng.uniform(0.6, 0.9)
    y = distance(y, 180, ref=3)
    return reverb(y, far_ir(201), 0.7, 0.8)


@sound("dog_far_2", "sfx", gain_db=-8)
def dog_far_2(rng):
    # a howl that stops in the middle (SCARE E13)
    d = 1.9
    n = ns(d)
    t = tt(n)
    f = 480 + 260 * (1 - np.exp(-t / 0.35)) - 40 * np.maximum(0, t - 1.0)
    f *= 1 + 0.018 * np.sin(TAU * 5.3 * t) * np.minimum(1, t / 0.6)
    g = glottal(n, f, rng, jitter=0.008, shimmer=0.05, oq=0.6)
    src = g + white(n, rng) * 0.08
    fm = [(420 + 150 * np.tanh(i), 120, a) for i, a in [(0, 1.0)]] + [(1000, 180, 0.4), (2400, 300, 0.12)]
    y = formants(src, fm)
    env = np.minimum(1, t / 0.25)
    y *= env
    y[-ns(0.04):] *= np.linspace(1, 0, ns(0.04))  # cut off mid-howl
    y = np.concatenate([y, np.zeros(ns(3.0))])
    y = distance(y, 200, ref=3)
    return reverb(y, far_ir(203, 2.2), 0.8, 0.8)


@sound("owl_far", "sfx", gain_db=-8)
def owl_far(rng):
    # corujinha-do-mato (Megascops choliba): accelerating purr, accented end
    n = ns(2.4)
    y = np.zeros(n)
    t = 0.05
    gap = 0.085
    for k in range(14):
        m = ns(0.035)
        tm = tt(m)
        f0 = 640 + 15 * k / 14
        note = np.sin(TAU * f0 * tm) + 0.15 * np.sin(TAU * 2 * f0 * tm)
        note *= np.sin(np.pi * tm / 0.035) ** 1.5
        place(y, note, t, 0.4 + 0.4 * k / 14)
        t += gap
        gap *= 0.97
    for k, (d, f0, a) in enumerate([(0.12, 720, 1.0), (0.14, 700, 0.85)]):
        m = ns(d)
        tm = tt(m)
        note = (np.sin(TAU * f0 * (1 + 0.04 * np.sin(np.pi * tm / d)) * tm) + 0.2 * np.sin(TAU * 2 * f0 * tm)) * np.sin(np.pi * tm / d) ** 1.2
        place(y, note, t + 0.05 + k * 0.2, a)
    y = distance(y, 90, ref=3)
    return reverb(y, far_ir(205, 1.6), 0.6, 0.8)


@sound("bird_flap", "sfx", gain_db=-6)
def bird_flap(rng):
    n = ns(1.8)
    y = np.zeros(n)
    # claws on a tile as it pushes off
    y += grains(n, rng, 0.0, 0.03, 6, 1500, 4000, t60=(0.004, 0.01), amp=0.3)
    t = 0.05
    per = 0.13
    for k in range(9):
        m = ns(per * 0.9)
        tm = tt(m)
        whoosh = bp(white(m, rng), 250, 3500) * (tm / (0.3 * per)) * np.exp(1 - tm / (0.3 * per))
        feath = grains(m, rng, 0.0, 0.02, 12, 2500, 7000, t60=(0.002, 0.005), amp=0.15)
        a = np.exp(-k / 4.5) * (0.6 if k == 0 else 1.0)
        x = whoosh + feath
        if k > 4:
            x = lp(x, 4000 - 400 * k)
        place(y, x, t, a)
        t += per
        per *= 0.95
    return reverb(y, make_ir(0.8, stereo=False, seed=207, damp=0.85, density=0.4), 0.2)
