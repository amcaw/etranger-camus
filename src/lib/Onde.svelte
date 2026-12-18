<script lang="ts">
	import { lecteur } from './lecteur.svelte';
	import { nombre, voix } from './roman';

	let { index }: { index: number } = $props();

	const HAUT = 40;
	const PAS = 4;
	let largeur = $state(0);
	let son = $state.raw<AudioBuffer | null>(null);
	let canevas = $state<HTMLCanvasElement>();

	$effect(() => {
		const demande = index;
		if (!voix[demande]) return;
		lecteur.charger(demande).then(
			(s) => {
				if (demande === index) son = s;
			},
			() => {
				if (demande === index) son = null;
			}
		);
	});

	const borne = $derived(voix[index]);
	const active = $derived(lecteur.index === index);
	const avancement = $derived(active ? lecteur.avancement : 0);
	const enLecture = $derived(active && lecteur.enLecture);

	const barres = $derived.by(() => {
		if (!son || !borne || !largeur) return [];
		const ondes = son.getChannelData(0).subarray(0, Math.round((borne[1] - borne[0]) * son.sampleRate));
		const nombreBarres = Math.max(1, Math.floor(largeur / PAS));
		const niveaux = Array.from({ length: nombreBarres }, (_, k) => {
			const a = Math.floor((ondes.length * k) / nombreBarres);
			const b = Math.max(a + 1, Math.floor((ondes.length * (k + 1)) / nombreBarres));
			const saut = Math.max(1, Math.floor((b - a) / 200));
			let somme = 0;
			let n = 0;
			for (let j = a; j < b; j += saut) {
				somme += ondes[j] ** 2;
				n++;
			}
			return Math.sqrt(somme / n);
		});
		const plafond = Math.max(0.02, ...niveaux);
		return niveaux.map((v) => (v / plafond) ** 0.7);
	});

	$effect(() => {
		const contexte = canevas?.getContext('2d');
		if (!contexte || !canevas) return;
		const ratio = window.devicePixelRatio || 1;
		canevas.width = largeur * ratio;
		canevas.height = HAUT * ratio;
		contexte.scale(ratio, ratio);
		const limite = avancement * barres.length;
		barres.forEach((v, k) => {
			const h = Math.max(2, v * HAUT);
			contexte.fillStyle = k < limite ? '#e9ebee' : '#59626e';
			contexte.fillRect(k * PAS, (HAUT - h) / 2, PAS - 2, h);
		});
	});

	function viser(e: MouseEvent) {
		if (!borne) return;
		const cadre = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const part = Math.max(0, Math.min(1, (e.clientX - cadre.left) / cadre.width));
		lecteur.lire(index, lecteur.enSuite, part * (borne[1] - borne[0]));
	}
</script>

{#if borne}
	<div class="lecteur">
		<button class="lire" aria-label={enLecture ? 'Mettre en pause' : 'Écouter la phrase'} onclick={() => (active ? lecteur.basculer() : lecteur.lire(index))}>
			<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
				{#if enLecture}<path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z" />{:else}<path d="M4 1.5v13l10-6.5z" />{/if}
			</svg>
		</button>
		<button class="onde" tabindex="-1" aria-hidden="true" bind:clientWidth={largeur} onclick={viser}>
			<canvas bind:this={canevas}></canvas>
		</button>
		<span class="duree">{nombre(borne[1] - borne[0])} s</span>
		<button class="suite" aria-pressed={lecteur.enSuite} onclick={() => (active && lecteur.enSuite ? lecteur.terminerApres() : lecteur.lire(index, true))}>
			{lecteur.enSuite ? 'Arrêter après la phrase' : 'Écouter la suite'}
		</button>
	</div>
	{#if lecteur.erreur}<p class="erreur">L'enregistrement est introuvable dans le dossier audio.</p>{/if}
{:else}
	<p class="erreur">Camus ne lit pas cette phrase dans l'enregistrement, ou elle n'a pas pu être repérée.</p>
{/if}

<style>
	.lecteur {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 40px;
	}
	.lire {
		flex: none;
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		padding: 0;
		border-radius: 50%;
		background: var(--encre);
		color: var(--fond);
	}
	.lire svg {
		fill: currentColor;
	}
	.onde {
		flex: 1;
		min-width: 0;
		max-width: none;
		height: 40px;
		padding: 0;
	}
	canvas {
		display: block;
		width: 100%;
		height: 40px;
	}
	.duree {
		min-width: 46px;
		font-size: 15px;
		font-variant-numeric: tabular-nums;
		color: var(--sourdine);
	}
	.suite {
		flex: none;
		min-height: 36px;
		padding: 5px 12px;
		border: 1px solid var(--filet);
		border-radius: 4px;
		font-size: 15px;
	}
	.suite:hover {
		background: var(--survol);
	}
	.erreur {
		margin-bottom: 10px;
		font-size: 15px;
		color: var(--sourdine);
	}
	@media (max-width: 640px) {
		.duree {
			display: none;
		}
		.lecteur {
			gap: 10px;
		}
	}
</style>
