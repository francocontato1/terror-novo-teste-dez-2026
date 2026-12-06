#!/usr/bin/env python3
"""Debug helper: render spectrogram + waveform PNG of master WAVs.
usage: python3 tools/audio/spec.py out.png id [id ...]"""
import os, sys
import numpy as np, soundfile as sf
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from scipy import signal as sps
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
W = os.path.join(ROOT, "build", "tmp", "audio")
out, ids = sys.argv[1], sys.argv[2:]
fig, axs = plt.subplots(len(ids), 2, figsize=(16, 2.6 * len(ids)), squeeze=False, gridspec_kw=dict(width_ratios=[3, 1]))
for ax, sid in zip(axs, ids):
    rng_ = None
    if "@" in sid:
        sid, r = sid.split("@"); rng_ = [float(v) for v in r.split("-")]
    p = next(os.path.join(W, d, sid + ".wav") for d in ("sfx", "music") if os.path.exists(os.path.join(W, d, sid + ".wav")))
    x, sr = sf.read(p)
    m = x.mean(1) if x.ndim == 2 else x
    nper = 2048
    if rng_:
        m = m[int(rng_[0]*sr):int(rng_[1]*sr)]; nper = 512
    f, t, S = sps.spectrogram(m, sr, nperseg=nper, noverlap=nper*3//4)
    ax[0].pcolormesh(t, f, 10 * np.log10(S + 1e-14), vmin=-130, vmax=-40, shading="auto", cmap="magma")
    ax[0].set_yscale("symlog", linthresh=500); ax[0].set_ylim(30, 20000); ax[0].set_title(sid, fontsize=9, loc="left")
    tt = np.arange(len(m)) / sr
    ax[1].plot(tt, m, lw=0.3); ax[1].set_ylim(-1, 1)
plt.tight_layout(); plt.savefig(out, dpi=60)
