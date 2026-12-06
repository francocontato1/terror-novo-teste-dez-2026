"""Player foley: footsteps, cloth, breathing, heartbeat, cough (mono)."""
import numpy as np

from dsp import *  # noqa: F401,F403
from voice import *  # noqa: F401,F403


def norm(x):
    return x / (np.max(np.abs(x)) + 1e-12)


def thump(n, rng, fc=180, t60=0.05, soft=0.0):
    """Low body/heel impact: band-limited noise + damped low mode."""
    x = lp(white(n, rng) * expdec(n, t60, 0.002 + soft * 0.01), fc, 2)
    x += 0.6 * modal(click(n, rng, 0.0), [fc * 0.45, fc * 0.8], [t60 * 1.5, t60], [1, 0.5])
    return norm(x)


def grains(n, rng, t0, spread, count, flo, fhi, t60=(0.002, 0.008), amp=1.0):
    """Granular crunch: many tiny stone/grit impacts."""
    y = np.zeros(n)
    for _ in range(count):
        tc = t0 + rng.gamma(2.0, spread / 2)
        f = rng.uniform(flo, fhi)
        m = ns(0.02)
        g = modal_ring(m, [f, f * rng.uniform(1.4, 2.3)], [rng.uniform(*t60)] * 2, [1, 0.4], rng.uniform(0, TAU, 2))
        g += 0.5 * white(m, rng) * expdec(m, 0.0015)
        place(y, g, tc, amp * rng.uniform(0.1, 1.0) ** 2)
    return y


# ---------------------------------------------------------------- footsteps
def step_mud(rng, v):
    n = ns(0.75)
    y = np.zeros(n)
    # plant: soft heavy thump + wet slap
    y += 0.9 * thump(n, rng, 150, 0.04, 0.6)
    m = ns(0.12)
    slap = bp(white(m, rng), 300, 2400) * expdec(m, 0.05, 0.004) * (1 + 0.6 * smooth_rand(m, rng, 120, -1, 1))
    place(y, slap, 0.005, 0.5)
    # squelch: air pockets collapsing under the sole
    for _ in range(rng.integers(5, 11)):
        tb = rng.uniform(0.01, 0.12)
        place(y, bubble(ns(0.05), rng.uniform(180, 650), rng.uniform(0.012, 0.03), rng.uniform(0.02, 0.1)), tb, rng.uniform(0.1, 0.35))
    # suction release when the foot pulls out (later, rising resonance)
    t1 = rng.uniform(0.28, 0.4)
    m = ns(0.28)
    fc = np.linspace(rng.uniform(250, 350), rng.uniform(900, 1300), m)
    suck = lp(tv_bp(white(m, rng), fc, 6), 2500) * np.sin(np.pi * np.arange(m) / m) ** 2
    place(y, suck, t1, 0.35)
    place(y, bubble(ns(0.08), rng.uniform(250, 420), 0.035, 0.12), t1 + 0.24, 0.15)  # final pop
    for _ in range(rng.integers(2, 6)):
        place(y, bubble(ns(0.04), rng.uniform(500, 1400), 0.012, 0.08), t1 + rng.uniform(0.05, 0.3), rng.uniform(0.05, 0.2))
    return y


def board_modes(rng, base):
    fr = np.array([1, 1.47, 2.3, 2.9, 4.1, 5.6, 7.3, 9.8]) * base * rng.uniform(0.9, 1.1, 8)
    t60 = np.array([0.07, 0.06, 0.05, 0.045, 0.035, 0.03, 0.025, 0.02]) * rng.uniform(0.8, 1.2, 8)
    amps = np.array([1, 0.8, 0.7, 0.5, 0.4, 0.25, 0.15, 0.1])
    return fr, t60, amps


def step_wood(rng, v):
    n = ns(0.6)
    y = np.zeros(n)
    fr, t60, am = board_modes(rng, rng.uniform(95, 140))
    heel = click(n, rng, 0.35) + 0.15 * white(n, rng) * expdec(n, 0.004)
    y += modal(heel, fr, t60, am)
    y += 0.5 * thump(n, rng, 120, 0.05) * 0.6  # hollow under-floor cavity
    toe = np.zeros(n)
    place(toe, click(ns(0.02), rng, 0.3), rng.uniform(0.07, 0.11))
    y += 0.55 * modal(toe, fr * 1.03, t60 * 0.8, am)
    # grit under the sole (silt dried on the boards)
    y += grains(n, rng, 0.005, 0.03, 14, 2500, 7000, amp=0.08)
    # sometimes the board answers with a short creak
    if v % 2 == 1:
        m = ns(rng.uniform(0.18, 0.3))
        rate = np.linspace(rng.uniform(60, 120), rng.uniform(150, 260), m)
        cr = friction(m, rng, rate, 0.35)
        cr = modal(cr, fr[1:5] * 1.5, t60[1:5] * 0.6, am[1:5])
        place(y, cr * np.hanning(m), 0.12, 0.2)
    return y


def step_tile(rng, v):
    n = ns(0.5)
    y = np.zeros(n)
    heel = click(n, rng, 0.6)
    y += 0.7 * thump(n, rng, 160, 0.025)  # slab on mortar: dead
    y += 0.5 * modal(heel, [1900, 2700, 3900, 5200] * rng.uniform(0.9, 1.1, 4), [0.02, 0.015, 0.012, 0.01], [1, 0.6, 0.4, 0.2])
    # grit crushed and scraped between sole and tile
    y += grains(n, rng, 0.004, 0.025, 30, 2500, 9000, amp=0.22)
    m = ns(0.09)
    scrape = bp(white(m, rng), 1800, 8000) * np.hanning(m) * (1 + smooth_rand(m, rng, 150, -0.8, 0.8))
    place(y, scrape, rng.uniform(0.06, 0.1), 0.12)
    # silt film: small wet smack
    m = ns(0.05)
    place(y, lp(white(m, rng) * expdec(m, 0.012), 1500), 0.003, 0.25)
    toe = np.zeros(n)
    place(toe, click(ns(0.01), rng, 0.5), rng.uniform(0.08, 0.12))
    y += 0.35 * modal(toe, [2100, 3300, 4800], [0.015, 0.012, 0.01], [1, 0.5, 0.3])
    return y


def step_gravel(rng, v):
    n = ns(0.55)
    y = 0.5 * thump(n, rng, 140, 0.04, 0.3)
    y += grains(n, rng, 0.0, 0.05, 90, 1500, 6500, amp=0.35)
    y += grains(n, rng, rng.uniform(0.09, 0.14), 0.05, 60, 1800, 7000, amp=0.25)
    # stones shifting against each other: lower clacks
    y += grains(n, rng, 0.02, 0.1, 12, 700, 1800, t60=(0.006, 0.015), amp=0.25)
    return y


def step_water(rng, v):
    n = ns(0.8)
    y = np.zeros(n)
    y += 0.5 * thump(n, rng, 160, 0.05, 0.5)
    m = ns(0.15)
    splash = bp(white(m, rng), 500, 7000) * expdec(m, 0.07, 0.003) * (1 + 0.7 * smooth_rand(m, rng, 200, -1, 1))
    place(y, splash, 0.004, 0.5)
    plunge = lp(white(ns(0.1), rng) * expdec(ns(0.1), 0.04), 400)
    place(y, plunge, 0.0, 0.5)
    for _ in range(rng.integers(18, 34)):
        tb = rng.gamma(2, 0.06)
        place(y, bubble(ns(0.05), rng.uniform(700, 4000), rng.uniform(0.005, 0.02), rng.uniform(0.05, 0.25)), tb, rng.uniform(0.03, 0.2))
    # droplets falling back
    for _ in range(rng.integers(6, 12)):
        tb = rng.uniform(0.12, 0.45)
        place(y, bubble(ns(0.03), rng.uniform(1500, 4500), 0.01, 0.2), tb, rng.uniform(0.02, 0.1))
    # foot lift slosh
    m = ns(0.25)
    sl = bp(white(m, rng), 300, 2500) * np.hanning(m) ** 2
    place(y, sl, rng.uniform(0.35, 0.45), 0.18)
    return y


for i in range(1, 6):
    register(f"step_mud_{i}", (lambda i: lambda rng: step_mud(rng, i))(i), "sfx", gain_db=-8)
    register(f"step_wood_{i}", (lambda i: lambda rng: step_wood(rng, i))(i), "sfx", gain_db=-7)
    register(f"step_tile_{i}", (lambda i: lambda rng: step_tile(rng, i))(i), "sfx", gain_db=-8)
for i in range(1, 5):
    register(f"step_gravel_{i}", (lambda i: lambda rng: step_gravel(rng, i))(i), "sfx", gain_db=-8)
for i in range(1, 4):
    register(f"step_water_{i}", (lambda i: lambda rng: step_water(rng, i))(i), "sfx", gain_db=-8)


@sound("step_land_1", "sfx", gain_db=-3)
def step_land_1(rng):
    n = ns(1.0)
    y = np.zeros(n)
    y += thump(n, rng, 110, 0.09, 0.8)
    sm = step_mud(rng, 1)
    place(y, sm, 0.0, 0.7)
    place(y, step_mud(rng, 2) * 0.5, 0.06)
    place(y, cloth(rng, 0.35, 1.0), 0.0, 0.25)
    return y


# ---------------------------------------------------------------- cloth
def cloth(rng, dur, intensity=1.0, nylon=False):
    n = ns(dur)
    y = np.zeros(n)
    t = tt(n)
    dens = np.exp(-((t - dur * 0.45) / (dur * 0.28)) ** 2)
    cnt = int(dur * 420 * intensity)
    for _ in range(cnt):
        tc = rng.uniform(0, dur)
        if rng.random() > dens[min(n - 1, ns(tc))]:
            continue
        m = ns(rng.uniform(0.002, 0.018))
        g = white(m, rng) * np.hanning(m)
        place(y, g, tc, rng.uniform(0.05, 1.0) ** 2)
    lo, hi = (1500, 9000) if nylon else (500, 5500)
    y = bp(y, lo, hi, 2)
    # soft continuous rub underneath
    rub = bp(white(n, rng), 300, 3000) * dens * 0.08
    return y + rub


for i, (d, it, ny) in enumerate([(0.55, 0.8, False), (0.8, 1.0, False), (0.4, 1.3, True)], 1):
    register(f"cloth_{i}", (lambda d, it, ny: lambda rng: cloth(rng, d, it, ny))(d, it, ny), "sfx", gain_db=-12)


# ---------------------------------------------------------------- breathing
def breath_loop(rng, L, pattern, nose, voiced=0.0, bright=0.5, jit=0.08, f0=215.0):
    """Place breath cycles around a loop of L seconds; pattern: list of
    (t_in, t_out, pause) seconds, repeated until the loop is full; the
    durations are then scaled so cycles tile the loop exactly."""
    total = sum(p[0] + p[1] + p[2] for p in pattern)
    reps = max(1, round(L / total))
    seq = pattern * reps
    scale = L / (total * reps)
    buf = np.zeros(ns(L))
    t = 0.0
    for (ti, to, pa) in seq:
        ti, to, pa = ti * scale, to * scale, pa * scale
        k = rng.normal(1, jit)
        cyc = breath_cycle(rng, ti * k, to * k, nose=nose, voiced=voiced * rng.uniform(0.4, 1.0) if voiced else 0,
                           bright=bright, level_in=rng.uniform(0.55, 0.75), level_out=rng.uniform(0.85, 1.0), f0=f0)
        place(buf, cyc, t, rng.uniform(0.85, 1.0), wrap=True)
        t += ti + to + pa
    return buf


@sound("breath_calm", "sfx", loop=True, gain_db=-12)
def breath_calm(rng):
    y = breath_loop(rng, 8.0, [(1.5, 2.1, 0.4)], nose=True, bright=0.3)
    return lp(y, 6000, circular=True)


@sound("breath_fast", "sfx", loop=True, gain_db=-8)
def breath_fast(rng):
    return breath_loop(rng, 6.0, [(0.42, 0.5, 0.06), (0.38, 0.55, 0.05), (0.45, 0.48, 0.08)], nose=False, voiced=0.06, bright=0.6, jit=0.1)


@sound("breath_panic", "sfx", loop=True, gain_db=-6)
def breath_panic(rng):
    L = 6.0
    buf = np.zeros(ns(L))
    t = 0.0
    # irregular, ragged: stuttered inhales (sob catches), forced exhales
    plan = [("stut", 0.5, 0.35), ("in", 0.32, 0.3), ("stut", 0.45, 0.4), ("in", 0.3, 0.28), ("in", 0.36, 0.42),
            ("stut", 0.55, 0.3), ("in", 0.28, 0.33)]
    tot = sum(a + b + 0.04 for _, a, b in plan)
    sc = L / tot
    for kind, ti, to in plan:
        ti, to = ti * sc, to * sc
        if kind == "stut":
            # 2-3 catches: glottis closing briefly while inhaling
            parts = rng.integers(2, 4)
            seg = ti / parts
            for p in range(parts):
                a = breath_phase(ns(seg * 0.8), rng, "in", tract=TRACT_OPEN, bright=0.8)
                a = norm(a) * rng.uniform(0.5, 0.8)
                a[-ns(0.004):] *= np.linspace(1, 0, ns(0.004))  # abrupt stop
                place(buf, a, t + p * seg, 1, wrap=True)
        else:
            a = norm(breath_phase(ns(ti), rng, "in", tract=TRACT_OPEN, bright=0.8, voiced=0.0))
            place(buf, a * 0.7, t, 1, wrap=True)
        b = norm(breath_phase(ns(to), rng, "ex", tract=TRACT_OPEN, bright=0.6, voiced=rng.uniform(0.05, 0.14), f0=rng.uniform(230, 270)))
        place(buf, b, t + ti + 0.02, 1, wrap=True)
        t += ti + to + 0.04 * sc
    return buf


@sound("breath_inhale_hold", "sfx", gain_db=-6)
def breath_inhale_hold(rng):
    n = ns(0.9)
    y = np.zeros(n)
    place(y, lip_smack(rng), 0.0, 0.1)
    a = norm(breath_phase(ns(0.38), rng, "in", tract=TRACT_OPEN, bright=0.9))
    # sharp: fast attack, then glottal stop
    a *= np.minimum(1, tt(len(a)) / 0.04)
    a[-ns(0.003):] *= np.linspace(1, 0, ns(0.003))
    place(y, a, 0.02, 1)
    # tiny glottal click at closure
    place(y, bp(click(ns(0.01), rng, 1.0), 800, 3000), 0.4, 0.3)
    return y


@sound("breath_release_soft", "sfx", gain_db=-10)
def breath_release_soft(rng):
    n = ns(2.8)
    t = tt(n)
    src = turbulence(n, rng, 0.4)
    y = formants(src, [(f * 1.05, bw, g) for f, bw, g in TRACT_MOUTH]) * 0.8 + bp(src, 1800, 6000) * 0.25  # pursed lips
    env = np.minimum(1, t / 0.25) * np.exp(-1.0 * t / 2.8) * np.minimum(1, (2.8 - t) / 0.6)
    env *= 1 + 0.08 * np.sin(TAU * 2.3 * t)  # controlled, slightly shaky
    return y * env


@sound("breath_release_gasp", "sfx", gain_db=-4)
def breath_release_gasp(rng):
    n = ns(2.8)
    y = np.zeros(n)
    # glottal release burst + forced exhale "hah"
    place(y, bp(click(ns(0.01), rng, 1.0), 500, 4000), 0.0, 0.6)
    ex = norm(breath_phase(ns(0.32), rng, "ex", tract=TRACT_OPEN, bright=0.7, voiced=0.18, f0=240))
    place(y, ex, 0.005, 0.85)
    # big gasp inhale with a little ingressive squeak (voicing on the in-breath)
    m = ns(0.55)
    g = norm(breath_phase(m, rng, "in", tract=TRACT_OPEN, bright=1.0))
    sq = formants(glottal(m, np.linspace(330, 300, m), rng, 0.03, 0.2), TRACT_OPEN) * 0.08
    sq *= np.exp(-((tt(m) - 0.12) / 0.08) ** 2)
    place(y, g + sq, 0.36, 1.0)
    # recovery breaths
    place(y, norm(breath_cycle(rng, 0.35, 0.45, voiced=0.06, bright=0.6, tract=TRACT_OPEN)) * 0.6, 1.0)
    place(y, norm(breath_cycle(rng, 0.4, 0.6, voiced=0.03, bright=0.5, tract=TRACT_OPEN)) * 0.45, 1.85)
    return y


# ---------------------------------------------------------------- heartbeat
@sound("heartbeat", "sfx", loop=True, gain_db=-6)
def heartbeat(rng):
    L = ns(4.0)
    buf = np.zeros(L)
    for k in range(4):
        t0 = k * 1.0 + rng.normal(0, 0.006)
        for (dt, f0, dec, a) in [(0.0, 52, 0.09, 1.0), (0.29, 70, 0.06, 0.6)]:
            m = ns(0.25)
            tm = tt(m)
            f = f0 * (1 + 0.6 * np.exp(-tm / 0.02))
            s = np.sin(TAU * np.cumsum(f) / SR) * expdec(m, dec, 0.008)
            s += 0.4 * lp(white(m, rng) * expdec(m, dec * 0.4, 0.004), 180)
            place(buf, s, t0 + dt, a * rng.uniform(0.92, 1.0), wrap=True)
    buf = lp(buf, 220, 2, circular=True)
    return buf


@sound("cough_1", "sfx", gain_db=-4)
def cough_1(rng):
    n = ns(1.1)
    y = np.zeros(n)
    for (t0, dur, a) in [(0.0, 0.2, 1.0), (0.32, 0.15, 0.6)]:
        m = ns(dur)
        tm = tt(m)
        burst = bp(click(m, rng, 1.0) * 6, 300, 5000)
        noise = formants(turbulence(m, rng, 0.8), TRACT_OPEN) * 1.2
        v = formants(glottal(m, 240 * (1 - 0.15 * tm / dur), rng, 0.05, 0.3), TRACT_OPEN) * 0.5
        env = np.minimum(1, tm / 0.006) * np.exp(-tm / (dur * 0.35))
        seg = burst + (noise + v) * env
        place(y, seg, t0, a)
    # small recovery inhale
    place(y, norm(breath_phase(ns(0.3), rng, "in", nose=True)) * 0.25, 0.65)
    # muffled into the hand
    y = lp(y, 1600, 2)
    y = bq(y, "peak", 450, 1.5, 4)
    return y
