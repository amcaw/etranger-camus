import { adresseVoix } from './local';
import { voix } from './roman';

const MARGE_FIN = 0.12;
const EN_MEMOIRE = 12;

interface Segment {
	i: number;
	depart: number;
	fin: number;
	source: AudioBufferSourceNode;
}

const duree = (i: number) => voix[i]![1] - voix[i]![0];

function prochaine(i: number): number | null {
	let j = i + 1;
	while (j < voix.length && !voix[j]) j++;
	return j < voix.length ? j : null;
}

class Lecteur {
	index = $state<number | null>(null);
	enLecture = $state(false);
	enSuite = $state(false);
	temps = $state(0);
	erreur = $state(false);
	surPhrase: (i: number) => void = () => {};

	#contexte: AudioContext | null = null;
	#sons = new Map<number, Promise<AudioBuffer>>();
	#file: Segment[] = [];
	#attendue: number | null = null;
	#tour = 0;
	#horloge = 0;

	readonly avancement = $derived(this.index === null || !voix[this.index] ? 0 : Math.max(0, Math.min(1, this.temps / duree(this.index))));

	charger(i: number): Promise<AudioBuffer> {
		const connu = this.#sons.get(i);
		this.#sons.delete(i);
		const demande =
			connu ??
			fetch(adresseVoix(`${i}.m4a`))
				.then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
				.then((octets) => this.#ouvrir().decodeAudioData(octets));
		this.#sons.set(i, demande);
		if (!connu) demande.catch(() => this.#sons.delete(i));
		for (const ancien of this.#sons.keys()) {
			if (this.#sons.size <= EN_MEMOIRE) break;
			this.#sons.delete(ancien);
		}
		return demande;
	}

	async lire(i: number, suite = false, depuis = 0) {
		this.arreter();
		this.erreur = false;
		this.temps = depuis;
		this.enSuite = suite;
		this.index = voix[i] ? i : null;
		if (this.index === null) return;
		const tour = this.#tour;
		const contexte = this.#ouvrir();
		const reprise = contexte.resume();
		this.enLecture = true;
		try {
			const [son] = await Promise.all([this.charger(i), reprise]);
			if (tour !== this.#tour) return;
			this.#programmer(i, son, contexte.currentTime + 0.02, depuis);
			this.#horloge = window.setInterval(() => this.#suivre(), 25);
		} catch {
			if (tour !== this.#tour) return;
			this.erreur = true;
			this.arreter();
		}
	}

	basculer() {
		if (this.index === null) return;
		if (this.enLecture) {
			this.enLecture = false;
			this.#contexte?.suspend();
		} else if (this.#file.length) {
			this.enLecture = true;
			this.#contexte?.resume();
		} else this.lire(this.index, this.enSuite, this.avancement < 0.99 ? this.temps : 0);
	}

	terminerApres() {
		this.enSuite = false;
		for (const s of this.#file.splice(1)) s.source.stop();
	}

	arreter() {
		this.#tour++;
		this.enLecture = false;
		this.#attendue = null;
		clearInterval(this.#horloge);
		for (const s of this.#file.splice(0)) s.source.stop();
	}

	#ouvrir() {
		return (this.#contexte ??= new AudioContext());
	}

	#programmer(i: number, son: AudioBuffer, quand: number, depuis: number) {
		const contexte = this.#ouvrir();
		const source = contexte.createBufferSource();
		source.buffer = son;
		source.connect(contexte.destination);
		const fin = this.enSuite ? son.duration : Math.min(son.duration, duree(i) + MARGE_FIN);
		source.start(quand, depuis, Math.max(0.01, fin - depuis));
		this.#file.push({ i, depart: quand - depuis, fin: quand + fin - depuis, source });
	}

	#prevoir(i: number) {
		if (this.#attendue === i) return;
		this.#attendue = i;
		const tour = this.#tour;
		this.charger(i).then(
			(son) => {
				if (tour !== this.#tour || !this.enSuite || this.#attendue !== i) return;
				const derniere = this.#file.at(-1);
				this.#programmer(i, son, Math.max(this.#ouvrir().currentTime + 0.01, derniere?.fin ?? 0), 0);
			},
			() => {
				if (tour !== this.#tour) return;
				this.erreur = true;
				this.enSuite = false;
			}
		);
	}

	#suivre() {
		const maintenant = this.#ouvrir().currentTime;
		const suivante = this.#file[1];
		if (suivante && maintenant >= suivante.depart) {
			this.#file.shift();
			this.index = suivante.i;
			this.temps = 0;
			this.surPhrase(suivante.i);
		}
		const courante = this.#file[0];
		if (!courante) return;
		this.temps = Math.max(0, Math.min(duree(courante.i), maintenant - courante.depart));
		const apres = this.enSuite ? prochaine(courante.i) : null;
		if (apres !== null) {
			if (this.#file.length < 2) this.#prevoir(apres);
		} else if (maintenant >= courante.fin) {
			this.temps = duree(courante.i);
			this.enSuite = false;
			this.arreter();
		}
	}
}

export const lecteur = new Lecteur();
