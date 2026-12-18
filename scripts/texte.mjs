import { readFileSync } from 'node:fs';

export const texte = readFileSync(new URL('../etranger.txt', import.meta.url), 'utf8')
	.replace(/peutêtre/gi, (m) => (m[0] === 'P' ? 'Peut-être' : 'peut-être'))
	.replace(/»(?=\p{L})/gu, '» ')
	.replace(/\s+/g, ' ')
	.trim();

export const ouvertures = [
	{ partie: 1, chapitre: 'I', debut: "Aujourd'hui, maman est morte" },
	{ partie: 1, chapitre: 'II', debut: "En me réveillant, j'ai compris" },
	{ partie: 1, chapitre: 'III', debut: "Aujourd'hui j'ai beaucoup travaillé" },
	{ partie: 1, chapitre: 'IV', debut: "J'ai bien travaillé toute la semaine" },
	{ partie: 1, chapitre: 'V', debut: "Raymond m'a téléphoné" },
	{ partie: 1, chapitre: 'VI', debut: "Le dimanche, j'ai eu de la peine" },
	{ partie: 2, chapitre: 'I', debut: 'Tout de suite après mon arrestation' },
	{ partie: 2, chapitre: 'II', debut: "Il y a des choses dont je n'ai jamais" },
	{ partie: 2, chapitre: 'III', debut: "Je peux dire qu'au fond" },
	{ partie: 2, chapitre: 'IV', debut: 'Même sur un banc' },
	{ partie: 2, chapitre: 'V', debut: 'Pour la troisième fois' }
];

export function positionUnique(fragment) {
	const debut = texte.indexOf(fragment);
	if (debut === -1) throw new Error(`Introuvable : ${fragment}`);
	if (texte.indexOf(fragment, debut + 1) !== -1) throw new Error(`Ambigu : ${fragment}`);
	return debut;
}

export const decouperMots = (s) => s.match(/[\p{L}\d]+(?:-[\p{L}\d]+)*/gu) ?? [];

export function decouperPhrases() {
	const bornes = ouvertures.map((o) => positionUnique(o.debut));
	const phrases = [];
	ouvertures.forEach((_, c) => {
		const base = bornes[c];
		const bloc = texte.slice(base, bornes[c + 1] ?? texte.length).replace(/(\s+(Deuxième partie|[IVX]+))+\s*$/i, '');
		const coupure = /(?<!\bMM?)[.!?…]+(?:\s*»)?(?=\s|$)/g;
		let curseur = 0;
		const ajouter = (fin) => {
			const brut = bloc.slice(curseur, fin);
			const mots = decouperMots(brut);
			if (mots.length) phrases.push({ c, debut: base + curseur, brut: brut.trim(), mots });
			curseur = fin;
		};
		for (const m of bloc.matchAll(coupure)) ajouter(m.index + m[0].length);
		if (curseur < bloc.length) ajouter(bloc.length);
	});
	return phrases;
}
