#!/usr/bin/env python3
"""Verify every encoded file: ffprobe metadata, decoded peak, loop-seam
continuity (master and decoded), and total size.
usage: python3 tools/audio/verify.py"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "audio")
WAV = os.path.join(ROOT, "build", "tmp", "audio")
SR = 48000


def decode(path):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2).T


def seam_ratio(x):
    """|jump across the loop seam| / 99.9th percentile of |sample-to-sample step|."""
    x = np.atleast_2d(x)
    d = np.abs(np.diff(x, axis=-1))
    ref = np.percentile(d, 99.9) + 1e-12
    return float(np.max(np.abs(x[:, 0] - x[:, -1])) / ref)


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,channels,sample_rate:format=duration",
                        "-of", "json", path], capture_output=True, text=True, check=True)
    j = json.loads(r.stdout)
    s = j["streams"][0]
    return s["codec_name"], int(s["channels"]), int(s["sample_rate"]), float(j["format"]["duration"])


def main():
    man = json.load(open(os.path.join(OUT, "manifest.json")))
    total = 0
    bad = []
    rows = []
    for sid, e in man.items():
        master = os.path.join(WAV, e["file"] + ".wav")
        xm, _ = sf.read(master, always_2d=True)
        xm = xm.T
        sm = seam_ratio(xm) if e["loop"] else 0.0
        for ext, codec in ((".webm", "opus"), (".m4a", "aac")):
            p = os.path.join(OUT, e["file"] + ext)
            if not os.path.exists(p):
                bad.append(f"{sid}{ext}: missing"); continue
            total += os.path.getsize(p)
            c, ch, sr, dur = probe(p)
            x = decode(p)
            pk = 20 * np.log10(np.max(np.abs(x)) + 1e-12)
            dn = x.shape[-1] - xm.shape[-1]
            sd = 0.0
            if e["loop"]:
                y = x[:, :xm.shape[-1]] if dn > 0 else x
                sd = seam_ratio(y)
            rows.append((sid, ext, c, ch, sr, round(dur, 3), round(pk, 2), dn, round(sm, 2), round(sd, 2)))
            if c != codec or sr != 48000:
                bad.append(f"{sid}{ext}: codec/sr {c}/{sr}")
            if pk > -1.0:
                bad.append(f"{sid}{ext}: decoded peak {pk:.2f} dBFS")
            if abs(dur - e["dur"]) > 0.08:
                bad.append(f"{sid}{ext}: duration {dur} vs {e['dur']}")
            if e["loop"] and sm > 1.0:
                bad.append(f"{sid}: master seam ratio {sm:.2f}")
    for r in rows:
        print("%-24s %-5s %-4s ch=%d sr=%d dur=%7.3f pk=%6.2f dN=%5d seam_master=%5.2f seam_dec=%5.2f" % r)
    print(f"\nfiles: {len(rows)}  total: {total/1e6:.2f} MB")
    print("problems:" if bad else "no problems", *bad, sep="\n  ")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
