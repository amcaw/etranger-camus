<script lang="ts">
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { draw, fade } from 'svelte/transition';
	import { cubicInOut } from 'svelte/easing';
	import { area, easeCubicInOut, line, range, scaleLinear, select, zoom, zoomIdentity, type D3ZoomEvent, type ZoomTransform } from 'd3';
	import { lecteur } from './lecteur.svelte';
	import { CENDRE, chapitres, couleur, debitMoyen, debits, debitsExtremes, debitsLarges, densites, faits, JAUNE, nomChapitre, phrases, reperes, soleils } from './roman';

	interface Props {
		faitActif: string | null;
		repereActif: string | null;
		choisirFait: (id: string) => void;
		choisirRepere: (id: string) => void;
		phraseActive: number | null;
		choisirPhrase: (i: number) => void;
		surDeplacement: () => void;
		surZoom: (k: number) => void;
		hauteur: number;
		soleilSeul: boolean;
		pointsSoleil: boolean;
		avecArcs: boolean;
		avecVoix: boolean;
	}
	let { faitActif, repereActif, choisirFait, choisirRepere, phraseActive, choisirPhrase, surDeplacement, surZoom, hauteur, soleilSeul, pointsSoleil, avecArcs, avecVoix }: Props = $props();

	const TOTAL = phrases.length;
	const MARGE = 12;
	const LARGEUR_MAX_TRANCHE = 28;
	const LONGUEUR_MAX = 100;
	const ENTETE = 28;
	const PIED = 64;
	const ESPACE = 16;
	const FRONTIERE = chapitres.find((c) => c.partie === 2)!.debut;

	let surface: HTMLDivElement;
	let canevas: HTMLCanvasElement;
	let largeur = $state(0);
	let transformation = $state.raw<ZoomTransform>(zoomIdentity);
	let survol = $state<number | null>(null);
	let faitSurvole = $state<string | null>(null);
	let pointeur = $state({ x: 0, y: 0 });
	let curseur = $state(0);

	const etroit = $derived(largeur < 640);
	const utile = $derived(hauteur - ENTETE - ESPACE - PIED);
	const calme = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const ouverture = new Tween(0, { duration: 700, easing: cubicInOut });
	$effect(() => {
		ouverture.set(avecArcs || avecVoix ? 1 : 0, { duration: calme() ? 0 : 700 });
	});
	const revele = new Tween(0, { easing: cubicInOut });
	$effect(() => {
		if (avecVoix) revele.set(1, { duration: calme() ? 0 : 1500, delay: calme() ? 0 : 200 });
		else revele.set(0, { duration: 0 });
	});
	const hautArcs = $derived(Math.round(utile * 0.46 * ouverture.current));
	const hautPhrases = $derived(utile - hautArcs);
	const axe = $derived(ENTETE + hautArcs + ESPACE);
	const bas = $derived(axe + hautPhrases);

	const echelle = $derived(scaleLinear([0, TOTAL], [MARGE, Math.max(largeur - MARGE, MARGE + 1)]));
	const x = $derived(transformation.rescaleX(echelle));
	const profondeur = $derived(scaleLinear([0, LONGUEUR_MAX], [0, hautPhrases]));
	const pas = $derived(x(1) - x(0));
	const frontiere = $derived(x(FRONTIERE));
	const zoomMax = $derived(Math.max(1, (LARGEUR_MAX_TRANCHE * TOTAL) / Math.max(1, largeur - 2 * MARGE)));

	const comportement = zoom<HTMLDivElement, unknown>()
		.filter((e: Event) => {
			if (e.type === 'wheel') {
				const molette = e as WheelEvent;
				return molette.ctrlKey || molette.metaKey;
			}
			if (e.type.startsWith('touch')) return transformation.k > 1 || (e as TouchEvent).touches.length > 1;
			return !(e as MouseEvent).button;
		})
		.on('zoom', (e: D3ZoomEvent<HTMLDivElement, unknown>) => {
			transformation = e.transform;
			surZoom(e.transform.k);
			if (e.sourceEvent) surDeplacement();
		});

	const duree = () => (calme() ? 0 : 900);

	function viser(t: ZoomTransform, ms = duree()) {
		const etendue: [[number, number], [number, number]] = [
			[0, 0],
			[largeur, hauteur]
		];
		const cible = comportement.constrain()(t, etendue, etendue);
		const s = select(surface);
		if (ms) s.transition().duration(ms).ease(easeCubicInOut).call(comportement.transform, cible);
		else s.interrupt().call(comportement.transform, cible);
	}

	export function aller(debut: number, fin: number) {
		const portee = echelle(fin) - echelle(debut);
		const k = Math.max(1, Math.min(zoomMax, (largeur * 0.88) / portee));
		const centre = (echelle(debut) + echelle(fin)) / 2;
		viser(zoomIdentity.translate(largeur / 2 - k * centre, 0).scale(k));
	}

	export function allerPhrase(i: number) {
		const demi = etroit ? 14 : 30;
		curseur = i;
		survol = null;
		aller(Math.max(0, i - demi), Math.min(TOTAL, i + demi + 1));
	}

	export function suivre(i: number) {
		curseur = i;
		const position = x(i + 0.5);
		if (transformation.k <= 1.001 || (position > 0 && position < largeur * 0.88)) return;
		const { k } = transformation;
		viser(zoomIdentity.translate(largeur * 0.15 - k * echelle(i), 0).scale(k), duree() / 2);
	}

	export function toutVoir() {
		viser(zoomIdentity);
	}

	export function grossir(facteur: number) {
		const k = Math.max(1, Math.min(zoomMax, transformation.k * facteur));
		const centre = transformation.invertX(largeur / 2);
		viser(zoomIdentity.translate(largeur / 2 - k * centre, 0).scale(k), duree() / 3);
	}

	onMount(() => {
		const s = select(surface);
		s.call(comportement).on('dblclick.zoom', null);
		return () => s.on('.zoom', null);
	});

	let largeurPrecedente = 0;
	$effect(() => {
		if (!largeur) return;
		const etendue: [[number, number], [number, number]] = [
			[0, 0],
			[largeur, hauteur]
		];
		comportement.extent(etendue).translateExtent(etendue).scaleExtent([1, zoomMax]);
		if (largeurPrecedente && largeurPrecedente !== largeur) {
			const { k, x: tx } = select(surface).property('__zoom') as ZoomTransform;
			viser(zoomIdentity.translate((tx * largeur) / largeurPrecedente, 0).scale(Math.min(k, zoomMax)), 0);
		}
		largeurPrecedente = largeur;
	});

	function peindreSoleils(contexte: CanvasRenderingContext2D, ratio: number, espace: number) {
		contexte.fillStyle = JAUNE;
		for (const i of soleils) {
			const epaisseur = Math.max(2 * ratio, Math.round(pas * ratio) - espace);
			const gauche = pas < 2 ? x(i + 0.5) * ratio - epaisseur / 2 : x(i) * ratio;
			contexte.fillRect(Math.round(gauche), 0, epaisseur, profondeur(phrases[i].n) * ratio);
		}
	}

	$effect(() => {
		const contexte = canevas.getContext('2d');
		if (!contexte || !largeur) return;
		const ratio = window.devicePixelRatio || 1;
		const pixels = Math.round(largeur * ratio);
		const hautPixels = Math.round(hautPhrases * ratio);
		if (canevas.width !== pixels) canevas.width = pixels;
		if (canevas.height !== hautPixels) canevas.height = hautPixels;
		contexte.clearRect(0, 0, pixels, hautPixels);

		const pasPixels = pas * ratio;
		if (pasPixels < 1) {
			const depart = Math.max(0, Math.floor(x(0) * ratio));
			const arrivee = Math.min(pixels, Math.ceil(x(TOTAL) * ratio));
			for (let colonne = depart; colonne < arrivee; colonne++) {
				const i0 = Math.max(0, Math.floor(x.invert(colonne / ratio)));
				const i1 = Math.min(TOTAL, Math.max(i0 + 1, Math.floor(x.invert((colonne + 1) / ratio))));
				let longueur = 0;
				let chaleur = 0;
				for (let i = i0; i < i1; i++) {
					longueur = Math.max(longueur, phrases[i].n);
					chaleur = Math.max(chaleur, densites[i]);
				}
				contexte.fillStyle = soleilSeul ? CENDRE : couleur(chaleur);
				contexte.fillRect(colonne, 0, 1, profondeur(longueur) * ratio);
			}
			if (soleilSeul) peindreSoleils(contexte, ratio, 0);
			return;
		}

		const espace = pas >= 8 ? 2 * ratio : pas >= 3 ? ratio : 0;
		const premier = Math.max(0, Math.floor(x.invert(0)));
		const dernier = Math.min(TOTAL, Math.ceil(x.invert(largeur)));
		for (let i = premier; i < dernier; i++) {
			const gauche = Math.round(x(i) * ratio);
			const droite = Math.round(x(i + 1) * ratio);
			contexte.fillStyle = soleilSeul ? CENDRE : couleur(densites[i]);
			contexte.fillRect(gauche, 0, Math.max(1, droite - gauche - espace), profondeur(phrases[i].n) * ratio);
		}
		if (soleilSeul) peindreSoleils(contexte, ratio, espace);
	});

	const arcs = $derived(
		(avecArcs ? faits : []).flatMap((f) =>
			f.cibles.map((c) => {
				const a = x(f.source + 0.5);
				const b = x(c.i + 0.5);
				const sommet = hautArcs * Math.sqrt((c.i - f.source) / 1600);
				return { fait: f.id, a, b, chemin: `M${a},${axe - 4}A${(b - a) / 2},${sommet} 0 0 1 ${b},${axe - 4}` };
			})
		)
	);
	const yVoix = $derived(scaleLinear(debitsExtremes, [axe - 18, ENTETE + 8]).clamp(true));
	const pointsVoix = $derived.by(() => {
		if (!avecVoix) return [];
		const valeurs = pas < 4 ? debitsLarges : debits;
		const saut = Math.max(1, Math.floor(1 / pas));
		const premier = Math.max(0, Math.floor(x.invert(0)) - saut);
		const dernier = Math.min(TOTAL, Math.ceil(x.invert(largeur)) + saut);
		return range(premier, dernier, saut).map((i) => ({ i, c: phrases[i].c, v: valeurs[i] }));
	});
	const trace = { defini: (p: { v: number; c: number }, k: number, l: { c: number }[]) => p.v > 0 && (k === 0 || l[k - 1].c === p.c) };
	const ligneVoix = $derived(
		line<(typeof pointsVoix)[number]>((p) => x(p.i + 0.5), (p) => yVoix(p.v)).defined((p, k, l) => trace.defini(p, k, l as typeof pointsVoix))(pointsVoix) ?? ''
	);
	const aireVoix = $derived(
		area<(typeof pointsVoix)[number]>((p) => x(p.i + 0.5), yVoix(debitMoyen), (p) => yVoix(p.v)).defined((p, k, l) => trace.defini(p, k, l as typeof pointsVoix))(pointsVoix) ?? ''
	);
	const faitEnAvant = $derived(faitSurvole ?? faitActif);

	function sansCollision<T extends { x: number; texte: string; prioritaire?: boolean }>(liste: T[], corps: number, ancre: 'debut' | 'milieu') {
		const places: [number, number][] = [];
		return [...liste]
			.sort((a, b) => Number(b.prioritaire ?? false) - Number(a.prioritaire ?? false))
			.flatMap((e) => {
				const l = e.texte.length * corps * 0.58;
				const voulu = ancre === 'milieu' ? e.x - l / 2 : e.x;
				const gauche = Math.max(MARGE, Math.min(largeur - MARGE - l, voulu));
				if (places.some(([g, d]) => gauche < d + 12 && gauche + l > g - 12)) return [];
				places.push([gauche, gauche + l]);
				return [{ ...e, gauche }];
			});
	}

	const etiquettesChapitres = $derived(
		sansCollision(
			chapitres
				.map((c) => {
					const g = x(c.debut);
					return {
						cle: c.debut,
						trait: g,
						x: Math.max(g + 6, MARGE),
						droite: x(c.fin),
						texte: c.chapitre === 'I' || g < MARGE ? `Partie ${c.partie}, ${c.chapitre}` : c.chapitre,
						prioritaire: c.chapitre === 'I' || g < MARGE
					};
				})
				.filter((c) => c.droite > 60 && c.x < largeur - 20),
			13,
			'debut'
		)
	);

	const etiquettesReperes = $derived(
		sansCollision(
			reperes
				.map((r) => ({
					id: r.id,
					x: (Math.max(x(r.debut), 0) + Math.min(x(r.fin), largeur)) / 2,
					g: x(r.debut),
					d: x(r.fin),
					texte: r.nom,
					prioritaire: r.id === repereActif
				}))
				.filter((r) => r.d > 0 && r.g < largeur),
			15,
			'milieu'
		)
	);

	const rayonSoleil = $derived(Math.max(3, Math.min(7, 2.6 + pas * 0.3)));
	const disques = $derived(
		(pointsSoleil ? soleils : [])
			.map((i) => ({ i, cx: pas < 2 ? x(i + 0.5) : x(i) + (pas - (pas >= 8 ? 2 : pas >= 3 ? 1 : 0)) / 2, cy: axe + profondeur(phrases[i].n) + rayonSoleil + 2 }))
			.filter((d) => d.cx > -10 && d.cx < largeur + 10)
	);

	function soleilSous(px: number, py: number): number | null {
		let choisi: number | null = null;
		let ecart = rayonSoleil + 4;
		for (const d of disques) {
			const distance = Math.hypot(d.cx - px, d.cy - py);
			if (distance < ecart) {
				ecart = distance;
				choisi = d.i;
			}
		}
		return choisi;
	}

	const TOLERANCE = 4;
	function phraseSous(px: number, py: number): number | null {
		if (py < (avecVoix && !avecArcs ? ENTETE : axe - 8) || py > bas + 8) return null;
		const soleil = soleilSous(px, py);
		if (soleil !== null) return soleil;
		const directe = Math.floor(x.invert(px));
		if (pas < 2 * TOLERANCE) {
			const profondeurVisee = py - axe;
			const premier = Math.max(0, Math.floor(x.invert(px - TOLERANCE)));
			const dernier = Math.min(TOTAL - 1, Math.floor(x.invert(px + TOLERANCE)));
			let meilleure: number | null = null;
			for (let i = premier; i <= dernier; i++) {
				if (profondeur(phrases[i].n) < profondeurVisee) continue;
				if (meilleure === null || Math.abs(i - directe) < Math.abs(meilleure - directe)) meilleure = i;
			}
			if (meilleure !== null) return meilleure;
		}
		return directe >= 0 && directe < TOTAL ? directe : null;
	}

	function bouger(e: PointerEvent) {
		const cadre = surface.getBoundingClientRect();
		pointeur = { x: e.clientX - cadre.left, y: e.clientY - cadre.top };
		faitSurvole = (e.target as Element).getAttribute('data-fait');
		survol = faitSurvole ? null : phraseSous(pointeur.x, pointeur.y);
	}

	function quitter() {
		survol = null;
		faitSurvole = null;
	}

	function cliquer(e: MouseEvent) {
		const id = (e.target as Element).getAttribute('data-fait');
		if (id) {
			choisirFait(id);
			return;
		}
		const cadre = surface.getBoundingClientRect();
		const i = phraseSous(e.clientX - cadre.left, e.clientY - cadre.top);
		if (i === null) return;
		curseur = i;
		choisirPhrase(i);
	}

	function voirPartie(e: MouseEvent, debut: number, fin: number) {
		e.stopPropagation();
		surDeplacement();
		aller(debut, fin);
	}

	function clavier(e: KeyboardEvent) {
		if (e.target !== surface) return;
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			choisirPhrase(curseur);
			return;
		}
		const sauts: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, PageDown: 25, PageUp: -25, Home: -TOTAL, End: TOTAL };
		const saut = sauts[e.key];
		if (saut === undefined) return;
		e.preventDefault();
		curseur = Math.max(0, Math.min(TOTAL - 1, curseur + saut));
		survol = curseur;
		const position = x(curseur + 0.5);
		if (position < 0 || position > largeur) {
			const { k } = transformation;
			viser(zoomIdentity.translate(largeur / 2 - k * echelle(curseur), 0).scale(k), 0);
		}
		pointeur = { x: x(curseur + 0.5), y: axe + 24 };
	}

	const dite = $derived(phrases[survol ?? curseur]);
	const LARGEUR_BULLE = 250;
	const gaucheBulle = $derived(Math.max(4, Math.min(largeur - LARGEUR_BULLE - 4, pointeur.x + (pointeur.x > largeur - LARGEUR_BULLE - 24 ? -LARGEUR_BULLE - 14 : 14))));
</script>

<div
	class="surface"
	bind:this={surface}
	bind:clientWidth={largeur}
	style:height="{hauteur}px"
	class:deplacable={transformation.k > 1}
	role="slider"
	tabindex="0"
	aria-label="Le roman phrase par phrase. Flèches gauche et droite pour avancer d'une phrase, Entrée pour la lire."
	aria-valuemin={1}
	aria-valuemax={TOTAL}
	aria-valuenow={(survol ?? curseur) + 1}
	aria-valuetext="{dite.e} {dite.n} mots, {nomChapitre(dite.c)}"
	onpointermove={bouger}
	onpointerdown={bouger}
	onpointerleave={quitter}
	onblur={quitter}
	onclick={cliquer}
	onkeydown={clavier}
>
	<canvas bind:this={canevas} style:top="{axe}px" style:height="{hautPhrases}px"></canvas>
	{#if largeur}
		<svg width={largeur} height={hauteur} aria-hidden="true">
			{#each [25, 50, 75] as mots (mots)}
				<line class="filet" x1="0" x2={largeur} y1={axe + profondeur(mots)} y2={axe + profondeur(mots)} />
				<text class="mesure" x={largeur - 4} y={axe + profondeur(mots) - 5} text-anchor="end">{mots} mots</text>
			{/each}

			{#each chapitres.slice(1) as c (c.debut)}
				{@const limite = x(c.debut)}
				{#if limite > 0 && limite < largeur}
					<line
						class="separation"
						class:partie={c.chapitre === 'I'}
						x1={limite}
						x2={limite}
						y1={c.chapitre === 'I' ? 0 : axe}
						y2={bas + 60}
					/>
				{/if}
			{/each}

			{#each etiquettesReperes as r (r.id)}
				<line class="repere" class:actif={r.id === repereActif} x1={r.g + 2} x2={Math.max(r.g + 4, r.d - 2)} y1={bas + 4} y2={bas + 4} />
			{/each}

			{#if avecVoix}
				<g transition:fade={{ duration: calme() ? 0 : 400 }}>
					<clipPath id="devoile"><rect x="0" y="0" width={largeur * revele.current} height={hauteur} /></clipPath>
					<line class="moyenne" x1="0" x2={largeur} y1={yVoix(debitMoyen)} y2={yVoix(debitMoyen)} />
					<g clip-path="url(#devoile)">
						<path class="aire-voix" d={aireVoix} />
						<path class="ligne-voix" d={ligneVoix} />
					</g>
					<text class="mesure" x={largeur - 4} y={ENTETE + 14} text-anchor="end">ligne grise : moyenne, {Math.round(debitMoyen)} mots/min</text>
					<text class="sens" x="4" y={ENTETE + 14}>Camus lit plus vite ↑</text>
					<text class="sens" x="4" y={axe - 8}>Camus lit plus lentement ↓</text>
				</g>
			{/if}
			{#each arcs as arc, i (i)}
				<path
					class="arc"
					class:avant={arc.fait === faitEnAvant}
					d={arc.chemin}
					in:draw={{ delay: calme() ? 0 : 300 + i * 60, duration: calme() ? 0 : 900, easing: cubicInOut }}
					out:fade={{ duration: calme() ? 0 : 250 }}
				/>
			{/each}
			{#each arcs as arc, i (i)}
				<path class="prise" data-fait={arc.fait} d={arc.chemin} />
				{#if arc.fait === faitEnAvant}
					<circle cx={arc.a} cy={axe - 4} r="4" />
					<circle cx={arc.b} cy={axe - 4} r="4" />
				{/if}
			{/each}

			{#each disques as d (d.i)}
				<circle class="soleil" cx={d.cx} cy={d.cy} r={rayonSoleil} />
			{/each}

			{#if phraseActive !== null && lecteur.index === phraseActive && (lecteur.enLecture || lecteur.enSuite)}
				<rect
					class="lue"
					x={x(phraseActive) - (pas < 4 ? 1 : 0)}
					y={axe}
					width={Math.max(pas, 1) + (pas < 4 ? 2 : 0)}
					height={profondeur(phrases[phraseActive].n) * lecteur.avancement}
				/>
				<path class="tete" d="M{x(phraseActive + 0.5)},{axe - 3}l-6,-9h12z" />
			{/if}
			{#if phraseActive !== null}
				<rect
					class="choisie"
					x={x(phraseActive) - 2}
					y={axe - 2}
					width={Math.max(pas, 1) + 3}
					height={profondeur(phrases[phraseActive].n) + 4}
				/>
			{/if}
			{#if survol !== null}
				<rect class="visee" x={x(survol) - 1} y={axe - 1} width={Math.max(pas, 1) + 1} height={profondeur(dite.n) + 2} />
			{/if}

			{#each etiquettesChapitres as c (c.cle)}
				<text class="chapitre" x={c.gauche} y={bas + 54}>{c.texte}</text>
			{/each}
		</svg>
		{#if frontiere > 0 && frontiere < largeur}
			{#if frontiere > 90}
				<button class="partie-nom" style:right="{largeur - frontiere + 10}px" aria-label="Voir la partie 1" onclick={(e) => voirPartie(e, 0, FRONTIERE)}>
					<span aria-hidden="true">←</span> Partie 1
				</button>
			{/if}
			{#if largeur - frontiere > 90}
				<button class="partie-nom" style:left="{frontiere + 10}px" aria-label="Voir la partie 2" onclick={(e) => voirPartie(e, FRONTIERE, TOTAL)}>
					Partie 2 <span aria-hidden="true">→</span>
				</button>
			{/if}
		{/if}
		{#each etiquettesReperes as r (r.id)}
			<button
				class="nom"
				class:actif={r.id === repereActif}
				tabindex="-1"
				style:left="{r.gauche}px"
				style:top="{bas + 8}px"
				onclick={(e) => {
					e.stopPropagation();
					choisirRepere(r.id);
				}}>{r.texte}</button
			>
		{/each}
		{#if survol !== null}
			<div class="bulle" style:left="{gaucheBulle}px" style:top="{pointeur.y + 18}px" style:width="{LARGEUR_BULLE}px">
				<strong>{dite.e}</strong>
				<span>{dite.n} {dite.n > 1 ? 'mots' : 'mot'}</span>
				<span>{nomChapitre(dite.c)}</span>
				{#if avecVoix && debits[survol]}<span>Voix : {Math.round(debits[survol])} mots par minute dans ce passage</span>{/if}
				{#if dite.m.length}<span>Chaleur : {dite.m.join(', ')}</span>{/if}
			</div>
		{:else if faitSurvole}
			<div class="bulle" style:left="{gaucheBulle}px" style:top="{pointeur.y + 18}px">
				<strong>{faits.find((f) => f.id === faitSurvole)?.nom}</strong>
			</div>
		{/if}
	{/if}
</div>

<style>
	.surface {
		position: relative;
		width: 100%;
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
	}
	.deplacable {
		cursor: grab;
	}
	.deplacable:active {
		cursor: grabbing;
	}
	canvas {
		position: absolute;
		left: 0;
		width: 100%;
	}
	svg {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.filet {
		stroke: var(--filet);
	}
	.mesure,
	.chapitre {
		fill: var(--sourdine);
		font-size: 13px;
	}
	.mesure,
	.chapitre {
		paint-order: stroke;
		stroke: var(--fond);
		stroke-width: 4px;
	}
	.separation {
		stroke: var(--sourdine);
		stroke-dasharray: 3 5;
		opacity: 0.55;
	}
	.separation.partie {
		stroke: var(--encre);
		stroke-width: 1.5;
		stroke-dasharray: 7 5;
		opacity: 0.85;
	}
	.repere {
		stroke: var(--sourdine);
		stroke-width: 2;
	}
	.repere.actif {
		stroke: var(--encre);
	}
	.aire-voix {
		fill: var(--voix);
		opacity: 0.22;
	}
	.ligne-voix {
		fill: none;
		stroke: var(--voix);
		stroke-width: 2;
		stroke-linejoin: round;
	}
	.moyenne {
		stroke: var(--sourdine);
		stroke-width: 1;
	}
	.sens {
		fill: var(--encre);
		font-size: 13px;
		paint-order: stroke;
		stroke: var(--fond);
		stroke-width: 4px;
	}
	.arc {
		fill: none;
		stroke: var(--proces);
		stroke-width: 1;
		opacity: 0.32;
		transition: opacity 150ms;
	}
	.arc.avant {
		stroke-width: 2;
		opacity: 1;
	}
	.prise {
		fill: none;
		stroke: transparent;
		stroke-width: 14;
		pointer-events: stroke;
		cursor: pointer;
	}
	circle {
		fill: var(--proces);
		stroke: var(--fond);
		stroke-width: 2;
		pointer-events: none;
	}
	circle.soleil {
		fill: var(--soleil);
		stroke-width: 1.5;
	}
	.choisie {
		fill: none;
		stroke: var(--proces);
		stroke-width: 2;
	}
	.lue,
	.tete {
		fill: var(--proces);
	}
	.visee {
		fill: none;
		stroke: var(--encre);
		stroke-width: 1.5;
	}
	.partie-nom {
		position: absolute;
		top: 0;
		padding: 2px 4px;
		background: var(--fond);
		font-size: 15px;
		font-weight: 600;
		line-height: 1.4;
		white-space: nowrap;
	}
	.partie-nom:hover {
		color: var(--proces);
	}
	.nom {
		position: absolute;
		padding: 4px 0;
		background: var(--fond);
		font-size: 15px;
		font-weight: 600;
		line-height: 1.2;
		white-space: nowrap;
		color: var(--sourdine);
	}
	.nom:hover,
	.nom.actif {
		color: var(--encre);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.bulle {
		position: absolute;
		z-index: 2;
		pointer-events: none;
		display: grid;
		padding: 8px 12px;
		border-radius: 4px;
		background: #f3f5f7;
		color: #3b424b;
		font-size: 14px;
		line-height: 1.4;
	}
	.bulle strong {
		color: #14171b;
		font-size: 15px;
	}
</style>
