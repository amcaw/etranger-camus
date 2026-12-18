import difflib
import json
import re
import subprocess
import sys
import unicodedata
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

source = sys.argv[1]
mots_json = "audio/mots-entendus.json"
wav = "audio/voix.wav"
PAS = 0.01
TAUX = 32000
PAUSE_MAX = 12
APRES = 0.5
FONDU = 0.003


def normaliser(s):
    s = unicodedata.normalize("NFD", s.lower().replace("œ", "oe"))
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def jetons(s):
    return re.findall(r"[a-z0-9]+", normaliser(s))


def charger_energie():
    with wave.open(wav) as f:
        taux = f.getframerate()
        pas = int(taux * PAS)
        blocs = []
        while True:
            brut = f.readframes(pas * 60000)
            if not brut:
                break
            x = np.frombuffer(brut, dtype=np.int16).astype(np.float32) / 32768
            x = x[: len(x) // pas * pas].reshape(-1, pas)
            blocs.append(np.sqrt((x**2).mean(axis=1)))
    return np.concatenate(blocs)


energie = charger_energie()
decibels = 20 * np.log10(np.convolve(energie, np.ones(3) / 3, "same") + 1e-6)

phrases = json.loads(
    subprocess.check_output(
        ["node", "-e", "import('./scripts/texte.mjs').then(m=>console.log(JSON.stringify(m.decouperPhrases().map(p=>[p.c,p.brut]))))"]
    )
)
chapitre_de = [c for c, _ in phrases]
phrases = [p for _, p in phrases]
reference = [(j, i) for i, p in enumerate(phrases) for j in jetons(p)]
entendu = []
for mot, debut, fin, _ in json.load(open(mots_json)):
    js = jetons(mot)
    total = sum(map(len, js)) or 1
    t = debut
    for j in js:
        suite = t + (fin - debut) * len(j) / total
        entendu.append((j, t, suite))
        t = suite

a = [r[0] for r in reference]
b = [e[0] for e in entendu]
temps = [None] * len(a)
for nature, i0, i1, j0, j1 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
    if nature == "equal" or (nature == "replace" and i1 - i0 == j1 - j0 <= 4):
        for k in range(i1 - i0):
            if nature == "equal" or difflib.SequenceMatcher(None, a[i0 + k], b[j0 + k]).ratio() > 0.5:
                temps[i0 + k] = entendu[j0 + k][1:]

par_phrase = [[] for _ in phrases]
for (_, i), t in zip(reference, temps):
    par_phrase[i].append(t)

bornes = []
for ts in par_phrase:
    connus = [(k, t) for k, t in enumerate(ts) if t]
    part = len(connus) / max(1, len(ts))
    if part < 0.5:
        bornes.append(None)
        continue
    k0, t0 = connus[0]
    k1, t1 = connus[-1]
    rythme = (t1[1] - t0[0]) / (k1 - k0 + 1)
    bornes.append([t0[0] - k0 * rythme, t1[1] + (len(ts) - 1 - k1) * rythme, part])


def creux(gauche, droite, attendu):
    g = max(0, int(gauche / PAS))
    d = min(len(decibels), int(droite / PAS) + 1)
    zone = decibels[g:d]
    plancher = zone.min()
    seuil = plancher + max(5, 0.3 * (np.percentile(zone, 90) - plancher))
    meilleur, note_max, depart = (0, 1), -1e9, None
    for k, calme in enumerate([*(zone <= seuil), False]):
        if calme and depart is None:
            depart = k
        elif not calme and depart is not None:
            debut, fin = (g + depart) * PAS, (g + k) * PAS
            distance = max(0, debut - attendu, attendu - fin)
            note = min(fin - debut, 0.5) - 0.8 * distance
            if note > note_max:
                meilleur, note_max = (depart, k), note
            depart = None
    return (g + meilleur[0]) * PAS, (g + meilleur[1]) * PAS


for i in range(len(bornes) - 1):
    p, q = bornes[i], bornes[i + 1]
    if not p or not q or q[0] - p[1] > 4 or q[0] < p[0]:
        continue
    g, d = creux(max(p[0] + 0.1, min(p[1], q[0]) - 0.35), min(q[1] - 0.1, max(p[1], q[0]) + 0.35), (p[1] + q[0]) / 2)
    p[1], q[0] = g, d


for i, b in enumerate(bornes):
    if not b or (i and chapitre_de[i - 1] == chapitre_de[i]) or len(par_phrase[i]) < 2 or not par_phrase[i][1]:
        continue
    g, d = int((b[0] - 0.3) / PAS), int(par_phrase[i][1][0] / PAS)
    zone = decibels[g:d]
    if len(zone) < 20:
        continue
    parle = zone > zone.max() - 25
    depart = len(zone)
    while depart and parle[max(0, depart - 25) : depart].any():
        depart -= 1
    b[0] = (g + max(0, depart - 3)) * PAS


for i in range(1, len(bornes) - 1):
    avant, apres = bornes[i - 1], bornes[i + 1]
    if bornes[i] or not avant or not apres or chapitre_de[i - 1] != chapitre_de[i + 1]:
        continue
    if 0.15 * len(par_phrase[i]) < apres[0] - avant[1] < 1.2 * len(par_phrase[i]) + 1:
        bornes[i] = [avant[1] + 0.05, apres[0] - 0.05, 0]


def temps_des_mots(i):
    debut, fin, _ = bornes[i]
    blocs = [len(jetons(m)) for m in phrases[i].split() if jetons(m)]
    total = sum(blocs)
    connus = {0: debut, total: fin}
    for k, t in enumerate(par_phrase[i]):
        if t and k and debut < t[0] < fin:
            connus[k] = t[0]
    cles = sorted(connus)
    valeurs = np.maximum.accumulate([connus[k] for k in cles])
    departs = np.cumsum([0, *blocs[:-1]])
    return np.interp(departs, cles, valeurs)


son = np.frombuffer(
    subprocess.check_output(["ffmpeg", "-v", "error", "-i", source, "-map", "0:a", "-ac", "1", "-ar", str(TAUX), "-f", "s16le", "-"]),
    dtype=np.int16,
)
dossier = Path("audio/phrases")
dossier.mkdir(parents=True, exist_ok=True)
for ancien in dossier.glob("*.m4a"):
    ancien.unlink()


def ecrire_segment(i):
    debut, fin, _ = bornes[i]
    suivante = bornes[i + 1] if i + 1 < len(bornes) and chapitre_de[i + 1] == chapitre_de[i] else None
    arret = suivante[0] if suivante and 0 <= suivante[0] - fin <= PAUSE_MAX else fin + APRES
    segment = son[round(debut * TAUX) : round(arret * TAUX)].astype(np.float32)
    n = min(int(FONDU * TAUX), len(segment) // 2)
    segment[:n] *= np.linspace(0, 1, n)
    segment[len(segment) - n :] *= np.linspace(1, 0, n)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(TAUX), "-ac", "1", "-i", "-"]
        + ["-c:a", "aac", "-b:a", "40k", "-map_metadata", "-1", "-movflags", "+faststart", str(dossier / f"{i}.m4a")],
        input=segment.astype(np.int16).tobytes(),
        check=True,
    )


with ThreadPoolExecutor(6) as equipe:
    list(equipe.map(ecrire_segment, [i for i, x in enumerate(bornes) if x]))

voix = [[round(x[0], 2), round(x[1], 2)] if x else None for x in bornes]
for c in range(max(chapitre_de) + 1):
    mots = {
        i: [round(float(t) - bornes[i][0], 2) for t in temps_des_mots(i)]
        for i, x in enumerate(bornes)
        if x and chapitre_de[i] == c
    }
    with open(dossier / f"mots-{c}.json", "w") as f:
        json.dump(mots, f, separators=(",", ":"))

with open("src/lib/data/voix.json", "w") as f:
    json.dump(voix, f, separators=(",", ":"))
with open("audio/bornes.json", "w") as f:
    json.dump(bornes, f)

trouvees = [i for i, x in enumerate(bornes) if x]
print(len(trouvees), "phrases sur", len(phrases))
for i, x in enumerate(bornes):
    if not x:
        print("absente", i, phrases[i][:110])
for i in trouvees:
    d, f, part = bornes[i]
    n = len(par_phrase[i])
    if f <= d or (n > 4 and not 1.2 < n / (f - d) < 7):
        print("suspecte", i, round(d, 2), round(f, 2), n, round(part, 2), phrases[i][:60])
