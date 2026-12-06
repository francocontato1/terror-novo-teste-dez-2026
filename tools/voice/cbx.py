"""Load Chatterbox Multilingual with the Brazilian-Portuguese fine-tune
(ResembleAI/Chatterbox-Multilingual-pt-br, MIT) using the official
`chatterbox-tts` classes. Falls back to the base multilingual checkpoint
(ResembleAI/chatterbox, t3_mtl23ls_v2) if CBX_BASE=1.

The pt-br repo ships only the T3 (t3_pt_br.safetensors) and the V3 S3Gen decoder
(s3gen_v3.safetensors); the voice encoder and tokenizer come from the base repo.
The T3 loads strictly into T3(T3Config.multilingual()). The S3Gen V3 state dict
matches S3Gen() except two deterministic STFT buffers of the built-in speech
tokenizer (mel filters / window), which are computed at construction time.
"""
import os
from pathlib import Path
import torch
from huggingface_hub import snapshot_download
from safetensors.torch import load_file
from chatterbox.mtl_tts import ChatterboxMultilingualTTS, Conditionals
from chatterbox.models.t3 import T3
from chatterbox.models.t3.modules.t3_config import T3Config
from chatterbox.models.s3gen import S3Gen
from chatterbox.models.voice_encoder import VoiceEncoder
from chatterbox.models.tokenizers import MTLTokenizer

BASE_REV = "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18"
PTBR_REV = "b3952f18bc2eaa72b9bd7c17d2c4653bcad4770d"


def load(device="cpu"):
    torch.set_num_threads(int(os.environ.get("CBX_THREADS", "4")))
    base = Path(snapshot_download("ResembleAI/chatterbox", revision=BASE_REV, allow_patterns=[
        "ve.pt", "t3_mtl23ls_v2.safetensors", "s3gen.pt", "grapheme_mtl_merged_expanded_v1.json",
        "conds.pt", "Cangjie5_TC.json"]))
    if os.environ.get("CBX_BASE") == "1":
        return ChatterboxMultilingualTTS.from_local(base, device), "ResembleAI/chatterbox (t3_mtl23ls_v2)"
    pt = Path(snapshot_download("ResembleAI/Chatterbox-Multilingual-pt-br", revision=PTBR_REV,
                                allow_patterns=["*.json", "*.md", "t3_pt_br.safetensors", "s3gen_v3.safetensors"]))
    ve = VoiceEncoder()
    ve.load_state_dict(torch.load(base / "ve.pt", map_location="cpu", weights_only=True))
    ve.to(device).eval()
    t3 = T3(T3Config.multilingual())
    t3.load_state_dict(load_file(pt / "t3_pt_br.safetensors"), strict=True)
    t3.to(device).eval()
    s3 = S3Gen()
    r = s3.load_state_dict(load_file(pt / "s3gen_v3.safetensors"), strict=False)
    assert not r.unexpected_keys and set(r.missing_keys) <= {"tokenizer._mel_filters", "tokenizer.window"}, r
    s3.to(device).eval()
    tok_file = pt / "grapheme_mtl_merged_expanded_v1.json"
    if not tok_file.exists():
        tok_file = base / "grapheme_mtl_merged_expanded_v1.json"
    tok = MTLTokenizer(str(tok_file))
    conds = Conditionals.load(base / "conds.pt", map_location="cpu").to(device)
    return ChatterboxMultilingualTTS(t3, s3, ve, tok, device, conds=conds), \
        "ResembleAI/Chatterbox-Multilingual-pt-br (t3_pt_br + s3gen_v3)"
