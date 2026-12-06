"""VAZANTE score: procedurally composed and rendered (D minor, Phrygian colour).

Every looping cue is rendered circularly: notes that ring past the loop end
wrap to the start, drones use frequencies that are exact multiples of 1/L,
and the reverb is a circular convolution - so the loop point is inaudible.
"""
import numpy as np

from dsp import *  # noqa: F401,F403
from instruments import (piano, viola_strum, viola_course, bowed, bowed_metal, drone, felt_drum,
                         breath_puff, lamp_hum, glass_tone, wow, mtof)


class Score:
    def __init__(self, secs, loop=True):
        self.n = ns(secs)
        self.loop = loop
        self.buf = np.zeros((2, self.n if loop else self.n + ns(12)))

    def add(self, x, t, p=0.0, g=1.0):
        st = x if x.ndim == 2 else pan(x, p)
        if self.loop and st.shape[-1] > self.n:  # very long notes: fold
            k = int(np.ceil(st.shape[-1] / self.n))
            st = np.pad(st, ((0, 0), (0, k * self.n - st.shape[-1]))).reshape(2, k, self.n).sum(1)
        place(self.buf, st, t, g, wrap=self.loop)

    def bed(self, x, g=1.0, p=0.0):
        st = x if x.ndim == 2 else pan(x, p)
        self.buf[:, :st.shape[-1]] += g * st[:, :self.buf.shape[-1]]

    def hall(self, t60=4.0, wet=0.4, seed=1, damp=0.55):
        rng = np.random.default_rng(seed)
        ir = make_ir(t60, stereo=True, seed=seed, damp=damp, early=early_refs(rng, 18, 0.07), predelay=0.025)
        if self.loop:
            self.buf = creverb(self.buf, ir, wet)
        else:
            self.buf = reverb(self.buf, ir, wet)[:, :self.buf.shape[-1]]
        return self

    def out(self):
        return self.buf


def stereo_drone(ms, L, rng, g=1.0, **kw):
    return np.stack([drone(ms, L, rng, **kw), drone(ms, L, rng, **kw)]) * g


def stereo_bowed_loop(m, L, rng, **kw):
    return np.stack([bowed(m, 0, rng, L=L, **kw), bowed(m, 0, rng, L=L, **kw)])


# --------------------------------------------------------------------- title
@sound("mus_title", "music", loop=True, stereo=True, folder="music", gain_db=0)
def mus_title(rng):
    S = Score(96.0)
    L = S.n
    S.bed(stereo_drone([38, 45], L, rng, 0.5, bright=0.25, partials=8))
    for t0, ch in [(0, (50, 57)), (24, (46, 53)), (48, (43, 50)), (72, (51, 58))]:
        for i, m in enumerate(ch):
            S.add(bowed(m, 25, rng, att=5, rel=5, bright=0.3, vib=0.002), t0 + 0.4 * i, -0.35 + 0.7 * i, 0.22)
    for t0 in (8, 40, 70):
        S.add(bowed_metal(float(mtof(74)), 9, rng, att=4, rel=5, t60=5), t0, rng.uniform(-0.6, 0.6), 0.25)
    mel = [(4, 69), (6.5, 65), (9, 63), (12, 62), (28, 74), (30, 72), (32.5, 69), (35, 70), (38, 69),
           (52, 65), (54, 67), (56, 69), (59, 75), (62, 74), (76, 57), (78.5, 62), (81, 65), (84, 64)]
    for t0, m in mel:
        S.add(piano(m, 2.6, rng.uniform(0.32, 0.5), rng, old=0.35), t0 + rng.normal(0, 0.03), 0.1, 0.5)
    for t0, m in [(3.8, 38), (27.8, 34), (51.8, 31), (75.8, 39)]:
        S.add(piano(m, 4.0, 0.3, rng, old=0.35), t0, -0.1, 0.45)
    for t0, ch in [(16, [50, 57, 62]), (44, [46, 53, 62]), (66, [43, 50, 58]), (90, [45, 52, 57])]:
        S.add(viola_strum(ch, rng, spread=0.09, t60=3.0, vel=0.3), t0, 0.35, 0.5)
    return S.hall(4.5, 0.45, 401).out()


# --------------------------------------------------------------------- explore
@sound("mus_explore", "music_bed", loop=True, stereo=True, folder="music", gain_db=0)
def mus_explore(rng):
    S = Score(120.0)
    L = S.n
    S.bed(stereo_drone([26, 38, 45], L, rng, 0.8, bright=0.12, partials=8, swell_rate=0.02))
    S.bed(stereo_bowed_loop(38, L, rng, bright=0.15, voices=2) * 0.25)
    for t0, f in [(30, 62), (85, 63)]:
        S.add(bowed_metal(float(mtof(f)), 14, rng, att=6, rel=8, t60=6), t0, rng.uniform(-0.7, 0.7), 0.18)
    for t0, m in [(12, 38), (47, 39), (75, 38), (101, 33)]:
        S.add(piano(m, 5.0, 0.25, rng, old=0.6, bright=0.2), t0, rng.uniform(-0.3, 0.3), 0.5)
    return S.hall(5.0, 0.5, 403).out()


# --------------------------------------------------------------------- tension
@sound("mus_tension", "music", loop=True, stereo=True, folder="music", gain_db=-2)
def mus_tension(rng):
    S = Score(96.0)
    L = S.n
    S.bed(stereo_drone([26, 38], L, rng, 0.8, bright=0.15, partials=8, swell_rate=0.03))
    # pulsing low string (100 pulses per loop = 62.5 bpm)
    t = tt(L)
    pr = 100 / 96.0
    pulse = 0.35 + 0.65 * (0.5 + 0.5 * np.cos(TAU * pr * t)) ** 4
    st = stereo_bowed_loop(38, L, rng, bright=0.35, voices=2) * pulse * 0.45
    S.bed(st)
    for k in range(100):
        tb = k / pr
        S.add(felt_drum(49, rng, 0.35, 1.2), tb, 0.0, 0.28)
        S.add(felt_drum(56, rng, 0.2, 0.9), tb + 0.28, 0.0, 0.18)
    for t0, ch, g in [(14, (63, 62), 0.16), (40, (51, 50), 0.22), (62, (75, 74), 0.1), (80, (58, 57), 0.18)]:
        for i, m in enumerate(ch):
            S.add(bowed(m, 10, rng, att=4, rel=4, bright=0.35, vib=0.0015), t0 + 0.7 * i, -0.5 + i, g)
    for t0, f in [(6, 74), (30, 75), (52, 62), (74, 81)]:
        S.add(bowed_metal(float(mtof(f)), 8, rng, att=3, rel=4, t60=5), t0, rng.uniform(-0.7, 0.7), 0.22)
    for t0, ms in [(33, (33, 34)), (70, (38, 39))]:
        for m in ms:
            S.add(piano(m, 4, 0.45, rng, old=0.8), t0, 0.0, 0.3)
    return S.hall(4.0, 0.4, 405).out()


# --------------------------------------------------------------------- chase
@sound("mus_chase", "music", loop=True, stereo=True, folder="music", gain_db=0)
def mus_chase(rng):
    bpm = 104.0
    beat = 60 / bpm
    bars = 32
    S = Score(bars * 4 * beat)
    L = S.n
    S.bed(stereo_drone([26], L, rng, 0.5, bright=0.2, partials=6))
    pats = [[38, 38, 50, 38, 39, 38, 50, 41], [38, 38, 50, 38, 39, 41, 39, 38]]
    cache = {}

    def spic(m, acc):
        key = (m, acc, rng.integers(0, 3))
        if key not in cache:
            cache[key] = bowed(m, 0.16, rng, att=0.012, rel=0.12, bright=0.65 + 0.2 * acc, vib=0.0, voices=2, noise=0.12)
        return cache[key]

    for b in range(bars):
        pat = pats[(b // 2) % 2]
        for e, m in enumerate(pat):
            tb = b * 4 * beat + e * beat / 2
            acc = 1 if e in (0, 4) else 0
            S.add(spic(m, acc), tb, -0.15, 0.5 if acc else 0.33)
            if b >= 24:
                S.add(spic(m + 12, acc), tb + 0.01, 0.25, 0.22)
            if e % 2 == 1:
                S.add(breath_puff(rng, 0.13, 1.0), tb, 0.5 if (e // 2) % 2 else -0.5, 0.05)
        if b >= 8:
            for bt in (0, 2):
                S.add(felt_drum(50, rng, 1.0, 1.0), b * 4 * beat + bt * beat, 0.0, 0.45)
            if b % 4 == 3:
                S.add(felt_drum(62, rng, 0.6, 0.8), b * 4 * beat + 3.5 * beat, 0.1, 0.3)
    bar = 4 * beat
    for b0, ch, g in [(16, (50, 51), 0.22), (24, (57, 58, 62), 0.2)]:
        for i, m in enumerate(ch):
            S.add(bowed(m, 8 * bar - 0.5, rng, att=6 * bar, rel=0.6, bright=0.45), b0 * bar + 0.2 * i, -0.4 + 0.4 * i, g)
    for b0 in (0, 8, 16, 24):
        S.add(bowed_metal(float(mtof(rng.choice([74, 75, 81]))), 3 * bar, rng, att=2, rel=3, t60=4), b0 * bar, rng.uniform(-0.7, 0.7), 0.18)
    return S.hall(2.2, 0.28, 407).out()


REG["mus_chase"]["rotate"] = False  # keep bar 1 at the file start (bar-aligned loop)


# --------------------------------------------------------------------- memory 1994
@sound("mus_memory", "music", loop=True, stereo=True, folder="music", gain_db=-2)
def mus_memory(rng):
    bpm = 63.0
    beat = 60 / bpm
    S = Score(28 * 3 * beat)
    L = S.n
    phrase = [(0, 69, 2), (2, 67, 1), (3, 65, 2), (5, 64, 1), (6, 62, 3), (9, 64, 1), (10, 65, 1), (11, 67, 1),
              (12, 69, 2), (14, 70, 1), (15, 69, 3), (18, 65, 2), (20, 64, 1), (21, 62, 3)]
    chords = [(38, 45, 53), (37, 45, 52), (38, 45, 53), (43, 50, 58), (41, 48, 57), (38, 45, 53), (34, 46, 53), (33, 45, 52)]
    for ph, b0 in enumerate((0, 9, 18)):
        for bt, m, d in phrase:
            mm = m + (12 if ph == 1 and bt >= 12 else 0)
            S.add(piano(mm, d * beat * 0.95, rng.uniform(0.3, 0.42), rng, old=0.5, bright=0.35), (b0 * 3 + bt) * beat + rng.normal(0, 0.02), 0.05, 0.5)
        for k, ch in enumerate(chords):
            for j, m in enumerate(ch):
                S.add(piano(m, beat * 0.9, 0.2, rng, old=0.5, bright=0.25), ((b0 + k) * 3 + j) * beat, -0.2, 0.3)
    for t0, m in [(4 * 3 * beat, 86), (13 * 3 * beat, 93), (22 * 3 * beat, 86), (26 * 3 * beat, 81)]:
        S.add(glass_tone(m, 5, rng), t0, rng.uniform(-0.6, 0.6), 0.25)
    S.hall(1.4, 0.3, 409, damp=0.7)
    x = S.out()
    x = lp(x, 2300, 2, circular=True)  # muffled, warm
    x = wow(x, 1.8, round(0.45 * L / SR) / (L / SR), 0.18, 6.5, circular=True)
    hum = lamp_hum(L, rng)
    hiss = np.stack([spec_noise(L, rng, 0.5, f_lo=800, f_hi=9000) * 0.006 for _ in range(2)])
    return x + hum + hiss


# --------------------------------------------------------------------- climax
@sound("mus_climax", "music", loop=False, stereo=True, folder="music", gain_db=1)
def mus_climax(rng):
    T = 90.0
    S = Score(T, loop=False)
    n = S.buf.shape[-1]
    t = tt(n)
    cres = np.clip(t / 80, 0, 1) ** 1.5
    cut = np.where(t < 80.5, 1.0, np.exp(-(t - 80.5) / 0.25))
    dr = np.stack([drone([26, 38], n, rng, bright=0.2, partials=8) for _ in range(2)])
    S.bed(dr * (0.3 + 0.7 * cres) * cut * 0.9)
    # heartbeat pulse accelerating 58 -> 104 bpm
    tb = 2.0
    while tb < 80:
        bpm = 58 + 46 * (tb / 80) ** 1.3
        v = 0.35 + 0.65 * (tb / 80)
        S.add(felt_drum(48, rng, v, 1.2), tb, 0.0, 0.5)
        S.add(felt_drum(55, rng, v * 0.6, 0.9), tb + 0.27 * 60 / bpm, 0.0, 0.3)
        tb += 60 / bpm
    for t0, m, d in [(18, 38, 62), (28, 45, 52), (38, 51, 42), (48, 50, 32), (48.5, 57, 32)]:
        S.add(bowed(m, d, rng, att=10, rel=0.3, bright=0.35 + 0.3 * (t0 / 80)), t0, rng.uniform(-0.5, 0.5), 0.25)
    for i, m in enumerate([62, 63, 65, 67, 69, 70]):
        S.add(bowed(m, 80.4 - (60 + 3 * i), rng, att=2.5, rel=0.3, bright=0.6, vib=0.004), 60 + 3 * i, -0.4 + 0.16 * i, 0.12 + 0.02 * i)
    for k, t0 in enumerate((35, 48, 60, 70)):
        S.add(bowed_metal(float(mtof([74, 75, 81, 87][k])), 80.4 - t0, rng, att=6, rel=0.3, t60=4), t0, [-0.6, 0.6, -0.3, 0.3][k], 0.2 + 0.05 * k)
    for t0, v in [(45, 0.5), (55, 0.6), (65, 0.75), (72, 0.85), (76, 0.9), (79, 1.0)]:
        for m in (26, 38, 39):
            S.add(piano(m, 1.5, v, rng, old=0.9)[:ns(80.6 - t0)], t0, 0.0, 0.3)
    S.buf *= np.where(t < 80.5, 1.0, np.exp(-(t - 80.5) / 0.2))
    # resolution: D major, quiet, open
    for i, m in enumerate((38, 50, 57, 62, 66)):
        S.add(bowed(m, 6.5, rng, att=2.5, rel=3.5, bright=0.25, vib=0.003), 81.0 + 0.3 * i, -0.4 + 0.2 * i, 0.16)
    S.add(piano(74, 4, 0.3, rng, old=0.3), 83.0, 0.2, 0.4)
    S.hall(4.0, 0.4, 411)
    x = S.out()[:, :ns(T + 4)]
    return fade(x, 0.01, 3.0)


# --------------------------------------------------------------------- aurora
@sound("mus_aurora", "music", loop=True, stereo=True, folder="music", gain_db=-1)
def mus_aurora(rng):
    S = Score(64.0)
    prog = [(50, 57, 62, 65), (46, 53, 62, 65), (41, 53, 57, 60), (48, 55, 60, 64)]
    for c in range(8):
        ch = prog[c % 4]
        t0 = c * 8.0
        S.add(viola_strum(list(ch), rng, spread=0.07, t60=3.5, vel=0.4), t0 + 0.05, 0.3, 0.5)
        S.add(viola_course(ch[2] + 12 * (c % 2 == 1), rng, t60=3.0), t0 + 4.0, 0.45, 0.25)
        for i, m in enumerate(ch[:3]):
            S.add(bowed(m, 7.5, rng, att=3, rel=3, bright=0.25, vib=0.0025, voices=2), t0 + 0.2 * i, -0.5 + 0.3 * i, 0.12)
    for t0, m in [(6, 74), (14, 72), (22, 69), (34, 69), (37, 65), (40, 67), (44, 69), (50, 72), (56, 69)]:
        S.add(piano(m, 3.0, 0.38, rng, old=0.2, bright=0.4), t0, -0.05, 0.55)
    return S.hall(4.0, 0.42, 413).out()


# --------------------------------------------------------------------- epilogue
@sound("mus_epilogue", "music_bed", loop=True, stereo=True, folder="music", gain_db=-2)
def mus_epilogue(rng):
    S = Score(40.0)
    L = S.n
    S.bed(stereo_bowed_loop(50, L, rng, bright=0.12, voices=2) * 0.15)
    S.bed(stereo_drone([38], L, rng, 0.35, bright=0.1, partials=6))
    for t0, m in [(2, 62), (7, 57), (13, 65), (20, 64), (26, 62), (33, 57)]:
        S.add(piano(m, 3.5, 0.25, rng, old=0.3, bright=0.3), t0, 0.0, 0.6)
    S.add(glass_tone(86, 6, rng), 16, -0.3, 0.12)
    return S.hall(5.0, 0.5, 415).out()
