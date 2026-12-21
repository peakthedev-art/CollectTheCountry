/**
 * Sons du jeu, fabriqués à la volée avec Web Audio (aucun fichier à télécharger).
 * Les navigateurs n'autorisent le son qu'après un geste : `preparerSons` réveille l'audio au premier clic.
 */
export type SonMutation = 'rare' | 'epic' | 'legendaire' | 'mythique';
export type SonCarte = 'commun' | 'rare' | 'epic' | 'legendaire' | 'mythique' | 'ultime' | 'continent' | 'objet';

const VOLUME = 0.35;
let contexte: AudioContext | null = null;
let sortie: GainNode | null = null;
let souffle: AudioBuffer | null = null;

function reveiller(): void {
  if (typeof AudioContext === 'undefined') return;
  if (!contexte) {
    contexte = new AudioContext();
    sortie = contexte.createGain();
    sortie.gain.value = VOLUME;
    // Évite la saturation quand plusieurs notes se superposent.
    sortie.connect(contexte.createDynamicsCompressor()).connect(contexte.destination);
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

type Note = { f: number; a?: number; duree?: number; onde?: OscillatorType; vers?: number; volume?: number };

/** Une note : fréquence `f`, départ `a` (s), glissée jusqu'à `vers`, attaque courte puis extinction. */
function note(ctx: AudioContext, { f, a = 0, duree = 0.3, onde = 'sine', vers, volume = 0.3 }: Note): void {
  const debut = ctx.currentTime + a;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = onde;
  osc.frequency.setValueAtTime(f, debut);
  if (vers) osc.frequency.exponentialRampToValueAtTime(vers, debut + duree);
  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.exponentialRampToValueAtTime(volume, debut + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  osc.connect(gain).connect(sortie!);
  osc.start(debut);
  osc.stop(debut + duree + 0.02);
}

/** Un souffle filtré (papier déchiré, élan, impact), dont le filtre glisse de `de` à `vers`. */
function bruit(ctx: AudioContext, o: { a?: number; duree: number; de: number; vers: number; volume?: number; montee?: boolean }): void {
  if (!souffle) {
    souffle = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = souffle.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const debut = ctx.currentTime + (o.a ?? 0);
  const fin = debut + o.duree;
  const volume = o.volume ?? 0.3;
  const source = ctx.createBufferSource();
  source.buffer = souffle;
  source.loop = true;
  const filtre = ctx.createBiquadFilter();
  filtre.type = 'bandpass';
  filtre.frequency.setValueAtTime(o.de, debut);
  filtre.frequency.exponentialRampToValueAtTime(o.vers, fin);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(o.montee ? 0.0001 : volume, debut);
  gain.gain.exponentialRampToValueAtTime(o.montee ? volume : 0.0001, fin);
  source.connect(filtre).connect(gain).connect(sortie!);
  source.start(debut);
  source.stop(fin + 0.02);
}

/** Suite de notes régulières (arpège) à partir de `a`. */
function arpege(ctx: AudioContext, notes: readonly number[], o: { a?: number; pas: number; duree: number; onde?: OscillatorType; volume?: number }): void {
  notes.forEach((f, i) => note(ctx, { f, a: (o.a ?? 0) + i * o.pas, duree: o.duree, onde: o.onde, volume: o.volume }));
}
const accord = (ctx: AudioContext, notes: readonly number[], a: number, duree: number, onde: OscillatorType, volume: number) =>
  notes.forEach((f) => note(ctx, { f, a, duree, onde, volume }));

/** Joue si l'audio est réveillé ; un son ne doit jamais empêcher d'ouvrir un pack. */
function jouer(son: (ctx: AudioContext) => void): void {
  if (contexte?.state !== 'running') return;
  try {
    son(contexte);
  } catch {
    // Son impossible sur cet appareil : on continue sans.
  }
}

/** Pack déchiré : papier qui craque, puis un petit « pop ». */
export const sonOuverture = (): void =>
  jouer((ctx) => {
    for (let i = 0; i < 6; i++) bruit(ctx, { a: i * 0.045, duree: 0.05, de: 1800 + i * 350, vers: 3000 + i * 500, volume: 0.35 });
    bruit(ctx, { a: 0.28, duree: 0.3, de: 4500, vers: 700, volume: 0.35 });
    note(ctx, { f: 260, vers: 620, a: 0.3, duree: 0.16, onde: 'triangle', volume: 0.35 });
  });

/** Mutation : la tension monte pendant `flash` secondes, puis un accord d'autant plus riche que la rareté est haute. */
export const sonMutation = (rarete: SonMutation, flash: number): void =>
  jouer((ctx) => {
    note(ctx, { f: 70, vers: 420, duree: flash, onde: 'sawtooth', volume: 0.12 });
    bruit(ctx, { duree: flash, de: 300, vers: 5000, volume: 0.25, montee: true });
    if (rarete === 'rare') {
      accord(ctx, [440, 554, 659], flash, 0.7, 'triangle', 0.2);
    } else if (rarete === 'epic') {
      accord(ctx, [370, 466, 554, 740], flash, 0.9, 'triangle', 0.18);
      note(ctx, { f: 185, vers: 92, a: flash, duree: 0.6, onde: 'sawtooth', volume: 0.12 });
    } else if (rarete === 'legendaire') {
      note(ctx, { f: 110, vers: 55, a: flash, duree: 0.8, volume: 0.5 });
      arpege(ctx, [523, 659, 784, 1047], { a: flash, pas: 0.09, duree: 0.9, onde: 'triangle', volume: 0.2 });
    } else {
      note(ctx, { f: 90, vers: 40, a: flash, duree: 1.2, volume: 0.6 });
      accord(ctx, [415, 523, 622, 784], flash, 1.4, 'sawtooth', 0.06);
      arpege(ctx, [831, 1047, 1245, 1568, 2093, 2489], { a: flash + 0.05, pas: 0.07, duree: 1, volume: 0.13 });
    }
  });

/** Carte retournée : un froissement, puis un son propre à son type. Les plus rares suivent leur révélation lente. */
export const sonCarte = (type: SonCarte): void =>
  jouer((ctx) => {
    bruit(ctx, { duree: 0.12, de: 900, vers: 3200, volume: 0.25 });
    switch (type) {
      case 'commun':
        note(ctx, { f: 330, a: 0.06, duree: 0.18, onde: 'triangle', volume: 0.22 });
        break;
      case 'rare':
        arpege(ctx, [494, 740], { a: 0.08, pas: 0.09, duree: 0.3, onde: 'triangle', volume: 0.24 });
        break;
      case 'epic':
        arpege(ctx, [466, 587, 880], { a: 0.08, pas: 0.09, duree: 0.45, onde: 'triangle', volume: 0.24 });
        note(ctx, { f: 147, a: 0.08, duree: 0.5, volume: 0.3 });
        break;
      case 'legendaire':
        note(ctx, { f: 98, vers: 392, duree: 1, onde: 'triangle', volume: 0.2 });
        bruit(ctx, { duree: 1, de: 400, vers: 6000, volume: 0.18, montee: true });
        accord(ctx, [523, 659, 784], 1, 1.3, 'triangle', 0.18);
        arpege(ctx, [784, 1047, 1319], { a: 1.05, pas: 0.12, duree: 0.9, volume: 0.18 });
        break;
      case 'mythique':
        note(ctx, { f: 80, vers: 640, duree: 1.4, onde: 'sawtooth', volume: 0.1 });
        bruit(ctx, { duree: 1.4, de: 300, vers: 7000, volume: 0.22, montee: true });
        note(ctx, { f: 100, vers: 40, a: 1.4, duree: 1, volume: 0.6 });
        accord(ctx, [415, 523, 622, 831], 1.4, 1.8, 'triangle', 0.16);
        arpege(ctx, [831, 1047, 1245, 1661, 2093, 2489], { a: 1.45, pas: 0.1, duree: 0.9, volume: 0.14 });
        break;
      case 'ultime':
        // Battements de cœur, montée, silence d'un instant, puis explosion.
        for (const a of [0, 0.25, 0.75, 1]) note(ctx, { f: 75, vers: 42, a, duree: 0.22, volume: 0.7 });
        note(ctx, { f: 55, vers: 880, a: 0.5, duree: 1.3, onde: 'sawtooth', volume: 0.12 });
        bruit(ctx, { a: 0.5, duree: 1.3, de: 200, vers: 8000, volume: 0.28, montee: true });
        note(ctx, { f: 120, vers: 30, a: 1.9, duree: 1.6, volume: 0.8 });
        bruit(ctx, { a: 1.9, duree: 1.2, de: 6000, vers: 200, volume: 0.4 });
        accord(ctx, [262, 392, 523, 659, 784], 1.9, 2.4, 'sawtooth', 0.05);
        arpege(ctx, [1047, 1319, 1568, 2093, 2637, 3136], { a: 2, pas: 0.12, duree: 1.2, volume: 0.13 });
        break;
      case 'continent':
        // Cloche de navire.
        for (const a of [0.08, 0.38]) accord(ctx, [622, 1244, 1717], a, 1, 'sine', 0.15);
        break;
      case 'objet':
        // Déclic métallique.
        note(ctx, { f: 1400, vers: 700, a: 0.05, duree: 0.07, onde: 'square', volume: 0.1 });
        note(ctx, { f: 988, a: 0.15, duree: 0.12, onde: 'square', volume: 0.08 });
        note(ctx, { f: 1319, a: 0.24, duree: 0.35, onde: 'square', volume: 0.08 });
        break;
    }
  });
