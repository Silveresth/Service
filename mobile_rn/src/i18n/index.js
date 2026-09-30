import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import fr from './fr';
import en from './en';
import ee from './ee';
import kbp from './kbp';
import textesEn from './textes/en';
import textesEe from './textes/ee';
import textesKbp from './textes/kbp';

/**
 * Langues de l'application. Éwé et kabiyè (langues nationales du Togo) sont des
 * premières versions produites avec le modèle de traduction NLLB-200 (Meta) :
 * elles doivent être relues par des locuteurs natifs.
 */
export const LANGUES = [
  { code: 'fr', nom: 'Français', dictionnaire: fr },
  { code: 'en', nom: 'English', dictionnaire: en },
  { code: 'ee', nom: 'Eʋegbe (Éwé)', dictionnaire: ee, automatique: true },
  { code: 'kbp', nom: 'Kabɩyɛ (Kabiyè)', dictionnaire: kbp, automatique: true },
];

const CLE = 'sm_langue';
const LangueContext = createContext(null);

const remplir = (texte, params) =>
  params ? texte.replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? String(params[k]) : m)) : texte;

/* Textes des écrans : la clé est le texte français lui-même (généré par
   scripts/extraire_textes.js puis traduit par scripts/traduire.py). */
const TEXTES = { en: textesEn, ee: textesEe, kbp: textesKbp };
let langueActive = 'fr';

/**
 * Traduit un texte français affiché à l'écran dans la langue choisie.
 * Les valeurs dynamiques sont passées à part : tr('Total {0} FCFA', [montant]).
 * Texte inconnu (nom, adresse, message d'un utilisateur…) : renvoyé tel quel.
 */
export function tr(texte, valeurs) {
  if (typeof texte !== 'string') return texte;
  const dictionnaire = TEXTES[langueActive];
  const traduit = (dictionnaire && dictionnaire[texte.trim()]) || texte;
  return valeurs ? remplir(traduit, valeurs) : traduit;
}

/** Langue active, utilisable hors composant (synthèse vocale, formats). */
export const langueCourante = () => langueActive;

export function LangueProvider({ children }) {
  const [langue, setLangueEtat] = useState('fr');

  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((v) => {
        if (v && LANGUES.some((l) => l.code === v)) {
          langueActive = v;
          setLangueEtat(v);
        }
      })
      .catch(() => {});
  }, []);

  const setLangue = useCallback((code) => {
    langueActive = code;
    setLangueEtat(code);
    AsyncStorage.setItem(CLE, code).catch(() => {});
  }, []);

  const valeur = useMemo(() => {
    // (langueActive, lue par tr(), est déjà mise à jour par setLangue et par la lecture du réglage)
    const actuelle = LANGUES.find((l) => l.code === langue) || LANGUES[0];
    const t = (cle, params) => remplir(actuelle.dictionnaire[cle] ?? fr[cle] ?? cle, params);
    return { langue, setLangue, t, automatique: !!actuelle.automatique };
  }, [langue, setLangue]);

  return <LangueContext.Provider value={valeur}>{children}</LangueContext.Provider>;
}

export function useLangue() {
  const ctx = useContext(LangueContext);
  if (!ctx) throw new Error('useLangue doit être utilisé dans LangueProvider');
  return ctx;
}
