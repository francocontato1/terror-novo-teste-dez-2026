"""VAZANTE voice-over pipeline (pt-BR).

Stages (each resumable; intermediate files go to WORK dir):
  plan                 split every line of src/content/lines.json into TTS chunks
  synth  I N           generate takes for chunks (worker I of N) with Chatterbox
  asr                  transcribe every take with faster-whisper (medium, pt)
  select               score takes (WER + duration/silence checks); list chunks needing retakes
  assemble             concatenate best takes + stage marks, whisper conversion, trim,
                       loudness-normalise, final ASR word timestamps -> cues, encode
                       public/audio/vo/<id>.webm/.m4a + index.json + report

Environment: WORK (default ./vo_work), REFS (dir with <SPEAKER>.wav from make_refs.py),
TAKES (takes per chunk, default 3).
"""
import os, sys, re, json, math, hashlib, subprocess, unicodedata, difflib
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
LINES = os.path.join(ROOT, "src", "content", "lines.json")
OUT = os.path.join(ROOT, "public", "audio", "vo")
WORK = os.path.abspath(os.environ.get("WORK", "vo_work"))
REFS = os.path.abspath(os.environ.get("REFS", "refs"))
NTAKES = int(os.environ.get("TAKES", "3"))
SR = 24000      # Chatterbox output rate
OSR = 48000     # delivery rate

MARK_RE = re.compile(r"\((pausa longa|pausa|respira|tosse|estática)\)")
MARK_SIL = {"pausa": 0.8, "pausa longa": 1.8, "estática": 0.6}

# Chatterbox style per speaker: exaggeration, cfg_weight, temperature, words/s range
STYLE = {
    "MARTA":    dict(ex=0.45, cfg=0.45, temp=0.75, wps=(1.6, 3.6)),
    "LUCIA":    dict(ex=0.55, cfg=0.50, temp=0.80, wps=(1.9, 4.2)),
    "MIRO":     dict(ex=0.40, cfg=0.30, temp=0.75, wps=(1.1, 3.2)),
    "ADEMAR":   dict(ex=0.40, cfg=0.30, temp=0.75, wps=(1.0, 3.0)),
    "ZILA":     dict(ex=0.45, cfg=0.40, temp=0.75, wps=(1.3, 3.4)),
    "REPORTER": dict(ex=0.60, cfg=0.50, temp=0.80, wps=(1.9, 4.2)),
    "SUSSURRO": dict(ex=0.30, cfg=0.30, temp=0.70, wps=(0.8, 3.2)),
}
REF_OF = {"SUSSURRO": "ZILA"}
# Marta's confession/climax: breathless, broken, sincere (more emotion, slower pacing)
CLIMAX = {"cl_1", "cl_2", "cl_3", "cl_4", "cl_5", "cl_6", "cl_7", "cl_s3", "ph_marta_audio",
          "a3_marta_levanta", "a3_marta_corre", "bark_lucia_call"}
CLIMAX_STYLE = dict(ex=0.65, cfg=0.30, temp=0.75)


def style_for(line):
    s = dict(STYLE[line["speaker"]])
    if line["id"] in CLIMAX:
        s.update(CLIMAX_STYLE)
    return s


# ---------------------------------------------------------------- text utils
def plain_text(say):
    """Subtitle text: the line without stage marks."""
    t = MARK_RE.sub(" ", say)
    return " ".join(t.split())


def norm_words(t):
    t = t.lower()
    t = unicodedata.normalize("NFKD", t)
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = re.sub(r"[^a-z0-9 ]+", " ", t.replace("-", " "))
    rep = {"pra": "para", "pro": "para o", "pros": "para os", "to": "estou", "ta": "esta",
           "tava": "estava", "tao": "estao", "1994": "mil novecentos e noventa e quatro",
           "9": "nove", "3": "tres", "6": "seis", "4": "quatro", "o": "o", "ma": "ma",
           "num": "em um", "ce": "voce", "bombeiros": "bombeiro", "mortos": "morto"}
    out = []
    for w in t.split():
        out += rep.get(w, w).split()
    return out


def wer(ref, hyp):
    r, h = norm_words(ref), norm_words(hyp)
    if not r:
        return 0.0
    # Levenshtein on words
    d = list(range(len(h) + 1))
    for i in range(1, len(r) + 1):
        prev, d[0] = d[0], i
        for j in range(1, len(h) + 1):
            cur = min(d[j] + 1, d[j - 1] + 1, prev + (r[i - 1] != h[j - 1]))
            prev, d[j] = d[j], cur
    return d[len(h)] / len(r)


def split_line(line):
    """-> list of items: ('tts', text, trail) | ('mark', name) | ('gap', seconds)."""
    items = []
    pos = 0
    say = line["say"]
    parts = []
    for m in MARK_RE.finditer(say):
        parts.append(("text", say[pos:m.start()]))
        parts.append(("mark", m.group(1)))
        pos = m.end()
    parts.append(("text", say[pos:]))
    for kind, val in parts:
        if kind == "mark":
            items.append(("mark", val))
            continue
        val = val.strip()
        if not val:
            continue
        # split at internal ellipsis (trailing off, then resume)
        pieces = re.split(r"(?<=…)\s+", val)
        for pi, piece in enumerate(pieces):
            piece = piece.strip()
            lead_ellipsis = piece.startswith("…")
            core = piece.lstrip("…").strip()
            if not core.strip("…").strip():
                continue
            trail = core.endswith("…")
            # sentence chunks of <= ~14 words
            sents = re.split(r"(?<=[.!?])\s+", core)
            chunk = []
            groups = []
            for s in sents:
                if chunk and len(" ".join(chunk + [s]).split()) > 14:
                    groups.append(" ".join(chunk)); chunk = []
                chunk.append(s)
            if chunk:
                groups.append(" ".join(chunk))
            for gi, g in enumerate(groups):
                if gi:
                    items.append(("gap", 0.28))
                items.append(("tts", g, dict(trail=trail and gi == len(groups) - 1,
                                             lead=lead_ellipsis and gi == 0)))
            if pi < len(pieces) - 1:
                items.append(("gap", 0.42))
    return items


def tts_text(t):
    """Text actually sent to Chatterbox."""
    t = t.replace("…", ",").strip().rstrip(",").strip()
    if t and t[-1] not in ".!?":
        t += "."
    return t


# ---------------------------------------------------------------- plan
def load_lines():
    d = json.load(open(LINES, encoding="utf-8"))
    return d["speakers"], d["lines"]


def plan():
    _, lines = load_lines()
    chunks = []
    plan = {}
    for line in lines:
        items = split_line(line)
        plan[line["id"]] = items
        for k, it in enumerate(items):
            if it[0] == "tts":
                key = f"{line['id']}__{k:02d}"
                chunks.append(dict(key=key, id=line["id"], speaker=line["speaker"], text=it[1],
                                   tts=tts_text(it[1]), style=style_for(line)))
    os.makedirs(WORK, exist_ok=True)
    json.dump(dict(plan=plan, chunks=chunks), open(os.path.join(WORK, "plan.json"), "w"),
              ensure_ascii=False, indent=1)
    print(len(lines), "lines", len(chunks), "chunks")


def load_plan():
    return json.load(open(os.path.join(WORK, "plan.json"), encoding="utf-8"))


# ---------------------------------------------------------------- synth
def synth(worker, nworkers, extra=None):
    import torch
    sys.path.insert(0, os.path.dirname(__file__))
    import cbx
    P = load_plan()
    jobs = []
    retakes = {}
    rpath = os.path.join(WORK, "retakes.json")
    if os.path.exists(rpath):
        retakes = json.load(open(rpath))
    for i, c in enumerate(P["chunks"]):
        if i % nworkers != worker:
            continue
        n = NTAKES + retakes.get(c["key"], 0)
        for t in range(n):
            jobs.append((c, t))
    model, name = cbx.load()
    json.dump(dict(model=name), open(os.path.join(WORK, "model.json"), "w"))
    td = os.path.join(WORK, "takes"); os.makedirs(td, exist_ok=True)
    cur_ref = None
    for c, t in jobs:
        f = os.path.join(td, f"{c['key']}__t{t}.wav")
        if os.path.exists(f):
            continue
        st = dict(c["style"])
        if t >= NTAKES:  # retakes: vary sampling a little
            st["temp"] = max(0.5, st["temp"] - 0.1 * ((t - NTAKES) % 3))
            st["cfg"] = min(0.7, st["cfg"] + 0.1)
        spk = REF_OF.get(c["speaker"], c["speaker"])
        if cur_ref != (spk, st["ex"]):
            model.prepare_conditionals(os.path.join(REFS, f"{spk}.wav"), exaggeration=st["ex"])
            cur_ref = (spk, st["ex"])
        seed = int(hashlib.md5(f"{c['key']}|{t}".encode()).hexdigest()[:8], 16)
        torch.manual_seed(seed)
        w = model.generate(c["tts"], language_id="pt", exaggeration=st["ex"], cfg_weight=st["cfg"],
                           temperature=st["temp"])
        w = w.squeeze(0).numpy().astype(np.float32)
        sf.write(f + ".tmp.wav", w, SR)
        os.replace(f + ".tmp.wav", f)
        print(f"[w{worker}] {c['key']} t{t} {len(w)/SR:.2f}s  {c['tts']}", flush=True)


# ---------------------------------------------------------------- asr
_ASR = None


def asr_model():
    global _ASR
    if _ASR is None:
        from faster_whisper import WhisperModel
        _ASR = WhisperModel(os.environ.get("ASR_MODEL", "medium"), device="cpu",
                            compute_type="int8", cpu_threads=int(os.environ.get("ASR_THREADS", "4")))
    return _ASR


def transcribe(x, sr, prompt=None):
    x16 = resample_poly(x, 16000, sr).astype(np.float32)
    segs, _ = asr_model().transcribe(x16, language="pt", beam_size=5, word_timestamps=True,
                                     vad_filter=False, condition_on_previous_text=False,
                                     initial_prompt=prompt)
    words = []
    text = []
    for s in segs:
        text.append(s.text)
        for w in (s.words or []):
            words.append(dict(w=w.word.strip(), s=float(w.start), e=float(w.end), p=float(w.probability)))
    return " ".join(t.strip() for t in text).strip(), words


def asr_stage():
    P = load_plan()
    td = os.path.join(WORK, "takes")
    cache_p = os.path.join(WORK, "asr.json")
    cache = json.load(open(cache_p)) if os.path.exists(cache_p) else {}
    n = 0
    for f in sorted(os.listdir(td)):
        if not f.endswith(".wav") or f in cache or ".tmp" in f:
            continue
        x, sr = sf.read(os.path.join(td, f), dtype="float32")
        text, words = transcribe(x, sr)
        cache[f] = dict(text=text, words=words, dur=len(x) / sr)
        n += 1
        if n % 10 == 0:
            json.dump(cache, open(cache_p, "w"), ensure_ascii=False)
            print("asr", n, flush=True)
    json.dump(cache, open(cache_p, "w"), ensure_ascii=False)
    print("asr done", n, "new")


# ---------------------------------------------------------------- analysis helpers
def frame_db(x, sr, win=0.02):
    n = int(win * sr)
    m = len(x) // n
    if m == 0:
        return np.array([-120.0])
    fr = x[:m * n].reshape(m, n)
    return 20 * np.log10(np.sqrt((fr ** 2).mean(1)) + 1e-9)


def speech_bounds(x, sr, rel=-38.0):
    db = frame_db(x, sr)
    thr = max(db.max() + rel, -60)
    idx = np.where(db > thr)[0]
    if len(idx) == 0:
        return 0, len(x)
    n = int(0.02 * sr)
    return idx[0] * n, min(len(x), (idx[-1] + 1) * n)


def longest_internal_silence(x, sr):
    a, b = speech_bounds(x, sr)
    db = frame_db(x[a:b], sr)
    thr = db.max() - 38
    best = cur = 0
    for v in db:
        cur = cur + 1 if v < thr else 0
        best = max(best, cur)
    return best * 0.02


def trim_take(x, info):
    """Cut leading silence and anything after the last recognised word (+0.4 s): Chatterbox
    sometimes appends a breathy/garbled tail after the sentence."""
    a, e = speech_bounds(x, SR)
    if info["words"]:
        e = min(e, int((info["words"][-1]["e"] + 0.4) * SR))
        e = max(e, a + int(0.2 * SR))
    a = max(0, a - int(0.03 * SR)); e = min(len(x), e + int(0.04 * SR))
    y = x[a:e].copy()
    # re-trim trailing low-level part after the cut
    a2, e2 = speech_bounds(y, SR)
    return y[:min(len(y), e2 + int(0.06 * SR))]


def score_take(c, info, x):
    w = wer(c["text"], info["text"])
    raw_len = len(x) / SR
    x = trim_take(x, info)
    dur = len(x) / SR
    nw = max(1, len(norm_words(c["text"])))
    wps = nw / max(dur, 0.05)
    lo, hi = STYLE[c["speaker"]]["wps"]
    if nw <= 2:
        lo = 0.5  # one/two-word lines: pacing is not meaningful
    pen = 0.0
    if wps < lo:
        pen += min(0.5, (lo - wps) / lo)
    if wps > hi:
        pen += min(0.5, (wps - hi) / hi)
    sil = longest_internal_silence(x, SR)
    if sil > 0.9:
        pen += 0.15 + 0.1 * (sil - 0.9)
    # speech running into the end of the generated buffer (cut-off)
    if info["words"] and raw_len - info["words"][-1]["e"] < 0.05:
        pen += 0.15
    # low ASR confidence on average -> mumbled/garbled
    if info["words"]:
        mp = float(np.mean([wd["p"] for wd in info["words"]]))
        if mp < 0.6:
            pen += (0.6 - mp) * 0.5
    return dict(wer=round(w, 3), pen=round(pen, 3), score=round(w + pen, 3), wps=round(wps, 2),
                sil=round(sil, 2), dur=round(dur, 2))


def select():
    P = load_plan()
    td = os.path.join(WORK, "takes")
    asr = json.load(open(os.path.join(WORK, "asr.json")))
    best = {}
    retakes = {}
    rpath = os.path.join(WORK, "retakes.json")
    old_rt = json.load(open(rpath)) if os.path.exists(rpath) else {}
    for c in P["chunks"]:
        cands = []
        for f in sorted(os.listdir(td)):
            if f.startswith(c["key"] + "__t") and f.endswith(".wav") and f in asr:
                x, _ = sf.read(os.path.join(td, f), dtype="float32")
                s = score_take(c, asr[f], x)
                cands.append((s["score"], f, s, asr[f]["text"]))
        cands.sort(key=lambda z: z[0])
        if not cands:
            print("MISSING", c["key"]); continue
        sc, f, s, txt = cands[0]
        best[c["key"]] = dict(file=f, **s, asr=txt, takes=len(cands))
        if (s["wer"] > 0.15 or s["pen"] > 0.2) and old_rt.get(c["key"], 0) < 4:
            retakes[c["key"]] = old_rt.get(c["key"], 0) + 2
    json.dump(best, open(os.path.join(WORK, "best.json"), "w"), ensure_ascii=False, indent=1)
    merged = dict(old_rt); merged.update(retakes)
    json.dump(merged, open(rpath, "w"), indent=1)
    bad = {k: v for k, v in best.items() if v["score"] > 0.15}
    for k, v in bad.items():
        print(f"WEAK {k} wer={v['wer']} pen={v['pen']} wps={v['wps']} sil={v['sil']} | {v['asr']}")
    print(f"{len(best)} chunks selected, {len(bad)} weak, {len(retakes)} queued for retakes")


# ---------------------------------------------------------------- sound design bits
def breath(dur=0.7, seed=1, level_db=-26.0):
    """Soft audible inhale: shaped, band-limited noise with a moving vocal-tract tilt."""
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    noise = rng.standard_normal(n + 2048)
    sos = butter(2, [350, 4200], btype="band", fs=SR, output="sos")
    y = sosfilt(sos, noise)[2048:]
    # two resonances (open mouth/nose) that drift slightly upward as the lungs fill
    t = np.arange(n) / SR
    out = np.zeros(n)
    for fc, bw, g in ((1150, 500, 1.0), (2600, 900, 0.5)):
        sos = butter(2, [fc - bw / 2, fc + bw / 2], btype="band", fs=SR, output="sos")
        out += g * sosfilt(sos, y)
    out += 0.25 * y
    env = np.minimum(1, t / (0.45 * dur)) ** 1.6 * np.minimum(1, (dur - t) / (0.18 * dur)).clip(0) ** 1.2
    env *= 1 + 0.15 * np.sin(2 * np.pi * 7 * t)
    out *= env
    out = out / (np.sqrt((out[env > 0.3] ** 2).mean()) + 1e-9) * 10 ** (level_db / 20)
    return out.astype(np.float32)


def cough(seed=2, f0=95.0, level_db=-18.0):
    """Short weak cough: two bursts (glottal release + noisy turbulence), no real recording."""
    rng = np.random.default_rng(seed)
    parts = []
    for k, (dur, amp) in enumerate(((0.16, 1.0), (0.12, 0.55))):
        n = int(dur * SR)
        t = np.arange(n) / SR
        noise = rng.standard_normal(n)
        sos = butter(2, [300, 3000], btype="band", fs=SR, output="sos")
        nz = sosfilt(sos, noise)
        # a little rough voicing at the start of each burst
        ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.08 * rng.standard_normal(n))) / SR
        voiced = np.sign(np.sin(ph)) * np.exp(-t / 0.03) * 0.6
        sos2 = butter(2, [250, 1800], btype="band", fs=SR, output="sos")
        voiced = sosfilt(sos2, voiced)
        env = (1 - np.exp(-t / 0.006)) * np.exp(-t / (0.05 + 0.02 * k))
        parts.append(amp * env * (nz + 1.5 * voiced))
        parts.append(np.zeros(int(0.07 * SR)))
    y = np.concatenate(parts)
    y = y / (np.abs(y).max() + 1e-9) * 10 ** ((level_db + 6) / 20)
    return y.astype(np.float32)


def to_whisper(x, sr):
    """True whisper: WORLD resynthesis with no voicing (f0 = 0, aperiodicity = 1).
    The vocal-tract envelope of the cloned voice is kept, the glottal source is replaced by air."""
    import pyworld as pw
    xd = x.astype(np.float64)
    f0, t = pw.harvest(xd, sr, frame_period=5.0, f0_floor=60, f0_ceil=500)
    sp = pw.cheaptrick(xd, f0, t, sr)
    ap = np.ones_like(sp) * 0.999
    # whispered speech: weaker low end, relatively stronger 2-6 kHz turbulence
    freqs = np.linspace(0, sr / 2, sp.shape[1])
    tilt = np.clip((freqs / 1500.0), 0.25, 1.0) ** 2 * (1 + 0.8 * np.exp(-((freqs - 3500) / 1800) ** 2))
    sp = sp * tilt[None, :]
    # keep only frames that were speech (avoid hiss in pauses)
    y = pw.synthesize(np.zeros_like(f0), np.ascontiguousarray(sp), np.ascontiguousarray(ap), sr, 5.0)
    y = y[:len(x)]
    env_x = np.convolve(np.abs(x), np.ones(240) / 240, mode="same")
    gate = np.clip(env_x / (env_x.max() * 0.03 + 1e-9), 0, 1)
    y = y * gate[:len(y)]
    return y.astype(np.float32)


def limiter(x, ceiling_db=-1.0, sr=OSR):
    c = 10 ** (ceiling_db / 20)
    a = np.abs(x)
    need = np.maximum(1.0, a / c)
    # smooth gain: instant attack via max filter (2 ms lookahead), 60 ms release
    look = int(0.002 * sr)
    from scipy.ndimage import maximum_filter1d
    need = maximum_filter1d(need, size=2 * look + 1)
    g = np.empty_like(need)
    rel = math.exp(-1 / (0.06 * sr))
    cur = 1.0
    for i in range(len(need)):
        tgt = 1 / need[i]
        cur = tgt if tgt < cur else tgt + (cur - tgt) * rel
        g[i] = cur
    y = x * g
    return np.clip(y, -c, c)


def loudnorm(x, sr, target=-19.0):
    import pyloudnorm as pyln
    meter = pyln.Meter(sr)
    xm = x if len(x) >= int(0.5 * sr) else np.concatenate([x, x, x, x])[:max(len(x), int(0.5 * sr))]
    l = meter.integrated_loudness(xm)
    if not np.isfinite(l):
        return x, l
    return x * 10 ** ((target - l) / 20), l


def measure_lufs(x, sr):
    import pyloudnorm as pyln
    xm = x if len(x) >= int(0.5 * sr) else np.tile(x, int(math.ceil(0.5 * sr / len(x))) + 1)
    return pyln.Meter(sr).integrated_loudness(xm)


# ---------------------------------------------------------------- cues
def wrap2(text, width=42):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > width:
            lines.append(cur); cur = w
        else:
            cur = (cur + " " + w).strip()
    if cur:
        lines.append(cur)
    return lines


def fits(text):
    return len(wrap2(text)) <= 2


def balanced(text, width=42):
    """Two-line wrap with balanced lengths when it needs two lines."""
    if len(text) <= width:
        return text
    words = text.split()
    best = None
    for i in range(1, len(words)):
        a, b = " ".join(words[:i]), " ".join(words[i:])
        if len(a) <= width and len(b) <= width:
            cost = abs(len(a) - len(b)) + (0 if a[-1] in ".,!?…:" else 14)
            if best is None or cost < best[0]:
                best = (cost, a + "\n" + b)
    return best[1] if best else "\n".join(wrap2(text, width))


def cue_groups(line):
    """Return cue texts (canonical words). Hard break at (pausa longa); at the other marks
    break when the running cue is already a full line; otherwise pack whole sentences."""
    say = line["say"]
    parts = re.split(r"(\((?:pausa longa|pausa|respira|tosse|estática)\))", say)
    cues = []
    cur = ""

    def push_sentence(s):
        nonlocal cur
        cand = (cur + " " + s).strip()
        if fits(cand):
            cur = cand
            return
        if cur:
            cues.append(cur)
        cur = ""
        if fits(s):
            cur = s
            return
        for p in re.split(r"(?<=,)\s+", s):  # long sentence: commas, then words
            cand = (cur + " " + p).strip()
            if fits(cand):
                cur = cand; continue
            if cur:
                cues.append(cur)
            cur = ""
            for w in p.split():
                if fits((cur + " " + w).strip()):
                    cur = (cur + " " + w).strip()
                else:
                    cues.append(cur); cur = w

    for part in parts:
        m = MARK_RE.fullmatch(part.strip()) if part.strip() else None
        if m:
            if cur and (m.group(1) == "pausa longa" or len(cur) > 34):
                cues.append(cur); cur = ""
            continue
        t = " ".join(part.split())
        if not t:
            continue
        for s in re.split(r"(?<=[.!?…])\s+", t):
            if s:
                push_sentence(s)
    if cur:
        cues.append(cur)
    return cues


def align_words(canon_words, chunk_spans, asr_words):
    """Times for every canonical word: matched ASR word times, else interpolation inside
    the known chunk span (from assembly) that contains the word."""
    cn = [" ".join(norm_words(w)) for w in canon_words]
    an = [" ".join(norm_words(w["w"])) for w in asr_words]
    sm = difflib.SequenceMatcher(a=cn, b=an, autojunk=False)
    times = [None] * len(canon_words)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            aw = asr_words[blk.b + k]
            times[blk.a + k] = [aw["s"], aw["e"]]
    # constrain to chunk spans; fill gaps proportionally by characters
    for (i0, i1, t0, t1) in chunk_spans:
        idx = list(range(i0, i1))
        for i in idx:
            if times[i] is not None:
                times[i][0] = min(max(times[i][0], t0 - 0.05), t1)
                times[i][1] = min(max(times[i][1], times[i][0]), t1 + 0.05)
        known = [i for i in idx if times[i] is not None]
        # fill unknowns between anchors
        anchors = [(i0 - 1, None, t0)] + [(i, times[i][0], times[i][1]) for i in known] + [(i1, t1, None)]
        for (ia, _, ea), (ib, sb, _) in zip(anchors[:-1], anchors[1:]):
            gap = list(range(ia + 1, ib))
            if not gap:
                continue
            lens = np.array([len(canon_words[i]) + 1 for i in gap], float)
            edges = ea + np.concatenate([[0], np.cumsum(lens)]) / lens.sum() * max(0.0, sb - ea)
            for j, i in enumerate(gap):
                times[i] = [float(edges[j]), float(edges[j + 1])]
    return times


# ---------------------------------------------------------------- assemble
def assemble():
    import pyworld  # noqa: F401  (fail early if missing)
    spk, lines = load_lines()
    P = load_plan()
    best = json.load(open(os.path.join(WORK, "best.json")))
    td = os.path.join(WORK, "takes")
    os.makedirs(OUT, exist_ok=True)
    asm_dir = os.path.join(WORK, "final"); os.makedirs(asm_dir, exist_ok=True)
    index, report = {}, {}
    only = set(filter(None, os.environ.get("ONLY", "").split(",")))
    for li, line in enumerate(lines):
        lid = line["id"]
        if only and lid not in only:
            continue
        items = P["plan"][lid]
        pieces = []
        spans = []  # (canonical text, t0, t1) for each tts chunk in the line
        t = 0.0
        is_whisper = line["fx"] == "whisper"
        for k, it in enumerate(items):
            kind = it[0]
            if kind == "mark":
                m = it[1]
                if m in MARK_SIL:
                    y = np.zeros(int(MARK_SIL[m] * SR), np.float32)
                elif m == "respira":
                    y = np.concatenate([np.zeros(int(0.05 * SR), np.float32),
                                        breath(0.7, seed=li * 10 + k,
                                               level_db=-24 if line["speaker"] == "MARTA" else -22),
                                        np.zeros(int(0.12 * SR), np.float32)])
                elif m == "tosse":
                    y = np.concatenate([cough(seed=li * 10 + k, f0=92 if line["speaker"] == "ADEMAR" else 110),
                                        np.zeros(int(0.25 * SR), np.float32)])
                pieces.append(y); t += len(y) / SR
            elif kind == "gap":
                y = np.zeros(int(it[1] * SR), np.float32)
                pieces.append(y); t += len(y) / SR
            else:
                key = f"{lid}__{k:02d}"
                b = best[key]
                x, _ = sf.read(os.path.join(td, b["file"]), dtype="float32")
                x = trim_take(x, ASR_CACHE()[b["file"]])
                # short fades to avoid clicks
                fi = min(len(x) // 4, int(0.012 * SR)); fo = min(len(x) // 4, int(0.04 * SR))
                x[:fi] *= np.linspace(0, 1, fi); x[len(x) - fo:] *= np.linspace(1, 0, fo)
                opts = it[2]
                if opts.get("trail"):  # trailing off: the last ~0.35 s sinks by ~10 dB
                    n = min(len(x), int(0.35 * SR))
                    x[len(x) - n:] *= np.linspace(1, 0.3, n) ** 1.5
                if opts.get("lead"):  # starts mid-thought
                    n = min(len(x) // 3, int(0.15 * SR))
                    x[:n] *= np.linspace(0.35, 1, n)
                if is_whisper:
                    x = to_whisper(x, SR)
                spans.append((it[1], t, t + len(x) / SR))
                pieces.append(x); t += len(x) / SR
        y = np.concatenate(pieces).astype(np.float32)
        # trim to ~80 ms head/tail (internal pauses kept)
        a, e = speech_bounds(y, SR, rel=-45)
        head = max(0, a - int(0.08 * SR)); tail = min(len(y), e + int(0.08 * SR))
        y = y[head:tail]
        shift = head / SR
        spans = [(s, max(0.0, t0 - shift), t1 - shift) for (s, t0, t1) in spans]
        # 48 kHz, loudness, peak
        y48 = resample_poly(y, 2, 1).astype(np.float64)
        y48 = np.concatenate([y48, np.zeros(1)])
        target = -19.0
        y48, l0 = loudnorm(y48, OSR, target)
        y48 = limiter(y48, -1.0)
        lufs = measure_lufs(y48, OSR)
        wav = os.path.join(asm_dir, f"{lid}.wav")
        sf.write(wav, y48.astype(np.float32), OSR, subtype="FLOAT")
        dur = len(y48) / OSR
        # final ASR for word timing + reported WER
        canon = plain_text(line["say"])
        txt, words = transcribe(y48.astype(np.float32), OSR)
        line_wer = wer(canon, txt)
        # canonical word list and chunk index spans
        cw, cspans = [], []
        for (s, t0, t1) in spans:
            ws = s.split()
            cspans.append((len(cw), len(cw) + len(ws), t0, t1))
            cw += ws
        times = align_words(cw, cspans, words) if cw else []
        # cues
        cues = []
        wi = 0
        for ctext in cue_groups(line):
            n = len(ctext.split())
            seg = times[wi:wi + n]
            wi += n
            if not seg:
                continue
            t0 = max(0.0, seg[0][0] - 0.05)
            t1 = min(dur, seg[-1][1] + 0.25)
            cues.append(dict(t0=round(t0, 2), t1=round(t1, 2), text=balanced(ctext)))
        for a_, b_ in zip(cues[:-1], cues[1:]):
            if a_["t1"] > b_["t0"]:
                a_["t1"] = b_["t0"]
        assert wi == len(cw), (lid, wi, len(cw))
        index[lid] = dict(dur=round(dur, 3), cues=cues)
        peak = 20 * np.log10(np.abs(y48).max() + 1e-12)
        report[lid] = dict(speaker=line["speaker"], fx=line["fx"], dur=round(dur, 2), wer=round(line_wer, 3),
                           asr=txt, lufs=round(lufs, 1), peak=round(float(peak), 2),
                           chunk_wers=[best[f"{lid}__{k:02d}"]["wer"] for k, it in enumerate(items) if it[0] == "tts"])
        encode(wav, os.path.join(OUT, lid))
        print(f"{lid:18s} {dur:5.2f}s WER {line_wer:.2f} LUFS {lufs:.1f} pk {peak:.1f} | {txt}", flush=True)
    json.dump(index, open(os.path.join(OUT, "index.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(report, open(os.path.join(WORK, "report.json"), "w"), ensure_ascii=False, indent=1)


_AC = None


def ASR_CACHE():
    global _AC
    if _AC is None:
        _AC = json.load(open(os.path.join(WORK, "asr.json")))
    return _AC


def encode(wav, base):
    common = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-ar", "48000",
              "-map_metadata", "-1"]
    subprocess.run(common + ["-c:a", "libopus", "-b:a", "48k", "-application", "audio", base + ".webm"], check=True)
    subprocess.run(common + ["-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", base + ".m4a"], check=True)


# ---------------------------------------------------------------- f0 check
def f0_report():
    import pyworld as pw
    _, lines = load_lines()
    by = {}
    for line in lines:
        if line["fx"] == "whisper":
            continue
        x, sr = sf.read(os.path.join(WORK, "final", line["id"] + ".wav"), dtype="float64")
        x = resample_poly(x, 1, 3)
        f0, _ = pw.harvest(x, 16000, f0_floor=60, f0_ceil=500)
        by.setdefault(line["speaker"], []).append(f0[f0 > 0])
    out = {k: round(float(np.median(np.concatenate(v))), 1) for k, v in by.items()}
    for r in sorted(os.listdir(REFS)):
        if r.endswith(".wav") and "_raw" not in r:
            x, sr = sf.read(os.path.join(REFS, r), dtype="float64")
            f0, _ = pw.harvest(resample_poly(x, 2, 3), 16000, f0_floor=60, f0_ceil=500)
            out["ref_" + r[:-4]] = round(float(np.median(f0[f0 > 0])), 1)
    print(json.dumps(out, indent=1))
    json.dump(out, open(os.path.join(WORK, "f0.json"), "w"), indent=1)


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "plan":
        plan()
    elif cmd == "synth":
        synth(int(sys.argv[2]), int(sys.argv[3]))
    elif cmd == "asr":
        asr_stage()
    elif cmd == "select":
        select()
    elif cmd == "assemble":
        assemble()
    elif cmd == "f0":
        f0_report()
