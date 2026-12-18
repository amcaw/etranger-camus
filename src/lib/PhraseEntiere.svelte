<script lang="ts">
	import '@fontsource-variable/eb-garamond';
	import { lecteur } from './lecteur.svelte';
	import { AVEC_VOIX, chargerMots, chargerTexte, LECTURE_EN_LIGNE, LOCAL, textePret } from './local';
	import Onde from './Onde.svelte';
	import { absencesVoix, chapitres, phrases, voix } from './roman';

	let { index, fermer, avecVoix, basculerVoix }: { index: number; fermer: () => void; avecVoix: boolean; basculerVoix: () => void } = $props();

	let texte = $state<string | null>(null);
	let absent = $state(!LOCAL);
	let tempsMots = $state.raw<Record<number, number[]>>({});
	const phrase = $derived(phrases[index]);
	const chapitre = $derived(chapitres[phrase.c]);
	const citation = $derived((texte ?? phrase.e).replace(/«\s*/g, '“').replace(/\s*»/g, '”'));
	const corps = $derived(citation.length < 130 ? 'grand' : citation.length < 320 ? 'moyen' : 'petit');
	const eclaire = $derived(texte !== null && lecteur.index === index && (lecteur.enLecture || (lecteur.avancement > 0 && lecteur.avancement < 1)));

	const morceaux = $derived.by(() => {
		const temps = tempsMots[index] ?? [];
		let rang = 0;
		let dernier = 0;
		return citation.split(' ').map((mot) => {
			if (/[\p{L}\d]/u.test(mot)) dernier = temps[rang++] ?? dernier;
			return { mot, t: dernier };
		});
	});

	const ecoutable = $derived(avecVoix && LOCAL && texte !== null && voix[index] !== null);

	function rejouable(citation: HTMLElement) {
		const rejouer = (e: MouseEvent) => {
			if (!ecoutable || getSelection()?.toString()) return;
			const t = Number((e.target as HTMLElement).dataset.t);
			lecteur.lire(index, lecteur.enSuite, t ? Math.max(0, t - 0.05) : undefined);
		};
		citation.addEventListener('click', rejouer);
		return () => citation.removeEventListener('click', rejouer);
	}

	$effect(() => {
		if (!LOCAL || !avecVoix) return;
		chargerMots(phrase.c).then(
			(m) => (tempsMots = m),
			() => {}
		);
	});

	$effect.pre(() => {
		if (!LOCAL) return;
		const demande = index;
		texte = textePret(demande);
		absent = false;
		chargerTexte(demande).then(
			(t) => {
				if (demande === index) texte = t;
			},
			() => {
				if (demande === index) absent = true;
			}
		);
		if (demande + 1 < phrases.length) chargerTexte(demande + 1).catch(() => {});
	});
</script>

<div class="dock" aria-live={lecteur.enSuite ? 'off' : 'polite'} role="region" aria-label="Phrase choisie">
	<figure>
		<button class="fermer" aria-label="Fermer la phrase" onclick={fermer}>×</button>
		<blockquote class={corps} class:ecoutable title={ecoutable ? 'Cliquer un mot pour réécouter à partir de là' : undefined} {@attach rejouable}>
			<span class="ouvrant">«&nbsp;</span>{#each morceaux as m, k (k)}{k ? ' ' : ''}<span class="mot" data-t={m.t} class:avenir={eclaire && m.t > lecteur.temps}>{m.mot}</span>{/each}&nbsp;»
		</blockquote>
		<figcaption>
			<span>Partie {chapitre.partie}, chapitre {chapitre.chapitre}</span>
			<span>{phrase.n} {phrase.n > 1 ? 'mots' : 'mot'}{phrase.m.length ? `, dont ${phrase.m.join(', ')}` : ''}</span>
			{#if absencesVoix[index]}<span>{absencesVoix[index]}</span>{/if}
			{#if absent}<span>Seul le début de la phrase est publié.</span>{/if}
			{#if AVEC_VOIX && !avecVoix}<button class="entendre" onclick={basculerVoix}>Entendre Camus lire cette phrase</button>{/if}
			{#if !AVEC_VOIX}<a class="entendre" href={LECTURE_EN_LIGNE} target="_blank" rel="noopener">Écouter la lecture de Camus sur YouTube</a>{/if}
		</figcaption>
	</figure>
	{#if AVEC_VOIX && avecVoix}<div class="ecoute"><Onde {index} /></div>{/if}
</div>

<style>
	.dock {
		position: fixed;
		inset: auto 0 0;
		z-index: 5;
		border-top: 1px solid #454c55;
		background: #171b20;
	}
	figure {
		position: relative;
		display: flex;
		flex-direction: column;
		max-width: 1440px;
		height: 148px;
		margin: 0 auto;
		padding: 16px 88px 0 66px;
	}
	.ecoute {
		max-width: 1440px;
		margin: 0 auto;
		padding: 0 88px 14px 66px;
	}
	.fermer {
		position: absolute;
		top: 10px;
		right: 26px;
		width: 40px;
		height: 40px;
		padding: 0;
		border-radius: 4px;
		font-size: 28px;
		line-height: 1;
		color: var(--sourdine);
	}
	.fermer:hover {
		background: var(--survol);
		color: var(--encre);
	}
	blockquote {
		margin: 0;
		font-family: 'EB Garamond Variable', Georgia, serif;
		line-height: 1.32;
		text-wrap: pretty;
	}
	.grand {
		font-size: 32px;
	}
	.moyen {
		font-size: 26px;
	}
	.petit {
		font-size: 20px;
	}
	.ouvrant {
		display: inline-block;
		width: 34px;
		margin-left: -34px;
		text-align: right;
	}
	blockquote span {
		transition: color 120ms;
	}
	.ecoutable {
		cursor: pointer;
	}
	.ecoutable .mot:hover {
		color: var(--proces);
	}
	.avenir {
		color: #77808b;
	}
	figcaption {
		display: flex;
		flex-wrap: wrap;
		gap: 0 24px;
		margin: 4px 0 auto;
		font-size: 15px;
		color: var(--sourdine);
	}
	.entendre {
		padding: 0;
		color: var(--voix);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.entendre:hover {
		color: var(--encre);
	}
	@media (max-width: 1100px) {
		figure {
			height: auto;
			max-height: 44svh;
			overflow-y: auto;
			gap: 8px;
			padding: 14px 56px 8px 40px;
		}
		.ecoute {
			padding: 0 16px 12px;
		}
		.fermer {
			right: 8px;
		}
		.grand {
			font-size: 26px;
		}
		.moyen {
			font-size: 21px;
		}
		.petit {
			font-size: 18px;
		}
	}
</style>
