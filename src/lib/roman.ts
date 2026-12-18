import { interpolateLab, max, quantileSorted, range, scaleLinear, scalePow } from 'd3';
import brut from './data/roman.json';
import bornesVoix from './data/voix.json';

export interface Phrase {
	c: number;
	n: number;
	s: number;
	m: string[];
	e: string;
}

export interface Chapitre {
	partie: number;
	chapitre: string;
	debut: number;
	fin: number;
	mots: number;
	longueur: number;
	chaleur: number;
}

export interface Repere {
	id: string;
	nom: string;
	note: string;
	debut: number;
	fin: number;
	longueur: number;
	chaleur: number;
}

export interface Reprise {
	i: number;
	voix: string;
	texte: string;
}

export interface Fait {
	id: string;
	nom: string;
	scene: string;
	source: number;
	cibles: Reprise[];
}

export const { phrases, chapitres, reperes, faits } = brut as {
	phrases: Phrase[];
	chapitres: Chapitre[];
	reperes: Repere[];
	faits: Fait[];
};

export const voix = bornesVoix as ([number, number] | null)[];

export const absencesVoix: Record<number, string> = {
	787: "Pas de durée : la reconnaissance vocale ne distingue pas ce « Ah ! » du mot qui le précède.",
	2246: "Pas de durée : Camus ne lit pas cette phrase dans l'enregistrement de 1954."
};

const ECART = 4;
const PORTEE = 14;

export const densites = phrases.map((_, i) => {
	let chaleur = 0;
	let mots = 0;
	for (let j = Math.max(0, i - PORTEE); j <= Math.min(phrases.length - 1, i + PORTEE); j++) {
		const poids = Math.exp(-((i - j) ** 2) / (2 * ECART ** 2));
		chaleur += poids * phrases[j].s;
		mots += poids * phrases[j].n;
	}
	return (1000 * chaleur) / mots;
});

export const densiteMax = max(densites) ?? 1;
const intensite = scalePow().exponent(0.72).domain([0, densiteMax]);
const rampe = scaleLinear<string>()
	.domain([0, 0.16, 0.36, 0.6, 0.84, 1])
	.range(['#59626e', '#84493b', '#c2501f', '#f4982c', '#ffdf8c', '#ffffff'])
	.interpolate(interpolateLab)
	.clamp(true);

export const couleur = (densite: number) => rampe(intensite(densite));
export const degrade = `linear-gradient(90deg, ${range(0, 1.001, 0.05)
	.map((t) => rampe(t))
	.join(', ')})`;

function debitsLisses(ecart: number) {
	const portee = Math.ceil(3.5 * ecart);
	return phrases.map((phrase, i) => {
		if (!voix[i]) return 0;
		let mots = 0;
		let secondes = 0;
		for (let j = Math.max(0, i - portee); j <= Math.min(phrases.length - 1, i + portee); j++) {
			const borne = voix[j];
			if (!borne || phrases[j].c !== phrase.c) continue;
			const poids = Math.exp(-((i - j) ** 2) / (2 * ecart ** 2));
			mots += poids * phrases[j].n;
			secondes += poids * (borne[1] - borne[0]);
		}
		return secondes ? (60 * mots) / secondes : 0;
	});
}

export const debits = debitsLisses(ECART);
export const debitsLarges = debitsLisses(12);
const debitsTries = debits.filter((d) => d > 0).sort((a, b) => a - b);
export const debitsExtremes: [number, number] = [quantileSorted(debitsTries, 0.005) ?? 0, quantileSorted(debitsTries, 0.995) ?? 1];

export function debitEntre(debut: number, fin: number) {
	let mots = 0;
	let secondes = 0;
	for (let i = debut; i < fin; i++) {
		const borne = voix[i];
		if (!borne) continue;
		mots += phrases[i].n;
		secondes += borne[1] - borne[0];
	}
	return secondes ? (60 * mots) / secondes : 0;
}

export const debitMoyen = debitEntre(0, phrases.length);

export const JAUNE = '#ffd23f';
export const CENDRE = '#272c33';
export const soleils = phrases.flatMap((p, i) => (p.m.some((m) => /^soleils?$/.test(m)) ? [i] : []));
export const soleilsPlage = soleils.filter((i) => chapitres[phrases[i].c].partie === 1 && chapitres[phrases[i].c].chapitre === 'VI').length;

export const nombre = (v: number, decimales = 1) =>
	v.toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: false });

export const nomChapitre = (c: number) =>
	`${chapitres[c].partie === 1 ? 'Première' : 'Deuxième'} partie, chapitre ${chapitres[c].chapitre}`;

const totalMots = phrases.reduce((t, p) => t + p.n, 0);
export const moyennes = {
	longueur: totalMots / phrases.length,
	chaleur: (1000 * phrases.reduce((t, p) => t + p.s, 0)) / totalMots
};
