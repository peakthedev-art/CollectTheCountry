import { createContext } from 'react';

/** Skin des cartes de pays affichées dessous (null : habillage normal). Posé par Mise pour tout le site, et par les aperçus. */
export const SkinCartes = createContext<string | null>(null);
