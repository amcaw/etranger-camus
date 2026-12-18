import json
import sys
import wave

import mlx_whisper
import numpy as np

TAUX = 16000
TROU = 6
MARGES = (1.5, 8, 13)

with wave.open(sys.argv[1]) as f:
    son = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768


def transcrire(debut, fin):
    resultat = mlx_whisper.transcribe(
        son[int(debut * TAUX) : int(fin * TAUX)],
        path_or_hf_repo="mlx-community/whisper-large-v3-turbo",
        language="fr",
        word_timestamps=True,
        condition_on_previous_text=False,
    )
    return [
        [m["word"], round(float(m["start"]) + debut, 3), round(float(m["end"]) + debut, 3), round(float(m["probability"]), 3)]
        for segment in resultat["segments"]
        for m in segment["words"]
    ]


def combler(mots):
    complets = mots[:1]
    for mot in mots[1:]:
        a, b = complets[-1][2], mot[1]
        if b - a > TROU:
            ajouts = []
            for marge in MARGES:
                repris = transcrire(max(0, a - marge), min(len(son) / TAUX, b + marge))
                ajouts = max(ajouts, [m for m in repris if a <= (m[1] + m[2]) / 2 <= b], key=len)
            print(f"{a:.1f}-{b:.1f} s : {len(ajouts)} mots repris")
            complets += ajouts
        complets.append(mot)
    return complets


if len(sys.argv) > 3:
    with open(sys.argv[3]) as f:
        mots = json.load(f)
else:
    mots = transcrire(0, len(son) / TAUX)
with open(sys.argv[2], "w") as f:
    json.dump(combler(mots), f, ensure_ascii=False)
