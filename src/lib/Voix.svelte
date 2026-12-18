<script lang="ts">
	import { randomLcg, scaleLinear } from 'd3';
	import { AVEC_VOIX, LECTURE_EN_LIGNE } from './local';
	import { chapitres, debitEntre, debitMoyen, densites, phrases, voix } from './roman';

	let { allerPhrase }: { allerPhrase: (i: number) => void } = $props();

	const THEMES = [
		'La mort de la mère',
		'Le bain avec Marie, le dimanche',
		'Raymond, le voisin',
		'Raymond et la police',
		'Marie parle de mariage',
		'La plage et le meurtre',
		"Le juge d'instruction",
		'La prison',
		'Les témoins au procès',
		'Le réquisitoire',
		"L'attente de l'exécution"
	];
	const MORT = new Set([0, 9, 10]);
	const PALIERS: [string, number, number][] = [
		['Froid : la moitié du livre', 0, 0.5],
		['Tiède', 0.5, 0.75],
		['Chaud', 0.75, 0.9],
		['Très chaud', 0.9, 0.97],
		['Brûlant : 3 % du livre', 0.97, 1]
	];
	const exemple = (i: number, nom: string) => ({ i, nom, mots: phrases[i].n, secondes: voix[i]![1] - voix[i]![0] });
	const EXEMPLES = [exemple(2139, "Lente : l'aumônier"), exemple(747, "Rapide : Raymond et l'agent")];

	function debitDe(liste: number[]) {
		let mots = 0;
		let secondes = 0;
		for (const i of liste) {
			mots += phrases[i].n;
			secondes += voix[i]![1] - voix[i]![0];
		}
		return (60 * mots) / secondes;
	}

	function marge(liste: number[]): [number, number] {
		const blocs: number[][] = [];
		for (let k = 0; k < liste.length; k += 10) blocs.push(liste.slice(k, k + 10));
		const hasard = randomLcg(0.42);
		const tirages = Array.from({ length: 400 }, () => debitDe(blocs.flatMap(() => blocs[Math.floor(hasard() * blocs.length)]))).sort((a, b) => a - b);
		return [tirages[10], tirages[389]];
	}

	const lues = phrases.flatMap((_, i) => (voix[i] ? [i] : []));
	const parChapitre = chapitres.map((c, k) => {
		const liste = lues.filter((i) => phrases[i].c === k);
		return { nom: THEMES[k], detail: `${c.partie}, ${c.chapitre}`, v: debitEntre(c.debut, c.fin), m: marge(liste), fort: MORT.has(k), debut: c.debut };
	});
	const parChaleur = (() => {
		const rang = [...lues].sort((a, b) => densites[a] - densites[b]);
		return PALIERS.map(([nom, a, b]) => {
			const liste = rang.slice(Math.floor(a * rang.length), Math.floor(b * rang.length)).sort((p, q) => p - q);
			return { nom, v: debitDe(liste), m: marge(liste) };
		});
	})();

	const position = scaleLinear([185, 275], [0, 100]);
	const moyenne = `${position(debitMoyen)}%`;
</script>

{#snippet trait(v: number, m: [number, number], fort: boolean)}
	<span class="piste">
		<span class="repere" style:left={moyenne}></span>
		<span class="marge" style:left="{position(m[0])}%" style:width="{position(m[1]) - position(m[0])}%" class:fort></span>
		<span class="point" style:left="{position(v)}%" class:fort></span>
	</span>
	<span class="valeur">{Math.round(v)}</span>
{/snippet}

<section aria-labelledby="titre-voix">
	<div class="these">
		<p class="etiquette">Une hypothèse</p>
		<h2 id="titre-voix">Camus ralentit devant la mort</h2>
		<p>
			Il lit lentement la veillée et l'enterrement de la mère, le réquisitoire et l'attente de l'exécution : environ 205 mots par minute. Il
			accélère dans la vie ordinaire, avec Raymond et Marie : environ 250. La dernière page descend à {Math.round(debitEntre(phrases.length - 15, phrases.length))}.
		</p>
		<p>
			La chaleur le freine aussi. Plus un passage parle de soleil et de lumière, plus il ralentit. Le meurtre, lui, est lu à
			{Math.round(debitEntre(1150, 1196))} mots par minute, presque la moyenne : pas d'emballement sur la plage.
		</p>
		{#if AVEC_VOIX}
			<div class="ecouter">
				<p>Écouter deux phrases de même longueur :</p>
				{#each EXEMPLES as e (e.i)}
					<button onclick={() => allerPhrase(e.i)}>{e.nom}, {e.mots} mots en {e.secondes.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} secondes</button>
				{/each}
			</div>
		{:else}
			<p class="droits">
				Pour des raisons de droits, la voix de Camus n'est pas diffusée sur cette page. Seules les mesures tirées de sa lecture le sont.
				<a href={LECTURE_EN_LIGNE} target="_blank" rel="noopener">Écouter la lecture sur YouTube</a>.
			</p>
		{/if}
	</div>

	<div class="preuves">
		<div>
			<h3>Mots par minute, chapitre par chapitre</h3>
			<ul>
				{#each parChapitre as c (c.debut)}
					<li><span class="nom" class:fort={c.fort}>{c.nom} <small>{c.detail}</small></span>{@render trait(c.v, c.m, c.fort)}</li>
				{/each}
			</ul>
		</div>
		<div>
			<h3>Mots par minute, du plus froid au plus chaud</h3>
			<ul>
				{#each parChaleur as c (c.nom)}
					<li><span class="nom">{c.nom}</span>{@render trait(c.v, c.m, false)}</li>
				{/each}
			</ul>
		</div>
		<p class="reserve">
			Le trait vertical marque la moyenne du livre, les barres l'incertitude. C'est une piste, pas une preuve : l'idée est venue en regardant
			ces chiffres. La lecture a été diffusée en trois émissions, peut-être enregistrées à des moments différents, et l'effet de la chaleur reste léger.
		</p>
	</div>
</section>

<style>
	section {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
		gap: 32px 72px;
		align-items: start;
		margin-bottom: 44px;
	}
	.etiquette {
		color: var(--voix);
		font-size: 17px;
		font-weight: 600;
	}
	h2 {
		font-size: clamp(28px, 2.8vw, 40px);
		font-weight: 700;
		font-stretch: 84%;
		line-height: 1.1;
		text-wrap: balance;
	}
	.these p:not(.etiquette) {
		max-width: 54ch;
		margin-top: 14px;
		font-size: 17px;
	}
	.ecouter {
		display: grid;
		justify-items: start;
		gap: 2px;
		margin-top: 14px;
	}
	.droits {
		color: var(--sourdine);
	}
	.droits a {
		color: var(--voix);
		text-underline-offset: 3px;
	}
	.these .ecouter p {
		margin-top: 0;
		font-size: 15px;
		color: var(--sourdine);
	}
	.ecouter button {
		padding: 5px 0;
		text-align: left;
		color: var(--proces);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.preuves {
		display: grid;
		gap: 26px;
	}
	h3 {
		margin-bottom: 8px;
		font-size: 17px;
		font-weight: 650;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: 250px minmax(0, 1fr) 34px;
		gap: 14px;
		align-items: center;
		min-height: 26px;
		font-size: 15px;
	}
	.nom {
		color: var(--sourdine);
	}
	.nom.fort {
		color: var(--encre);
		font-weight: 650;
	}
	small {
		margin-left: 4px;
		font-size: 13px;
		font-weight: 400;
		color: var(--sourdine);
	}
	.piste {
		position: relative;
		align-self: stretch;
	}
	.repere {
		position: absolute;
		inset-block: 0;
		width: 1px;
		background: var(--sourdine);
	}
	.marge {
		position: absolute;
		top: calc(50% - 2px);
		height: 4px;
		border-radius: 2px;
		background: #35535a;
	}
	.point {
		position: absolute;
		top: calc(50% - 6px);
		width: 12px;
		height: 12px;
		margin-left: -6px;
		border-radius: 50%;
		background: var(--voix);
		box-shadow: 0 0 0 2px var(--fond);
	}
	.point.fort {
		background: var(--encre);
	}
	.valeur {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.reserve {
		max-width: 68ch;
		font-size: 14px;
		color: var(--sourdine);
	}
	@media (max-width: 1100px) {
		section {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 640px) {
		li {
			grid-template-columns: minmax(0, 1fr) 34px;
			gap: 0 12px;
			padding: 4px 0;
		}
		.nom {
			grid-column: 1 / -1;
		}
		.piste {
			height: 18px;
		}
	}
</style>
