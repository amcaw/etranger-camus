import { writeFileSync, mkdirSync } from 'node:fs';
import { lexique } from './lexique.mjs';
import { decouperPhrases, ouvertures, positionUnique } from './texte.mjs';
import { faits, reperes } from './proces.mjs';

const MOTS_EXTRAIT = 5;
const racine = new URL('../', import.meta.url);

function chaleurDe(liste) {
	const trouves = [];
	let score = 0;
	for (const mot of liste) {
		const entree = lexique.find((l) => l.motif.test(mot.toLowerCase()));
		if (!entree) continue;
		score += entree.poids;
		trouves.push(mot.toLowerCase());
	}
	return { score: Math.round(score * 10) / 10, trouves };
}

function extraitDe(s) {
	const jetons = s.replace(/^[«»\-\s]+/, '').split(' ').filter(Boolean);
	if (jetons.length <= MOTS_EXTRAIT) return jetons.join(' ').replace(/[\s»]+$/, '');
	return `${jetons.slice(0, MOTS_EXTRAIT).join(' ').replace(/[\s,;:«»]+$/, '')}…`;
}

const phrases = decouperPhrases().map(({ c, debut, brut, mots }) => {
	const { score, trouves } = chaleurDe(mots);
	return { c, debut, n: mots.length, s: score, m: trouves, e: extraitDe(brut) };
});

const indexDe = (fragment) => {
	const position = positionUnique(fragment);
	const suivante = phrases.findIndex((p) => p.debut > position);
	return (suivante === -1 ? phrases.length : suivante) - 1;
};

const chapitres = ouvertures.map(({ partie, chapitre }, c) => {
	const liste = phrases.filter((p) => p.c === c);
	const total = liste.reduce((a, p) => a + p.n, 0);
	const debut = phrases.indexOf(liste[0]);
	return {
		partie,
		chapitre,
		debut,
		fin: debut + liste.length,
		mots: total,
		longueur: total / liste.length,
		chaleur: (1000 * liste.reduce((a, p) => a + p.s, 0)) / total
	};
});

const sortie = {
	chapitres,
	reperes: reperes.map(({ de, a, ...r }) => {
		const debut = indexDe(de);
		const fin = indexDe(a) + 1;
		const liste = phrases.slice(debut, fin);
		const total = liste.reduce((t, p) => t + p.n, 0);
		return { ...r, debut, fin, longueur: total / liste.length, chaleur: (1000 * liste.reduce((t, p) => t + p.s, 0)) / total };
	}),
	faits: faits.map(({ source, cibles, ...f }) => ({
		...f,
		source: indexDe(source),
		cibles: cibles.map(({ fragment, ...c }) => ({ ...c, i: indexDe(fragment) }))
	})),
	phrases: phrases.map(({ c, n, s, m, e }) => ({ c, n, s, m, e }))
};

mkdirSync(new URL('src/lib/data/', racine), { recursive: true });
writeFileSync(new URL('src/lib/data/roman.json', racine), JSON.stringify(sortie));

console.log(`${phrases.length} phrases`);
console.table(chapitres.map((c) => ({ ...c, longueur: c.longueur.toFixed(1), chaleur: c.chaleur.toFixed(1) })));
