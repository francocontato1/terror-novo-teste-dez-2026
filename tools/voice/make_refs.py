"""Build SYNTHETIC reference voices for Chatterbox voice cloning.

No real person's voice is used anywhere: every reference starts as Kokoro-82M
(Apache-2.0) speech from its stock pt-br voices (pf_dora, pm_alex, pm_santa) and
is then reshaped with WORLD (pyworld) analysis/resynthesis: pitch shift, formant
(spectral envelope) warp, tempo, tremor and breathiness. The result is a set of
distinct, non-existent voices, one per character.

usage: python make_refs.py <kokoro_dir> <out_dir>
  kokoro_dir must contain onnx/model.onnx and voices/<name>.bin
  (huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX)
"""
import sys, os, json
import numpy as np
import soundfile as sf
import onnxruntime as ort
import phonemizer
import pyworld as pw
from scipy.signal import resample_poly
from kokoro_onnx.config import VOCAB
from kokoro_onnx.tokenizer import Tokenizer

KSR = 24000

# Reference texts: original, written for this project (not lines from the game,
# so the clone is not biased to particular words).
REFS = {
    "MARTA": dict(voice="pf_dora", speed=0.92, text=(
        "Eu trabalho de noite, no hospital. A gente aprende a falar baixo e devagar. "
        "Ninguém precisa ouvir pressa na minha voz. Eu anoto tudo, confiro duas vezes, e depois vou pra casa."),
        semitones=-2.6, formant=0.94, tempo=0.97, tremor=0.0, breath=0.05),
    "LUCIA": dict(voice="pf_dora", speed=1.08, text=(
        "Olha, eu achei uma coisa incrível hoje, sério. Uma fita velha, de mil novecentos e noventa e quatro, "
        "com gente falando da cidade. Depois eu te mostro, tá? Você vai rir de mim, eu sei."),
        semitones=+2.0, formant=1.05, tempo=1.06, tremor=0.0, breath=0.0),
    "ZILA": dict(voice="pf_dora", speed=0.86, text=(
        "Eu moro aqui desde menina. Conheço cada pedra dessa rua e cada pessoa que passou por ela. "
        "Ninguém vem me dizer o que fazer na minha casa. O rio sobe, o rio desce, e eu continuo aqui."),
        semitones=-4.2, formant=0.90, tempo=0.95, tremor=0.35, breath=0.10),
    "SUSSURRO": None,  # whisper is derived from ZILA's clone, then devoiced offline
    "MIRO": dict(voice="pm_santa", speed=0.80, text=(
        "Eu cuido dessa barragem faz muitos anos. De noite a gente escuta tudo, sabe. "
        "O vento, a água batendo, os bichos no mato. A gente vai ficando quieto. Vai aprendendo a esperar."),
        semitones=-1.5, formant=0.95, tempo=0.92, tremor=0.15, breath=0.18),
    "ADEMAR": dict(voice="pm_alex", speed=0.82, text=(
        "Hoje eu acordei cansado de novo. A enfermeira trouxe o café e eu nem tomei. "
        "Fico olhando a janela, pensando nas coisas que a gente fez. Tem coisa que não sai da cabeça."),
        semitones=+0.5, formant=0.97, tempo=0.90, tremor=0.25, breath=0.35),
    "REPORTER": dict(voice="pm_alex", speed=1.06, text=(
        "Boa tarde, ouvintes da nossa rádio. Estamos aqui na beira do rio, onde a água já cobriu metade da cidade. "
        "Os moradores estão saindo, mas alguns ainda resistem. Vamos conversar com eles agora."),
        semitones=-1.0, formant=1.02, tempo=1.0, tremor=0.0, breath=0.0),
}


def kokoro_tts(sess, voices_dir, voice, text, speed):
    Tokenizer()  # sets up the bundled espeak-ng library for phonemizer
    ph = phonemizer.phonemize(text, "pt-br", preserve_punctuation=True, with_stress=True)
    ph = "".join(c for c in ph if c in VOCAB)
    out = []
    # split by sentence so each chunk stays under 510 phonemes
    chunks, cur = [], ""
    for part in ph.replace("! ", "!|").replace(". ", ".|").replace("? ", "?|").split("|"):
        if len(cur) + len(part) > 400 and cur:
            chunks.append(cur); cur = ""
        cur = (cur + " " + part).strip()
    if cur:
        chunks.append(cur)
    vs = np.fromfile(os.path.join(voices_dir, voice + ".bin"), dtype=np.float32).reshape(-1, 1, 256)
    for ch in chunks:
        ids = [VOCAB[c] for c in ch]
        style = vs[len(ids)]
        wav = sess.run(None, dict(input_ids=np.array([[0, *ids, 0]], dtype=np.int64),
                                  style=style.astype(np.float32),
                                  speed=np.array([speed], dtype=np.float32)))[0].reshape(-1)
        out += [wav, np.zeros(int(0.25 * KSR), np.float32)]
    return np.concatenate(out)


def warp_env(sp, factor):
    """Formant shift: scale the frequency axis of the spectral envelope by `factor`."""
    n = sp.shape[1]
    src = np.arange(n) / factor
    out = np.empty_like(sp)
    for i in range(sp.shape[0]):
        out[i] = np.interp(src, np.arange(n), sp[i], right=sp[i, -1])
    return out


def reshape(x, sr, semitones, formant, tempo, tremor, breath, seed=0):
    x = x.astype(np.float64)
    period = 5.0
    f0, t = pw.harvest(x, sr, frame_period=period, f0_floor=60, f0_ceil=600)
    sp = pw.cheaptrick(x, f0, t, sr)
    ap = pw.d4c(x, f0, t, sr)
    f0 = f0 * 2 ** (semitones / 12)
    if tremor:
        tt = np.arange(len(f0)) * period / 1000
        rng = np.random.default_rng(seed)
        rate = 5.2 + 0.6 * np.sin(2 * np.pi * 0.3 * tt)
        f0 = f0 * 2 ** ((tremor * np.sin(2 * np.pi * np.cumsum(rate) * period / 1000)
                         + tremor * 0.4 * rng.standard_normal(len(f0)).cumsum() * 0.02) / 12)
        sp = sp * (1 + 0.25 * tremor * np.sin(2 * np.pi * 5.2 * tt))[:, None]
    sp = warp_env(sp, formant)
    if breath:
        ap = np.clip(ap + breath * (1 - ap), 0, 0.999)
    if tempo != 1.0:
        n = len(f0)
        idx = np.linspace(0, n - 1, int(round(n / tempo)))
        i0 = np.floor(idx).astype(int)
        f0 = f0[i0]; sp = sp[i0]; ap = ap[i0]
        f0 = np.ascontiguousarray(f0); sp = np.ascontiguousarray(sp); ap = np.ascontiguousarray(ap)
    y = pw.synthesize(f0, sp, ap, sr, period)
    y = y / (np.abs(y).max() + 1e-9) * 0.7
    return y.astype(np.float32)


def main():
    kdir, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    sess = ort.InferenceSession(os.path.join(kdir, "onnx", "model.onnx"))
    meta = {}
    for name, r in REFS.items():
        if r is None:
            continue
        raw = kokoro_tts(sess, os.path.join(kdir, "voices"), r["voice"], r["text"], r["speed"])
        sf.write(os.path.join(out, f"{name}_kokoro_raw.wav"), raw, KSR)
        y = reshape(raw, KSR, r["semitones"], r["formant"], r["tempo"], r["tremor"], r["breath"])
        sf.write(os.path.join(out, f"{name}.wav"), y, KSR)
        meta[name] = {k: v for k, v in r.items() if k != "text"} | {"dur": round(len(y) / KSR, 2)}
        print(name, meta[name], flush=True)
    json.dump(meta, open(os.path.join(out, "refs.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
