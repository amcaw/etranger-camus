export const texte: string;
export const ouvertures: { partie: 1 | 2; chapitre: string; debut: string }[];
export function positionUnique(fragment: string): number;
export function decouperMots(s: string): string[];
export function decouperPhrases(): { c: number; debut: number; brut: string; mots: string[] }[];
