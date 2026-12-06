"""Stingers: sparse, low, dissonant and musical (D minor / Phrygian colour)."""
import numpy as np

from dsp import *  # noqa: F401,F403
from instruments import piano, bowed, bowed_metal, felt_drum, viola_course, breath_puff, wow, mtof


def hall(seed, t60=3.0):
    rng = np.random.default_rng(seed)
    return make_ir(t60, stereo=True, seed=seed, damp=0.6, early=early_refs(rng, 16, 0.06), predelay=0.02)


def mix_st(n, parts):
    out = np.zeros((2, n))
    for x, p, t0, g in parts:
        place(out, pan(x, p), t0, g)
    return out


@sound("sting_1", "sting", stereo=True, gain_db=-2)
def sting_1(rng):
    n = ns(5.0)
    low = msum([bowed(38, 2.2, rng, att=0.25, rel=1.5, bright=0.6), bowed(39, 2.2, rng, att=0.3, rel=1.5, bright=0.6) * 0.8])
    met = bowed_metal(float(mtof(74)), 2.0, rng, att=0.6, rel=2.0)
    met2 = bowed_metal(float(mtof(75)) * 1.01, 2.0, rng, att=0.9, rel=2.0)
    drum = felt_drum(46, rng, 0.8, 2.0)
    out = mix_st(n, [(low, 0.0, 0.0, 0.5), (met, -0.5, 0.05, 0.35), (met2, 0.5, 0.15, 0.3), (drum, 0.0, 0.0, 0.5)])
    out = reverb(out, hall(301, 3.0), 0.35)[:, :n]
    return fade(out, 0.002, 1.2)


@sound("sting_2", "sting", stereo=True, gain_db=-2)
def sting_2(rng):
    n = ns(4.0)
    # reversed tail sucks in, then an old, detuned piano cluster
    pre = msum(piano(m, 1.0, 0.7, rng, old=1.0) for m in (62, 63, 69))[:ns(1.2)]
    pre = pre[::-1] * np.linspace(0, 1, len(pre)) ** 2
    hit = msum(piano(m, 2.5, v, rng, old=1.0) for m, v in [(38, 0.9), (39, 0.8), (45, 0.7), (81, 0.4), (87, 0.35)])
    out = mix_st(n, [(pre, 0.2, 0.0, 0.35), (hit[:ns(4)], 0.0, 1.2, 0.6)])
    out = reverb(out, hall(303, 2.5), 0.35)[:, :n]
    return fade(out, 0.3, 0.8)


@sound("sting_3", "sting", stereo=True, gain_db=-3)
def sting_3(rng):
    n = ns(5.5)
    t = tt(n)
    # thin high harmonics sliding a quarter-tone down, low pluck under it
    hi = bowed(87, 4.0, rng, att=1.0, rel=1.2, vib=0.001, bright=0.2, voices=2) * 0.6
    hi2 = bowed(88, 4.0, rng, att=1.4, rel=1.2, vib=0.001, bright=0.2, voices=2) * 0.4
    m = len(hi)
    bend = 2 ** (-0.5 / 12 * np.clip((tt(m) - 1.5) / 2.5, 0, 1))
    pos = np.cumsum(bend)
    hi = np.interp(pos, np.arange(m), msum([hi, hi2])[:m], right=0)
    pl = viola_course(38, rng, octave_pair=True, t60=3.5)
    pl2 = viola_course(39, rng, octave_pair=True, t60=3.0) * 0.6
    out = mix_st(n, [(hi, -0.3, 0.0, 0.35), (pl, 0.15, 0.6, 0.6), (pl2, -0.1, 0.63, 0.6), (breath_puff(rng, 0.35, 0.5), 0.6, 0.55, 0.08)])
    out = reverb(out, hall(305, 3.5), 0.4)[:, :n]
    return fade(out, 0.05, 1.0)


@sound("sting_memory", "sting", stereo=True, gain_db=-4)
def sting_memory(rng):
    n = ns(4.5)
    chord = msum(piano(m, 2.0, 0.6, rng, old=0.5) for m in (50, 53, 57, 63, 74))
    chord = reverb(chord, hall(307, 3.0)[0], 0.6)
    seg = chord[:ns(3.4)][::-1]  # reverse swell
    seg *= np.linspace(0, 1, len(seg)) ** 1.5
    seg[-ns(0.02):] *= np.linspace(1, 0, ns(0.02))
    out = np.zeros((2, n))
    place(out, pan(seg, -0.15), 0.0, 1.0)
    place(out, pan(np.roll(seg, ns(0.012)), 0.15), 0.0, 0.8)
    # after the cut, one soft muffled note remains
    place(out, pan(piano(62, 1.0, 0.3, rng, old=0.5)[:ns(1.1)], 0.0), 3.4, 0.25)
    out = lp(out, 1800, 2)
    out = wow(out, 2.0, 0.7, 0.2, 6.0, circular=False)
    out += np.stack([lp(spec_noise(n, rng, 0, f_lo=500), 4000) * 0.004 for _ in range(2)])
    return fade(out, 0.05, 0.6)
