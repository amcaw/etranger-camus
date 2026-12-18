import { chapitres, couleur, debitEntre, debitMoyen, debitsExtremes, debitsLarges, densites, faits, phrases, voix } from '../src/lib/roman';

export interface Donnees {
	textes: Record<number, string>;
	temps: Record<number, number[]>;
}

export const LARGEUR = 1080;
export const HAUTEUR = 1350;
const DUREE = 81;
const ARRET = 4.4;
const PAUSE = 3;
export const DUREE_FILM = DUREE + PAUSE;
export const MUSIQUE = ARRET + PAUSE - 0.6;

const M = 72;
const FOND = '#0d0f12';
const ENCRE = '#e9ebee';
const SOURDINE = '#a0a8b2';
const FILET = '#2a2f36';
const VOIX = '#4fc3b0';
const PROCES = '#a9d3f5';
const SOLEIL = '#ffd23f';
const GRIS = '#59626e';
const TOTAL = phrases.length;
const FRONTIERE = chapitres.find((c) => c.partie === 2)!.debut;
const PLAGE = chapitres.findIndex((c) => c.partie === 1 && c.chapitre === 'VI');

const SCENARIO = [
	{ i: 0, a: 0.8 },
	{ i: 1177, a: 19.6 },
	{ i: 1195, a: 30.6 },
	{ i: 2139, a: 49.4 },
	{ i: 747, a: 58.9 }
];
const debutPiste = (i: number) => SCENARIO.find((p) => p.i === i)!.a;
export const PISTES = SCENARIO.map((p) => ({ i: p.i, a: p.a > ARRET ? p.a + PAUSE : p.a }));

const borne = (v: number) => Math.max(0, Math.min(1, v));
const segment = (t: number, a: number, b: number) => borne((t - a) / (b - a));
const doux = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2);
const sortie = (v: number) => 1 - (1 - v) ** 3;
const ressort = (v: number) => {
	const c = 1.70158;
	return 1 + (c + 1) * (v - 1) ** 3 + c * (v - 1) ** 2;
};
const melange = (a: number, b: number, v: number) => a + (b - a) * v;
const fenetre = (t: number, a: number, b: number, entree = 0.5, fin = 0.5) => Math.min(sortie(segment(t, a, a + entree)), 1 - doux(segment(t, b - fin, b)));
const nombreFr = (v: number, decimales = 0) => v.toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: false });

type Ctx = CanvasRenderingContext2D;

interface Police {
	taille: number;
	poids?: number;
	etroit?: boolean;
	serif?: boolean;
	italique?: boolean;
}

function police(ctx: Ctx, p: Police) {
	const famille = p.serif ? '"EB Garamond Variable"' : '"Archivo Variable"';
	ctx.font = `${p.italique ? 'italic ' : ''}${p.poids ?? 400} ${p.taille}px ${famille}`;
	ctx.fontStretch = p.etroit ? 'condensed' : 'normal';
}

function ecrire(ctx: Ctx, s: string, x: number, y: number, p: Police & { couleur?: string; alpha?: number; align?: CanvasTextAlign; contour?: boolean }) {
	if ((p.alpha ?? 1) <= 0) return 0;
	police(ctx, p);
	ctx.globalAlpha = p.alpha ?? 1;
	ctx.textAlign = p.align ?? 'left';
	if (p.contour) {
		ctx.strokeStyle = FOND;
		ctx.lineWidth = 10;
		ctx.lineJoin = 'round';
		ctx.strokeText(s, x, y);
	}
	ctx.fillStyle = p.couleur ?? ENCRE;
	ctx.textAlign = p.align ?? 'left';
	ctx.fillText(s, x, y);
	ctx.globalAlpha = 1;
	ctx.textAlign = 'left';
	return ctx.measureText(s).width;
}

function couper(ctx: Ctx, mots: string[], largeur: number) {
	const lignes: number[][] = [[]];
	let courante = 0;
	const espace = ctx.measureText(' ').width;
	mots.forEach((m, k) => {
		const l = ctx.measureText(m).width;
		const ligne = lignes[lignes.length - 1];
		if (ligne.length && courante + espace + l > largeur) {
			lignes.push([k]);
			courante = l;
		} else {
			courante += (ligne.length ? espace : 0) + l;
			ligne.push(k);
		}
	});
	return lignes;
}

function titre(ctx: Ctx, s: string, x: number, y: number, t: number, debut: number, fin: number, p: Police & { couleur?: string; largeur?: number; interligne?: number }) {
	if (t < debut || t > fin) return 0;
	police(ctx, p);
	const mots = s.split(' ');
	const lignes = couper(ctx, mots, p.largeur ?? LARGEUR - 2 * M);
	const interligne = p.interligne ?? p.taille * 1.08;
	const espace = ctx.measureText(' ').width;
	const depart = 1 - doux(segment(t, fin - 0.45, fin));
	let rang = 0;
	lignes.forEach((ligne, n) => {
		let cx = x;
		const ly = y + n * interligne;
		ctx.save();
		ctx.beginPath();
		ctx.rect(0, ly - p.taille * 1.05, LARGEUR, p.taille * 1.4);
		ctx.clip();
		for (const k of ligne) {
			const v = sortie(segment(t, debut + rang * 0.045, debut + rang * 0.045 + 0.55));
			const decale = (1 - v) * p.taille * 1.1 - (1 - depart) * p.taille * 1.1;
			ecrire(ctx, mots[k], cx, ly + decale, { ...p, alpha: Math.min(v * 1.4, depart) });
			police(ctx, p);
			cx += ctx.measureText(mots[k]).width + espace;
			rang++;
		}
		ctx.restore();
	});
	return lignes.length * interligne;
}

function chaleurDuMot(i: number, mot: string) {
	const brut = mot.toLowerCase().replace(/[^\p{L}-]/gu, '');
	if (!brut) return null;
	if (/^soleils?$/.test(brut)) return SOLEIL;
	return phrases[i].m.some((m) => m.toLowerCase() === brut) ? couleur(28) : null;
}

function citation(ctx: Ctx, d: Donnees, i: number, t: number, debut: number, x: number, y: number, p: { taille: number; largeur: number; alpha?: number; interligne?: number }) {
	const texte = (d.textes[i] ?? phrases[i].e).replace(/«\s*/g, '“').replace(/\s*»/g, '”');
	const temps = d.temps[i] ?? [];
	const mots = texte.split(' ');
	let rang = 0;
	let dernier = 0;
	const heures = mots.map((m) => {
		if (/[\p{L}\d]/u.test(m)) dernier = temps[rang++] ?? dernier;
		return dernier;
	});
	const fonte = { taille: p.taille, serif: true, poids: 450 };
	police(ctx, fonte);
	const lignes = couper(ctx, mots, p.largeur);
	const interligne = p.interligne ?? p.taille * 1.22;
	const espace = ctx.measureText(' ').width;
	const alpha = p.alpha ?? 1;
	const local = t - debut;
	lignes.forEach((ligne, n) => {
		let cx = x;
		for (const k of ligne) {
			const age = local - heures[k];
			const v = sortie(segment(age, 0, 0.28));
			const teinte = chaleurDuMot(i, mots[k]);
			const lu = age >= 0;
			ecrire(ctx, mots[k], cx, y + n * interligne + (lu ? (1 - v) * 10 : 0), {
				...fonte,
				couleur: lu && teinte ? teinte : ENCRE,
				alpha: alpha * (lu ? melange(0.2, 1, v) : 0.2)
			});
			police(ctx, fonte);
			const l = ctx.measureText(mots[k]).width;
			if (lu && teinte) {
				ctx.globalAlpha = alpha * v;
				ctx.fillStyle = teinte;
				ctx.fillRect(cx, y + n * interligne + 8, l * v, 3);
				ctx.globalAlpha = 1;
			}
			cx += l + espace;
		}
	});
	return { hauteur: lignes.length * interligne, fini: local > (heures[heures.length - 1] ?? 0) + 0.4 };
}

interface Vue {
	d0: number;
	d1: number;
	y: number;
	h: number;
	pousse: number;
	chaleur: number;
	alpha: number;
	x0?: number;
	x1?: number;
}

const echelle = (v: Vue) => {
	const x0 = v.x0 ?? M;
	const x1 = v.x1 ?? LARGEUR - M;
	return (i: number) => x0 + ((i - v.d0) / (v.d1 - v.d0)) * (x1 - x0);
};

function bande(ctx: Ctx, v: Vue, souligne: number[] = [], eclat: (i: number) => number = () => 0) {
	if (v.alpha <= 0) return;
	const x = echelle(v);
	const x0 = v.x0 ?? M;
	const x1 = v.x1 ?? LARGEUR - M;
	const pas = x(1) - x(0);
	const profondeur = (n: number) => v.h * Math.min(1, n / 100);
	const pousse = (i: number) => borne(v.pousse - i);
	ctx.globalAlpha = v.alpha;
	ctx.strokeStyle = FILET;
	ctx.lineWidth = 1;
	for (const mots of [25, 50, 75]) {
		ctx.beginPath();
		ctx.moveTo(x0, v.y + profondeur(mots) + 0.5);
		ctx.lineTo(x1, v.y + profondeur(mots) + 0.5);
		ctx.stroke();
	}
	const teinte = (i: number) => (i < v.chaleur ? couleur(densites[i]) : GRIS);
	if (pas < 1) {
		for (let colonne = Math.floor(x0); colonne < Math.ceil(x1); colonne++) {
			const i0 = Math.max(0, Math.floor(v.d0 + ((colonne - x0) / (x1 - x0)) * (v.d1 - v.d0)));
			const i1 = Math.min(TOTAL, Math.max(i0 + 1, Math.floor(v.d0 + ((colonne + 1 - x0) / (x1 - x0)) * (v.d1 - v.d0))));
			let longueur = 0;
			let meilleure = i0;
			for (let i = i0; i < i1; i++) {
				longueur = Math.max(longueur, phrases[i].n * pousse(i));
				if (densites[i] > densites[meilleure]) meilleure = i;
			}
			if (longueur <= 0) continue;
			ctx.fillStyle = teinte(meilleure);
			ctx.fillRect(colonne, v.y, 1, profondeur(longueur));
		}
	} else {
		const espace = pas >= 8 ? 2 : pas >= 3 ? 1 : 0;
		const premier = Math.max(0, Math.floor(v.d0));
		const dernier = Math.min(TOTAL, Math.ceil(v.d1));
		for (let i = premier; i < dernier; i++) {
			const g = x(i);
			if (g > x1 || g + pas < x0) continue;
			ctx.fillStyle = teinte(i);
			const r = Math.min(4, (pas - espace) / 2);
			const hauteur = profondeur(phrases[i].n) * pousse(i);
			ctx.beginPath();
			ctx.roundRect(g, v.y, Math.max(1, pas - espace), hauteur, [0, 0, r, r]);
			ctx.fill();
			const e = eclat(i);
			if (e > 0) {
				ctx.globalAlpha = v.alpha * e;
				ctx.fillStyle = '#ffffff';
				ctx.fill();
				ctx.globalAlpha = v.alpha;
			}
		}
	}
	for (const i of souligne) {
		ctx.strokeStyle = ENCRE;
		ctx.lineWidth = 2.5;
		const g = x(i);
		ctx.strokeRect(g - 4, v.y - 4, Math.max(pas, 2) + 6, profondeur(phrases[i].n) + 8);
	}
	ctx.globalAlpha = 1;
}

function separations(ctx: Ctx, v: Vue, bas: number, alpha: number) {
	const x = echelle(v);
	ctx.save();
	ctx.globalAlpha = alpha;
	for (const c of chapitres.slice(1)) {
		const g = x(c.debut);
		if (g < M || g > LARGEUR - M) continue;
		const partie = c.debut === FRONTIERE;
		ctx.setLineDash(partie ? [8, 6] : [3, 6]);
		ctx.strokeStyle = partie ? ENCRE : SOURDINE;
		ctx.globalAlpha = alpha * (partie ? 0.9 : 0.5);
		ctx.lineWidth = partie ? 1.5 : 1;
		ctx.beginPath();
		ctx.moveTo(g, v.y - (partie ? 40 : 0));
		ctx.lineTo(g, bas);
		ctx.stroke();
	}
	ctx.restore();
}

function courbeVoix(ctx: Ctx, v: Vue, haut: number, bas: number, revele: number, alpha: number) {
	if (alpha <= 0 || revele <= 0) return;
	const x = echelle(v);
	const y = (d: number) => bas - ((d - debitsExtremes[0]) / (debitsExtremes[1] - debitsExtremes[0])) * (bas - haut);
	const limite = melange(M, LARGEUR - M, revele);
	const ligneMoyenne = y(debitMoyen);
	ctx.save();
	ctx.globalAlpha = alpha;
	ctx.strokeStyle = SOURDINE;
	ctx.lineWidth = 1;
	ctx.beginPath();
	ctx.moveTo(M, ligneMoyenne);
	ctx.lineTo(LARGEUR - M, ligneMoyenne);
	ctx.stroke();
	ctx.beginPath();
	ctx.rect(0, 0, limite, HAUTEUR);
	ctx.clip();
	const pas = Math.max(1, Math.floor((v.d1 - v.d0) / 400));
	for (const c of chapitres) {
		const points: [number, number][] = [];
		for (let i = c.debut; i < c.fin; i += pas) if (debitsLarges[i] > 0) points.push([x(i + 0.5), y(Math.max(debitsExtremes[0], Math.min(debitsExtremes[1], debitsLarges[i])))]);
		if (points.length < 2) continue;
		ctx.beginPath();
		ctx.moveTo(points[0][0], ligneMoyenne);
		for (const [px, py] of points) ctx.lineTo(px, py);
		ctx.lineTo(points[points.length - 1][0], ligneMoyenne);
		ctx.closePath();
		ctx.globalAlpha = alpha * 0.22;
		ctx.fillStyle = VOIX;
		ctx.fill();
		ctx.globalAlpha = alpha;
		ctx.beginPath();
		points.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
		ctx.strokeStyle = VOIX;
		ctx.lineWidth = 3;
		ctx.lineJoin = 'round';
		ctx.stroke();
	}
	ctx.restore();
	return y;
}

function arcs(ctx: Ctx, v: Vue, sol: number, haut: number, t: number, debut: number, alpha: number, actif: string) {
	const x = echelle(v);
	let rang = 0;
	for (const f of faits) {
		for (const c of f.cibles) {
			const progres = doux(segment(t, debut + rang * 0.12, debut + rang * 0.12 + 1.1));
			rang++;
			if (progres <= 0) continue;
			const a = x(f.source + 0.5);
			const b = x(c.i + 0.5);
			const sommet = haut * Math.sqrt((c.i - f.source) / 1600);
			const enAvant = f.id === actif;
			ctx.beginPath();
			const etapes = 80;
			for (let k = 0; k <= etapes * progres; k++) {
				const angle = Math.PI - (k / etapes) * Math.PI;
				const px = (a + b) / 2 + ((b - a) / 2) * Math.cos(angle);
				const py = sol - sommet * Math.sin(angle);
				if (k) ctx.lineTo(px, py);
				else ctx.moveTo(px, py);
			}
			ctx.strokeStyle = PROCES;
			ctx.globalAlpha = alpha * (enAvant ? 1 : 0.45);
			ctx.lineWidth = enAvant ? 3.5 : 1.5;
			ctx.stroke();
			if (enAvant && progres > 0) {
				for (const [px, vu] of [
					[a, 1],
					[b, progres >= 1 ? 1 : 0]
				]) {
					if (!vu) continue;
					ctx.beginPath();
					ctx.arc(px, sol, 6, 0, 2 * Math.PI);
					ctx.fillStyle = PROCES;
					ctx.fill();
				}
			}
			ctx.globalAlpha = 1;
		}
	}
}

function rampe(ctx: Ctx, x: number, y: number, largeur: number, alpha: number) {
	ctx.globalAlpha = alpha;
	for (let k = 0; k < largeur; k++) {
		ctx.fillStyle = couleur((k / largeur) * Math.max(...densites));
		ctx.fillRect(x + k, y, 1, 14);
	}
	ctx.globalAlpha = 1;
}

function compteur(ctx: Ctx, valeur: string, x: number, y: number, p: Police & { couleur?: string; alpha?: number; align?: CanvasTextAlign }) {
	ecrire(ctx, valeur, x, y, { ...p, poids: p.poids ?? 800, etroit: true });
}

function filigrane(ctx: Ctx, t: number) {
	const a = Math.min(segment(t, 5.6, 6.4), 1 - segment(t, DUREE - 6, DUREE - 5.4));
	ecrire(ctx, "L'ÉTRANGER EN UN GRAPHIQUE", M, 76, { taille: 20, poids: 700, etroit: true, couleur: SOURDINE, alpha: a });
	const chapitre = t < 30 ? 'CHAMP LEXICAL DE LA CHALEUR' : t < 37 ? 'LE MEURTRE' : t < 66.5 ? 'LA VOIX' : 'LE PROCÈS';
	if (t > 13) ecrire(ctx, chapitre, LARGEUR - M, 76, { taille: 20, poids: 700, etroit: true, couleur: t < 30 ? couleur(40) : t < 37 ? ENCRE : t < 66.5 ? VOIX : PROCES, alpha: a, align: 'right' });
	ctx.globalAlpha = a;
	ctx.fillStyle = FILET;
	ctx.fillRect(M, 96, LARGEUR - 2 * M, 1);
	ctx.fillStyle = ENCRE;
	ctx.fillRect(M, 95, (LARGEUR - 2 * M) * segment(t, 5.6, DUREE - 5.5), 3);
	ctx.globalAlpha = 1;
}

function sceneOuverture(ctx: Ctx, d: Donnees, t: number) {
	if (t > 5.4) return;
	const a = 1 - doux(segment(t, 4.6, 5.3));
	const debut = debutPiste(0);
	police(ctx, { taille: 104, serif: true, poids: 450 });
	citation(ctx, d, 0, t, debut, M, 640, { taille: 104, largeur: LARGEUR - 2 * M, alpha: a * segment(t, 0.1, 0.6), interligne: 118 });
	ctx.globalAlpha = a * sortie(segment(t, debut + 0.1, debut + 2.2));
	ctx.fillStyle = VOIX;
	const largeur = (LARGEUR - 2 * M) * sortie(segment(t, debut, debut + 2.24));
	ctx.fillRect(M, 520, largeur, 4);
	ctx.globalAlpha = 1;
	ecrire(ctx, 'En 1954, Albert Camus lit son roman L’Étranger pour la radio', M, 900, { taille: 34, poids: 500, couleur: VOIX, alpha: a * sortie(segment(t, 3.1, 3.7)) });
	ecrire(ctx, "L'écrivain ne lit pas toutes les pages à la même vitesse.", M, 980, { taille: 34, poids: 500, alpha: a * sortie(segment(t, 3.6, 4.1)) });
	ecrire(ctx, 'Voici où il ralentit.', M, 1026, { taille: 34, poids: 500, alpha: a * sortie(segment(t, 3.8, 4.3)) });
}

const VUE_LIVRE: Vue = { d0: 0, d1: TOTAL, y: 600, h: 430, pousse: TOTAL + 1, chaleur: TOTAL + 1, alpha: 1 };
const plage = chapitres[PLAGE];

function vueA(t: number): Vue {
	const pousse = melange(0, TOTAL + 40, doux(segment(t, 6.2, 10.6)));
	const chaleur = melange(0, TOTAL + 40, doux(segment(t, 13.6, 16.2)));
	const zoom = doux(segment(t, 17.6, 19.4)) * (1 - doux(segment(t, 28.4, 30)));
	const compresse = doux(segment(t, 17.6, 19.2)) * (1 - doux(segment(t, 28.4, 30)));
	return {
		d0: melange(0, plage.debut - 4, zoom),
		d1: melange(TOTAL, plage.fin + 4, zoom),
		y: melange(600, 400, compresse),
		h: melange(430, 260, compresse),
		pousse,
		chaleur,
		alpha: segment(t, 5.6, 6.2)
	};
}

function sceneLivre(ctx: Ctx, d: Donnees, t: number) {
	if (t < 5.4 || t > 37.2) return;
	const v = t < 30 ? vueA(t) : { ...VUE_LIVRE, alpha: 1 - doux(segment(t, 36.4, 37.2)) };
	const visible = t < 30 ? 1 : v.alpha;
	const lettre = 1 - doux(segment(t, 12.6, 13.2));
	titre(ctx, "L'Étranger d'Albert Camus, une phrase après l'autre", M, 230, t, 6, 13.1, { taille: 76, poids: 780, etroit: true, interligne: 80 });
	const n = Math.round(melange(0, TOTAL, doux(segment(t, 6.2, 10.6))));
	police(ctx, { taille: 120, poids: 800, etroit: true });
	const large = ctx.measureText(nombreFr(n)).width;
	compteur(ctx, nombreFr(n), M, 1170, { taille: 120, alpha: lettre * segment(t, 6, 6.4) });
	ecrire(ctx, 'phrases', M + large + 20, 1170, { taille: 40, poids: 600, couleur: SOURDINE, alpha: lettre * segment(t, 6, 6.4) });
	ecrire(ctx, 'Chaque barre verticale est une phrase.', M, 1240, { taille: 34, poids: 500, alpha: lettre * sortie(segment(t, 7.2, 7.8)) });
	ecrire(ctx, 'Plus elle est longue, plus la barre descend.', M, 1284, { taille: 34, poids: 500, couleur: SOURDINE, alpha: lettre * sortie(segment(t, 8.2, 8.8)) });

	const enZoom = t > 17.6 && t < 30;
	if (!enZoom) separations(ctx, v, v.y + v.h + 20, visible * segment(t, 10.4, 11.2) * (t > 17 ? 1 - segment(t, 17, 17.6) : 1));
	if (t > 29) separations(ctx, v, v.y + v.h + 20, segment(t, 29.6, 30.2) * visible);
	const eclat = (i: number) => {
		if (t < 30 || i < 1186 || i > 1196) return 0;
		const temps = d.temps[1195] ?? [];
		const base = debutPiste(1195);
		return Math.max(0, ...[3, 4, 5, 8].map((k) => 1 - segment(t, base + (temps[k] ?? 0), base + (temps[k] ?? 0) + 0.5)));
	};
	bande(ctx, v, t > 18.6 && t < 28.8 ? [1177] : [], eclat);

	if (t > 13 && t < 30) {
		titre(ctx, 'La chaleur des mots.', M, 230, t, 13.2, 17.5, { taille: 76, poids: 780, etroit: true, couleur: couleur(40) });
		titre(ctx, 'Cette chaleur qui culmine lors du meurtre sur la plage.', M, 230, t, 17.6, 29.9, { taille: 76, poids: 780, etroit: true, interligne: 80 });
		const lexique = ['soleil', 'chaleur', 'brûlant', 'sueur', 'éblouissant', 'lumière'];
		const al = fenetre(t, 14.2, 17.6, 0.4, 0.4);
		let cx = M;
		police(ctx, { taille: 40, serif: true, italique: true });
		lexique.forEach((m, k) => {
			const v2 = ressort(segment(t, 14.4 + k * 0.2, 14.9 + k * 0.2));
			ecrire(ctx, m, cx, 1130 + (1 - v2) * 30, { taille: 40, serif: true, italique: true, couleur: k ? couleur(18 + k * 3) : SOLEIL, alpha: al * borne(v2) });
			police(ctx, { taille: 40, serif: true, italique: true });
			cx += ctx.measureText(m).width + 28;
		});
		ecrire(ctx, 'Aucun mot de chaleur', M, 1220, { taille: 24, couleur: SOURDINE, alpha: al });
		rampe(ctx, M + 250, 1206, 420, al);
		ecrire(ctx, 'le maximum', M + 690, 1220, { taille: 24, couleur: SOURDINE, alpha: al });

		const ac = fenetre(t, 18.6, 29.4, 0.5, 0.6);
		if (ac > 0) {
			citation(ctx, d, 1177, t, debutPiste(1177), M, 760, { taille: 54, largeur: LARGEUR - 2 * M, alpha: ac, interligne: 68 });
			ecrire(ctx, 'Partie 1, chapitre VI. Camus lit.', M, 1250, { taille: 26, poids: 600, couleur: VOIX, alpha: ac });
		}
	}

	if (t > 30) {
		titre(ctx, 'Puis tout bascule.', M, 230, t, 30.1, 36.8, { taille: 76, poids: 780, etroit: true });
		const ac = fenetre(t, 30.3, 36.6, 0.4, 0.6);
		if (ac > 0) citation(ctx, d, 1195, t, debutPiste(1195), M, 1130, { taille: 50, largeur: LARGEUR - 2 * M, alpha: ac, interligne: 62 });
		const x = echelle(v);
		ecrire(ctx, 'Partie 1', x(FRONTIERE) - 16, v.y - 56, { taille: 28, poids: 700, align: 'right', alpha: segment(t, 34.4, 35) * v.alpha });
		ecrire(ctx, 'Partie 2 : la prison, le procès', x(FRONTIERE) + 16, v.y - 56, { taille: 28, poids: 700, alpha: segment(t, 34.8, 35.4) * v.alpha });
	}
}

function sceneVoix(ctx: Ctx, t: number) {
	if (t < 36.8 || t > 49) return;
	const a = Math.min(segment(t, 37, 37.6), 1 - doux(segment(t, 48.2, 49)));
	const v: Vue = { ...VUE_LIVRE, y: 810, h: 250, alpha: a };
	titre(ctx, 'En 1954, Camus lit son roman à la radio.', M, 230, t, 37.1, 48.8, { taille: 76, poids: 780, etroit: true, interligne: 80 });
	separations(ctx, v, v.y + v.h, a * 0.8);
	bande(ctx, v);
	const y = courbeVoix(ctx, v, 440, 720, doux(segment(t, 38.2, 41.8)), a);
	if (!y) return;
	const moyenne = Math.round(melange(0, debitMoyen, sortie(segment(t, 38.4, 40.4))));
	compteur(ctx, `${moyenne}`, M, 1170, { taille: 110, couleur: ENCRE, alpha: a * segment(t, 38.4, 38.9) * (1 - segment(t, 42.6, 43.1)) });
	ecrire(ctx, 'mots par minute en moyenne.', M + 220, 1166, { taille: 36, poids: 600, couleur: SOURDINE, alpha: a * segment(t, 38.8, 39.3) * (1 - segment(t, 42.6, 43.1)) });

	const x = echelle(v);
	const reperes: [number, string, number, number][] = [
		[0, 'La mort de la mère', 42.4, debitEntre(chapitres[0].debut, chapitres[0].fin)],
		[2, 'Raymond, Marie', 43.2, debitEntre(chapitres[2].debut, chapitres[4].fin)],
		[10, "L'attente de l'exécution", 44, debitEntre(chapitres[10].debut, chapitres[10].fin)]
	];
	for (const [c, nom, quand, debit] of reperes) {
		const ch = chapitres[c];
		const fin = c === 2 ? chapitres[4].fin : ch.fin;
		const v2 = ressort(segment(t, quand, quand + 0.5));
		const cx = Math.max(M + 10, Math.min(LARGEUR - M - 10, x((ch.debut + fin) / 2)));
		const cy = y(debit);
		ctx.globalAlpha = a * borne(v2);
		ctx.beginPath();
		ctx.arc(cx, cy, 9 * Math.max(0, v2), 0, 2 * Math.PI);
		ctx.fillStyle = c === 2 ? VOIX : ENCRE;
		ctx.fill();
		ctx.strokeStyle = FOND;
		ctx.lineWidth = 3;
		ctx.stroke();
		ctx.globalAlpha = 1;
		const align: CanvasTextAlign = c === 10 ? 'right' : 'left';
		const ex = c === 0 ? M : c === 10 ? LARGEUR - M : cx - 20;
		const ey = c === 2 ? 390 : 500;
		if (c === 2) {
			ctx.globalAlpha = a * borne(v2);
			ctx.strokeStyle = VOIX;
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.moveTo(cx, ey + 44);
			ctx.lineTo(cx, cy - 12);
			ctx.stroke();
			ctx.globalAlpha = 1;
		}
		ecrire(ctx, `${Math.round(debit)}`, ex, ey, { taille: 52, poids: 800, etroit: true, align, alpha: a * borne(v2), contour: true });
		ecrire(ctx, nom, ex, ey + 32, { taille: 26, poids: 600, couleur: c === 2 ? VOIX : ENCRE, align, alpha: a * borne(v2), contour: true });
	}
	titre(ctx, 'Il ralentit devant la mort.', M, 1180, t, 45, 48.8, { taille: 64, poids: 780, etroit: true, couleur: VOIX });
	ecrire(ctx, 'Calculé sur un total de 2274 phrases chronométrées', M, 1250, { taille: 28, couleur: SOURDINE, alpha: a * segment(t, 45.6, 46.2) });
}

function piste(ctx: Ctx, d: Donnees, t: number, i: number, y: number, nom: string, teinte: string, alpha: number) {
	const debut = debutPiste(i);
	const duree = voix[i]![1] - voix[i]![0];
	const p = segment(t, debut, debut + duree);
	ecrire(ctx, nom, M, y, { taille: 30, poids: 700, couleur: teinte, alpha });
	ecrire(ctx, `${phrases[i].n} mots`, LARGEUR - M, y, { taille: 30, poids: 600, couleur: SOURDINE, alpha, align: 'right' });
	const largeurMax = LARGEUR - 2 * M;
	const echelleSec = largeurMax / 9;
	ctx.globalAlpha = alpha;
	ctx.fillStyle = FILET;
	ctx.fillRect(M, y + 24, largeurMax, 22);
	ctx.fillStyle = teinte;
	ctx.fillRect(M, y + 24, duree * p * echelleSec, 22);
	ctx.globalAlpha = 1;
	const secondes = duree * p;
	if (p > 0) ecrire(ctx, `${nombreFr(secondes, 1)} s`, M + duree * p * echelleSec + 14, y + 44, { taille: 28, poids: 800, etroit: true, alpha });
	return citation(ctx, d, i, t, debut, M, y + 110, { taille: 40, largeur: LARGEUR - 2 * M, alpha: alpha * (p > 0 ? 1 : 0.6), interligne: 50 });
}

function sceneCompare(ctx: Ctx, d: Donnees, t: number) {
	if (t < 48.6 || t > 67) return;
	const a = Math.min(segment(t, 48.8, 49.3), 1 - doux(segment(t, 66.2, 67)));
	titre(ctx, 'Même longueur, autre tempo.', M, 230, t, 48.8, 66.8, { taille: 76, poids: 780, etroit: true });
	piste(ctx, d, t, 2139, 380, "Lent : l'aumônier dans le chapitre de l'exécution", ENCRE, a);
	piste(ctx, d, t, 747, 820, 'Rapide : Raymond et la police', VOIX, a * segment(t, 49.4, 50));
	const ecart = fenetre(t, 64.6, 66.8, 0.5, 0.5);
	if (ecart > 0) {
		ctx.globalAlpha = ecart * 0.94;
		ctx.fillStyle = FOND;
		ctx.fillRect(0, 1150, LARGEUR, 200);
		ctx.globalAlpha = 1;
		const t1 = voix[2139]![1] - voix[2139]![0];
		const t2 = voix[747]![1] - voix[747]![0];
		ecrire(ctx, `${nombreFr(t1 - t2, 1)} secondes d'écart.`, M, 1250, { taille: 64, poids: 800, etroit: true, alpha: ecart });
	}
}

function sceneProces(ctx: Ctx, t: number) {
	if (t < 66.4 || t > 76) return;
	const a = Math.min(segment(t, 66.6, 67.2), 1 - doux(segment(t, 75.2, 76)));
	const v: Vue = { ...VUE_LIVRE, y: 800, h: 320, alpha: a };
	titre(ctx, 'Au procès, dix faits de la 1ʳᵉ partie reviennent contre Meursault.', M, 230, t, 66.7, 75.8, { taille: 72, poids: 780, etroit: true, interligne: 76 });
	separations(ctx, v, v.y + v.h, a * 0.8);
	bande(ctx, v);
	const etapes = faits.map((f) => f.id);
	const actif = etapes[Math.min(etapes.length - 1, Math.max(0, Math.floor((t - 70.4) / 0.5)))];
	arcs(ctx, v, v.y - 8, 400, t, 67.6, a, t > 70.4 ? actif : '');
	const x = echelle(v);
	ecrire(ctx, 'Partie 1 : les faits', M, v.y + v.h + 60, { taille: 28, poids: 700, alpha: a * segment(t, 67.6, 68.2) });
	ecrire(ctx, 'Partie 2 : le procès', x(FRONTIERE) + 16, v.y + v.h + 60, { taille: 28, poids: 700, alpha: a * segment(t, 68, 68.6) });
	const fait = faits.find((f) => f.id === actif);
	if (t > 70.4 && fait) ecrire(ctx, fait.nom, M, v.y + v.h + 130, { taille: 48, serif: true, italique: true, couleur: PROCES, alpha: a });
}

function sceneFin(ctx: Ctx, t: number) {
	if (t < 75.6) return;
	const a = segment(t, 75.8, 76.4) * (1 - segment(t, DUREE - 0.4, DUREE));
	titre(ctx, "L'Étranger,", M, 540, t, 75.9, DUREE + 1, { taille: 84, poids: 800, etroit: true });
	titre(ctx, "une phrase après l'autre", M, 636, t, 76.1, DUREE + 1, { taille: 84, poids: 800, etroit: true });
	ecrire(ctx, 'La chaleur des mots, la voix de Camus, le procès.', M, 760, { taille: 36, poids: 500, couleur: SOURDINE, alpha: a * segment(t, 76.6, 77.2) });
	const lignes = [
		'Texte : Albert Camus, L’Étranger, Gallimard, 1942.',
		'Voix : le roman lu par son auteur, Club d’Essai de la RTF, 1954.',
		'Musique : « Mirage », Kevin MacLeod (incompetech.com), CC BY 4.0.',
		'Analyse, page et montage de la vidéo réalisés avec Claude Code.'
	];
	lignes.forEach((l, k) => ecrire(ctx, l, M, 1120 + k * 42, { taille: 26, couleur: SOURDINE, alpha: a * segment(t, 77.2 + k * 0.2, 77.8 + k * 0.2) }));
	const v: Vue = { ...VUE_LIVRE, y: 860, h: 180, alpha: a * segment(t, 76.2, 77) };
	bande(ctx, v);
}

export function rendre(ctx: Ctx, d: Donnees, temps: number) {
	const t = temps < ARRET ? temps : Math.max(ARRET, temps - PAUSE);
	ctx.fillStyle = FOND;
	ctx.fillRect(0, 0, LARGEUR, HAUTEUR);
	ctx.textBaseline = 'alphabetic';
	sceneOuverture(ctx, d, t);
	sceneLivre(ctx, d, t);
	sceneVoix(ctx, t);
	sceneCompare(ctx, d, t);
	sceneProces(ctx, t);
	sceneFin(ctx, t);
	filigrane(ctx, t);
}
