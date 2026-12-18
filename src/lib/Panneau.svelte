<script lang="ts">
	import { chapitres, faits, phrases } from './roman';

	interface Props {
		faitActif: string | null;
		choisirFait: (id: string) => void;
		allerPhrase: (i: number) => void;
	}
	let { faitActif, choisirFait, allerPhrase }: Props = $props();

	const fait = $derived(faits.find((f) => f.id === faitActif) ?? faits[0]);
	const lieu = (i: number) => {
		const c = chapitres[phrases[i].c];
		return `Partie ${c.partie}, chapitre ${c.chapitre}`;
	};
</script>

<section aria-labelledby="titre-proces">
	<p class="etiquette">Le procès</p>
	<h2 id="titre-proces">Dix petits faits retournés contre Meursault</h2>
	<div class="grille">
		<ul>
			{#each faits as f (f.id)}
				<li>
					<button aria-pressed={f.id === fait.id} onclick={() => choisirFait(f.id)}>{f.nom}</button>
				</li>
			{/each}
		</ul>

		<div class="recit" aria-live="polite">
			<div>
				<h3>Ce qui s'est passé</h3>
				<p>{fait.scene}</p>
				<button class="lien" onclick={() => allerPhrase(fait.source)}>Voir la phrase ({lieu(fait.source)})</button>
			</div>
			<div>
				<h3>Ce que le procès en fait</h3>
				{#each fait.cibles as c (c.voix + c.i)}
					<div class="reprise">
						<p><strong>{c.voix}.</strong> {c.texte}</p>
						<button class="lien" onclick={() => allerPhrase(c.i)}>Voir la phrase ({lieu(c.i)})</button>
					</div>
				{/each}
			</div>
		</div>
	</div>
</section>

<style>
	section {
		margin-bottom: 44px;
	}
	.etiquette {
		color: var(--proces);
		font-size: 17px;
		font-weight: 600;
	}
	h2 {
		margin-bottom: 24px;
		font-size: clamp(28px, 2.8vw, 40px);
		font-weight: 700;
		font-stretch: 84%;
		line-height: 1.1;
		text-wrap: balance;
	}
	.grille {
		display: grid;
		grid-template-columns: 250px 1fr;
		gap: 48px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li button {
		width: 100%;
		padding: 8px 12px;
		border-radius: 4px;
		text-align: left;
		color: var(--sourdine);
	}
	li button:hover {
		background: var(--survol);
		color: var(--encre);
	}
	li button[aria-pressed='true'] {
		background: var(--proces);
		color: #0d1a26;
		font-weight: 600;
	}
	.recit {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 48px;
		align-content: start;
		min-height: 400px;
	}
	h3 {
		margin-bottom: 12px;
		font-size: 19px;
		font-weight: 650;
	}
	.recit p {
		max-width: 46ch;
		font-size: 17px;
	}
	.reprise + .reprise {
		margin-top: 20px;
	}
	.lien {
		margin-top: 4px;
		padding: 4px 0;
		font-size: 15px;
		color: var(--proces);
		text-align: left;
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-thickness: 1px;
	}
	.lien:hover {
		text-decoration-thickness: 2px;
	}
	@media (max-width: 900px) {
		.grille {
			grid-template-columns: 1fr;
			gap: 28px;
		}
		ul {
			display: flex;
			flex-wrap: wrap;
			gap: 4px;
		}
		li button {
			border: 1px solid var(--filet);
		}
	}
	@media (max-width: 640px) {
		.recit {
			grid-template-columns: 1fr;
			gap: 28px;
		}
	}
</style>
