import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import fr from './fr';
import en from './en';
import ee from './ee';
import kbp from './kbp';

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

export function LangueProvider({ children }) {
  const [langue, setLangueEtat] = useState('fr');

  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((v) => v && LANGUES.some((l) => l.code === v) && setLangueEtat(v))
      .catch(() => {});
  }, []);

  const setLangue = useCallback((code) => {
    setLangueEtat(code);
    AsyncStorage.setItem(CLE, code).catch(() => {});
  }, []);

  const valeur = useMemo(() => {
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
