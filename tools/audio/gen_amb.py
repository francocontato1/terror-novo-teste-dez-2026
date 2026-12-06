"""Ambience beds and thunder (stereo).  All loops are seamless by construction
(periodic noise, wrapped events, circular filters/reverb)."""
import numpy as np
from scipy import signal as sps

from dsp import *  # noqa: F401,F403


def gran_circ(L, times, amps, kernel_bank, kidx):
    """Circularly place many short kernels (drops, ticks) - vectorised by
    building one impulse train per kernel and FFT-convolving circularly."""
    out = np.zeros(L)
    times = (np.asarray(times) * SR).astype(int) % L
    for k, ker in enumerate(kernel_bank):
        sel = kidx == k
        if not np.any(sel):
            continue
        imp = np.zeros(L)
        np.add.at(imp, times[sel], amps[sel])
        m = len(ker)
        A = np.fft.rfft(imp, L + m)
        K = np.fft.rfft(ker, L + m)
        y = np.fft.irfft(A * K, L + m)
        out += y[:L]
        out[:m] += y[L:L + m]
    return out


def outdoor_ir(seed, t60=0.9, wide=True):
    rng = np.random.default_rng(seed)
    # sparse slap-backs from walls/houses, then a thin diffuse tail
    er = [(t, g) for t, g in zip(np.sort(rng.uniform(0.02, 0.25, 9)), rng.uniform(0.05, 0.25, 9))]
    return make_ir(t60=t60, stereo=wide, seed=seed, damp=0.85, early=er, density=0.35, hi_cut=9000)


def interior_ir(seed, t60=0.8):
    rng = np.random.default_rng(seed)
    return make_ir(t60=t60, stereo=True, seed=seed, damp=0.6, early=early_refs(rng, 14, 0.03), hi_cut=10000)


# ---------------------------------------------------------------- insects
def cricket_syllable(fc, dur, rng):
    n = ns(dur)
    t = tt(n)
    f = fc * (1 - 0.035 * t / dur)  # slight drop across a syllable (file/scraper)
    ph = TAU * np.cumsum(f) / SR
    env = np.sin(np.pi * np.minimum(1, t / dur)) ** 1.5
    x = np.sin(ph) + 0.12 * np.sin(2 * ph + 0.3) + 0.03 * np.sin(3 * ph)
    return x * env * (1 + 0.15 * rng.standard_normal())


def cricket_track(L, rng, fc, period, nsyl, syl_dur, syl_gap, sing_frac=0.75):
    buf = np.zeros(L)
    K = max(1, round(L / SR / period))
    P = L / SR / K
    gate = smooth_rand(L, rng, 0.08)
    thr = np.quantile(gate, 1 - sing_frac)
    off = rng.uniform(0, P)
    for k in range(K):
        t0 = off + k * P + rng.normal(0, P * 0.03)
        if gate[ns(t0) % L] < thr:
            continue
        ns_ = nsyl + (rng.random() < 0.3) * rng.choice([-1, 1])
        for s in range(max(2, ns_)):
            syl = cricket_syllable(fc * (1 + rng.normal(0, 0.003)), syl_dur, rng)
            place(buf, syl, t0 + s * (syl_dur + syl_gap), 1.0 - 0.1 * s / ns_, wrap=True)
    return buf


def trill_track(L, rng, fc, pulse_rate, bout=(3, 9), gap=(1, 5)):
    """Mole-cricket style continuous trill bouts."""
    buf = np.zeros(L)
    t = 0.0
    Ls = L / SR
    while t < Ls:
        bl = rng.uniform(*bout)
        n = ns(bl)
        tb = tt(n)
        pr = pulse_rate * (1 + 0.01 * np.sin(TAU * 0.3 * tb))
        pph = np.cumsum(pr) / SR
        pulse = np.clip(np.sin(TAU * pph), 0, None) ** 3
        env = np.minimum(1, tb / 0.4) * np.minimum(1, (bl - tb) / 0.3)
        x = np.sin(TAU * fc * tb + 0.4 * np.sin(TAU * pph)) * pulse * env
        place(buf, x, t, 1.0, wrap=True)
        t += bl + rng.uniform(*gap)
    return buf


def katydid_track(L, rng, rate=0.5):
    buf = np.zeros(L)
    Ls = L / SR
    t = rng.uniform(0, 2)
    while t < Ls:
        nchirp = rng.integers(2, 4)
        for c in range(nchirp):
            d = rng.uniform(0.03, 0.06)
            n = ns(d)
            x = white(n, rng)
            x = bp(x, 7000, 14000, 2) * np.sin(np.pi * np.arange(n) / n) ** 2
            x *= 1 + 0.8 * np.sign(np.sin(TAU * 420 * tt(n)))  # pulse structure
            place(buf, x, t + c * rng.uniform(0.12, 0.18), 0.5, wrap=True)
        t += rng.exponential(1 / rate) + 0.6
    return buf


@sound("amb_insects", "amb", loop=True, stereo=True)
def amb_insects(rng=None):
    rng = rng or rng_for("amb_insects")
    L = ns(32.0)
    out = np.zeros((2, L))
    # individual crickets at different distances/positions
    specs = [
        (4650, 0.42, 4, 0.016, 0.022, 3.0, -0.6),
        (4980, 0.61, 3, 0.014, 0.020, 6.0, 0.55),
        (4420, 0.37, 5, 0.017, 0.021, 9.0, 0.1),
        (5200, 0.88, 4, 0.013, 0.018, 14.0, -0.85),
        (4800, 0.52, 3, 0.015, 0.022, 18.0, 0.8),
        (4300, 0.71, 4, 0.016, 0.024, 25.0, -0.3),
        (5050, 0.45, 4, 0.015, 0.020, 30.0, 0.35),
    ]
    for fc, per, nsy, sd, sg, d, p in specs:
        tr = cricket_track(L, rng, fc, per, nsy, sd, sg, sing_frac=rng.uniform(0.6, 0.9))
        tr = distance(tr, d, ref=2.0)
        out += pan(tr, p)
    # trills (paquinha / mole crickets) further away
    for fc, pr, d, p in [(2750, 46, 20, -0.4), (3100, 52, 35, 0.6)]:
        tr = distance(trill_track(L, rng, fc, pr), d, ref=2.0) * 0.8
        out += pan(tr, p)
    # katydids
    for d, p in [(10, 0.7), (16, -0.5)]:
        out += pan(distance(katydid_track(L, rng, 0.25), d, ref=2.0) * 0.6, p)
    # distant chorus bed: many crickets -> narrow shimmering band
    for c in range(2):
        bed = spec_noise(L, rng, 0, shape=lambda f: np.exp(-((f - 4700) / 600) ** 2) + 0.3 * np.exp(-((f - 3000) / 450) ** 2))
        am = 0.6 + 0.4 * np.abs(np.sin(TAU * (31 + c) * tt(L) + rng.uniform(0, 6)))
        out[c] += bed * am * 0.02
    # faint cicada-like buzz far away, slowly breathing
    for c in range(2):
        cz = spec_noise(L, rng, 0, shape=lambda f: np.exp(-((f - 6200) / 900) ** 2))
        cz *= 0.5 + 0.5 * np.sin(TAU * 220 * tt(L)) ** 2
        cz *= smooth_rand(L, rng, 0.05, 0.2, 1.0)
        out[c] += cz * 0.012
    # air
    for c in range(2):
        out[c] += lp(spec_noise(L, rng, -6, f_lo=20), 400, circular=True) * 0.02
    out = creverb(out, outdoor_ir(11, 1.0), wet=0.35)
    return out


# ---------------------------------------------------------------- frogs
def ferreiro_tonk(rng, f0):
    n = ns(0.18)
    exc = click(n, rng, 0.7)
    fr = [f0, f0 * 2.01, f0 * 2.97, f0 * 4.1]
    y = modal(exc, fr, [0.09, 0.06, 0.04, 0.025], [1, 0.5, 0.25, 0.1])
    return y / (np.max(np.abs(y)) + 1e-9)


def perereca_note(rng, f0):
    d = rng.uniform(0.05, 0.12)
    n = ns(d)
    t = tt(n)
    pr = rng.uniform(80, 140)
    pulses = np.clip(np.sin(TAU * pr * t), 0, None) ** 4
    x = np.sin(TAU * f0 * t) + 0.5 * np.sin(TAU * 2 * f0 * t)
    return x * pulses * np.sin(np.pi * t / d) ** 0.7


def cururu_trill(rng, f0, dur):
    n = ns(dur)
    t = tt(n)
    pr = rng.uniform(14, 18)
    pulses = np.clip(np.sin(TAU * pr * t), 0, None) ** 2
    x = np.sin(TAU * f0 * t) + 0.6 * np.sin(TAU * 2 * f0 * t + 1) + 0.3 * np.sin(TAU * 3 * f0 * t)
    env = np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.4)
    return x * pulses * env


def whistle_frog(rng, f0):
    d = rng.uniform(0.18, 0.26)
    n = ns(d)
    t = tt(n)
    f = f0 * (1 + 0.45 * (t / d) ** 1.4)
    return np.sin(TAU * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 1.2


@sound("amb_frogs_far", "amb", loop=True, stereo=True)
def amb_frogs_far(rng=None):
    rng = rng or rng_for("amb_frogs_far")
    L = ns(36.0)
    Ls = L / SR
    out = np.zeros((2, L))
    # sapo-ferreiro (Boana faber) - metallic "tonk" bouts
    for f0, p, d in [(720, -0.5, 40), (650, 0.4, 55), (790, 0.85, 70)]:
        buf = np.zeros(L)
        t = rng.uniform(0, 4)
        while t < Ls:
            nb = rng.integers(4, 14)
            iv = rng.uniform(0.45, 0.75)
            for k in range(nb):
                place(buf, ferreiro_tonk(rng, f0 * rng.normal(1, 0.004)), t + k * iv * rng.normal(1, 0.05), rng.uniform(0.7, 1), wrap=True)
            t += nb * iv + rng.uniform(3, 9)
        out += pan(distance(buf, d, ref=3) * 2.2, p)
    # perereca chorus (Dendropsophus) - quick high notes
    for f0, p, d in [(4300, -0.2, 45), (4700, 0.6, 60), (3900, -0.8, 50)]:
        buf = np.zeros(L)
        t = rng.uniform(0, 2)
        while t < Ls:
            nn = rng.integers(1, 4)
            for k in range(nn):
                place(buf, perereca_note(rng, f0 * rng.normal(1, 0.01)), t + k * 0.16, 1, wrap=True)
            t += rng.exponential(1.2) + 0.25
        out += pan(distance(buf, d, ref=3) * 0.8, p)
    # cururu trill - long, low, far
    buf = np.zeros(L)
    t = rng.uniform(1, 6)
    while t < Ls:
        dur = rng.uniform(3, 6)
        place(buf, cururu_trill(rng, rng.uniform(560, 640), dur), t, 1, wrap=True)
        t += dur + rng.uniform(5, 12)
    out += pan(distance(buf, 80, ref=3) * 2.0, 0.2)
    # whistling frog (Leptodactylus fuscus) - occasional "fuuit"
    buf = np.zeros(L)
    t = rng.uniform(0, 3)
    while t < Ls:
        place(buf, whistle_frog(rng, rng.uniform(1300, 1500)), t, 1, wrap=True)
        t += rng.uniform(0.9, 1.6) if rng.random() < 0.8 else rng.uniform(5, 10)
    out += pan(distance(buf, 50, ref=3) * 0.9, -0.65)
    # low water-side air
    for c in range(2):
        out[c] += lp(spec_noise(L, rng, -6, f_lo=20), 300, circular=True) * 0.004
    out = creverb(out, outdoor_ir(23, 1.6), wet=0.6, dry=0.6)
    return out


# ---------------------------------------------------------------- wind
def wind_layer(n, rng, gust, base_lo=40, base_hi=900, whistle=True):
    out = np.zeros((2, n))
    for c in range(2):
        g = np.roll(gust, ns(0.15 + 0.25 * c))  # inter-channel lag
        body = brown(n, rng)
        body = bp(body, base_lo, base_hi * (0.8 + 0.1 * c), 2)
        body = body * (0.25 + g)
        hiss = bp(pink(n, rng), 1500, 6000, 2) * (g ** 2.2) * 0.12
        y = body + hiss
        if whistle:
            fcurve = 380 + 260 * smooth_rand(n, rng, 0.07) + 140 * g
            w = tv_bp(white(n, rng), fcurve, 18) * (g ** 3) * 0.6
            y += w
        out[c] = y
    return out


@sound("amb_wind_low", "amb", loop=True, stereo=True)
def amb_wind_low(rng=None):
    rng = rng or rng_for("amb_wind_low")
    L = ns(34.0)
    xf = ns(3.0)
    n = L + xf
    gust = smooth_rand(n, rng, 0.12, 0.0, 1.0) ** 1.6
    out = wind_layer(n, rng, gust, 35, 700)
    # occasional loose tin / cable flutter during stronger moments
    return loop_xfade(out, L, xf)


@sound("amb_wind_gust", "amb", stereo=True, gain_db=-2)
def amb_wind_gust(rng=None):
    rng = rng or rng_for("amb_wind_gust")
    n = ns(6.0)
    t = tt(n)
    g = np.exp(-((t - 2.6) / 1.3) ** 2) * (1 + 0.25 * smooth_rand(n, rng, 2.5, -1, 1))
    g = np.clip(g, 0, None)
    out = wind_layer(n, rng, g, 50, 1400)
    # debris: dry grass / grit skittering during the peak
    for c in range(2):
        k = rng.random(n) < 0.002 * g ** 2
        grit = hp(k * rng.standard_normal(n), 2500) * 0.6
        out[c] += bp(grit, 2500, 9000)
    # a loose roof tile tapping twice at the peak
    for tk in (2.4, 2.9, 3.1):
        x = modal(click(ns(0.15), rng, 0.8), [1100, 2300, 3500], [0.05, 0.03, 0.02], [1, 0.4, 0.2])
        place(out, pan(x * 0.06, 0.6), tk)
    out = fade(out, 0.3, 1.0)
    return out


# ---------------------------------------------------------------- rain
def drop_bank(rng, kind):
    bank = []
    if kind in ("puddle", "mixed"):
        for _ in range(14):
            f0 = rng.uniform(900, 4200)
            n = ns(0.06)
            b = bubble(n, f0, rng.uniform(0.012, 0.04), rise=rng.uniform(0.05, 0.3))
            imp = hp(click(n, rng, 1.0) * rng.standard_normal(n) * 3, 3000)
            bank.append(0.6 * b + imp * 0.3)
    if kind in ("mud", "mixed"):
        for _ in range(8):
            n = ns(0.03)
            x = white(n, rng) * expdec(n, rng.uniform(0.006, 0.015))
            bank.append(bp(x, 400, rng.uniform(2500, 5000)) * 0.8)
    if kind == "tile":
        for _ in range(12):
            n = ns(0.12)
            f = rng.uniform(600, 1700)
            x = modal(click(n, rng, 0.9) + 0.2 * white(n, rng) * expdec(n, 0.002), [f, f * rng.uniform(1.6, 2.0), f * rng.uniform(2.5, 3.0), f * 3.6],
                      [0.025, 0.02, 0.015, 0.012], [1, 0.6, 0.4, 0.2])
            x += 0.3 * bp(white(n, rng) * expdec(n, 0.004), 1500, 6000)
            bank.append(x)
    if kind == "leaf":
        for _ in range(8):
            n = ns(0.04)
            x = white(n, rng) * expdec(n, 0.01)
            bank.append(bp(x, 1500, 7000))
    return bank


def rain_layer(L, rng, rate, kind, amp_alpha=2.2):
    bank = drop_bank(rng, kind)
    cnt = int(rate * L / SR)
    times = rng.uniform(0, L / SR, cnt)
    amps = (rng.pareto(amp_alpha, cnt) + 1) ** -1.0 * rng.choice([-1, 1], cnt)
    amps *= rng.uniform(0.2, 1.0, cnt)
    kidx = rng.integers(0, len(bank), cnt)
    return gran_circ(L, times, amps, bank, kidx)


def rain_bed(L, rng, lo, hi, slope=-1.5):
    return spec_noise(L, rng, slope, f_lo=lo, f_hi=hi)


@sound("amb_rain_light", "amb", loop=True, stereo=True)
def amb_rain_light(rng=None):
    rng = rng or rng_for("amb_rain_light")
    L = ns(30.0)
    out = np.zeros((2, L))
    sw = smooth_rand(L, rng, 0.05, 0.75, 1.0)
    for c in range(2):
        near = rain_layer(L, rng, 220, "mixed") * 0.5
        far = rain_layer(L, rng, 1600, "mud") * 0.06
        bed = rain_bed(L, rng, 300, 9000) * 0.045
        out[c] = (near + far + bed) * sw
    # eave/branch drips: bigger, sparse plops
    drips = np.zeros(L)
    t = 0.3
    while t < L / SR:
        x = bubble(ns(0.1), rng.uniform(600, 1300), 0.05, 0.2) + 0.3 * lp(white(ns(0.1), rng) * expdec(ns(0.1), 0.01), 3000)
        place(drips, x, t, rng.uniform(0.15, 0.3), wrap=True)
        t += rng.uniform(0.6, 2.5)
    out += pan(drips, -0.5)
    out = creverb(out, outdoor_ir(31, 0.7), wet=0.2)
    return out


@sound("amb_rain_heavy", "amb", loop=True, stereo=True)
def amb_rain_heavy(rng=None):
    rng = rng or rng_for("amb_rain_heavy")
    L = ns(30.0)
    out = np.zeros((2, L))
    sw = smooth_rand(L, rng, 0.08, 0.7, 1.0)
    for c in range(2):
        near = rain_layer(L, rng, 1400, "mixed") * 0.35
        far = rain_layer(L, rng, 9000, "mud") * 0.03
        bed = rain_bed(L, rng, 150, 11000, -1.0) * 0.12
        roar = lp(rain_bed(L, rng, 40, 600, -3), 500, circular=True) * 0.08
        out[c] = (near + far + bed) * sw + roar
    # runoff: streams gurgling (bubble streams in a narrow low band)
    for p in (-0.6, 0.5):
        cnt = int(160 * L / SR)
        bank = [bubble(ns(0.05), f, 0.02, 0.15) for f in rng.uniform(300, 1200, 12)]
        g = gran_circ(L, rng.uniform(0, L / SR, cnt), rng.uniform(0.1, 0.5, cnt) * rng.choice([-1, 1], cnt), bank, rng.integers(0, 12, cnt))
        out += pan(g * 0.25, p)
    out = creverb(out, outdoor_ir(37, 1.0), wet=0.25)
    return out


@sound("amb_rain_roof", "amb", loop=True, stereo=True)
def amb_rain_roof(rng=None):
    rng = rng or rng_for("amb_rain_roof")
    L = ns(30.0)
    out = np.zeros((2, L))
    sw = smooth_rand(L, rng, 0.06, 0.7, 1.0)
    for c in range(2):
        tiles = rain_layer(L, rng, 1800, "tile") * 0.09
        tiles = lp(tiles, 2600, 2, circular=True)  # heard through tiles + attic
        bed = lp(rain_bed(L, rng, 80, 4000, -2), 1800, 2, circular=True) * 0.09
        out[c] = (tiles + bed) * sw
    # water running in the tile channels
    for p in (-0.3, 0.4):
        cnt = int(70 * L / SR)
        bank = [bubble(ns(0.05), f, 0.02, 0.2) for f in rng.uniform(500, 1500, 10)]
        g = gran_circ(L, rng.uniform(0, L / SR, cnt), rng.uniform(0.05, 0.3, cnt), bank, rng.integers(0, 10, cnt))
        out += pan(lp(g, 2000, circular=True) * 0.2, p)
    # eave drips outside (muffled plops at a steady-ish rhythm)
    drips = np.zeros(L)
    per = 0.73
    K = round(L / SR / per)
    for k in range(K):
        x = bubble(ns(0.12), rng.uniform(450, 700), 0.06, 0.15)
        place(drips, x, k * L / SR / K + rng.normal(0, 0.05), rng.uniform(0.1, 0.25), wrap=True)
    out += pan(lp(drips, 1500, circular=True), 0.75)
    # a leak inside: clear plink into a puddle every few seconds (dry-ish, near)
    leak = np.zeros(L)
    t = 1.0
    while t < L / SR - 0.2:
        place(leak, bubble(ns(0.15), rng.uniform(1500, 1900), 0.07, 0.25), t, 0.18, wrap=True)
        t += rng.uniform(2.2, 4.0)
    out += pan(leak, -0.35)
    out = creverb(out, interior_ir(41, 0.7), wet=0.3)
    return out


# ---------------------------------------------------------------- water lap
def wave_event(rng, size=1.0):
    d = rng.uniform(2.0, 3.2)
    n = ns(d)
    t = tt(n)
    env = (t / 0.35) * np.exp(1 - t / 0.35)
    swash = bp(white(n, rng), 250, 2600) * env ** 1.3
    # backwash: bubbles & gurgle trailing
    back = np.zeros(n)
    nb = int(60 * size)
    for _ in range(nb):
        tb = 0.35 + rng.gamma(2, 0.35)
        if tb > d - 0.1:
            continue
        b = bubble(ns(0.06), rng.uniform(350, 1400), rng.uniform(0.01, 0.04), rng.uniform(0.05, 0.25))
        place(back, b, tb, rng.uniform(0.05, 0.35))
    slap = lp(white(n, rng) * expdec(n, 0.05), 400) * 1.4
    return (0.35 * swash + back * 0.6 + slap * 0.5) * size


@sound("amb_water_lap", "amb", loop=True, stereo=True)
def amb_water_lap(rng=None):
    rng = rng or rng_for("amb_water_lap")
    L = ns(32.0)
    out = np.zeros((2, L))
    Ls = L / SR
    for p, base in [(-0.55, 3.6), (0.15, 4.4), (0.7, 5.3)]:
        buf = np.zeros(L)
        K = round(Ls / base)
        for k in range(K):
            place(buf, wave_event(rng, rng.uniform(0.5, 1.0)), k * Ls / K + rng.normal(0, 0.4), 1, wrap=True)
        out += pan(buf, p)
    # constant fine ripple + low slosh
    for c in range(2):
        out[c] += bp(spec_noise(L, rng, -2), 300, 3000, circular=True) * 0.02
        out[c] += lp(brown(L, rng), 180, circular=True) * smooth_rand(L, rng, 0.3, 0.3, 1.0) * 0.06
    out = creverb(out, outdoor_ir(53, 0.9), wet=0.25)
    return out


# ---------------------------------------------------------------- interior drips
def drip_kernel(rng, surface):
    n = ns(0.25)
    if surface == "puddle":
        x = bubble(n, rng.uniform(1300, 3000), rng.uniform(0.03, 0.07), rng.uniform(0.1, 0.35))
        x += 0.25 * hp(white(n, rng) * expdec(n, 0.003), 2500)
    elif surface == "wood":
        x = modal(click(n, rng, 0.6), [420, 980, 1700], [0.03, 0.02, 0.015], [1, 0.5, 0.3]) * 0.7
    elif surface == "tin":
        f = rng.uniform(1200, 1500)
        x = modal(click(n, rng, 0.95), [f, f * 1.59, f * 2.14, f * 2.65, f * 3.9], [0.25, 0.18, 0.12, 0.1, 0.06], [1, 0.6, 0.5, 0.3, 0.2]) * 0.35
    else:  # silt / mud floor
        x = lp(white(n, rng) * expdec(n, 0.01), 1500) * 0.6
    return x


@sound("amb_drips", "amb", loop=True, stereo=True)
def amb_drips(rng=None):
    rng = rng or rng_for("amb_drips")
    L = ns(30.0)
    Ls = L / SR
    out = np.zeros((2, L))
    sources = [("puddle", 1.9, 0.05, -0.4), ("puddle", 3.3, 0.15, 0.6), ("wood", 5.1, 0.3, 0.1),
               ("tin", 7.4, 0.25, -0.75), ("silt", 4.2, 0.4, 0.85), ("puddle", 6.3, 0.35, -0.1)]
    for surf, per, jit, p in sources:
        buf = np.zeros(L)
        K = max(1, round(Ls / per))
        for k in range(K):
            if rng.random() < 0.15:
                continue
            place(buf, drip_kernel(rng, surf), k * Ls / K + rng.normal(0, per * jit * 0.3), rng.uniform(0.5, 1.0), wrap=True)
        out += pan(buf * 0.5, p)
    for c in range(2):
        out[c] += lp(brown(L, rng), 160, circular=True) * 0.01
    out = creverb(out, interior_ir(61, 1.1), wet=0.55)
    return out


@sound("amb_room", "amb", loop=True, stereo=True, gain_db=-4)
def amb_room(rng=None):
    rng = rng or rng_for("amb_room")
    L = ns(30.0)
    out = np.zeros((2, L))
    for c in range(2):
        low = lp(spec_noise(L, rng, -6, f_lo=18), 120, 2, circular=True)
        low *= smooth_rand(L, rng, 0.1, 0.6, 1.0)
        mid = spec_noise(L, rng, -4, f_lo=100, f_hi=1200) * 0.08
        air = spec_noise(L, rng, -1, f_lo=2000, f_hi=8000) * 0.006
        out[c] = low + mid + air
    # outside world leaking through walls: muffled insects + one far drip
    ins = np.zeros(L)
    for k in range(int(L / SR / 0.5)):
        syl = cricket_syllable(4600, 0.015, rng)
        for s in range(3):
            place(ins, syl, k * 0.5 + s * 0.037 + 0.1, 1, wrap=True)
    out += pan(lp(ins, 2500, circular=True) * 0.015, 0.4)
    out = creverb(out, interior_ir(67, 0.6), wet=0.3)
    return out


# ---------------------------------------------------------------- car
@sound("amb_car_interior", "amb", loop=True, stereo=True, gain_db=2)
def amb_car_interior(rng=None):
    rng = rng or rng_for("amb_car_interior")
    L = ns(20.0)
    Ls = L / SR
    t = tt(L)
    # rpm wander (periodic), 2nd-order firing of an inline-4
    rpm = 1950 + 140 * (smooth_rand(L, rng, 0.25) - 0.5) + 60 * np.sin(TAU * t / Ls * 3)
    fire = rpm / 60 * 2
    cyc = np.cumsum(fire) / SR
    C = round(cyc[-1])
    fire *= C / cyc[-1]
    cyc = np.cumsum(fire) / SR
    idx = np.searchsorted(cyc, np.arange(1, C + 1) - 1e-9)
    idx = idx[idx < L]
    imp = np.zeros(L)
    amps = 1 + 0.12 * rng.standard_normal(len(idx))
    amps[::4] *= 0.82  # one slightly weak cylinder -> half/quarter-order lilt
    imp[idx] = amps
    kn = ns(0.04)
    ker = modal(click(kn, rng, 0.3), [95, 190, 260, 420], [0.03, 0.02, 0.015, 0.01], [1, 0.6, 0.4, 0.2])
    ker += 0.3 * lp(white(kn, rng) * expdec(kn, 0.006), 900)
    eng = gran_circ(L, idx / SR, amps, [ker], np.zeros(len(idx), int))
    eng = lp(eng, 380, 2, circular=True)
    eng = eng / np.std(eng)
    boom = bq(eng, "peak", 48, 2.0, 8, circular=True)  # cabin boom
    out = np.zeros((2, L))
    # road / tyre rumble on dirt
    road = lp(spec_noise(L, rng, -5, f_lo=20), 700, 2, circular=True)
    road *= smooth_rand(L, rng, 1.5, 0.6, 1.0)
    # suspension bumps
    bumps = np.zeros(L)
    tb = 0.4
    while tb < Ls:
        n = ns(0.35)
        b = lp(white(n, rng) * expdec(n, 0.08) * np.minimum(1, tt(n) / 0.01), 120) + modal(click(n, rng, 0.0), [34, 63], [0.2, 0.12], [0.3, 0.15])
        b /= np.max(np.abs(b)) + 1e-9
        place(bumps, b, tb, rng.uniform(0.1, 0.35), wrap=True)
        tb += rng.exponential(1.1) + 0.3
    # gravel ticks hitting the wheel wells / floor pan
    cnt = int(Ls * 55)
    gt = rng.uniform(0, Ls, cnt)
    # clustered: thin out by a slow random gate
    gate = smooth_rand(L, rng, 0.6)
    keep = gate[(gt * SR).astype(int)] > 0.35
    gt = gt[keep]
    bank = []
    for _ in range(10):
        n = ns(0.03)
        f = rng.uniform(1800, 3800)
        bank.append(modal(click(n, rng, 1.0), [f, f * 1.7, f * 2.6], [0.012, 0.01, 0.008], [1, 0.5, 0.3]))
    ga = rng.uniform(0.1, 1.0, len(gt)) ** 2
    gr = gran_circ(L, gt, ga, bank, rng.integers(0, 10, len(gt)))
    # dashboard / glovebox rattle following bumps
    rat = np.zeros(L)
    for tb in rng.uniform(0, Ls, 26):
        for j in range(rng.integers(2, 5)):
            n = ns(0.02)
            x = modal(click(n, rng, 0.9), [rng.uniform(900, 1600), 2700], [0.01, 0.006], [1, 0.4])
            place(rat, x, tb + j * rng.uniform(0.015, 0.04), rng.uniform(0.1, 0.4), wrap=True)
    wind = bp(spec_noise(L, rng, -2), 500, 4000, circular=True) * 0.025
    mono = 0.8 * boom + 0.35 * road + 0.5 * bumps
    out[0] = mono + 0.5 * gr + 0.25 * rat + wind
    out[1] = mono + 0.45 * np.roll(gr, ns(0.0007)) + 0.3 * np.roll(rat, ns(0.0011)) + np.roll(wind, ns(0.3))
    # small cabin
    out = creverb(out, make_ir(0.15, 0.25, True, 71, damp=0.7, early=early_refs(rng, 8, 0.008)), wet=0.25)
    return out


# ---------------------------------------------------------------- thunder
def thunder(rng, dist, dur, crack=False):
    n = ns(dur)
    t = tt(n)
    out = np.zeros((2, n))
    for c in range(2):
        rum = np.zeros(n)
        nbumps = rng.integers(18, 40)
        onset = 0.15 if crack else 0.5
        for _ in range(nbumps):
            tc = onset + rng.gamma(1.6, dur / 8)
            w = rng.uniform(0.15, 0.9)
            a = rng.uniform(0.2, 1.0) * np.exp(-tc / (dur / 2.2))
            rum += a * np.exp(-((t - tc) / w) ** 2)
        rum += 0.05 * np.exp(-t / (dur / 3))
        src = brown(n, rng)
        fc = 120 + 500 * (1200 / max(dist, 1200)) ** 1.5
        y = lp(src, fc, 4) * rum
        y += lp(pink(n, rng), fc * 0.5, 2) * rum * 0.2
        if crack:
            ck = np.zeros(n)
            tk = 0.05
            while tk < 1.1:
                m = ns(rng.uniform(0.005, 0.03))
                place(ck, white(m, rng) * np.hanning(m), tk, rng.uniform(0.3, 1.0) * np.exp(-tk / 0.6))
                tk += rng.exponential(0.03)
            y += bp(ck, 150, 3500, 2) * 1.4
        out[c] = y
    ir = make_ir(3.5, 4.0, True, int(dist), damp=0.9, early=[(0.35, 0.3), (0.9, 0.2), (1.6, 0.12)], hi_cut=3000)
    out = reverb(out, ir, wet=0.5, dry=0.8)[:, :n]
    return fade(out, 0.01, 1.5)


@sound("thunder_1", "thunder", stereo=True, gain_db=-4)
def thunder_1(rng=None):
    return thunder(rng or rng_for("thunder_1"), 9000, 11.0)


@sound("thunder_2", "thunder", stereo=True, gain_db=-1)
def thunder_2(rng=None):
    return thunder(rng or rng_for("thunder_2"), 4000, 10.0)


@sound("thunder_3", "thunder", stereo=True, gain_db=1)
def thunder_3(rng=None):
    return thunder(rng or rng_for("thunder_3"), 1500, 10.0, crack=True)
