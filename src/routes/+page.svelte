<script lang="ts">
	import Bande from '$lib/Bande.svelte';
	import Panneau from '$lib/Panneau.svelte';
	import PhraseEntiere from '$lib/PhraseEntiere.svelte';
	import Voix from '$lib/Voix.svelte';
	import { slide } from 'svelte/transition';
	import { cubicInOut } from 'svelte/easing';
	import { lecteur } from '$lib/lecteur.svelte';
	import { AVEC_VOIX, LECTURE_EN_LIGNE } from '$lib/local';
	import { chapitres, debitEntre, debitMoyen, degrade, faits, moyennes, nombre, phrases, reperes, soleils, soleilsPlage } from '$lib/roman';

	let bande: Bande;
	let cadre: HTMLElement;
	let graphique: HTMLElement;
	let avecVoix = $state(false);
	let avecArcs = $state(false);
	let faitActif = $state<string | null>(faits[1].id);
	let repereActif = $state<string | null>('livre');
	let phraseActive = $state<number | null>(null);
	let soleilSeul = $state(false);
	let pointsSoleil = $state(false);
	let niveauZoom = $state(1);
	let hautFenetre = $state(900);
	let hautTete = $state(170);

	const DOCK = 205;
	const hautBande = $derived(Math.max(330, Math.min(640, hautFenetre - hautTete - DOCK - 20)));

	const explication = $derived(
		[
			'La couleur dit la chaleur des mots, la profondeur la longueur de la phrase.',
			avecVoix ? 'La courbe verte : la vitesse de Camus lisant son roman à la radio en 1954.' : '',
			avecArcs ? 'Les arcs relient dix petits faits au moment où le procès les reprend.' : ''
		]
			.filter(Boolean)
			.join(' ')
	);

	function basculerVoix() {
		avecVoix = !avecVoix;
		if (!avecVoix) {
			lecteur.arreter();
			lecteur.enSuite = false;
		} else if (AVEC_VOIX && phraseActive !== null) lecteur.lire(phraseActive);
	}
	const repere = $derived(reperes.find((r) => r.id === repereActif));

	function choisirRepere(id: string) {
		const r = reperes.find((e) => e.id === id);
		repereActif = r ? id : 'livre';
		fermerPhrase();
		if (r) bande.aller(r.debut, r.fin);
		else bande.toutVoir();
	}

	function fermerPhrase() {
		phraseActive = null;
		lecteur.arreter();
		lecteur.enSuite = false;
	}

	let vientDeChoisir = false;

	function clicDehors(e: MouseEvent) {
		const choisie = vientDeChoisir;
		vientDeChoisir = false;
		if (phraseActive === null || choisie) return;
		if (e.composedPath().some((n) => n instanceof Element && n.matches('.dock, .zoom'))) return;
		fermerPhrase();
	}

	function rendreTactile(element: HTMLElement) {
		const recevoir = () => {};
		element.addEventListener('click', recevoir);
		return () => element.removeEventListener('click', recevoir);
	}

	function echapper(e: KeyboardEvent) {
		vientDeChoisir = false;
		if (e.key === 'Escape' && phraseActive !== null) fermerPhrase();
	}

	function ecouter(i: number) {
		if (AVEC_VOIX && avecVoix) lecteur.lire(i, lecteur.enSuite && lecteur.enLecture);
		else {
			lecteur.arreter();
			lecteur.enSuite = false;
			lecteur.index = null;
		}
	}

	lecteur.surPhrase = (i) => {
		phraseActive = i;
		bande.suivre(i);
	};

	function reinitialiser() {
		repereActif = 'livre';
		bande.toutVoir();
	}

	function choisirFait(id: string) {
		faitActif = id;
		choisirRepere('livre');
	}

	const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	function montrer(serre: boolean) {
		const cible = serre ? graphique : cadre;
		cible.scrollIntoView({ block: 'start', behavior: calme() ? 'auto' : 'smooth' });
	}

	function choisirPhrase(i: number) {
		phraseActive = i;
		vientDeChoisir = true;
		ecouter(i);
		const serre = matchMedia('(max-width: 1100px)').matches;
		if (serre || cadre.getBoundingClientRect().bottom > hautFenetre + 8) montrer(serre);
	}

	function allerPhrase(i: number) {
		repereActif = null;
		phraseActive = i;
		vientDeChoisir = true;
		ecouter(i);
		bande.allerPhrase(i);
		montrer(matchMedia('(max-width: 1100px)').matches);
	}
</script>

<svelte:head>
	<title>L'Étranger, la bande thermique</title>
	<meta name="description" content="Le roman d'Albert Camus phrase par phrase : la chaleur des mots, et les petits faits que le procès retourne contre Meursault." />
</svelte:head>

<svelte:window bind:innerHeight={hautFenetre} onclick={clicDehors} onkeydown={echapper} />

<main class:avec-dock={phraseActive !== null} {@attach rendreTactile}>
	<div class="ecran" bind:this={cadre}>
		<div bind:clientHeight={hautTete}>
			<header>
				<h1>L'Étranger, phrase par phrase</h1>
				<p>Chaque tranche est une phrase du roman d'Albert Camus. Plus elle est longue, plus elle descend. Cliquez pour la lire.</p>
			</header>
			<div class="barre">
				<div class="couches" role="group" aria-label="Ajouter au graphique">
					<button class="couche voix" aria-pressed={avecVoix} onclick={basculerVoix}>
						<span class="interrupteur" aria-hidden="true"></span>
						La voix de Camus
					</button>
					<button class="couche arcs" aria-pressed={avecArcs} onclick={() => (avecArcs = !avecArcs)}>
						<span class="interrupteur" aria-hidden="true"></span>
						Les arcs du procès
					</button>
				</div>
				<div class="zoom" role="group" aria-label="Zoom">
					{#if niveauZoom > 1.001}<button class="retablir" onclick={reinitialiser}>Revoir tout le livre</button>{/if}
					<button aria-label="Dézoomer" onclick={() => bande.grossir(0.5)}>−</button>
					<button aria-label="Zoomer" onclick={() => bande.grossir(2)}>+</button>
				</div>
			</div>
			<div class="cle">
				<p>{explication}</p>
				<div class="legende">
					<span>Aucun mot de chaleur</span>
					<span class="rampe" style:background={degrade}></span>
					<span>Maximum du livre</span>
				</div>
			</div>
		</div>

		<div class="graphique" bind:this={graphique}>
			<Bande
				bind:this={bande}
				hauteur={hautBande}
				{faitActif}
				{repereActif}
				{choisirFait}
				{choisirRepere}
				{phraseActive}
				{choisirPhrase}
				{soleilSeul}
				{pointsSoleil}
				{avecArcs}
				{avecVoix}
				surDeplacement={() => (repereActif = null)}
				surZoom={(k) => (niveauZoom = k)}
			/>
		</div>
	</div>

	{#if repere}
		<section class="moment" aria-live="polite">
			<h2>{repere.nom}</h2>
			<p>{repere.note}</p>
			<dl>
				<div><dt>Chaleur pour 1000 mots</dt><dd>{nombre(repere.chaleur)}</dd><dd class="livre">livre : {nombre(moyennes.chaleur)}</dd></div>
				<div><dt>Mots par phrase</dt><dd>{nombre(repere.longueur)}</dd><dd class="livre">livre : {nombre(moyennes.longueur)}</dd></div>
				<div><dt>Mots par minute</dt><dd>{nombre(debitEntre(repere.debut, repere.fin), 0)}</dd><dd class="livre">livre : {nombre(debitMoyen, 0)}</dd></div>
			</dl>
		</section>
	{/if}

	<section class="chaleur" aria-label="La chaleur">
			<p class="these">La chaleur monte à l'enterrement de la mère, culmine au meurtre sur la plage, puis retombe dans la deuxième partie.</p>
			<fieldset class="soleils">
				<legend>Le mot « soleil »</legend>
				<p>{soleils.length} phrases le contiennent, dont {soleilsPlage} dans le chapitre de la plage.</p>
				<label><input type="checkbox" bind:checked={soleilSeul} /> Isoler ces phrases</label>
				<label><input type="checkbox" bind:checked={pointsSoleil} /> Afficher les points jaunes</label>
			</fieldset>
	</section>
	{#if avecVoix}
		<div transition:slide={{ duration: calme() ? 0 : 600, easing: cubicInOut }}>
			<Voix {allerPhrase} />
		</div>
	{/if}
	{#if avecArcs}
		<div transition:slide={{ duration: calme() ? 0 : 600, easing: cubicInOut }}>
			<Panneau {faitActif} {choisirFait} {allerPhrase} />
		</div>
	{/if}

	<footer>
		<details>
			<summary>Les chiffres par chapitre</summary>
			<div class="defile">
				<table>
					<thead>
						<tr><th scope="col">Chapitre</th><th scope="col">Phrases</th><th scope="col">Mots</th><th scope="col">Mots par phrase</th><th scope="col">Chaleur pour 1000 mots</th><th scope="col">Mots par minute</th></tr>
					</thead>
					<tbody>
						{#each chapitres as c (c.debut)}
							<tr>
								<th scope="row">Partie {c.partie}, {c.chapitre}</th>
								<td>{c.fin - c.debut}</td>
								<td>{nombre(c.mots, 0)}</td>
								<td>{nombre(c.longueur)}</td>
								<td>{nombre(c.chaleur)}</td>
								<td>{nombre(debitEntre(c.debut, c.fin), 0)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</details>
		<details>
			<summary>La méthode</summary>
			<p>
				Le texte compte {nombre(phrases.length, 0)} phrases, découpées automatiquement à la ponctuation. Un lexique établi à la main repère les
				mots du soleil, de la chaleur, de la brûlure, de l'éblouissement et de la sueur, qui valent 1, et ceux de la lumière, qui valent 0,6.
			</p>
			<p>
				La couleur d'une phrase tient compte de ses voisines, par une moyenne pondérée, car une phrase seule contient rarement plus d'un de ces
				mots. Quand plusieurs phrases partagent un même pixel, la bande montre la plus longue et la plus chaude.
			</p>
			<p>
				Le débit vient de la lecture du roman par Camus à la radio, enregistrée en trois jours, les 7, 8 et 9 avril 1954. Une reconnaissance vocale donne l'heure de chaque mot, puis le script
				l'aligne sur le texte. Les silences entre les phrases ne comptent pas, et la courbe est lissée sur les phrases voisines.
				Deux phrases sur 2276 n'ont pas de durée. Camus ne lit pas « Les autres aussi, on les… », au chapitre V de la deuxième partie. Le « Ah ! »
				du chapitre IV de la première partie n'a pas pu être séparé du mot qui le précède. Le débit repose donc sur 2274 phrases.
			</p>
			<p>
				Pour des raisons de droits, cette page ne publie ni le texte intégral, seulement les premiers mots de chaque phrase, ni la voix de
				Camus. Seules les mesures tirées de la lecture sont publiées.
			</p>
			<p>Les dix faits et leurs reprises ont été choisis à la lecture. D'autres rapprochements sont possibles.</p>
			<p>Page et analyses réalisées avec Claude Code.</p>
		</details>
		<section class="sources" aria-labelledby="titre-sources">
			<h2 id="titre-sources">Sources</h2>
			<ul>
				<li>Albert Camus, <cite>L'Étranger</cite>, Gallimard, 1942.</li>
				<li>
					Livre audio du roman « L'Étranger », écrit et lu par son auteur Albert Camus, diffusé au Club d'Essai de la RTF en 1954.
					<a href={LECTURE_EN_LIGNE} target="_blank" rel="noopener">À écouter sur YouTube</a>.
				</li>
			</ul>
		</section>
	</footer>
</main>

{#if phraseActive !== null}
	<PhraseEntiere index={phraseActive} fermer={fermerPhrase} {avecVoix} {basculerVoix} />
{/if}

<style>
	main {
		max-width: 1440px;
		margin: 0 auto;
		padding: 0 32px 80px;
	}
	.ecran {
		padding-top: 20px;
		margin-bottom: 28px;
	}
	.avec-dock {
		padding-bottom: 270px;
	}
	header {
		display: grid;
		grid-template-columns: auto minmax(0, 62ch);
		justify-content: space-between;
		align-items: center;
		gap: 10px 48px;
		padding-bottom: 12px;
	}
	h1 {
		font-size: clamp(34px, 3.3vw, 46px);
		font-weight: 750;
		font-stretch: 80%;
		line-height: 1.05;
		letter-spacing: -0.01em;
		text-wrap: balance;
	}
	header p {
		font-size: 15px;
		line-height: 1.45;
		color: var(--sourdine);
	}
	.barre {
		display: flex;
		justify-content: space-between;
		align-items: end;
		gap: 16px;
		border-bottom: 1px solid var(--filet);
	}
	.couches {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		padding-bottom: 8px;
	}
	.couche {
		--teinte: var(--voix);
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 40px;
		padding: 0 16px 0 10px;
		border: 1px solid var(--filet);
		border-radius: 999px;
		font-size: 17px;
		font-weight: 600;
		font-stretch: 92%;
		white-space: nowrap;
		color: var(--sourdine);
		transition:
			border-color 250ms,
			background-color 250ms,
			color 250ms;
	}
	.couche.arcs {
		--teinte: var(--proces);
	}
	.couche:hover {
		background: var(--survol);
		color: var(--encre);
	}
	.couche[aria-pressed='true'] {
		border-color: var(--teinte);
		background: color-mix(in srgb, var(--teinte) 14%, transparent);
		color: var(--encre);
	}
	.interrupteur {
		position: relative;
		width: 30px;
		height: 18px;
		border-radius: 999px;
		background: var(--filet);
		transition: background-color 250ms;
	}
	.interrupteur::after {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--sourdine);
		transition:
			transform 250ms cubic-bezier(0.3, 1.4, 0.5, 1),
			background-color 250ms;
	}
	.couche[aria-pressed='true'] .interrupteur {
		background: var(--teinte);
	}
	.couche[aria-pressed='true'] .interrupteur::after {
		transform: translateX(12px);
		background: var(--fond);
	}
	@media (prefers-reduced-motion: reduce) {
		.couche,
		.interrupteur,
		.interrupteur::after {
			transition: none;
		}
	}
	.zoom {
		display: flex;
		gap: 4px;
		padding-bottom: 6px;
	}
	.zoom button {
		min-width: 36px;
		height: 36px;
		padding: 0;
		border: 1px solid var(--filet);
		border-radius: 4px;
		font-size: 20px;
		color: var(--sourdine);
	}
	.zoom .retablir {
		padding: 0 12px;
		font-size: 15px;
	}
	.zoom button:hover {
		background: var(--survol);
		color: var(--encre);
	}
	.cle {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px 32px;
		min-height: 48px;
		padding: 8px 0;
	}
	.cle p {
		font-size: 17px;
	}
	.legende {
		flex: none;
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 13px;
		color: var(--sourdine);
	}
	.rampe {
		width: 180px;
		height: 10px;
	}
	.moment {
		display: grid;
		grid-template-columns: 250px minmax(0, 1fr) auto;
		gap: 8px 48px;
		align-items: start;
		margin-bottom: 36px;
		padding: 18px 0;
		border-block: 1px solid var(--filet);
	}
	h2 {
		font-size: 24px;
		font-weight: 700;
		font-stretch: 88%;
		line-height: 1.25;
	}
	.moment p {
		max-width: 56ch;
		font-size: 17px;
	}
	dl {
		display: flex;
		gap: 32px;
		margin: 0;
		font-size: 13px;
		color: var(--sourdine);
	}
	dd {
		margin: 0;
	}
	dd:not(.livre) {
		font-size: 24px;
		font-weight: 650;
		line-height: 1.3;
		color: var(--encre);
	}
	.chaleur {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 24px 64px;
		align-items: start;
		margin-bottom: 48px;
	}
	.these {
		max-width: 34ch;
		font-size: 26px;
		font-weight: 600;
		font-stretch: 92%;
		line-height: 1.3;
	}
	.soleils {
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
		font-size: 15px;
		color: var(--sourdine);
	}
	.soleils legend {
		padding: 0;
		font-size: 19px;
		font-weight: 650;
		color: var(--encre);
	}
	.soleils label {
		display: flex;
		align-items: center;
		gap: 8px;
		padding-top: 8px;
		color: var(--encre);
		cursor: pointer;
	}
	.soleils input {
		width: 16px;
		height: 16px;
		margin: 0;
		accent-color: var(--soleil);
	}
	.sources {
		padding-top: 24px;
		color: var(--sourdine);
	}
	.sources h2 {
		font-size: 19px;
		color: var(--encre);
	}
	.sources ul {
		margin: 8px 0 0;
		padding: 0;
		list-style: none;
	}
	.sources a {
		color: var(--voix);
		text-underline-offset: 3px;
	}
	.sources li {
		max-width: 76ch;
		padding: 3px 0;
	}
	footer {
		margin-top: 56px;
		border-top: 1px solid var(--filet);
	}
	details {
		border-bottom: 1px solid var(--filet);
		padding: 14px 0;
	}
	summary {
		cursor: pointer;
		font-weight: 600;
	}
	details p {
		margin-top: 12px;
		max-width: 70ch;
		color: var(--sourdine);
	}
	.defile {
		overflow-x: auto;
	}
	table {
		margin-top: 12px;
		border-collapse: collapse;
		font-size: 15px;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		padding: 6px 24px 6px 0;
		text-align: right;
		font-weight: 400;
		white-space: nowrap;
	}
	th:first-child {
		text-align: left;
	}
	thead th {
		color: var(--sourdine);
	}
	@media (max-width: 1100px) {
		main {
			padding: 0 16px 64px;
		}
		header,
		.moment,
		.chaleur {
			grid-template-columns: minmax(0, 1fr);
		}
		.cle {
			flex-direction: column;
			align-items: start;
		}
		dl {
			flex-wrap: wrap;
			gap: 12px 28px;
		}
	}
	@media (max-width: 640px) {
		.couche {
			font-size: 15px;
		}
		.barre {
			flex-wrap: wrap;
		}
		.rampe {
			width: 90px;
		}
	}
</style>
