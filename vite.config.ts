import { sveltekit } from '@sveltejs/kit/vite';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

const TYPES: Record<string, string> = { m4a: 'audio/mp4', json: 'application/json' };

const texteLocal: Plugin = {
	name: 'texte-local',
	apply: 'serve',
	async configureServer(serveur) {
		const { decouperPhrases } = await import('./scripts/texte.mjs');
		const phrases = decouperPhrases();
		serveur.middlewares.use('/__phrase', (requete, reponse, suite) => {
			const phrase = phrases[Number((requete.url ?? '').slice(1))];
			if (!phrase) return suite();
			reponse.setHeader('Content-Type', 'text/plain; charset=utf-8');
			reponse.end(phrase.brut);
		});
		serveur.middlewares.use('/__voix', (requete, reponse, suite) => {
			const nom = /^\/(\d+\.m4a|mots-\d+\.json)$/.exec(requete.url ?? '')?.[1];
			const chemin = nom && new URL(`./audio/phrases/${nom}`, import.meta.url);
			if (!chemin || !existsSync(chemin)) {
				reponse.statusCode = 404;
				return reponse.end();
			}
			reponse.writeHead(200, { 'Content-Type': TYPES[nom.split('.')[1]], 'Content-Length': statSync(chemin).size, 'Cache-Control': 'no-cache' });
			createReadStream(chemin).pipe(reponse);
		});
	}
};

export default defineConfig({ plugins: [texteLocal, sveltekit()] });
