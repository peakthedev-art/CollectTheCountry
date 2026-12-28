/**
 * Sons du jeu : papier, carton, pièces et quelques cordes pincées, comme sur une vraie table.
 * Ils imitent la matière (grains de bruit pour le papier, modes de vibration pour le métal,
 * Karplus-Strong pour les cordes) ; ni glissando, ni onde carrée. Aucun fichier à télécharger.
 * Les navigateurs n'autorisent le son qu'après un geste : `preparerSons` réveille l'audio au premier clic.
 */
export type SonMutation = 'rare' | 'epic' | 'legendaire' | 'mythique';
export type SonCarte = 'commun' | 'rare' | 'epic' | 'legendaire' | 'mythique' | 'ultime' | 'continent' | 'objet';

const VOLUME = 0.5;
let contexte: AudioContext | null = null;
let sortie: GainNode | null = null;
/** Départ vers la réverbération : petite pièce, pour que les sons ne soient pas secs. */
let piece: GainNode | null = null;
let souffle: AudioBuffer | null = null;
const cordes = new Map<number, { tampon: AudioBuffer; vitesse: number }>();

const hasard = (min: number, max: number): number => min + Math.random() * (max - min);

function tampon(ctx: AudioContext, duree: number, valeur: (i: number) => number): AudioBuffer {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duree), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = valeur(i);
  return b;
}

function reveiller(): void {
  if (typeof AudioContext === 'undefined') return;
  if (!contexte) {
    const ctx = new AudioContext();
    contexte = ctx;
    sortie = ctx.createGain();
    sortie.gain.value = VOLUME;
    sortie.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    souffle = tampon(ctx, 2, () => Math.random() * 2 - 1);
    const echo = ctx.createConvolver();
    echo.buffer = tampon(ctx, 1.1, (i) => (Math.random() * 2 - 1) * Math.exp((-6 * i) / ctx.sampleRate));
    piece = ctx.createGain();
    piece.gain.value = 0.22;
    piece.connect(echo).connect(sortie);
  }
  if (contexte.state !== 'running') void contexte.resume().catch(() => undefined);
}

/** À brancher une fois au démarrage ; renvoie la fonction qui débranche. */
export function preparerSons(): () => void {
  document.addEventListener('click', reveiller, true);
  document.addEventListener('keydown', reveiller, true);
  return () => {
    document.removeEventListener('click', reveiller, true);
    document.removeEventListener('keydown', reveiller, true);
  };
}

/** Joue si l'audio est réveillé ; un son ne doit jamais empêcher d'ouvrir un pack. */
function jouer(son: (ctx: AudioContext) => void): void {
  if (contexte?.state !== 'running') return;
  try {
    son(contexte);
  } catch {
    // Son impossible sur cet appareil : on continue sans.
  }
}

/** Sort un son, avec un peu de pièce autour. */
function vers(noeud: AudioNode): void {
  noeud.connect(sortie!);
  noeud.connect(piece!);
}

type Frottement = { a?: number; duree: number; f: number; q?: number; volume: number; montee?: number };

/** Un frottement : bruit filtré autour de `f`, qui monte pendant `montee` (part de la durée) puis s'éteint. */
function frottement(ctx: AudioContext, { a = 0, duree, f, q = 0.8, volume, montee = 0.1 }: Frottement): void {
  const debut = ctx.currentTime + a;
  const source = ctx.createBufferSource();
  source.buffer = souffle;
  const filtre = ctx.createBiquadFilter();
  filtre.type = 'bandpass';
  filtre.frequency.value = f;
  filtre.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.linearRampToValueAtTime(volume, debut + duree * montee);
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  source.connect(filtre).connect(gain);
  vers(gain);
  source.start(debut, hasard(0, 1.5 - Math.min(duree, 1.4)), duree + 0.02);
}

/** Papier froissé ou déchiré : une pluie de petits craquements irréguliers. */
function papier(ctx: AudioContext, o: { a?: number; duree: number; grains: number; f: number; volume: number; croissant?: boolean }): void {
  for (let i = 0; i < o.grains; i++) {
    const t = Math.random();
    const force = o.croissant ? 0.15 + 0.85 * t : 1;
    frottement(ctx, {
      a: (o.a ?? 0) + t * o.duree,
      duree: hasard(0.008, 0.035),
      f: o.f * hasard(0.6, 1.7),
      q: hasard(0.7, 2.5),
      volume: o.volume * force * hasard(0.3, 1),
    });
  }
}

/** Un corps frappé : somme de modes qui s'éteignent chacun à sa vitesse. */
function frappe(ctx: AudioContext, o: { a?: number; f: number; modes: readonly number[]; duree: number; volume: number }): void {
  const debut = ctx.currentTime + (o.a ?? 0);
  o.modes.forEach((m, i) => {
    const osc = ctx.createOscillator();
    osc.frequency.value = o.f * m;
    const gain = ctx.createGain();
    const duree = o.duree / (1 + i * 0.6);
    gain.gain.setValueAtTime(0.0001, debut);
    gain.gain.linearRampToValueAtTime(o.volume / (1 + i * 0.8), debut + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
    osc.connect(gain);
    vers(gain);
    osc.start(debut);
    osc.stop(debut + duree + 0.02);
  });
}

const PEAU = [1, 1.59, 2.14, 2.65] as const;
const METAL = [1, 1.52, 2.36, 3.11] as const;
const CLOCHE = [0.5, 1, 1.19, 1.56, 2, 2.66] as const;

/** Corde pincée (harpe, guitare) : une salve de bruit qui boucle en s'adoucissant. */
function corde(ctx: AudioContext, f: number, a: number, volume: number): void {
  let c = cordes.get(f);
  if (!c) {
    const n = Math.round(ctx.sampleRate / f);
    const memoire = new Float32Array(n);
    // Salve adoucie : attaque du doigt plutôt que du médiator.
    let precedent = 0;
    for (let i = 0; i < n; i++) memoire[i] = precedent = 0.6 * precedent + 0.4 * (Math.random() * 2 - 1);
    const b = tampon(ctx, 2.2, (i) => {
      const k = i % n;
      const v = memoire[k]!;
      memoire[k] = 0.4985 * (v + memoire[(k + 1) % n]!);
      return v;
    });
    c = { tampon: b, vitesse: (f * (n + 0.5)) / ctx.sampleRate };
    cordes.set(f, c);
  }
  const debut = ctx.currentTime + a;
  const source = ctx.createBufferSource();
  source.buffer = c.tampon;
  source.playbackRate.value = c.vitesse;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, debut);
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + 2);
  source.connect(gain);
  vers(gain);
  source.start(debut);
  source.stop(debut + 2.05);
}

/** Accord égrené à la main : les cordes se suivent de près, jamais au métronome. */
function accord(ctx: AudioContext, notes: readonly number[], a: number, volume: number, ecart = 0.045): void {
  notes.forEach((f, i) => corde(ctx, f, a + i * ecart + hasard(0, 0.012), volume * hasard(0.8, 1)));
}

/** Carte qui glisse puis claque sur la table. */
function carteSurTable(ctx: AudioContext, a = 0, force = 1): void {
  frottement(ctx, { a, duree: 0.13, f: 2400, volume: 0.16 * force, montee: 0.6 });
  frottement(ctx, { a: a + 0.12, duree: 0.03, f: 3200, volume: 0.55 * force, montee: 0.05 });
  frottement(ctx, { a: a + 0.12, duree: 0.07, f: 420, volume: 0.6 * force, montee: 0.05 });
}

/** Pièce de monnaie qui tombe sur les autres. */
const monnaie = (ctx: AudioContext, a: number, volume: number) => {
  frappe(ctx, { a, f: hasard(2500, 3500), modes: METAL, duree: hasard(0.1, 0.22), volume });
  frottement(ctx, { a, duree: 0.012, f: 5200, volume: volume * 1.5 });
};

/** Pack ouvert : l'emballage craque, se déchire, et le papier retombe. */
export const sonOuverture = (): void =>
  jouer((ctx) => {
    papier(ctx, { duree: 0.16, grains: 10, f: 2600, volume: 0.3 });
    frottement(ctx, { a: 0.14, duree: 0.36, f: 3400, q: 0.5, volume: 0.3, montee: 0.7 });
    papier(ctx, { a: 0.14, duree: 0.36, grains: 45, f: 3600, volume: 0.45, croissant: true });
    papier(ctx, { a: 0.55, duree: 0.3, grains: 9, f: 1900, volume: 0.16 });
  });

/** Mutation : le pack se froisse de plus en plus fort, puis un accord de cordes propre à la rareté à `flash` s. */
export const sonMutation = (rarete: SonMutation, flash: number): void =>
  jouer((ctx) => {
    papier(ctx, { duree: flash, grains: 40, f: 2200, volume: 0.35, croissant: true });
    frappe(ctx, { a: flash, f: rarete === 'mythique' ? 58 : 75, modes: PEAU, duree: 0.7, volume: 0.35 });
    if (rarete === 'rare') accord(ctx, [220, 329.6, 440], flash, 0.5);
    else if (rarete === 'epic') accord(ctx, [146.8, 220, 293.7, 349.2], flash, 0.5);
    else if (rarete === 'legendaire') accord(ctx, [130.8, 196, 261.6, 329.6, 392, 523.3], flash, 0.45);
    else {
      accord(ctx, [98, 146.8, 196, 246.9, 293.7, 370, 493.9, 587.3], flash, 0.42, 0.055);
      frappe(ctx, { a: flash + 0.45, f: 784, modes: CLOCHE, duree: 1.8, volume: 0.05 });
    }
  });

/** Carte retournée : toujours le même geste de carton, suivi de cordes de plus en plus amples avec la rareté. */
export const sonCarte = (type: SonCarte): void =>
  jouer((ctx) => {
    carteSurTable(ctx);
    switch (type) {
      case 'commun':
        break;
      case 'rare':
        accord(ctx, [293.7, 440], 0.16, 0.35);
        break;
      case 'epic':
        accord(ctx, [220, 329.6, 440, 523.3], 0.16, 0.38);
        break;
      case 'legendaire':
        // La révélation dure : la carte frotte lentement avant l'accord.
        frottement(ctx, { a: 0.2, duree: 0.85, f: 1500, volume: 0.1, montee: 0.9 });
        accord(ctx, [130.8, 196, 261.6, 329.6, 392, 523.3], 1, 0.45, 0.06);
        break;
      case 'mythique':
        frottement(ctx, { a: 0.2, duree: 1.25, f: 1300, volume: 0.13, montee: 0.9 });
        frappe(ctx, { a: 1.4, f: 62, modes: PEAU, duree: 1, volume: 0.4 });
        accord(ctx, [98, 146.8, 196, 246.9, 293.7, 370, 493.9, 587.3], 1.4, 0.42, 0.07);
        frappe(ctx, { a: 2, f: 784, modes: CLOCHE, duree: 2, volume: 0.05 });
        break;
      case 'ultime':
        // Trois coups de tambour, un silence, puis l'accord le plus large.
        for (const [i, a] of [0.35, 0.85, 1.35].entries()) frappe(ctx, { a, f: 55, modes: PEAU, duree: 0.6, volume: 0.25 + i * 0.12 });
        frappe(ctx, { a: 1.9, f: 49, modes: PEAU, duree: 1.6, volume: 0.6 });
        accord(ctx, [73.4, 110, 146.8, 220, 293.7, 370, 440, 587.3], 1.9, 0.45, 0.05);
        frappe(ctx, { a: 2.4, f: 587.3, modes: CLOCHE, duree: 2.6, volume: 0.07 });
        break;
      case 'continent':
        // Cloche de bateau, deux coups.
        for (const a of [0.2, 0.55]) frappe(ctx, { a, f: 620, modes: CLOCHE, duree: 1.5, volume: 0.1 });
        break;
      case 'objet':
        // Outil posé sur la table.
        frappe(ctx, { a: 0.16, f: 310, modes: METAL, duree: 0.18, volume: 0.2 });
        frappe(ctx, { a: 0.25, f: 290, modes: METAL, duree: 0.12, volume: 0.1 });
        break;
    }
  });

/** Pile ou face : l'ongle fait tinter la pièce, elle retombe à `chute` s près et rebondit de plus en plus vite. */
export const sonPileOuFace = (chute: number): void =>
  jouer((ctx) => {
    frappe(ctx, { f: 2900, modes: METAL, duree: 1.1, volume: 0.13 });
    frottement(ctx, { duree: 0.02, f: 4500, volume: 0.25 });
    // Elle touche la table à 82 % du lancer, comme dans l'animation, puis après son petit rebond.
    [0.82, 1, 1.05, 1.08].forEach((part, i) => {
      const force = 1 - i * 0.25;
      frappe(ctx, { a: chute * part, f: 2700, modes: METAL, duree: 0.25, volume: 0.13 * force });
      frottement(ctx, { a: chute * part, duree: 0.05, f: 500, volume: 0.4 * force, montee: 0.05 });
    });
  });

/** Achat ou vente : une poignée de pièces posée sur le comptoir. */
export const sonPieces = (): void =>
  jouer((ctx) => {
    let a = 0;
    for (let i = 0; i < 7; i++) {
      monnaie(ctx, a, 0.13 * (1 - i * 0.09));
      a += hasard(0.03, 0.085);
    }
    frottement(ctx, { a: 0.02, duree: 0.09, f: 350, volume: 0.35, montee: 0.05 });
  });

/** Page de l'album tournée : la feuille se soulève, passe dans l'air et retombe sur les autres. */
export const sonPage = (): void =>
  jouer((ctx) => {
    papier(ctx, { duree: 0.12, grains: 6, f: 2800, volume: 0.18 });
    frottement(ctx, { a: 0.04, duree: 0.42, f: hasard(1500, 2000), q: 0.5, volume: 0.26, montee: 0.65 });
    frottement(ctx, { a: 0.46, duree: 0.09, f: 650, volume: 0.35, montee: 0.08 });
    papier(ctx, { a: 0.46, duree: 0.1, grains: 5, f: 2200, volume: 0.14 });
  });

/** Album ouvert : la reliure craque, la couverture pivote et se pose à plat (1,4 s, comme l'animation). */
export const sonLivre = (): void =>
  jouer((ctx) => {
    papier(ctx, { a: 0.35, duree: 0.45, grains: 14, f: 900, volume: 0.3 });
    frottement(ctx, { a: 0.4, duree: 0.8, f: 1100, q: 0.5, volume: 0.18, montee: 0.7 });
    frappe(ctx, { a: 1.2, f: 85, modes: PEAU, duree: 0.25, volume: 0.45 });
    frottement(ctx, { a: 1.2, duree: 0.1, f: 380, volume: 0.6, montee: 0.05 });
    papier(ctx, { a: 1.25, duree: 0.3, grains: 9, f: 2400, volume: 0.14 });
  });

/* ---------- Combat : `a` et les durées suivent les animations de Partie.module.css. ---------- */

export type SonObjet =
  | 'bouclier'
  | 'tank'
  | 'missile'
  | 'rafales'
  | 'onu'
  | 'appel'
  | 'echange'
  | 'gaz'
  | 'medecins'
  | 'inoffensif'
  | 'bloqueur'
  | 'usine'
  | 'soigneurs'
  | 'comeback'
  | 'piege'
  | 'lacrymogene'
  | 'reveillon'
  | 'nerd'
  | 'nouvelan'
  | 'banque';

/** Moment où l'attaquant touche sa cible, en secondes. */
const IMPACT = 0.28;

/** Choc sourd sur la table ; `force` de 0 à 1. */
function choc(ctx: AudioContext, a: number, force: number): void {
  frappe(ctx, { a, f: 95 - 35 * force, modes: PEAU, duree: 0.2 + 0.35 * force, volume: 0.25 + 0.35 * force });
  frottement(ctx, { a, duree: 0.05 + 0.08 * force, f: 480, volume: 0.4 + 0.4 * force, montee: 0.04 });
  frottement(ctx, { a, duree: 0.03, f: 2600, volume: 0.25 + 0.25 * force, montee: 0.05 });
}

/** Carte posée sur le plateau : elle tombe et rebondit un peu. */
export const sonPose = (): void =>
  jouer((ctx) => {
    carteSurTable(ctx, 0.08);
    carteSurTable(ctx, 0.26, 0.25);
  });

/** Attaque : la carte fend l'air puis cogne, plus lourdement quand elle fait plus de dégâts. */
export const sonAttaque = (degats: number): void =>
  jouer((ctx) => {
    frottement(ctx, { duree: IMPACT + 0.04, f: 1300, q: 0.6, volume: 0.32, montee: 0.85 });
    choc(ctx, IMPACT, Math.min(1, degats / 200));
  });

/** Carte détruite : le carton se déchire et les morceaux retombent, à `a` secondes. */
export const sonDestruction = (a: number): void =>
  jouer((ctx) => {
    frottement(ctx, { a, duree: 0.28, f: 2300, q: 0.5, volume: 0.3, montee: 0.5 });
    papier(ctx, { a, duree: 0.3, grains: 32, f: 2700, volume: 0.45, croissant: true });
    papier(ctx, { a: a + 0.35, duree: 0.3, grains: 8, f: 1700, volume: 0.18 });
  });

/** Soin : un bandage déroulé, puis deux cordes douces. */
export const sonSoin = (): void =>
  jouer((ctx) => {
    papier(ctx, { duree: 0.2, grains: 9, f: 2000, volume: 0.16 });
    accord(ctx, [329.6, 493.9], 0.18, 0.3, 0.09);
  });

/** Renfort d'une carte continent sur les cartes déjà posées. */
export const sonRenfort = (): void =>
  jouer((ctx) => {
    accord(ctx, [196, 293.7, 392], 0.32, 0.26, 0.06);
  });

/** Carte reprise dans la défausse : elle glisse hors du paquet, trois cordes montent. */
export const sonRevit = (): void =>
  jouer((ctx) => {
    frottement(ctx, { duree: 0.35, f: 1700, volume: 0.18, montee: 0.7 });
    accord(ctx, [220, 329.6, 440], 0.25, 0.3, 0.11);
  });

/** Carte déplacée d'une rangée à l'autre : elle glisse sur le tapis. */
export const sonDeplacement = (): void =>
  jouer((ctx) => {
    frottement(ctx, { duree: 0.26, f: 1500, q: 0.6, volume: 0.22, montee: 0.6 });
    carteSurTable(ctx, 0.18, 0.5);
  });

/** Objet ou carte spéciale utilisé en combat. */
export const sonObjet = (type: SonObjet): void =>
  jouer((ctx) => {
    switch (type) {
      case 'bouclier':
        // Plaque de métal qu'on dresse.
        frappe(ctx, { a: 0.05, f: 240, modes: METAL, duree: 0.7, volume: 0.24 });
        choc(ctx, 0.05, 0.2);
        break;
      case 'tank':
        // Chenilles, puis la masse qui s'arrête.
        for (let i = 0; i < 8; i++) {
          frappe(ctx, { a: i * 0.07, f: hasard(120, 150), modes: METAL, duree: 0.08, volume: 0.13 });
          frottement(ctx, { a: i * 0.07, duree: 0.05, f: 300, volume: 0.3 });
        }
        choc(ctx, 0.6, 0.7);
        break;
      case 'missile':
        frottement(ctx, { duree: IMPACT, f: 1900, q: 0.6, volume: 0.35, montee: 0.9 });
        choc(ctx, IMPACT, 1);
        frottement(ctx, { a: IMPACT, duree: 0.9, f: 180, q: 0.5, volume: 0.6, montee: 0.03 });
        break;
      case 'rafales':
        for (let i = 0; i < 7; i++) choc(ctx, 0.1 + i * 0.085 + hasard(0, 0.02), hasard(0.1, 0.35));
        break;
      case 'onu':
        // Coup de marteau de séance, puis un document qu'on fait passer.
        for (const a of [0, 0.2]) frappe(ctx, { a, f: 420, modes: PEAU, duree: 0.12, volume: 0.35 });
        papier(ctx, { a: 0.4, duree: 0.25, grains: 9, f: 2600, volume: 0.2 });
        break;
      case 'appel':
        // Le paquet est battu : les cartes claquent l'une sur l'autre.
        for (let i = 0; i < 12; i++) {
          frottement(ctx, { a: i * 0.04 + hasard(0, 0.01), duree: 0.025, f: hasard(2400, 3400), volume: 0.28, montee: 0.05 });
        }
        carteSurTable(ctx, 0.52, 0.8);
        break;
      case 'echange':
        carteSurTable(ctx);
        carteSurTable(ctx, 0.24);
        monnaie(ctx, 0.45, 0.1);
        break;
      case 'gaz':
        // Une valve s'ouvre et le gaz s'échappe.
        frappe(ctx, { f: 900, modes: METAL, duree: 0.1, volume: 0.12 });
        frottement(ctx, { a: 0.05, duree: 1.2, f: 4200, q: 0.5, volume: 0.24, montee: 0.15 });
        break;
      case 'medecins':
        // Fermeture de la trousse, puis la carte revient sur la table.
        papier(ctx, { duree: 0.2, grains: 18, f: 3200, volume: 0.25, croissant: true });
        carteSurTable(ctx, 0.28);
        accord(ctx, [329.6, 493.9], 0.45, 0.28, 0.09);
        break;
      case 'inoffensif':
        // Une lame glisse, puis tombe au sol.
        frottement(ctx, { duree: 0.25, f: 3800, q: 3, volume: 0.16, montee: 0.7 });
        for (const [i, a] of [0.3, 0.46, 0.55].entries()) frappe(ctx, { a, f: 620 + i * 90, modes: METAL, duree: 0.4 - i * 0.1, volume: 0.2 - i * 0.05 });
        break;
      case 'bloqueur':
        // Chaîne tirée, puis le cadenas qui claque.
        for (let i = 0; i < 9; i++) frappe(ctx, { a: i * 0.05 + hasard(0, 0.015), f: hasard(1500, 2300), modes: METAL, duree: 0.06, volume: 0.1 });
        choc(ctx, 0.55, 0.3);
        frappe(ctx, { a: 0.55, f: 900, modes: METAL, duree: 0.18, volume: 0.22 });
        break;
      case 'usine':
        // Deux coups de marteau-pilon et un jet de vapeur.
        for (const a of [0.02, 0.32]) {
          choc(ctx, a, 0.55);
          frappe(ctx, { a, f: 170, modes: METAL, duree: 0.3, volume: 0.16 });
        }
        frottement(ctx, { a: 0.6, duree: 0.6, f: 3200, q: 0.5, volume: 0.22, montee: 0.2 });
        break;
      case 'soigneurs':
        // Emballages ouverts un à un, puis des cordes douces qui montent.
        for (const a of [0, 0.16, 0.32]) papier(ctx, { a, duree: 0.1, grains: 7, f: 3000, volume: 0.2 });
        accord(ctx, [293.7, 370, 440, 587.3], 0.4, 0.28, 0.09);
        break;
      case 'comeback':
        // La carte file sur le tapis et revient dans la main.
        frottement(ctx, { duree: 0.4, f: 1800, q: 0.6, volume: 0.26, montee: 0.8 });
        papier(ctx, { a: 0.36, duree: 0.12, grains: 6, f: 2600, volume: 0.2 });
        accord(ctx, [246.9, 370], 0.42, 0.26, 0.08);
        break;
      case 'piege':
        // Enveloppe cachetée d'un coup de tampon.
        papier(ctx, { duree: 0.25, grains: 14, f: 2400, volume: 0.25 });
        choc(ctx, 0.4, 0.35);
        break;
      case 'lacrymogene':
        // La bombe roule sur le sol, puis siffle.
        for (let i = 0; i < 5; i++) frappe(ctx, { a: i * 0.08, f: hasard(500, 650), modes: METAL, duree: 0.09, volume: 0.13 - i * 0.02 });
        frottement(ctx, { a: 0.4, duree: 1.1, f: 5200, q: 0.7, volume: 0.2, montee: 0.2 });
        break;
      case 'reveillon':
        // Grelots secoués, puis un accord de fête.
        for (let i = 0; i < 9; i++) frappe(ctx, { a: i * 0.09 + hasard(0, 0.02), f: hasard(3000, 3500), modes: METAL, duree: 0.14, volume: 0.06 });
        accord(ctx, [196, 246.9, 293.7, 392, 493.9], 0.35, 0.38, 0.06);
        frappe(ctx, { a: 0.8, f: 587.3, modes: CLOCHE, duree: 1.6, volume: 0.06 });
        break;
      case 'nerd':
        // Clavier tapé très vite, puis le disjoncteur qui saute.
        for (let i = 0; i < 10; i++) frottement(ctx, { a: i * 0.055 + hasard(0, 0.02), duree: 0.018, f: hasard(2200, 3400), volume: 0.35 });
        choc(ctx, 0.75, 0.6);
        frappe(ctx, { a: 0.75, f: 180, modes: METAL, duree: 0.5, volume: 0.15 });
        break;
      case 'nouvelan':
        // Une fusée siffle, éclate et crépite, puis deux verres trinquent.
        for (let i = 0; i < 6; i++) frottement(ctx, { a: i * 0.07, duree: 0.09, f: 900 + i * 420, q: 6, volume: 0.12 });
        choc(ctx, 0.5, 0.7);
        papier(ctx, { a: 0.56, duree: 0.6, grains: 26, f: 4200, volume: 0.35 });
        frappe(ctx, { a: 1.05, f: 1975, modes: CLOCHE, duree: 0.9, volume: 0.06 });
        frappe(ctx, { a: 1.08, f: 2217, modes: CLOCHE, duree: 0.8, volume: 0.05 });
        break;
      case 'banque':
        // Porte de coffre qui se déverrouille, puis une pluie de pièces.
        choc(ctx, 0, 0.45);
        frappe(ctx, { a: 0.02, f: 140, modes: METAL, duree: 0.4, volume: 0.14 });
        for (let i = 0; i < 12; i++) frappe(ctx, { a: 0.3 + i * 0.07 + hasard(0, 0.03), f: hasard(2300, 3600), modes: METAL, duree: 0.2, volume: 0.05 });
        break;
    }
  });

/** Changement de tour : petite cloche de comptoir pour le joueur, deux doigts sur la table pour le bot. */
export const sonTour = (joueur: boolean): void =>
  jouer((ctx) => {
    if (joueur) frappe(ctx, { a: 0.1, f: 880, modes: CLOCHE, duree: 0.9, volume: 0.06 });
    else for (const a of [0.1, 0.24]) frappe(ctx, { a, f: 150, modes: PEAU, duree: 0.14, volume: 0.2 });
  });

/** Fin de la partie, après la dernière animation (`a` secondes) : grand accord gagné, ou cordes graves qui descendent. */
export const sonFinPartie = (gagne: boolean, a: number): void =>
  jouer((ctx) => {
    if (gagne) {
      frappe(ctx, { a: a + 0.2, f: 70, modes: PEAU, duree: 0.8, volume: 0.4 });
      accord(ctx, [130.8, 196, 261.6, 329.6, 392, 523.3], a + 0.2, 0.42, 0.07);
      frappe(ctx, { a: a + 0.75, f: 523.3, modes: CLOCHE, duree: 1.8, volume: 0.06 });
    } else {
      accord(ctx, [220, 174.6, 146.8, 110], a + 0.2, 0.36, 0.22);
    }
  });

/** Étoiles d'un niveau de campagne, qui tombent l'une après l'autre (mêmes délais que l'animation). */
export const sonEtoiles = (nombre: number, depart: number, ecart: number): void =>
  jouer((ctx) => {
    for (let i = 0; i < nombre; i++) monnaie(ctx, depart + i * ecart + 0.12, 0.12 + i * 0.03);
  });
