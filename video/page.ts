import { DUREE_FILM, HAUTEUR, LARGEUR, MUSIQUE, PISTES, rendre, type Donnees } from './film';

const toile = document.getElementById('toile') as HTMLCanvasElement;
toile.width = LARGEUR;
toile.height = HAUTEUR;
const ctx = toile.getContext('2d')!;
let donnees: Donnees = { textes: {}, temps: {} };

declare global {
	interface Window {
		film: {
			preparer: (d: Donnees) => Promise<{ duree: number; pistes: typeof PISTES; musique: number; largeur: number; hauteur: number }>;
			image: (t: number, type: string, qualite?: number) => string;
		};
	}
}

window.film = {
	async preparer(d) {
		donnees = d;
		await Promise.all(
			['400 40px "Archivo Variable"', '800 40px "Archivo Variable"', '450 40px "EB Garamond Variable"', 'italic 400 40px "EB Garamond Variable"'].map((f) => document.fonts.load(f, 'Étranger’é'))
		);
		await document.fonts.ready;
		return { duree: DUREE_FILM, pistes: PISTES, musique: MUSIQUE, largeur: LARGEUR, hauteur: HAUTEUR };
	},
	image(t, type, qualite) {
		rendre(ctx, donnees, t);
		return toile.toDataURL(type, qualite);
	}
};
