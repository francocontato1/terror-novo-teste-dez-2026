"""Doors, floors, beams, roof tiles, structures, bells (mono point SFX)."""
import numpy as np

from dsp import *  # noqa: F401,F403
from gen_player import norm, grains
from gen_items import mech_click, scrape


def room(seed, t60=0.6):
    rng = np.random.default_rng(seed)
    return make_ir(t60, stereo=False, seed=seed, damp=0.6, early=early_refs(rng, 10, 0.025))


def rate_profile(n, rng, lo, hi, jumps=3, smooth=3.0):
    """Irregular stick-slip rate curve (Hz) with sudden breaks."""
    base = smooth_rand(n, rng, smooth, lo, hi, periodic=False)
    for _ in range(jumps):
        i = rng.integers(0, n)
        base[i:] *= rng.uniform(0.7, 1.4)
    return np.clip(base, lo * 0.5, hi * 1.5)


def creak(rng, dur, lo, hi, modes, t60s, amps, env=None, jumps=3, smooth=3.0, jitter=0.3, noise=0.05):
    n = ns(dur)
    rate = rate_profile(n, rng, lo, hi, jumps, smooth)
    p = friction(n, rng, rate, jitter)
    p += noise * white(n, rng) * (p.max() if p.max() > 0 else 1) * 0.1
    y = modal(p, modes, t60s, amps)
    if env is None:
        t = tt(n)
        env = np.minimum(1, t / (0.15 * dur)) * np.minimum(1, (dur - t) / (0.25 * dur))
        env *= 0.6 + 0.4 * smooth_rand(n, rng, 4, 0, 1, periodic=False)
    return y * env


WOOD_DOOR = ([210, 330, 470, 690, 940, 1310, 1750, 2600], [0.05, 0.045, 0.04, 0.035, 0.03, 0.025, 0.02, 0.015],
             [1, 0.8, 0.9, 0.6, 0.5, 0.35, 0.25, 0.15])
HINGE = ([2350, 3550, 4900], [0.08, 0.06, 0.05], [0.25, 0.18, 0.1])


@sound("door_open", "sfx", gain_db=-3)
def door_open(rng):
    n = ns(3.0)
    y = np.zeros(n)
    place(y, mech_click(rng, (1900, 3100, 4700), 0.02, 0.85), 0.0, 0.5)  # latch
    place(y, mech_click(rng, (1500, 2600, 3900), 0.03, 0.8), 0.08, 0.35)
    m, a = WOOD_DOOR[0], WOOD_DOOR[1]
    fr = list(m) + list(HINGE[0])
    tt60 = list(a) + list(HINGE[1])
    am = list(WOOD_DOOR[2]) + list(HINGE[2])
    c = creak(rng, 2.3, 25, 220, fr, tt60, am, jumps=5, smooth=2.0)
    place(y, c, 0.25, 0.9)
    # swollen door bottom dragging on the silted floor
    s = scrape(rng, 1.4, 150, 1500, 0.9)
    place(y, lp(s, 1200) * 0.35, 0.6)
    place(y, grains(ns(1.4), rng, 0.2, 0.5, 30, 1500, 5000, amp=0.06), 0.6)
    return reverb(y, room(3, 0.7), 0.18)


@sound("door_close", "sfx", gain_db=-3)
def door_close(rng):
    n = ns(1.6)
    y = np.zeros(n)
    c = creak(rng, 0.45, 60, 200, *WOOD_DOOR, jumps=2)
    place(y, c, 0.0, 0.5)
    ex = np.zeros(n)
    place(ex, click(ns(0.02), rng, 0.3), 0.45)
    body = modal(ex, [85, 140, 210, 330, 520, 800], [0.12, 0.1, 0.08, 0.06, 0.05, 0.04], [1, 0.8, 0.6, 0.5, 0.3, 0.2])
    y += body
    place(y, mech_click(rng, (2000, 3300, 5000), 0.03, 0.9) * 0.5, 0.455)
    place(y, lp(white(ns(0.08), rng) * expdec(ns(0.08), 0.02), 300), 0.45, 0.5)
    return reverb(y, room(5, 0.7), 0.22)


@sound("door_slam", "sfx", gain_db=2)
def door_slam(rng):
    n = ns(2.5)
    y = np.zeros(n)
    place(y, lp(white(ns(0.25), rng), 800) * np.linspace(0, 1, ns(0.25)) ** 2 * 0.15, 0.0)  # air push
    ex = np.zeros(n)
    place(ex, click(ns(0.02), rng, 0.6), 0.25)
    body = modal(ex, [70, 118, 190, 290, 430, 640, 950, 1400], [0.15, 0.13, 0.1, 0.08, 0.06, 0.05, 0.04, 0.03],
                 [1, 0.9, 0.8, 0.6, 0.5, 0.35, 0.25, 0.15])
    y += norm(body) * 1.0
    place(y, lp(white(ns(0.15), rng) * expdec(ns(0.15), 0.04), 250) * 0.8, 0.25)
    place(y, mech_click(rng, (1800, 3000, 4600), 0.05, 1.0) * 0.6, 0.252)
    # loose frame / glass pane rattling after
    for k in range(rng.integers(5, 9)):
        tk = 0.3 + k * rng.uniform(0.03, 0.06)
        g = modal(click(ns(0.1), rng, 1.0), [rng.uniform(2500, 4500), rng.uniform(5000, 7000)], [0.05, 0.03], [1, 0.5])
        place(y, g, tk, 0.15 * np.exp(-k / 3))
    # dust and plaster crumbs
    place(y, grains(ns(1.5), rng, 0.2, 0.4, 40, 1500, 6000, amp=0.05), 0.3)
    return reverb(y, room(7, 1.0), 0.3)


@sound("door_locked", "sfx", gain_db=-2)
def door_locked(rng):
    n = ns(1.6)
    y = np.zeros(n)
    place(y, mech_click(rng, (1600, 2800, 4200), 0.025, 0.85), 0.0, 0.5)
    for k, t0 in enumerate([0.12, 0.42, 0.62, 0.95]):
        a = [1.0, 0.8, 0.6, 0.9][k]
        place(y, mech_click(rng, (1250, 2300, 3700), 0.06, 0.95) * 0.7, t0, a)  # bolt in keeper
        ex = np.zeros(ns(0.4))
        ex[0] = 1
        th = modal(np.convolve(ex, np.hanning(40))[:len(ex)], [95, 160, 260, 410], [0.06, 0.05, 0.04, 0.03], [1, 0.7, 0.5, 0.3])
        place(y, norm(th) * 0.6, t0 + 0.002, a)
        place(y, mech_click(rng, (2600, 4000, 6000), 0.015, 0.9) * 0.2, t0 + 0.03, a)  # handle rattle
    return reverb(y, room(9, 0.6), 0.18)


@sound("latch", "sfx", gain_db=-4)
def latch(rng):
    n = ns(1.0)
    y = np.zeros(n)
    place(y, scrape(rng, 0.12, 1000, 5000, 0.8) * 0.15, 0.0)
    fr = [880, 2440, 4790, 7900]
    for t0, a in [(0.15, 1.0), (0.19, 0.25)]:
        ex = np.zeros(n)
        place(ex, click(ns(0.01), rng, 0.95), t0)
        y += a * modal(ex, [f * rng.uniform(0.99, 1.01) for f in fr], [0.18, 0.12, 0.08, 0.05], [1, 0.7, 0.5, 0.3])
    place(y, lp(white(ns(0.06), rng) * expdec(ns(0.06), 0.015), 400) * 0.5, 0.15)
    return reverb(y, room(13, 0.6), 0.15)


WARDROBE = ([260, 420, 610, 880, 1250, 1800, 2500], [0.04, 0.035, 0.03, 0.025, 0.02, 0.018, 0.015], [1, 0.8, 0.7, 0.6, 0.4, 0.3, 0.2])


@sound("wardrobe_open", "sfx", gain_db=-5)
def wardrobe_open(rng):
    n = ns(1.8)
    y = np.zeros(n)
    place(y, mech_click(rng, (2200, 3500, 5200), 0.012, 0.9), 0.0, 0.4)
    c = creak(rng, 1.2, 40, 320, *WARDROBE, jumps=4, smooth=3)
    place(y, c, 0.08, 0.9)
    # hollow box resonance woken up
    ex = np.zeros(n)
    place(ex, click(ns(0.02), rng, 0.2), 0.05)
    y += 0.3 * modal(ex, [170, 240, 330], [0.12, 0.1, 0.08], [1, 0.7, 0.5])
    # metal hangers tinkling inside
    for k in range(rng.integers(3, 6)):
        place(y, modal(click(ns(0.3), rng, 1.0), [rng.uniform(2800, 4200), rng.uniform(6000, 7500)], [0.25, 0.15], [1, 0.4]), 0.15 + k * rng.uniform(0.05, 0.15), 0.08)
    return reverb(y, room(15, 0.5), 0.15)


@sound("wardrobe_close", "sfx", gain_db=-5)
def wardrobe_close(rng):
    n = ns(1.4)
    y = np.zeros(n)
    c = creak(rng, 0.4, 60, 250, *WARDROBE, jumps=2)
    place(y, c, 0.0, 0.6)
    ex = np.zeros(n)
    place(ex, click(ns(0.02), rng, 0.35), 0.4)
    y += modal(ex, [150, 230, 340, 520, 900], [0.1, 0.09, 0.07, 0.05, 0.03], [1, 0.8, 0.6, 0.4, 0.2])
    place(y, mech_click(rng, (2400, 3800, 5600), 0.015, 0.9) * 0.4, 0.405)
    for k in range(3):
        place(y, modal(click(ns(0.3), rng, 1.0), [rng.uniform(2800, 4200), rng.uniform(6000, 7500)], [0.2, 0.12], [1, 0.4]), 0.42 + k * 0.06, 0.06)
    return reverb(y, room(17, 0.5), 0.15)


FLOOR = ([140, 230, 360, 520, 760, 1100], [0.05, 0.045, 0.04, 0.03, 0.025, 0.02], [1, 0.9, 0.7, 0.5, 0.35, 0.2])


def floor_creak(rng, v):
    dur = [0.7, 1.1, 0.5, 1.5][v - 1]
    lo, hi = [(20, 90), (15, 60), (40, 160), (10, 45)][v - 1]
    fr = [f * rng.uniform(0.85, 1.15) for f in FLOOR[0]]
    y = creak(rng, dur, lo, hi, fr, FLOOR[1], FLOOR[2], jumps=3, smooth=2.5)
    if v in (2, 4):
        tk = rng.uniform(0.2, dur * 0.7)
        place(y, modal(click(ns(0.1), rng, 0.8), [fr[2] * 2, fr[4] * 2], [0.03, 0.02], [1, 0.5]) * 0.3, tk)
    return reverb(y, room(20 + v, 0.6), 0.2)


for i in range(1, 5):
    register(f"floor_creak_{i}", (lambda i: lambda rng: floor_creak(rng, i))(i), "sfx", gain_db=-6)


def beam_creak(rng, v):
    dur = [2.0, 2.8, 1.6][v - 1]
    fr = np.array([62, 95, 140, 205, 300, 430]) * rng.uniform(0.9, 1.1)
    y = creak(rng, dur, 6, [28, 20, 36][v - 1], fr, [0.2, 0.17, 0.14, 0.1, 0.08, 0.06], [1, 0.9, 0.8, 0.6, 0.4, 0.3], jumps=4, smooth=1.5, jitter=0.4)
    # fibres: tiny dry ticks
    for _ in range(rng.integers(2, 6)):
        place(y, bp(click(ns(0.01), rng, 1.0), 1500, 6000) * 2, rng.uniform(0.1, dur - 0.1), rng.uniform(0.05, 0.2))
    y = reverb(y, room(30 + v, 1.0), 0.3)
    return y


for i in range(1, 4):
    register(f"beam_creak_{i}", (lambda i: lambda rng: beam_creak(rng, i))(i), "sfx", gain_db=-5)


def clay_hit(rng, size=1.0):
    n = ns(0.2)
    f = rng.uniform(700, 1400) / size
    fr = [f, f * rng.uniform(1.6, 1.9), f * rng.uniform(2.5, 2.9), f * rng.uniform(3.5, 4.2)]
    x = modal(click(n, rng, 0.9) + 0.3 * white(n, rng) * expdec(n, 0.003), fr, [0.04, 0.03, 0.02, 0.015], [1, 0.7, 0.5, 0.3])
    return x


@sound("tile_slide", "sfx", gain_db=-2)
def tile_slide(rng):
    n = ns(3.2)
    y = np.zeros(n)
    # clay rubbing on clay, accelerating
    m = ns(0.9)
    tm = tt(m)
    sc = bp(white(m, rng), 700, 5000) * (1 + smooth_rand(m, rng, 60, -0.9, 0.9)) * (tm / 0.9) ** 1.5
    y += grains(n, rng, 0.0, 0.5, 40, 1200, 5000, t60=(0.003, 0.01), amp=0.15)
    place(y, sc * 0.35, 0.0)
    place(y, clay_hit(rng) * 0.4, 0.9)  # tips over the eave
    # fall, then shatter on the ground
    tb = 1.55
    place(y, clay_hit(rng, 0.8) * 1.0, tb)
    place(y, lp(white(ns(0.1), rng) * expdec(ns(0.1), 0.03), 600) * 0.7, tb)
    for k in range(rng.integers(10, 18)):
        place(y, clay_hit(rng, rng.uniform(0.3, 0.7)) * rng.uniform(0.1, 0.5) * np.exp(-k / 8), tb + 0.005 + rng.gamma(1.5, 0.06))
    y += grains(n, rng, tb, 0.2, 60, 2000, 7000, amp=0.1)
    ir = make_ir(1.0, stereo=False, seed=41, damp=0.85, early=[(0.04, 0.3), (0.11, 0.2), (0.19, 0.1)], density=0.4)
    return reverb(y, ir, 0.25)


@sound("crib_creak", "sfx", gain_db=-6)
def crib_creak(rng):
    n = ns(1.6)
    y = np.zeros(n)
    for k, (t0, d) in enumerate([(0.0, 0.55), (0.75, 0.6)]):
        m = ns(d)
        rate = rate_profile(m, rng, 250, 650, 2, 4)
        p = friction(m, rng, rate, 0.2)
        sq = modal(p, [1120, 1180, 2870, 5050], [0.06, 0.06, 0.04, 0.03], [1, 0.8, 0.6, 0.3])
        sq *= np.sin(np.pi * tt(m) / d) ** 0.8
        place(y, sq, t0, [1.0, 0.7][k])
        place(y, mech_click(rng, (900, 1900, 3200), 0.04, 0.8) * 0.3, t0 + d * 0.9)  # frame knock
    return reverb(y, room(43, 0.7), 0.2)


@sound("glass_break_far", "sfx", gain_db=-6)
def glass_break_far(rng):
    n = ns(3.0)
    y = np.zeros(n)
    place(y, lp(white(ns(0.05), rng) * expdec(ns(0.05), 0.01), 3000), 0.0, 0.8)
    for k in range(rng.integers(40, 70)):
        tk = rng.gamma(1.4, 0.12)
        f = rng.uniform(2500, 9000)
        g = modal_ring(ns(0.4), [f, f * rng.uniform(1.4, 2.1), f * rng.uniform(2.3, 3.0)], [rng.uniform(0.05, 0.3)] * 3, [1, 0.5, 0.3], rng.uniform(0, 6, 3))
        place(y, g, tk, rng.uniform(0.05, 0.6) * np.exp(-tk / 0.6))
    y = distance(y, 45, ref=3)
    ir = make_ir(1.4, stereo=False, seed=47, damp=0.9, early=[(0.07, 0.3), (0.16, 0.2), (0.3, 0.15)], density=0.4, hi_cut=6000)
    return reverb(y, ir, 0.6)


@sound("metal_clank_far", "sfx", gain_db=-6)
def metal_clank_far(rng):
    n = ns(4.0)
    y = np.zeros(n)
    fr = [310, 782, 1214, 1733, 2409, 3120, 4050]
    t6 = [1.6, 1.2, 1.0, 0.8, 0.6, 0.45, 0.3]
    for t0, a in [(0.0, 1.0), (0.21, 0.35)]:
        ex = np.zeros(n)
        place(ex, click(ns(0.01), rng, 0.9), t0)
        y += a * modal(ex, [f * rng.uniform(0.995, 1.005) for f in fr], t6, [1, 0.8, 0.7, 0.5, 0.4, 0.3, 0.2])
    y = distance(y, 60, ref=3)
    ir = make_ir(2.0, stereo=False, seed=53, damp=0.9, early=[(0.12, 0.4), (0.31, 0.25), (0.55, 0.15)], density=0.4, hi_cut=6000)
    return reverb(y, ir, 0.7)


@sound("pole_creak", "sfx", gain_db=-5)
def pole_creak(rng):
    dur = 4.5
    n = ns(dur)
    t = tt(n)
    sway = 0.5 + 0.5 * np.sin(TAU * t / 2.2 - np.pi / 2)
    y = np.zeros(n)
    # crossarm / insulator pin creaking at the extremes of the sway
    for k in range(2):
        tc = 1.1 + k * 2.2
        c = creak(rng, 0.8, 18, 70, [330, 520, 800, 1250, 1900], [0.04, 0.035, 0.03, 0.02, 0.015], [1, 0.8, 0.6, 0.4, 0.3], jumps=2)
        place(y, c, tc - 0.4, 0.8)
    # cable tension: wind/load-excited string modes, swelling with the sway
    exc = white(n, rng) * (0.3 + 0.7 * sway) * (0.5 + 0.5 * smooth_rand(n, rng, 1.5, 0, 1))
    f1 = 23.0 * rng.uniform(0.97, 1.03)
    cable = modal(exc, [f1 * k * (1 + 0.002 * k * k) for k in range(2, 14)], [1.5] * 12, [1 / k ** 0.6 for k in range(2, 14)])
    cable = bp(cable, 40, 900)
    cable = cable / (np.max(np.abs(cable)) + 1e-9) * 0.3
    y += cable * np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.8)
    # wire rubbing at the clamp
    y += bp(white(n, rng), 1500, 5000) * sway ** 6 * 0.02
    return y


@sound("boat_creak", "sfx", gain_db=-5)
def boat_creak(rng):
    dur = 4.0
    n = ns(dur)
    y = np.zeros(n)
    hull = creak(rng, 1.3, 12, 55, [120, 190, 280, 410, 600, 870], [0.08, 0.07, 0.06, 0.05, 0.04, 0.03], [1, 0.9, 0.7, 0.5, 0.35, 0.2], jumps=3)
    place(y, hull, 0.2)
    place(y, creak(rng, 0.9, 15, 60, [140, 220, 330, 480, 700], [0.07, 0.06, 0.05, 0.04, 0.03], [1, 0.8, 0.6, 0.4, 0.3], jumps=2) * 0.7, 2.3)
    rope = creak(rng, 0.7, 180, 420, [1200, 1900, 2800], [0.03, 0.025, 0.02], [1, 0.6, 0.3], jumps=2)
    place(y, rope * 0.25, 1.2)
    # little water slap against the hull
    for tk in (0.5, 1.9, 3.1):
        m = ns(0.3)
        place(y, bp(white(m, rng), 200, 1800) * expdec(m, 0.12, 0.01) * 0.2, tk)
    return reverb(y, make_ir(0.9, stereo=False, seed=59, damp=0.85, density=0.4), 0.2)


BELL_N = 587.33  # nominal D5; hum D3, prime D4, minor-third tierce F4


def bell_partials():
    r = [0.25, 0.5, 0.6, 0.75, 1.0, 1.5, 2.0, 2.5, 2.67]
    t60 = [16, 10, 8, 4, 5, 2.5, 2.0, 1.4, 1.2]
    a = [0.5, 0.6, 0.7, 0.3, 1.0, 0.45, 0.3, 0.15, 0.15]
    fr, tt_, am = [], [], []
    for ri, ti, ai in zip(r, t60, a):
        for d in (-1, 1):  # doublets -> slow beating
            fr.append(BELL_N * ri * (1 + d * 0.0009))
            tt_.append(ti)
            am.append(ai * 0.5)
    return fr, tt_, am


@sound("bell_creak", "sfx", gain_db=-5)
def bell_creak(rng):
    dur = 4.0
    n = ns(dur)
    y = creak(rng, dur, 7, 26, [85, 130, 190, 280, 400], [0.15, 0.12, 0.1, 0.08, 0.06], [1, 0.9, 0.7, 0.5, 0.35], jumps=3, smooth=1.2)
    sq = creak(rng, 1.2, 300, 700, [1850, 2950], [0.05, 0.04], [1, 0.5], jumps=1)
    place(y, sq * 0.08, 1.4)
    # the bell itself hums faintly, excited through the yoke
    fr, t6, am = bell_partials()
    ex = lp(white(n, rng), 300) * 0.002 * smooth_rand(n, rng, 2, 0, 1, periodic=False)
    y += modal(ex, fr, t6, am)
    return reverb(y, make_ir(2.2, stereo=False, seed=61, damp=0.7, early=early_refs(rng, 10, 0.04)), 0.3)


@sound("bell_toll_far", "sfx", gain_db=-4)
def bell_toll_far(rng):
    n = ns(13.0)
    fr, t6, am = bell_partials()
    ex = np.zeros(n)
    ex[:ns(0.003)] = np.hanning(ns(0.003))
    y = modal(ex, fr, t6, am)
    y *= np.minimum(1, (13.0 - tt(n)) / 4.0)
    y += 0.3 * bp(white(n, rng) * expdec(n, 0.03), 1000, 5000)  # clapper strike
    y = lp(y, 1400, 2)  # muffled: silt in the bell, distance
    y = distance(y, 120, ref=3)
    ir = make_ir(3.0, 4.0, stereo=False, seed=67, damp=0.9, early=[(0.25, 0.4), (0.6, 0.25), (1.1, 0.15)], density=0.5, hi_cut=4000)
    return reverb(y, ir, 0.6)
