import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { decouperPhrases } from '../scripts/texte.mjs';

const ici = (chemin) => new URL(chemin, import.meta.url);
const sortie = ici('./sortie/');
mkdirSync(sortie, { recursive: true });

const options = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const IMAGES = Number(options.images ?? 30);
const CHROME = options.chrome ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const { outputFiles } = await build({
	entryPoints: [ici('./page.ts').pathname],
	bundle: true,
	format: 'iife',
	write: false,
	minify: true
});
const code = outputFiles[0].text;

const roman = JSON.parse(readFileSync(ici('../src/lib/data/roman.json'), 'utf8'));
const phrases = decouperPhrases();
const indices = [0, 1177, 1195, 2139, 747];
const textes = Object.fromEntries(indices.map((i) => [i, phrases[i].brut]));
const temps = {};
for (const i of indices) {
	const mots = JSON.parse(readFileSync(ici(`../audio/phrases/mots-${roman.phrases[i].c}.json`), 'utf8'));
	temps[i] = mots[String(i)];
}

const police = (chemin) => readFileSync(ici(`../node_modules/@fontsource-variable/${chemin}`)).toString('base64');
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:"Archivo Variable";src:url(data:font/woff2;base64,${police('archivo/files/archivo-latin-wdth-normal.woff2')}) format("woff2");font-weight:100 900;font-stretch:62% 125%;}
@font-face{font-family:"Archivo Variable";src:url(data:font/woff2;base64,${police('archivo/files/archivo-latin-ext-wdth-normal.woff2')}) format("woff2");font-weight:100 900;font-stretch:62% 125%;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF;}
@font-face{font-family:"EB Garamond Variable";src:url(data:font/woff2;base64,${police('eb-garamond/files/eb-garamond-latin-wght-normal.woff2')}) format("woff2");font-weight:400 800;}
@font-face{font-family:"EB Garamond Variable";font-style:italic;src:url(data:font/woff2;base64,${police('eb-garamond/files/eb-garamond-latin-wght-italic.woff2')}) format("woff2");font-weight:400 800;}
body{margin:0;background:#0d0f12}
</style></head><body><canvas id="toile"></canvas></body></html>`;

const navigateur = await chromium.launch({ executablePath: CHROME, args: ['--force-color-profile=srgb'] });
const page = await navigateur.newPage({ viewport: { width: 1080, height: 1350 } });
page.on('pageerror', (e) => console.error(e.message));
await page.setContent(html);
await page.addScriptTag({ content: code });
const { duree, pistes, musique, largeur, hauteur } = await page.evaluate(async (donnees) => window.film.preparer(donnees), { textes, temps });

if (options.vues) {
	for (const t of options.vues.split(',').map(Number)) {
		const png = await page.evaluate((t) => window.film.image(t, 'image/png'), t);
		writeFileSync(new URL(`vue-${t}.png`, sortie), Buffer.from(png.split(',')[1], 'base64'));
	}
	await navigateur.close();
	process.exit(0);
}

const muet = new URL('muet.mp4', sortie).pathname;
const encodeur = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(IMAGES), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-tune', 'animation', muet], { stdio: ['pipe', 'inherit', 'inherit'] });
const total = Math.round(duree * IMAGES);
for (let k = 0; k < total; k++) {
	const jpeg = await page.evaluate((t) => window.film.image(t, 'image/jpeg', 0.95), k / IMAGES);
	if (!encodeur.stdin.write(Buffer.from(jpeg.split(',')[1], 'base64'))) await new Promise((r) => encodeur.stdin.once('drain', r));
	if (k % (IMAGES * 5) === 0) process.stdout.write(`\r${Math.round((100 * k) / total)} %`);
}
encodeur.stdin.end();
await new Promise((r) => encodeur.on('close', r));
await navigateur.close();
process.stdout.write('\r100 %\n');

const entrees = [...pistes.flatMap((p) => ['-i', ici(`../audio/phrases/${p.i}.m4a`).pathname]), '-i', ici('../audio/musique/mirage.mp3').pathname];
const filtres = pistes.map((p, k) => `[${k + 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(p.a * 1000)}:all=1,volume=1.6[a${k}]`).join(';');
const fond = `[${pistes.length + 1}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${duree - musique},volume=0.24,afade=t=in:st=0:d=2.5,afade=t=out:st=${duree - musique - 3}:d=3,adelay=${Math.round(musique * 1000)}:all=1[fond]`;
const melange = `${filtres};${fond};${pistes.map((_, k) => `[a${k}]`).join('')}amix=inputs=${pistes.length}:normalize=0,apad,atrim=0:${duree},asplit=2[voix][cle];[fond][cle]sidechaincompress=threshold=0.015:ratio=10:attack=40:release=700[baisse];[voix][baisse]amix=inputs=2:normalize=0,alimiter=limit=0.95,afade=t=out:st=${duree - 0.6}:d=0.6[son]`;
const finale = new URL('etranger-linkedin.mp4', sortie).pathname;
await new Promise((ok, echec) =>
	spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', muet, ...entrees, '-filter_complex', melange, '-map', '0:v', '-map', '[son]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ac', '2', '-movflags', '+faststart', '-shortest', finale], { stdio: 'inherit' }).on('close', (c) => (c ? echec(new Error(`ffmpeg ${c}`)) : ok()))
);
console.log(finale, `${largeur}×${hauteur}`, `${duree} s`);
