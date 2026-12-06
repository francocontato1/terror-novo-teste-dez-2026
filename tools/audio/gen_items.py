"""Flashlight & hand-held items (mono point SFX; tape_hiss is a stereo loop)."""
import numpy as np

from dsp import *  # noqa: F401,F403
from gen_player import norm, cloth, grains


TUBE = ([4750, 6900, 9200, 12800], [0.08, 0.06, 0.05, 0.03], [1, 0.6, 0.4, 0.2])  # alu tube w/ batteries


def mech_click(rng, f=(2600, 4300, 6100), t60=0.012, hard=0.95, amp=(1, 0.6, 0.35)):
    n = ns(0.06)
    ex = click(n, rng, hard) + 0.2 * white(n, rng) * expdec(n, 0.0015)
    return modal(ex, [x * rng.uniform(0.95, 1.05) for x in f], [t60, t60 * 0.8, t60 * 0.6], amp)


def scrape(rng, dur, lo=1000, hi=6000, rough=0.8):
    n = ns(dur)
    x = bp(white(n, rng), lo, hi) * (1 + rough * smooth_rand(n, rng, 180, -1, 1))
    return x * np.hanning(n)


@sound("flash_on", "sfx", gain_db=-8)
def flash_on(rng):
    n = ns(0.25)
    y = np.zeros(n)
    place(y, scrape(rng, 0.03, 1500, 7000) * 0.15, 0.0)
    c = mech_click(rng, (2900, 4500, 6600), 0.012)
    place(y, c, 0.028, 1.0)
    ring = modal(np.pad(click(ns(0.01), rng, 1.0), (0, n - ns(0.01))), *TUBE) * 0.25
    place(y, ring, 0.028)
    place(y, mech_click(rng, (1900, 3100, 5200), 0.008) * 0.25, 0.034)
    return y


@sound("flash_off", "sfx", gain_db=-8)
def flash_off(rng):
    n = ns(0.25)
    y = np.zeros(n)
    place(y, scrape(rng, 0.025, 1200, 6000) * 0.12, 0.0)
    place(y, mech_click(rng, (2500, 3900, 5800), 0.01), 0.022, 0.9)
    ring = modal(np.pad(click(ns(0.01), rng, 1.0), (0, n - ns(0.01))), *TUBE) * 0.18
    place(y, ring, 0.022)
    return y


@sound("flash_tap", "sfx", gain_db=-5)
def flash_tap(rng):
    n = ns(0.6)
    y = np.zeros(n)
    for k, (t0, a) in enumerate([(0.0, 1.0), (0.19, 0.8)]):
        palm = click(n, rng, 0.0)  # fleshy, ~3 ms contact
        hit = lp(white(n, rng) * expdec(n, 0.012, 0.002), 500) * 0.6 + modal(palm, [180, 340], [0.03, 0.02], [0.6, 0.3])
        ring = modal(click(n, rng, 0.55), *TUBE) * 0.35
        place(y, hit + ring, t0, a)
        # batteries shifting inside the tube
        for j in range(rng.integers(2, 4)):
            b = modal(click(ns(0.05), rng, 0.8), [1650 * rng.uniform(0.9, 1.1), 2900, 4100], [0.02, 0.015, 0.01], [1, 0.5, 0.3])
            place(y, b, t0 + 0.004 + j * rng.uniform(0.006, 0.02), rng.uniform(0.15, 0.35))
    return y


@sound("flash_flicker", "sfx", gain_db=-10)
def flash_flicker(rng):
    n = ns(1.0)
    y = np.zeros(n)
    t = 0.0
    while t < 0.95:
        state = rng.choice(["click", "chatter", "gap"], p=[0.35, 0.4, 0.25])
        if state == "click":
            place(y, bp(click(ns(0.01), rng, 1.0), 1500, 9000) * 3, t, rng.uniform(0.3, 0.8))
            t += rng.uniform(0.03, 0.09)
        elif state == "chatter":
            d = rng.uniform(0.05, 0.16)
            m = ns(d)
            rate = np.full(m, rng.uniform(110, 260))
            pul = friction(m, rng, rate, 0.6)
            buzz = bp(np.convolve(pul, np.hanning(12))[:m], 1200, 7000) * 2
            buzz += 0.04 * np.sin(TAU * 120 * tt(m)) * pul.max()  # filament singing faintly
            place(y, buzz * np.hanning(m) ** 0.3, t, rng.uniform(0.3, 0.7))
            t += d
        else:
            t += rng.uniform(0.03, 0.1)
    return y


@sound("battery_insert", "sfx", gain_db=-8)
def battery_insert(rng):
    n = ns(2.2)
    y = np.zeros(n)
    t = 0.0
    for cell in range(2):
        s = scrape(rng, 0.22, 900, 5000, 0.5)
        s = bq(s, "peak", 2200, 3, 6)  # tube cavity
        place(y, s * 0.25, t)
        place(y, mech_click(rng, (1700, 2900, 4400), 0.025, 0.85), t + 0.22, 0.8)  # cell hits cell/spring
        sp = modal(click(ns(0.15), rng, 1.0), [1180, 1210, 3400], [0.12, 0.12, 0.05], [0.4, 0.4, 0.1])  # spring "tsing"
        place(y, sp, t + 0.222, 0.25)
        t += 0.55
    # screw the cap: thread friction ticks, then seat click
    t += 0.15
    for k in range(9):
        place(y, mech_click(rng, (3200, 5100, 7000), 0.004, 0.9) * rng.uniform(0.08, 0.2), t + k * 0.045 + rng.normal(0, 0.004))
        place(y, scrape(rng, 0.04, 2000, 8000, 0.9) * 0.05, t + k * 0.045)
    place(y, mech_click(rng, (2400, 3800, 5600), 0.02, 0.9), t + 9 * 0.045 + 0.05, 0.6)
    return y


@sound("item_pickup", "sfx", gain_db=-10)
def item_pickup(rng):
    n = ns(0.6)
    y = np.zeros(n)
    place(y, cloth(rng, 0.35, 0.7), 0.0, 0.5)
    place(y, scrape(rng, 0.08, 600, 3500, 0.9) * 0.4, 0.12)
    tap = modal(click(ns(0.1), rng, 0.4), [520, 1150, 2100], [0.03, 0.02, 0.015], [1, 0.5, 0.3])
    place(y, tap, 0.11, 0.5)
    return y


def paper(rng, dur, crinkle=1.0, flap=True):
    n = ns(dur)
    t = tt(n)
    y = np.zeros(n)
    dens = np.sin(np.pi * t / dur) ** 1.5
    cnt = int(dur * 500 * crinkle)
    for _ in range(cnt):
        tc = rng.uniform(0, dur)
        if rng.random() > dens[min(n - 1, ns(tc))]:
            continue
        m = ns(rng.uniform(0.001, 0.008))
        place(y, white(m, rng) * np.hanning(m), tc, rng.uniform(0.02, 1.0) ** 2.5)
    y = bp(y, 1200, 10000)
    y += lp(white(n, rng), 700) * dens * 0.15  # air moved by the sheet
    if flap:
        m = ns(0.08)
        place(y, lp(white(m, rng) * expdec(m, 0.02), 900) * 0.8, dur * 0.85)
    return y


@sound("paper_1", "sfx", gain_db=-10)
def paper_1(rng):
    return paper(rng, 0.9, 1.0)


@sound("paper_2", "sfx", gain_db=-10)
def paper_2(rng):
    return paper(rng, 0.6, 0.6)


@sound("match_strike", "sfx", gain_db=-6)
def match_strike(rng):
    n = ns(1.6)
    y = np.zeros(n)
    s = scrape(rng, 0.13, 900, 7000, 1.0) * np.linspace(0.4, 1, ns(0.13))
    place(y, s * 0.6, 0.0)
    y += grains(n, rng, 0.02, 0.06, 25, 2000, 7000, amp=0.3)
    # ignition flare
    m = ns(0.5)
    flare = bp(white(m, rng), 250, 5000) * expdec(m, 0.25, 0.01)
    flare *= 1 + 0.5 * smooth_rand(m, rng, 60, -1, 1)
    place(y, flare * 0.8, 0.12)
    y += grains(n, rng, 0.14, 0.08, 18, 1500, 6000, amp=0.25)  # sulfur crackle
    # small steady flame
    m = ns(1.3)
    fl = lp(white(m, rng), 350) * (0.5 + 0.5 * smooth_rand(m, rng, 8)) * np.minimum(1, (1.3 - tt(m)) / 0.5)
    place(y, fl * 0.35, 0.3)
    return y


@sound("candle_light", "sfx", gain_db=-10)
def candle_light(rng):
    n = ns(1.4)
    y = np.zeros(n)
    m = ns(1.2)
    tm = tt(m)
    whoosh = bp(white(m, rng), 150, 2500) * (tm / 0.2) * np.exp(1 - tm / 0.2) * 0.6
    whoosh += lp(white(m, rng), 300) * (0.4 + 0.6 * smooth_rand(m, rng, 7)) * np.minimum(1, tm / 0.3) * np.minimum(1, (1.2 - tm) / 0.5) * 0.5
    place(y, whoosh, 0.05)
    y += grains(n, rng, 0.15, 0.2, 10, 1500, 5000, amp=0.15)  # wick sputter
    return y


@sound("walkman_btn", "sfx", gain_db=-9)
def walkman_btn(rng):
    n = ns(0.8)
    y = np.zeros(n)
    place(y, mech_click(rng, (2500, 4200, 6100), 0.01, 0.9), 0.0)
    place(y, mech_click(rng, (900, 1500, 2600), 0.02, 0.7), 0.035, 0.8)  # pinch roller engages
    m = ns(0.7)
    tm = tt(m)
    sp = np.minimum(1, tm / 0.12)
    f = 48 * (0.6 + 0.4 * sp)
    ph = TAU * np.cumsum(f) / SR
    motor = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(5 * ph)) * 0.05
    motor += bp(white(m, rng), 2000, 6000) * 0.03 * sp
    place(y, motor * np.minimum(1, (0.7 - tm) / 0.2), 0.05)
    return y


@sound("tape_hiss", "sfx", loop=True, stereo=True, gain_db=-10, lufs=-28)
def tape_hiss(rng):
    L = ns(10.0)
    t = tt(L)
    out = np.zeros((2, L))
    wow = 1 + 0.04 * np.sin(TAU * 0.6 * t) + 0.02 * np.sin(TAU * 6.2 * t)  # 6 and 62 cycles in 10 s
    for c in range(2):
        h = spec_noise(L, rng, 1.0, f_lo=300, f_hi=14000) * 0.8 + spec_noise(L, rng, -3, f_lo=80, f_hi=3000) * 0.2
        out[c] = h * wow
    hum = 0.015 * (np.sin(TAU * 30 * t) + 0.5 * np.sin(TAU * 60 * t))  # capstan motor rumble
    out += hum
    return out


@sound("radio_click", "sfx", gain_db=-8)
def radio_click(rng):
    n = ns(0.2)
    y = np.zeros(n)
    place(y, mech_click(rng, (2100, 3600, 5200), 0.01, 0.9), 0.0)
    m = ns(0.07)
    sq = bp(white(m, rng), 400, 3200) * np.minimum(1, tt(m) / 0.003) * np.minimum(1, (0.07 - tt(m)) / 0.005)
    place(y, sq * 0.4, 0.015)
    return y


@sound("radio_static", "sfx", loop=True, gain_db=-12)
def radio_static(rng):
    L = ns(8.0)
    t = tt(L)
    x = spec_noise(L, rng, -0.5, f_lo=300, f_hi=3200)
    fadeam = 0.65 + 0.35 * smooth_rand(L, rng, 1.2)
    x *= fadeam
    # crackles
    cr = np.zeros(L)
    for tc in rng.uniform(0, 8.0, 70):
        m = ns(rng.uniform(0.001, 0.006))
        place(cr, white(m, rng) * np.hanning(m), tc, rng.uniform(0.5, 3.0), wrap=True)
    x += bp(cr, 300, 3500, circular=True)
    # faint drifting heterodyne
    f = 1300 + 250 * smooth_rand(L, rng, 0.2, -1, 1)
    ph = np.cumsum(f) / SR
    ph *= round(ph[-1]) / ph[-1]
    x += 0.04 * np.sin(TAU * ph) * smooth_rand(L, rng, 0.3, 0, 1) ** 2
    return x


@sound("radio_squelch", "sfx", gain_db=-8)
def radio_squelch(rng):
    n = ns(0.3)
    y = np.zeros(n)
    m = ns(0.2)
    tm = tt(m)
    sq = bp(white(m, rng), 350, 3300) * np.minimum(1, tm / 0.004)
    sq[-ns(0.002):] *= np.linspace(1, 0, ns(0.002))
    place(y, sq, 0.0)
    place(y, mech_click(rng, (1800, 3000, 4500), 0.006) * 0.3, 0.2)
    return y


@sound("phone_vibrate", "sfx", gain_db=-8)
def phone_vibrate(rng):
    n = ns(1.5)
    y = np.zeros(n)
    for t0, d in [(0.0, 0.5), (0.75, 0.5)]:
        m = ns(d)
        tm = tt(m)
        env = np.minimum(1, tm / 0.04) * np.minimum(1, (d - tm) / 0.05)
        f = 175 * (0.85 + 0.15 * np.minimum(1, tm / 0.05))
        ph = TAU * np.cumsum(f) / SR
        mot = np.sin(ph) + 0.4 * np.sin(2 * ph)
        rattle = np.clip(np.sin(ph) * 3, -1, 1)  # phone buzzing on the dashboard
        rattle = bp(rattle, 600, 6000) * 0.4
        x = (mot * 0.6 + rattle) * env
        x = bq(x, "peak", 1100, 2, 6)
        place(y, x, t0)
    return y


@sound("camera_shutter", "sfx", gain_db=-7)
def camera_shutter(rng):
    n = ns(1.0)
    y = np.zeros(n)
    place(y, mech_click(rng, (2200, 3700, 5600), 0.012, 0.95), 0.0)
    place(y, mech_click(rng, (2600, 4100, 6200), 0.01, 0.95) * 0.8, 0.018)
    place(y, mech_click(rng, (1200, 2100, 3300), 0.015, 0.8) * 0.4, 0.05)  # mirror/leaf settle
    # motorised film advance
    m = ns(0.55)
    tm = tt(m)
    sp = np.minimum(1, tm / 0.05) * np.minimum(1, (0.55 - tm) / 0.08)
    f = 160 + 40 * np.minimum(1, tm / 0.08) - 30 * np.maximum(0, (tm - 0.45) / 0.1)
    ph = TAU * np.cumsum(f) / SR
    whir = (np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.4 * np.sin(3 * ph)) * 0.1
    gear = bp(np.sign(np.sin(ph * 11)) * 1.0, 1200, 4000) * 0.06
    whir += gear + bp(white(m, rng), 2500, 7000) * 0.02
    place(y, whir * sp * 0.6, 0.11)
    place(y, mech_click(rng, (1500, 2600, 4000), 0.015, 0.85) * 0.5, 0.66)
    return y


@sound("crowbar_drop", "sfx", gain_db=-2)
def crowbar_drop(rng):
    n = ns(2.2)
    y = np.zeros(n)
    fr = np.array([252, 695, 1362, 2251, 3363, 4700]) * rng.uniform(0.98, 1.02, 6)
    t60 = np.array([0.9, 0.7, 0.5, 0.4, 0.3, 0.2])
    am = np.array([1.0, 0.8, 0.6, 0.45, 0.3, 0.2])
    for t0, a, h in [(0.0, 1.0, 0.95), (0.17, 0.55, 0.9), (0.27, 0.3, 0.85), (0.33, 0.18, 0.8), (0.37, 0.1, 0.8)]:
        ex = np.zeros(n)
        place(ex, click(ns(0.01), rng, h), t0)
        y += a * modal(ex, fr * rng.uniform(0.995, 1.005), t60 * (0.6 if t0 > 0 else 1), am * rng.uniform(0.6, 1.2, 6))
        floor = lp(white(ns(0.1), rng) * expdec(ns(0.1), 0.02), 400)
        place(y, floor * 0.5 * a, t0)
    return y
