# Vozes (VO pt-BR) — créditos e licenças

Todas as falas de `public/audio/vo/` são **100 % sintéticas**. Nenhuma gravação, amostra ou
clonagem de voz de pessoa real foi usada em nenhuma etapa. As vozes de referência usadas para
clonagem foram elas mesmas geradas por TTS (vozes de estoque do Kokoro) e deformadas por
processamento de sinal até virarem timbres que não pertencem a ninguém.

Produção reproduzível: `tools/voice/` (ver `tools/voice/README.md`).

## Modelos (pesos)

| Uso | Modelo | Licença dos pesos | Fonte |
|---|---|---|---|
| Fala final (TTS + clonagem a partir das referências sintéticas) | **Chatterbox Multilingual — Brazilian Portuguese** (`t3_pt_br.safetensors`, `s3gen_v3.safetensors`), Resemble AI | MIT | huggingface.co/ResembleAI/Chatterbox-Multilingual-pt-br (rev. `b3952f18`) |
| Voice encoder, tokenizer e condicionamento base do Chatterbox | **Chatterbox** (`ve.pt`, `grapheme_mtl_merged_expanded_v1.json`, `conds.pt`), Resemble AI | MIT | huggingface.co/ResembleAI/chatterbox (rev. `5bb1f6ee`) |
| Vozes de referência (antes da deformação) | **Kokoro-82M v1.0** (ONNX), vozes `pf_dora`, `pm_alex`, `pm_santa`, hexgrad | Apache-2.0 | huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX (base: huggingface.co/hexgrad/Kokoro-82M) |
| Controle de qualidade e legendas (ASR, timestamps por palavra) | **faster-whisper medium** (conversão CTranslate2 do Whisper medium, OpenAI) | MIT | huggingface.co/Systran/faster-whisper-medium |

## Código

| Pacote | Licença | Papel |
|---|---|---|
| `chatterbox-tts` 0.1.7 (Resemble AI) | MIT | inferência do Chatterbox |
| `resemble-perth` 1.0.1 | MIT | marca d'água imperceptível PerTh que o Chatterbox aplica em toda saída (mantida) |
| `kokoro-onnx` 0.3.3 | MIT | vocabulário de fonemas do Kokoro |
| `phonemizer-fork` + `espeakng-loader` (eSpeak NG) | GPL-3.0 | fonemização pt-br das referências — **ferramenta offline**, nada dela é distribuído com o jogo |
| `pyworld` (WORLD vocoder) | MIT (WORLD: BSD-3-Clause) | deformação de pitch/formantes/tremor das referências; sussurro (dessonorização) |
| `faster-whisper` 1.2.1 | MIT | ASR |
| `pyloudnorm` | MIT | normalização de loudness (-19 LUFS) |
| `onnxruntime`, `torch`, `scipy`, `numpy`, `soundfile` | MIT / BSD | infraestrutura |
| FFmpeg (libopus, aac nativo) | LGPL/BSD (libopus) | codificação `.webm` (Opus) e `.m4a` (AAC-LC) |

## Declaração

* As referências de voz (Marta, Lúcia, Dona Zilá, Miro, Ademar, Repórter) são **sintéticas**:
  Kokoro `pf_dora` (Marta, Lúcia, Zilá), `pm_santa` (Miro) e `pm_alex` (Ademar, Repórter) lendo
  textos originais escritos para este projeto, depois reprocessadas com WORLD (pitch, formantes,
  andamento, tremor, soprosidade). O sussurro é a voz clonada de Zilá dessonorizada offline.
* Respiração `(respira)` e tosse `(tosse)` são **síntese procedural** (ruído filtrado), não gravações.
* Sem atribuição obrigatória além desta (MIT/Apache-2.0); linha de crédito sugerida para a tela de créditos:
  > Vozes sintéticas geradas com Chatterbox (Resemble AI, MIT) e Kokoro-82M (hexgrad, Apache-2.0).
