export const LOCAL = import.meta.env.DEV;
const ADRESSE_VOIX: string | undefined = LOCAL ? '/__voix' : import.meta.env.VITE_VOIX_URL;
export const AVEC_VOIX = Boolean(ADRESSE_VOIX);
export const LECTURE_EN_LIGNE = 'https://www.youtube.com/watch?v=Vhn4PTvV5ks';
export const adresseVoix = (nom: string) => `${ADRESSE_VOIX}/${nom}`;

const textes = new Map<number, Promise<string>>();
const prets = new Map<number, string>();

export const textePret = (i: number) => prets.get(i) ?? null;

export function chargerTexte(i: number): Promise<string> {
	let demande = textes.get(i);
	if (!demande) {
		demande = fetch(`/__phrase/${i}`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.statusText))));
		demande.then(
			(t) => prets.set(i, t),
			() => textes.delete(i)
		);
		textes.set(i, demande);
	}
	return demande;
}

const mots = new Map<number, Promise<Record<number, number[]>>>();

export function chargerMots(chapitre: number) {
	let demande = mots.get(chapitre);
	if (!demande) {
		demande = fetch(adresseVoix(`mots-${chapitre}.json`)).then((r) => (r.ok ? r.json() : {}));
		demande.catch(() => mots.delete(chapitre));
		mots.set(chapitre, demande);
	}
	return demande;
}
