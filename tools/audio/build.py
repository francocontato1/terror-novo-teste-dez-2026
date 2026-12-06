#!/usr/bin/env python3
"""Render, normalise, encode and catalogue every VAZANTE sound.

usage:  python3 tools/audio/build.py [id-or-prefix ...] [--jobs N] [--no-encode]

Writes   public/audio/{sfx,music}/<id>.webm (Opus) and <id>.m4a (AAC-LC)
         public/audio/manifest.json
         build/tmp/audio/<id>.wav  (float masters, gitignored)
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from multiprocessing import Pool

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "public", "audio")
WAV = os.path.join(ROOT, "build", "tmp", "audio")

import dsp  # noqa: E402
from dsp import SR, loudness, limit, fade, hp  # noqa: E402

import gen_amb, gen_player, gen_items, gen_house, gen_creature, gen_life, gen_sting, gen_music  # noqa: E402,F401

# loudness targets (LUFS, gated integrated) per kind
TARGET = {
    "sfx": -20.0,
    "sfx_quiet": -24.0,
    "amb": -28.0,
    "thunder": -22.0,
    "sting": -21.0,
    "music": -23.0,
    "music_bed": -27.0,
}
CEIL_DB = -1.5  # leaves headroom so lossy decoders stay under -1 dBFS


def process(sid):
    e = dsp.REG[sid]
    t0 = time.time()
    rng = dsp.rng_for(sid)
    x = np.asarray(e["fn"](rng), dtype=np.float64)
    if e["stereo"] and x.ndim == 1:
        x = np.stack([x, x])
    if not e["stereo"] and x.ndim == 2:
        x = x.mean(axis=0)
    loop = e["loop"]
    # DC / subsonic cleanup
    x = hp(x, 18, 2, circular=loop)
    if not loop:
        x = fade(x, 0.002, 0.03)
        # trim trailing near-silence (keep 50 ms)
        env = np.max(np.abs(x), axis=0) if x.ndim == 2 else np.abs(x)
        thr = np.max(env) * 10 ** (-70 / 20)
        nz = np.nonzero(env > thr)[0]
        if len(nz):
            end = min(x.shape[-1], nz[-1] + int(0.05 * SR))
            x = fade(x[..., :end], 0, 0.02)
    if loop and e.get("rotate", True):
        # put the loop seam at the quietest 40 ms so codec edge effects at the
        # file boundary land where there is (almost) nothing to disturb
        m = x if x.ndim == 1 else x.mean(axis=0)
        w = int(0.04 * SR)
        e2 = np.convolve(np.concatenate([m, m[:w]]) ** 2, np.ones(w), "valid")[:len(m)]
        k = int(np.argmin(e2)) + w // 2
        x = np.roll(x, -k, axis=-1)
    target = e["lufs"] if e["lufs"] is not None else TARGET[e["kind"]]
    L = loudness(x)
    x = x * 10 ** ((target - L) / 20)
    if loop:
        # circular limiting: process three periods, keep the middle one
        n = x.shape[-1]
        if np.max(np.abs(x)) > 10 ** (CEIL_DB / 20):
            x3 = np.concatenate([x, x, x], axis=-1)
            x = limit(x3, CEIL_DB)[..., n:2 * n]
    else:
        x = limit(x, CEIL_DB)
    Lf = loudness(x)
    peak = 20 * np.log10(np.max(np.abs(x)) + 1e-12)
    folder = e["folder"]
    os.makedirs(os.path.join(WAV, folder), exist_ok=True)
    wpath = os.path.join(WAV, folder, sid + ".wav")
    sf.write(wpath, x.T if x.ndim == 2 else x, SR, subtype="FLOAT")
    return dict(id=sid, folder=folder, dur=round(x.shape[-1] / SR, 3), loop=loop,
                gain_db=e["gain_db"], lufs=round(Lf, 1), peak=round(peak, 2),
                stereo=x.ndim == 2, secs=round(time.time() - t0, 1), wav=wpath)


def _decoded_peak(path):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-"], capture_output=True, check=True)
    x = np.frombuffer(r.stdout, np.float32)
    return 20 * np.log10(np.max(np.abs(x)) + 1e-12)


def encode(info):
    folder = info["folder"]
    sid = info["id"]
    os.makedirs(os.path.join(OUT, folder), exist_ok=True)
    stereo = info["stereo"]
    ob, ab = ("96k", "128k") if stereo else ("64k", "80k")
    base = os.path.join(OUT, folder, sid)
    src = info["wav"]
    for attempt in range(4):
        common = ["ffmpeg", "-y", "-v", "error", "-i", src, "-map_metadata", "-1"]
        subprocess.run(common + ["-c:a", "libopus", "-b:a", ob, "-vbr", "on", "-application", "audio",
                                 "-frame_duration", "20", base + ".webm"], check=True)
        subprocess.run(common + ["-c:a", "aac", "-b:a", ab, "-movflags", "+faststart", base + ".m4a"], check=True)
        pk = max(_decoded_peak(base + ".webm"), _decoded_peak(base + ".m4a"))
        if pk <= -1.05:
            break
        # lossy overshoot: scale the master down and re-encode both formats
        x, sr = sf.read(info["wav"])
        x *= 10 ** ((-1.25 - pk) / 20)
        sf.write(info["wav"], x, sr, subtype="FLOAT")
        info["lufs"] = round(info["lufs"] + (-1.25 - pk), 1)
        info["peak"] = round(20 * np.log10(np.max(np.abs(x))), 2)
    info["bytes"] = os.path.getsize(base + ".webm") + os.path.getsize(base + ".m4a")
    return info


def work(sid):
    info = process(sid)
    if not ARGS.no_encode:
        info = encode(info)
    print(f"  {sid:26s} {info['dur']:7.2f}s  {info['lufs']:6.1f} LUFS  pk {info['peak']:6.2f}  ({info['secs']}s)", flush=True)
    return info


def main():
    global ARGS
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="*")
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 2)
    ap.add_argument("--no-encode", action="store_true")
    ARGS = ap.parse_args()
    ids = sorted(dsp.REG)
    if ARGS.ids:
        ids = [i for i in ids if any(i == p or i.startswith(p) for p in ARGS.ids)]
    # heavy (music) first for better load balance
    ids.sort(key=lambda s: (dsp.REG[s]["folder"] != "music", s))
    print(f"rendering {len(ids)} sounds with {ARGS.jobs} jobs")
    with Pool(ARGS.jobs, initializer=_init, initargs=(ARGS,)) as pool:
        infos = pool.map(work, ids, chunksize=1)
    mpath = os.path.join(OUT, "manifest.json")
    manifest = {}
    if os.path.exists(mpath):
        manifest = json.load(open(mpath))
    for i in infos:
        manifest[i["id"]] = {"file": f"{i['folder']}/{i['id']}", "dur": round(float(i["dur"]), 3), "loop": bool(i["loop"]),
                             "gain_db": round(float(i["gain_db"]), 2), "lufs": round(float(i["lufs"]), 1)}
    manifest = {k: manifest[k] for k in sorted(manifest) if k in dsp.REG}
    os.makedirs(OUT, exist_ok=True)
    with open(mpath + ".tmp", "w") as f:  # escrita atômica: nunca deixa um manifest pela metade
        json.dump(manifest, f, indent=1, ensure_ascii=False)
        f.write("\n")
    os.replace(mpath + ".tmp", mpath)
    print(f"manifest: {len(manifest)} entries")
    write_credits(manifest)


def write_credits(manifest):
    path = os.path.join(ROOT, "docs", "credits", "audio.md")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    lines = ["# Áudio — créditos e licenças", "",
             "Todos os sons, ambiências, stingers e músicas de `public/audio/` são **síntese procedural feita neste repositório**",
             "(`tools/audio/`, Python + NumPy/SciPy, sem amostras gravadas, sem vozes de pessoas reais).",
             "Nenhum asset de terceiros foi usado; portanto não há atribuição externa a fazer.", "",
             "| id | arquivo | fonte | autor | licença |", "|---|---|---|---|---|"]
    for k, v in manifest.items():
        lines.append(f"| `{k}` | `{v['file']}` | procedural (this repo) | VAZANTE (tools/audio) | mesma licença do repositório |")
    lines += ["", "Regenerar: `python3 tools/audio/build.py` (ver `tools/audio/README.md`).", ""]
    with open(path, "w") as f:
        f.write("\n".join(lines))


def _init(a):
    global ARGS
    ARGS = a


if __name__ == "__main__":
    main()
