export const reperes = [
	{ id: 'enterrement', nom: "L'enterrement", de: "sortis de l'asile. Devant la porte", a: "j'allais me coucher et dormir pendant douze heures", note: "Le convoi avance sous un soleil qui ne laisse pas de répit. C'est la première montée de chaleur du livre, et elle se ferme sur la phrase la plus longue du roman." },
	{ id: 'meurtre', nom: 'Le meurtre', de: 'Je voyais de loin la petite masse sombre du rocher', a: 'quatre coups brefs', note: 'Meursault revient seul vers la source. Le vocabulaire du soleil, de la sueur et de la brûlure atteint ici son maximum.' },
	{ id: 'prison', nom: 'La prison', de: "Il y a des choses dont je n'ai jamais", a: "Non, il n'y avait pas", note: 'En cellule, le soleil disparaît presque du texte. La bande redevient grise.' },
	{ id: 'proces', nom: 'Le procès', de: "Je peux dire qu'au fond", a: "C'est alors qu'on m'a emmené", note: "Il fait chaud dans la salle d'audience, mais le texte en parle peu. Les phrases s'allongent un peu : le récit y résume les paroles des témoins et du procureur." },
	{ id: 'aumonier', nom: "L'aumônier", de: 'il y a quelque chose qui a crevé', a: 'cris de haine', note: "Meursault éclate enfin, et aucun mot du lexique de la chaleur n'apparaît. Ses phrases gardent leur longueur habituelle : la colère ne passe ni par le soleil, ni par la syntaxe." }
];

export const faits = [
	{
		id: 'corps',
		nom: 'Le corps de la mère',
		source: 'Vous ne voulez pas ?',
		scene: "Le concierge propose d'ouvrir le cercueil. Meursault refuse, sans savoir dire pourquoi. Le concierge répond qu'il comprend.",
		cibles: [
			{ fragment: "que je n'avais pas voulu voir maman, je n'avais pas pleuré", voix: 'Le directeur', texte: "Il en fait un signe de froideur : pas un regard pour la morte, pas une larme, un départ aussitôt après l'enterrement." },
			{ fragment: "que je n'avais pas voulu voir maman, que j'avais fumé", voix: 'Le concierge', texte: "Le refus devient le premier article d'une liste : il a fumé, il a dormi, il a bu du café." }
		]
	},
	{
		id: 'cafe',
		nom: 'Le café au lait',
		source: 'tasse de café au lait',
		scene: "Pendant la veillée, c'est le concierge qui propose un café au lait. Meursault accepte parce qu'il aime ça.",
		cibles: [
			{ fragment: "pris du café au lait. J'ai senti", voix: 'Le concierge', texte: "Il rapporte que Meursault en a pris. La salle se soulève, et l'accusé comprend pour la première fois qu'il est coupable." },
			{ fragment: 'étranger pouvait proposer du café', voix: 'Le procureur', texte: "Le concierge admet l'avoir offert. Le procureur retourne l'aveu : un fils aurait dû refuser." }
		]
	},
	{
		id: 'cigarette',
		nom: 'La cigarette',
		source: "J'ai offert une cigarette au concierge",
		scene: "Meursault hésite à fumer devant sa mère, juge que cela n'a pas d'importance et offre une cigarette au concierge. Ils fument ensemble.",
		cibles: [
			{ fragment: 'celle de la cigarette', voix: "L'accusation", texte: "On fait répéter l'épisode au concierge, pour que les jurés l'entendent deux fois." },
			{ fragment: "cigarette que Monsieur m'a offerte", voix: 'Le concierge', texte: "Il s'excuse d'avoir fumé : il n'aurait pas osé refuser. Le geste partagé devient la faute d'un seul." }
		]
	},
	{
		id: 'age',
		nom: "L'âge de la mère",
		source: 'Elle était vieille ?',
		scene: "Dans le convoi, un employé des pompes funèbres demande si la mère était vieille. Meursault reste vague, faute de connaître le chiffre exact.",
		cibles: [
			{ fragment: "que je ne savais pas l'âge de maman", voix: 'Le directeur', texte: "Il tient la remarque de l'employé et la répète au tribunal comme une chose qui l'a surpris." },
			{ fragment: "l'ignorance où j'étais de l'âge", voix: 'Le procureur', texte: "Le réquisitoire la range parmi les preuves d'insensibilité." }
		]
	},
	{
		id: 'bain',
		nom: 'Le bain avec Marie',
		source: "J'ai retrouvé dans l'eau Marie Cardona",
		scene: "Le lendemain de l'enterrement est un samedi. Meursault va se baigner et retrouve par hasard une ancienne collègue.",
		cibles: [
			{ fragment: 'elle a dit notre bain', voix: 'Marie', texte: "Pressée par le procureur, elle doit résumer la journée : le bain, le cinéma, la nuit." },
			{ fragment: 'cet homme prenait des bains', voix: 'Le procureur', texte: 'Un bain devient « des bains », et la rencontre une « liaison irrégulière ».' },
			{ fragment: 'mon bain du lendemain', voix: 'Le procureur', texte: "Dans le réquisitoire, Marie n'a plus de nom : elle est « sa maîtresse »." }
		]
	},
	{
		id: 'fernandel',
		nom: 'Le film de Fernandel',
		source: 'voir un film avec Fernandel',
		scene: "Meursault propose le cinéma. C'est Marie qui a envie de voir un film avec Fernandel.",
		cibles: [
			{ fragment: "c'était un film de Fernandel", voix: 'Marie', texte: "Le procureur a vérifié les programmes et lui fait dire quel film passait. Le silence se fait dans la salle." },
			{ fragment: 'rire devant un film comique', voix: 'Le procureur', texte: "Le choix de Marie devient celui d'un fils qui va rire au lendemain d'un deuil." },
			{ fragment: 'Fernandel et enfin la', voix: 'Le procureur', texte: "Le nom de l'acteur suffit désormais, glissé dans une énumération." }
		]
	},
	{
		id: 'lettre',
		nom: 'La lettre',
		source: "J'ai fait la lettre",
		scene: "Raymond veut attirer sa maîtresse pour la punir et demande à Meursault d'écrire la lettre. Il l'écrit un peu au hasard, pour le contenter.",
		cibles: [
			{ fragment: "la lettre qui était à l'origine", voix: 'Le procureur', texte: "Elle devient l'origine du drame. Raymond plaide le hasard." },
			{ fragment: "J'avais écrit la lettre d'accord", voix: 'Le procureur', texte: 'La complaisance devient un plan concerté pour livrer la femme aux coups.' }
		]
	},
	{
		id: 'temoin',
		nom: 'Le témoignage pour Raymond',
		source: "J'ai accepté de lui servir de témoin",
		scene: "Raymond a frappé sa maîtresse et demande à Meursault de témoigner pour lui. Cela lui est égal : il accepte et dira ce qu'on lui a soufflé.",
		cibles: [{ fragment: 'pure complaisance', voix: 'Le procureur', texte: "Il relie la lettre, la gifle et le témoignage, et ironise sur tant de hasards. L'indifférence devient complicité." }]
	},
	{
		id: 'revolver',
		nom: 'Le revolver',
		source: 'donne-moi ton revolver',
		scene: "Sur la plage, Raymond parle de tirer. Meursault lui demande son arme et l'invite à se battre à mains nues. Il promet de tirer si un couteau sort.",
		cibles: [{ fragment: 'Je lui avais demandé son revolver', voix: 'Le procureur', texte: "Il ne garde que la demande, sans la dispute qui l'explique. Elle prouve la préméditation." }]
	},
	{
		id: 'balles',
		nom: 'Les quatre balles',
		source: "j'ai tiré encore quatre fois",
		scene: 'Après le premier coup, aveuglé de soleil et de sueur, Meursault tire encore quatre fois sur le corps inerte. Il ne dit pas pourquoi.',
		cibles: [{ fragment: "j'avais tiré encore quatre balles", voix: 'Le procureur', texte: "Les mêmes coups sont tirés posément, pour s'assurer du résultat. Le soleil a disparu du récit." }]
	}
];
