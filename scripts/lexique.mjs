export const lexique = [
	{ famille: 'soleil', poids: 1, motif: /^(soleils?|ensoleillée?s?)$/ },
	{ famille: 'chaleur', poids: 1, motif: /^(chaleurs?|chaude?s?|chauff\p{L}+|surchauff\p{L}+|bouillante?s?|étouffante?s?|torride|ardente?s?)$/u },
	{ famille: 'brûlure', poids: 1, motif: /^(brûl\p{L}+|feu|flammes?|incendi\p{L}+|fondre|fondu\p{L}*)$/u },
	{ famille: 'éblouissement', poids: 1, motif: /^(éblou\p{L}+|aveugl(ant|ante|antes|é|és|ée|ées)|étincel\p{L}+|éclatante?s?|insoutenable|réverbération|éclaboussement|glaive|reflets?)$/u },
	{ famille: 'sueur', poids: 1, motif: /^(sueurs?|suent|suait|suais|transpir\p{L}+)$/u },
	{ famille: 'lumière', poids: 0.6, motif: /^(lumières?|lumineuse?s?|lumineux|clarté|brill\p{L}+|luire|luisante?s?|doré\p{L}*)$/u }
];
