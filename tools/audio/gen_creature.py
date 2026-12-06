"""Zilá (a Pisadeira): quiet, wet, drowned, limping.  No screams, no roars."""
import numpy as np

from dsp import *  # noqa: F401,F403
from voice import glottal, turbulence, formants, TRACT_OLD
from gen_player import norm, grains, thump
from gen_house import clay_hit, creak, FLOOR, room


def tile_rattle(rng, n, t0, k=3):
    y = np.zeros(n)
    for j in range(k):
        place(y, clay_hit(rng, rng.uniform(0.5, 0.8)) * rng.uniform(0.1, 0.3), t0 + rng.uniform(0.005, 0.06))
    return y


def roof_step(rng, v):
    n = ns(1.5)
    y = np.zeros(n)
    # heavy step: weight on the good leg
    y += 0.8 * thump(n, rng, 120, 0.06, 0.6)
    ex = np.zeros(n)
    place(ex, click(ns(0.02), rng, 0.5), 0.0)
    f = rng.uniform(650, 900)
    y += 0.7 * modal(ex, [f, f * 1.7, f * 2.6, f * 3.5], [0.03, 0.025, 0.02, 0.015], [1, 0.6, 0.4, 0.2])
    y += tile_rattle(rng, n, 0.0, rng.integers(2, 4))
    y += grains(n, rng, 0.0, 0.03, 15, 2000, 6000, amp=0.06)
    # dragging step: the short left leg slides over the tiles, then lands light
    t1 = rng.uniform(0.5, 0.75)
    d = rng.uniform(0.3, 0.45)
    m = ns(d)
    sc = bp(white(m, rng), 500, 4000) * (1 + smooth_rand(m, rng, 80, -0.9, 0.9)) * np.sin(np.pi * tt(m) / d) ** 1.2
    place(y, sc * 0.18, t1)
    place(y, grains(m, rng, 0.0, d * 0.5, 25, 1200, 5000, t60=(0.003, 0.01), amp=0.06), t1)
    place(y, clay_hit(rng, 0.9) * 0.35, t1 + d)
    place(y, thump(ns(0.3), rng, 140, 0.04, 0.5) * 0.35, t1 + d)
    y += tile_rattle(rng, n, t1 + d, 1)
    return reverb(y, make_ir(0.6, stereo=False, seed=100 + v, damp=0.8, density=0.4), 0.15)


def ceiling_step(rng, v):
    n = ns(2.4)
    y = np.zeros(n)
    fr = [f * rng.uniform(0.8, 1.0) for f in FLOOR[0]]
    c = creak(rng, rng.uniform(0.5, 0.9), 12, 50, fr, FLOOR[1], FLOOR[2], jumps=2, smooth=2)
    place(y, c, 0.0, 1.0)
    t1 = rng.uniform(0.25, 0.45)
    place(y, thump(ns(0.5), rng, 110, 0.07, 1.0), t1, 0.45)  # knee/palm on the boards
    ex = np.zeros(ns(0.5))
    ex[:200] = np.hanning(200)
    place(y, modal(ex, [f * 0.8 for f in fr], [0.1] * 6, FLOOR[2]) * 0.4, t1)
    y = lp(y, 2200, 2)  # heard through the ceiling
    # dust sifting down through the gaps (in the listener's room, unfiltered)
    dust = np.zeros(n)
    for _ in range(rng.integers(150, 300)):
        tc = t1 + 0.05 + rng.gamma(1.5, 0.25)
        m = ns(0.004)
        place(dust, white(m, rng) * np.hanning(m), tc, rng.uniform(0.0, 1.0) ** 3 * 0.15)
    y += hp(dust, 3000)
    return reverb(y, room(110 + v, 0.6), 0.2)


for i in range(1, 5):
    register(f"cr_step_roof_{i}", (lambda i: lambda rng: roof_step(rng, i))(i), "sfx", gain_db=-3)
    register(f"cr_step_ceiling_{i}", (lambda i: lambda rng: ceiling_step(rng, i))(i), "sfx", gain_db=-3)


def nails(rng, v):
    dur = [1.8, 1.3, 1.6][v - 1]
    n = ns(dur + 0.5)
    y = np.zeros(n)
    plaster = v == 2
    for finger in range(4):
        t0 = finger * rng.uniform(0.02, 0.06)
        d = dur * rng.uniform(0.75, 0.95)
        m = ns(d)
        tm = tt(m)
        speed = np.sin(np.pi * tm / d) ** 0.7
        rate = 150 + 600 * speed * rng.uniform(0.7, 1.3)
        p = friction(m, rng, rate, 0.7)
        if plaster:
            s = bp(np.convolve(p, np.hanning(8))[:m], 800, 7000) + bp(white(m, rng), 1500, 8000) * 0.15 * speed
        else:
            s = modal(p, [1400 * rng.uniform(0.9, 1.1), 2300, 3600, 5200], [0.01, 0.008, 0.006, 0.005], [1, 0.7, 0.5, 0.3])
            s += bp(white(m, rng), 1000, 6000) * 0.1 * speed * (1 + smooth_rand(m, rng, 120, -1, 1))
        if v == 3:
            # short separate strokes
            gate = (np.sin(TAU * 1.6 * tm + finger) > -0.2).astype(float)
            s *= lp(gate, 30)
        place(y, s * speed * rng.uniform(0.6, 1.0), t0)
    if plaster:
        y += grains(n, rng, 0.3, 0.6, 80, 1500, 6000, t60=(0.002, 0.006), amp=0.05)  # crumbs falling
    return reverb(y, room(120 + v, 0.5), 0.15)


for i in range(1, 4):
    register(f"cr_nails_{i}", (lambda i: lambda rng: nails(rng, i))(i), "sfx", gain_db=-4)


def wet_inhale(rng, dur, depth=1.0):
    n = ns(dur)
    t = tt(n)
    src = turbulence(n, rng, 0.9, tilt=-3)
    tract = [(f * 0.92 * rng.normal(1, 0.03), bw * 1.3, g) for f, bw, g in TRACT_OLD]
    y = formants(src, tract) * 0.8 + bp(src, 1800, 5000) * 0.25
    # fluid rattle: irregular low-rate pulses gating the airflow
    rr = 22 + 10 * smooth_rand(n, rng, 2)
    rat = friction(n, rng, rr, 0.5)
    rat = lp(np.convolve(rat, np.hanning(ns(0.012)))[:n], 300)
    y *= 0.55 + 0.9 * rat / (rat.max() + 1e-9)
    # creaky ingressive fry, very low
    fry = formants(glottal(n, 48 + 15 * smooth_rand(n, rng, 3), rng, 0.2, 0.5, 0.3), tract) * 0.12
    y += fry * smooth_rand(n, rng, 1.5, 0, 1) ** 2
    # bubbling in the throat
    for _ in range(int(dur * 45 * depth)):
        tc = rng.uniform(0, dur)
        place(y, bubble(ns(0.04), rng.uniform(250, 1300), rng.uniform(0.006, 0.02), rng.uniform(0.02, 0.15)), tc, rng.uniform(0.02, 0.12))
    env = np.minimum(1, t / (0.35 * dur)) ** 1.3 * np.minimum(1, (dur - t) / (0.12 * dur))
    env *= 1 + 0.25 * smooth_rand(n, rng, 3, -1, 1)
    return y * env


def wet_spill(rng, dur=0.5):
    n = ns(dur)
    t = tt(n)
    y = lp(turbulence(n, rng, 0.8), 900) * np.exp(-t / 0.15) * 0.3
    for _ in range(rng.integers(6, 14)):
        place(y, bubble(ns(0.05), rng.uniform(200, 800), rng.uniform(0.01, 0.03), 0.05), rng.uniform(0, dur * 0.7), rng.uniform(0.05, 0.2))
    return y


@sound("cr_breath", "sfx", loop=True, gain_db=-4)
def cr_breath(rng):
    L = 12.0
    buf = np.zeros(ns(L))
    t = 0.0
    for ti, pause in [(2.3, 3.7), (2.0, 4.0)]:
        x = norm(wet_inhale(rng, ti))
        place(buf, x, t, 1.0, wrap=True)
        place(buf, norm(wet_spill(rng)) * 0.35, t + ti + 0.05, wrap=True)
        t += ti + pause
    return buf


@sound("cr_breath_hitch", "sfx", gain_db=-4)
def cr_breath_hitch(rng):
    n = ns(1.8)
    y = np.zeros(n)
    x = norm(wet_inhale(rng, 1.4))[:ns(0.75)]
    x[-ns(0.003):] *= np.linspace(1, 0, ns(0.003))  # stops dead
    place(y, x, 0.0)
    place(y, bp(click(ns(0.01), rng, 1.0), 400, 2500) * 0.4, 0.75)  # glottis shuts
    place(y, bubble(ns(0.06), 420, 0.03, 0.05) * 0.08, 0.95)
    return y


def bones(rng, v):
    n = ns(1.2)
    y = np.zeros(n)
    if v == 1:
        times = [0.0, 0.006, 0.019]
    elif v == 2:
        times = sorted(rng.uniform(0, 0.6, 7))
    else:
        times = [0.25, 0.262]
        y += grains(n, rng, 0.0, 0.12, 40, 500, 2500, t60=(0.004, 0.012), amp=0.15)  # crepitus grind
    for k, tc in enumerate(times):
        m = ns(0.06)
        f = rng.uniform(1100, 3200)
        c = modal(click(m, rng, 1.0) + 0.5 * white(m, rng) * expdec(m, 0.002), [f, f * 1.6, f * 2.3], [0.012, 0.009, 0.006], [1, 0.6, 0.4])
        c += lp(white(m, rng) * expdec(m, 0.008), 400) * 0.6  # body thud
        place(y, c, tc, rng.uniform(0.5, 1.0))
    return reverb(y, room(130 + v, 0.4), 0.1)


for i in range(1, 4):
    register(f"cr_bones_{i}", (lambda i: lambda rng: bones(rng, i))(i), "sfx", gain_db=-6)


@sound("cr_hair", "sfx", gain_db=-8)
def cr_hair(rng):
    dur = 2.2
    n = ns(dur)
    t = tt(n)
    env = np.sin(np.pi * t / dur) ** 1.2 * (0.7 + 0.3 * smooth_rand(n, rng, 3))
    y = bp(white(n, rng), 250, 3500) * env * 0.3
    # sticky strands letting go
    for _ in range(int(dur * 90)):
        tc = rng.uniform(0, dur)
        m = ns(rng.uniform(0.002, 0.006))
        place(y, white(m, rng) * np.hanning(m), tc, rng.uniform(0, 1) ** 2 * env[min(n - 1, ns(tc))] * 0.8)
    y = lp(y, 4500)
    for tc in (0.6, 1.3, 1.9):
        place(y, bubble(ns(0.1), rng.uniform(1100, 1800), 0.04, 0.2) * 0.12, tc + rng.normal(0, 0.1))
    return reverb(y, room(140, 0.5), 0.15)


@sound("cr_terco", "sfx", gain_db=-6)
def cr_terco(rng):
    dur = 2.0
    n = ns(dur + 0.2)
    y = np.zeros(n)
    t = rng.uniform(0.02, 0.1)
    while t < dur:
        k = rng.integers(3, 8)
        for j in range(k):
            tc = t + rng.gamma(1.6, 0.035)
            m = ns(0.03)
            if rng.random() < 0.7:  # seed on seed (hard, light)
                f = rng.uniform(3200, 6000)
                c = modal(click(m, rng, 1.0), [f, f * 1.9], [0.005, 0.004], [1, 0.5]) * 0.6
            else:  # seed on the boards
                f = rng.uniform(1100, 2200)
                c = modal(click(m, rng, 0.9), [f, f * 1.7, 420], [0.012, 0.01, 0.03], [1, 0.5, 0.4]) * 0.5
            place(y, c, tc, rng.uniform(0.3, 1.0))
        t += rng.uniform(0.35, 0.6)
    return reverb(y, room(150, 0.5), 0.15)


@sound("cr_drop", "sfx", gain_db=0)
def cr_drop(rng):
    n = ns(2.6)
    y = np.zeros(n)
    c = creak(rng, 0.6, 10, 40, *FLOOR)
    place(y, c, 0.0, 0.6)
    tb = 0.55
    place(y, thump(ns(0.6), rng, 90, 0.1, 1.0) * 1.0, tb)
    ex = np.zeros(ns(0.8))
    ex[:400] = np.hanning(400)
    place(y, modal(ex, [f * 0.7 for f in FLOOR[0]], [0.15] * 6, FLOOR[2]) * 0.5, tb)
    place(y, thump(ns(0.5), rng, 120, 0.06, 1.0) * 0.6, tb + 0.09)  # second limb
    m = ns(0.15)
    slap = bp(white(m, rng), 300, 3500) * expdec(m, 0.05, 0.003) * (1 + 0.6 * smooth_rand(m, rng, 150, -1, 1))
    place(y, slap * 0.5, tb + 0.01)
    for _ in range(14):
        place(y, bubble(ns(0.05), rng.uniform(900, 2500), 0.015, 0.15), tb + rng.uniform(0.05, 0.8), rng.uniform(0.02, 0.08))
    place(y, grains(ns(1.2), rng, 0.0, 0.3, 50, 2000, 7000, amp=0.03), tb + 0.05)
    place(y, creak(rng, 0.7, 8, 30, *FLOOR) * 0.35, tb + 0.9)
    return reverb(y, room(160, 0.7), 0.2)


@sound("cr_wire", "sfx", gain_db=-3)
def cr_wire(rng):
    dur = 4.2
    n = ns(dur)
    t = tt(n)
    y = np.zeros(n)
    load = np.clip((t - 0.3) / 0.6, 0, 1) * (1 + 0.15 * np.sin(TAU * t / 1.8))
    # clamp / insulator groan under the load
    c = creak(rng, 1.4, 10, 45, [260, 410, 650, 990, 1500], [0.06, 0.05, 0.04, 0.03, 0.02], [1, 0.8, 0.6, 0.4, 0.3], jumps=3)
    place(y, c, 0.3, 0.8)
    place(y, creak(rng, 1.0, 12, 40, [300, 470, 700, 1100], [0.05, 0.04, 0.03, 0.02], [1, 0.7, 0.5, 0.3]) * 0.6, 2.4)
    # the cable rings, lower as it stretches
    exc = white(n, rng) * load * 0.5
    f1 = 19.0
    cable = modal(exc, [f1 * k * (1 + 0.003 * k * k) for k in range(2, 16)], [2.0] * 14, [1 / k ** 0.5 for k in range(2, 16)])
    y += bp(cable, 35, 1200) / (np.max(np.abs(cable)) + 1e-9) * 0.35
    # dispersive "zing" travelling down the line when the weight lands
    m = ns(0.6)
    tm = tt(m)
    f = 3500 * np.exp(-tm / 0.12) + 300
    zing = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-tm / 0.2) * 0.06
    place(y, zing, 0.35)
    y *= np.minimum(1, (dur - t) / 1.2)
    return reverb(y, make_ir(1.2, stereo=False, seed=170, damp=0.85, density=0.4), 0.25)
