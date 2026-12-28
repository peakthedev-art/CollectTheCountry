/**
 * Journal des versions, de la plus récente à la plus ancienne. À compléter en tête à chaque nouvelle version
 * (src/shared/version.ts). Les cartes secrètes n'y sont jamais dévoilées.
 */
export const TYPES = {
  ajout: 'Nouveau',
  modif: 'Modifié',
  equilibrage: 'Équilibrage',
  correction: 'Corrigé',
  retrait: 'Retiré',
} as const;

export type TypeChangement = keyof typeof TYPES;
export type VersionPubliee = {
  version: string;
  /** Jour de mise en ligne, AAAA-MM-JJ. */
  date: string;
  titre: string;
  /** Pas encore sortie : moment annoncé. Ses `changements` ne s'affichent pas encore ; à retirer le jour de la sortie. */
  aVenir?: string;
  changements: readonly (readonly [TypeChangement, string])[];
};

export const VERSIONS: readonly VersionPubliee[] = [
  {
    version: '1.5.0',
    date: '2026-12-28',
    titre: 'Re Fight',
    changements: [
      ['ajout', '197 capitales à collectionner, avec leur propre album.'],
      ['ajout', 'Les 8 cartes Ultimes gagnent jusqu’à 3 étoiles, et un talent actif tant qu’elles sont en vie sur le plateau.'],
      ['ajout', 'Quatre capitales Ultimes : Tokyo, Paris, Londres et Séoul.'],
      ['ajout', '9 nouveaux objets : Inoffensif, Bloqueur, Gaz lacrymogène, Usine, Usine à bouclier, Médecin actif, Médecin passif, Come back et Retour à l’envoyeur.'],
      ['ajout', 'Route des trophées jusqu’à 5 000 : 8 récompenses de plus et la ligue Légendes.'],
      ['ajout', 'Un 3e objet en combat dès 3 000 trophées, des decks de 6 cartes (27 éclairs) dès 4 000.'],
      ['ajout', '5 succès : Tour des capitales, Citadin, Panthéon, Maître des talents et Décorateur.'],
      ['ajout', 'Super pack et Mega pack d’objets.'],
      ['ajout', '3 skins de cartes, 3 skins de packs et 2 fonds du site.'],
      ['ajout', 'Une notification sur Mes cartes, et sur la carte, quand un objet ou une Ultime peut être amélioré.'],
      ['ajout', 'Cadre doré pour les cartes à étoiles, à améliorer dès l’ouverture d’un pack.'],
      ['modif', 'Chaque carte d’un pack est un pays ou une capitale, une chance sur deux.'],
      ['modif', 'Marché réorganisé en 4 rayons : Packs, Offres, Skins et Fonds.'],
      ['modif', 'Les cartes indiquent Pays ou Capitale, et le continent des pays.'],
      ['modif', 'La route des trophées a sa propre page. La pastille de ses récompenses passe de Profil à Packs.'],
      ['modif', 'En combat : plateau vide, il faut d’abord poser une carte. L’objet Appel demande une carte en main.'],
      ['equilibrage', 'Plus de bonus de 10 % pour 3 cartes d’un même continent dans le deck. La carte continent garde le sien.'],
      ['equilibrage', 'Chances par carte : Mythique 1 % au lieu de 0,5 %, Ultime 0,5 % au lieu de 0,2 %.'],
      ['equilibrage', 'Le bot progresse de 0 à 4 000 trophées : plus facile au début, plus dur à la fin.'],
      ['equilibrage', 'Succès Compétiteur et Forgeron : nouveaux objectifs, récompenses plus grosses, badges gardés.'],
      ['retrait', 'Les packs chanceux. Les cartes déjà obtenues avec restent.'],
      ['correction', 'Un pack ne se ferme plus avant d’avoir montré ses cartes, et les objets de la campagne se choisissent à part.'],
      ['correction', 'L’export contient aussi une partie en cours ou une défaite pas encore enregistrée.'],
    ],
  },
  {
    version: '1.4.11',
    date: '2026-12-27',
    titre: 'Profil tout-en-un et journal des mises à jour',
    changements: [
      ['ajout', 'Cette page : tout ce qui a changé dans le jeu, version par version.'],
      ['ajout', 'Le tuto se lance directement depuis « Jouer », avec un deck prêté : plus besoin d’avoir les cartes.'],
      ['ajout', 'Une pastille rouge sur « Profil » quand une récompense de la route des trophées attend.'],
      ['modif', 'Thème, sons, fonds, skins et décorations se règlent maintenant dans le profil.'],
      ['equilibrage', 'Trophées limités à 3 250 pour l’instant. Au plafond, une victoire rapporte toujours son Super pack et ses pièces.'],
      ['equilibrage', 'Succès Fidèle plus rapide : 5, 20, 50 puis 100 récompenses du jour, au lieu de 7, 30, 100 et 365.'],
      ['equilibrage', 'Succès Tour du monde : le badge Diamant donne 25 000 pièces au lieu d’un pack, inutile quand on a toutes les cartes.'],
      ['retrait', 'La page Paramètres, regroupée avec le profil.'],
    ],
  },
  {
    version: '1.4.10',
    date: '2026-12-26',
    titre: 'Skins de cartes',
    changements: [
      ['ajout', 'Trois skins de cartes au Marché : Parchemin, Vitrail et Néon (15 000 pièces chacun).'],
      ['ajout', 'Deux fonds du site : Montgolfières (15 000 pièces) et Merveilles du monde (20 000 pièces).'],
      ['equilibrage', 'Libre échange : la carte adverse arrive sans les bonus de ses objets ni de son continent.'],
      ['retrait', 'Offre de Noël, pack puzzle de Noël et offre des bêta-testeurs. Ceux qui les ont pris les gardent.'],
    ],
  },
  {
    version: '1.4.9',
    date: '2026-12-26',
    titre: 'Packs chanceux',
    changements: [
      ['ajout', 'Pack, Super pack et Mega pack chanceux : de bien meilleures chances, sans objet ni mutation.'],
      ['ajout', 'Pack d’objets : 3 cartes objets à coup sûr.'],
      ['ajout', 'Le site se met à jour tout seul, jamais en plein combat, à l’ouverture d’un pack ou dans l’album.'],
      ['modif', 'Albums plus fluides quand on tourne les pages.'],
      ['modif', 'Le bot n’annonce plus ce qu’il économise, seulement ses actions.'],
      ['equilibrage', 'Pack à 750 pièces, Super pack à 1 500, carte continent revendue 300.'],
      ['correction', 'Pièces de puzzle préparées autrement, contre les parasites affichés sur certains téléphones.'],
    ],
  },
  {
    version: '1.4.8',
    date: '2026-12-25',
    titre: 'Fins de partie plus sûres',
    changements: [
      ['modif', 'Le pack de victoire s’ouvre avant de revenir au menu : impossible de l’oublier.'],
      ['correction', 'Une défaite sans connexion est gardée, puis enregistrée au retour du réseau.'],
      ['correction', 'Des données modifiées ne bloquent plus le jeu ni l’export : seul l’import vérifie la signature.'],
    ],
  },
  {
    version: '1.4.7',
    date: '2026-12-25',
    titre: 'Cadeaux de Noël',
    changements: [
      ['ajout', 'Offre de Noël gratuite : le fond Village de Noël et 15 000 pièces.'],
      ['ajout', 'Offre des bêta-testeurs : un fond rien que pour eux.'],
      ['equilibrage', 'Mêmes éclairs pour tous : 5 au départ, 7 pour celui qui joue en second. Le bot n’a plus d’avance.'],
    ],
  },
  {
    version: '1.4.6',
    date: '2026-12-24',
    titre: 'Les trophées rapportent',
    changements: [
      ['equilibrage', 'Plus vous avez de trophées, plus une victoire paie : de 240 à 470 pièces par carte encore en vie.'],
      ['ajout', 'Tarif actuel et prochain palier affichés dans « Jouer », barème complet dans les probabilités.'],
    ],
  },
  {
    version: '1.4.5',
    date: '2026-12-24',
    titre: 'Plus d’objets',
    changements: [
      ['equilibrage', 'Chaque carte a 6 % de chances d’être un objet, même dans un pack muté.'],
      ['ajout', 'À l’ouverture d’un pack, un objet déjà possédé affiche son nombre d’exemplaires.'],
      ['modif', 'Message plus court pour les packs mutés.'],
    ],
  },
  {
    version: '1.4.4',
    date: '2026-12-24',
    titre: 'Campagne rééquilibrée',
    changements: [
      ['ajout', 'Une étoile tombe sur la carte quand un objet est amélioré.'],
      ['equilibrage', 'Campagne : aucun objet pour les bots du monde 1, puis une montée progressive.'],
      ['equilibrage', 'Celui qui joue en second reçoit 2 éclairs de plus, au lieu de 3.'],
    ],
  },
  {
    version: '1.4.3',
    date: '2026-12-24',
    titre: 'Menu de campagne simplifié',
    changements: [
      ['modif', 'Carte de la campagne : un monde à la fois, et des fiches de niveau réduites à l’essentiel.'],
      ['modif', 'Choix des objets : les 2 places toujours visibles, le reste dans une liste repliée.'],
      ['correction', 'Défilement de l’écran bloqué quand on possédait beaucoup d’objets.'],
    ],
  },
  {
    version: '1.4.2',
    date: '2026-12-24',
    titre: 'Un bot à votre niveau',
    changements: [
      ['equilibrage', 'Le bot devient de plus en plus fort, de 0 à 2 500 trophées.'],
      ['correction', 'La fenêtre de victoire ne se réaffiche plus après l’ouverture du pack gagné.'],
    ],
  },
  {
    version: '1.4.1',
    date: '2026-12-24',
    titre: 'Pièces rééquilibrées',
    changements: [
      ['equilibrage', 'Bots mieux équipés : des objets avec plus d’étoiles, et plus tôt.'],
      ['equilibrage', '20 % de pièces en moins contre le bot, 20 % de plus en campagne.'],
      ['correction', 'Succès Perfectionniste : les étoiles de campagne déjà gagnées comptent aussi.'],
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12-24',
    titre: 'Nouvel An',
    changements: [
      ['ajout', 'Puzzle du Nouvel An : 49 pièces à réunir, et une carte spéciale au bout.'],
      ['ajout', 'Sept succès : Assidu, Fidèle, Perfectionniste, Intouchable, Recycleur, Forgeron et Tour du monde.'],
      ['ajout', 'Une nouvelle carte secrète, à vous de la trouver.'],
      ['modif', 'L’album puzzle devient un vrai livre bleu, avec une double page par puzzle.'],
    ],
  },
  {
    version: '1.3.1',
    date: '2026-12-24',
    titre: 'Plus de quêtes',
    changements: [
      ['ajout', '54 quêtes du jour possibles.'],
      ['ajout', 'Un cadeau de 15 000 pièces au Marché, proposé quelques heures.'],
      ['ajout', 'Les objets en double se recyclent, un par un.'],
      ['correction', 'Pages indisponibles chez certains joueurs : elles se réparent maintenant toutes seules.'],
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-24',
    titre: 'Quêtes et étoiles',
    changements: [
      ['ajout', 'Trois quêtes par jour : facile, moyenne et difficile.'],
      ['ajout', 'Les objets s’améliorent de 0 à 5 étoiles, avec des pièces et des doublons.'],
      ['modif', 'Le pack de Noël quitte le Marché une fois le puzzle fini.'],
    ],
  },
  {
    version: '1.2.2',
    date: '2026-12-24',
    titre: 'Corrections',
    changements: [
      ['ajout', 'Un avis prévient quand une nouvelle version est en ligne.'],
      ['correction', 'Sauvegarde protégée quand le jeu est ouvert dans plusieurs onglets.'],
      ['correction', 'L’écran de combat ne rétrécit plus quand le bot enchaîne les actions.'],
    ],
  },
  {
    version: '1.2.1',
    date: '2026-12-24',
    titre: 'Du son en combat',
    changements: [
      ['ajout', 'Des sons pour les animations de combat.'],
      ['correction', 'Le fond du site reste immobile quand on fait défiler la page.'],
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-24',
    titre: 'Puzzles et cartes spéciales',
    changements: [
      ['ajout', 'Puzzle de Noël : 25 pièces à réunir, et l’album puzzle pour les ranger.'],
      ['ajout', 'Les cartes spéciales, à jouer en combat à la place de vos 2 objets.'],
      ['ajout', 'Une première carte secrète, cachée quelque part dans le jeu.'],
      ['equilibrage', 'Des bots plus malins, qui préparent leurs coups.'],
      ['correction', 'Une notification affichée à tort pendant les combats.'],
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-24',
    titre: 'La route des trophées',
    changements: [
      ['ajout', 'La route des trophées, sur l’accueil : 29 récompenses, de 10 à 3 000 trophées.'],
      ['ajout', 'Succès Compétiteur.'],
      ['ajout', 'La défense avant et après s’affiche quand vous soignez une carte.'],
      ['equilibrage', 'Vos adversaires dépendent de vos trophées : decks, stratégie et objets.'],
      ['equilibrage', 'Objectifs des succès Banquier et Dépensier relevés.'],
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-21',
    titre: 'La première version',
    changements: [
      ['ajout', 'Neuf cartes objets, à trouver dans les packs et à utiliser en combat.'],
      ['ajout', 'Des sons pour les packs, les cartes, l’album et le Marché.'],
      ['ajout', 'Des fonds du site à acheter au Marché.'],
      ['ajout', 'Un vrai pile ou face avant chaque combat, et la possibilité de changer une carte de rangée.'],
      ['ajout', 'Les cartes continent se jouent en combat et renforcent leurs pays de 25 %.'],
      ['modif', 'Nouveau logo, nouvelles couleurs et icônes redessinées.'],
      ['modif', 'L’export garde tout : decks, objets, décorations et réglages.'],
      ['equilibrage', 'Raretés revues : la Chine et l’Inde rejoignent les Ultimes.'],
    ],
  },
];
