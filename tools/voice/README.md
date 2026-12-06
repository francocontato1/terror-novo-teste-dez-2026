# tools/voice — VAZANTE voice-over (pt-BR)

Reproduces `public/audio/vo/<id>.webm|.m4a` and `public/audio/vo/index.json` from
`src/content/lines.json`. Everything is synthetic: no recording of any real person is used.

## Setup

```bash
/usr/bin/python3.12 -m venv tools/.venv-voice
tools/.venv-voice/bin/pip install chatterbox-tts faster-whisper kokoro-onnx pyworld \
    praat-parselmouth soundfile pyloudnorm jiwer "setuptools<81"
export HF_HUB_DISABLE_XET=1      # the xet CDN may be blocked; plain HTTPS works
```

Kokoro reference model (Apache-2.0), downloaded to any empty directory `$K`:
`https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/{onnx/model.onnx,voices/pf_dora.bin,voices/pm_alex.bin,voices/pm_santa.bin}`.
Chatterbox weights and faster-whisper `medium` are fetched by `huggingface_hub` on first use
(revisions pinned in `cbx.py`).

## Pipeline

```bash
PY="tools/.venv-voice/bin/python -I"
export WORK=/some/scratch/vo_work REFS=/some/scratch/refs TAKES=2
$PY tools/voice/make_refs.py $K $REFS        # 1. synthetic reference voices (Kokoro + WORLD reshaping)
$PY tools/voice/gen_vo.py plan               # 2. split lines at stage marks / sentences into chunks
$PY tools/voice/gen_vo.py synth 0 1          # 3. Chatterbox pt-BR takes (CPU, resumable)
$PY tools/voice/gen_vo.py asr                # 4. faster-whisper medium on every take
$PY tools/voice/gen_vo.py select             # 5. pick best take per chunk; queues retakes in retakes.json
#    (repeat 3-5 once to render the queued retakes)
$PY tools/voice/gen_vo.py assemble           # 6. join, marks, whisper, trim, -19 LUFS, cues, encode
$PY tools/voice/gen_vo.py f0                 # 7. median F0 per speaker (distinctness check)
```

* `make_refs.py` — Kokoro-82M stock voices (`pf_dora`, `pm_alex`, `pm_santa`) speak original
  neutral texts; WORLD (pyworld) reshapes pitch, formants, tempo, tremor and breathiness into one
  non-existent voice per character (parameters in `REFS`).
* `cbx.py` — loads **Chatterbox Multilingual pt-BR** (`ResembleAI/Chatterbox-Multilingual-pt-br`:
  `t3_pt_br` + `s3gen_v3`) with the official `chatterbox-tts` classes; voice encoder/tokenizer from
  `ResembleAI/chatterbox`. `CBX_BASE=1` uses the base multilingual checkpoint instead.
* `gen_vo.py` — per-speaker `exaggeration`/`cfg_weight`/`temperature` in `STYLE`, Marta's
  climax lines in `CLIMAX`. Stage marks: `(pausa)` 0.8 s, `(pausa longa)` 1.8 s, `(estática)`
  0.6 s silence; `(respira)` procedural inhale (`breath()`); `(tosse)` procedural weak cough
  (`cough()`); `…` = split + 0.42 s gap with the phrase end sinking ~10 dB (trailing off).
  `fx: whisper` lines are devoiced offline (`to_whisper()`: WORLD resynthesis with f0 = 0 and
  full aperiodicity, keeps the vocal-tract envelope of the cloned voice).
  Take scoring = WER (normalised pt-BR: pra/para, tô/estou, digits…) + penalties for implausible
  words/s, internal silences > 0.9 s, run-off endings and low ASR confidence. Takes are trimmed after
  the last recognised word (+0.4 s) to remove Chatterbox's occasional garbled tail.
  Output: 48 kHz mono, -19 LUFS integrated, true sample peak ≤ -1 dBFS, ~80 ms head/tail,
  Opus 48 kb/s (`.webm`) + AAC-LC 64 kb/s (`.m4a`). Lines are DRY: radio/tape/phone/am1994 are
  applied in-game from `fx`.
* Subtitles (`index.json`): canonical text without marks, ≤ 2 lines × 42 chars per cue, times from
  faster-whisper word timestamps of the final file aligned (difflib) to the canonical words; unmatched
  words are interpolated inside the known chunk span from assembly.

Credits/licences: `docs/credits/voice.md`.
