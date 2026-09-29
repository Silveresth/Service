import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useWindowDimensions, Animated, BackHandler } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLangue } from '../i18n';
import BoutonEcouter from './BoutonEcouter';

/**
 * Guide de découverte (au premier lancement, puis à la demande depuis le Profil) :
 * l'écran est assombri, l'élément présenté est mis en évidence et une carte
 * l'explique (« Étape 3 sur 10 »).
 *
 * Utilisation :
 *   const ref = useCibleVisite('proximite');   <View ref={ref} collapsable={false}>…</View>
 *   visite.demarrer('client', ETAPES_CLIENT);   // une étape = { cible, titre, texte } (clés de traduction)
 */
const VisiteContext = createContext(null);
const MARGE = 6;

export function VisiteProvider({ children }) {
  const cibles = useRef(new Map());
  const defileurs = useRef(new Map()); // cible → fonction(delta) qui fait défiler l'écran
  const [etapes, setEtapes] = useState(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [demande, setDemande] = useState(null); // rôle dont la visite est demandée depuis le Profil
  const roleRef = useRef(null);

  const enregistrer = useCallback((id, noeud, defiler) => {
    if (noeud) {
      cibles.current.set(id, noeud);
      if (defiler) defileurs.current.set(id, defiler);
    } else {
      cibles.current.delete(id);
      defileurs.current.delete(id);
    }
  }, []);

  const terminer = useCallback(() => {
    if (roleRef.current) AsyncStorage.setItem(`sm_visite_${roleRef.current}`, '1').catch(() => {});
    setEtapes(null);
    setRect(null);
  }, []);

  const demarrer = useCallback((role, liste) => {
    roleRef.current = role;
    setDemande(null);
    setIndex(0);
    setEtapes(liste);
  }, []);

  const dejaVue = useCallback(async (role) => (await AsyncStorage.getItem(`sm_visite_${role}`)) === '1', []);

  const valeur = useMemo(
    () => ({ enregistrer, demarrer, dejaVue, demande, relancer: setDemande, active: !!etapes }),
    [enregistrer, demarrer, dejaVue, demande, etapes]
  );

  // Mesure de l'élément de l'étape courante (défilement préalable s'il est hors écran)
  const { height: hauteurEcran } = useWindowDimensions();
  useEffect(() => {
    if (!etapes) return undefined;
    let annule = false;
    const etape = etapes[index];
    const mesurer = (essai = 0) => {
      const noeud = cibles.current.get(etape.cible);
      if (!noeud?.measureInWindow) {
        // Élément absent de l'écran actuel : étape suivante
        if (!annule) setIndex((i) => (i + 1 < etapes.length ? i + 1 : i));
        if (index + 1 >= etapes.length) terminer();
        return;
      }
      noeud.measureInWindow((x, y, w, h) => {
        if (annule) return;
        const defiler = defileurs.current.get(etape.cible);
        const horsEcran = y < 90 || y + h > hauteurEcran - 260;
        if (horsEcran && defiler && essai < 2) {
          setRect((r) => (r ? { ...r, enMouvement: true } : r));
          defiler(y - hauteurEcran * 0.3);
          setTimeout(() => mesurer(essai + 1), 380);
          return;
        }
        setRect({ x, y, w, h });
      });
    };
    const t = setTimeout(() => mesurer(0), 120);
    return () => {
      annule = true;
      clearTimeout(t);
    };
  }, [etapes, index, hauteurEcran, terminer]);

  return (
    <VisiteContext.Provider value={valeur}>
      {children}
      {!!etapes && (
        <Surimpression
          etape={etapes[index]}
          numero={index + 1}
          total={etapes.length}
          rect={rect}
          onSuivant={() => (index + 1 < etapes.length ? setIndex(index + 1) : terminer())}
          onPasser={terminer}
        />
      )}
    </VisiteContext.Provider>
  );
}

function Surimpression({ etape, numero, total, rect, onSuivant, onPasser }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  const { width: L } = useWindowDimensions();
  const racine = useRef(null);
  const [origine, setOrigine] = useState(null); // position de la surimpression dans la fenêtre
  const [H, setH] = useState(0);
  const apparition = useRef(new Animated.Value(1)).current;

  // Retour Android = passer le guide
  useEffect(() => {
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
      onPasser();
      return true;
    });
    return () => abonnement.remove();
  }, [onPasser]);

  // Légère animation seulement quand la nouvelle position est connue (pas de retour au centre)
  useEffect(() => {
    if (!rect || rect.enMouvement) return;
    apparition.setValue(0.6);
    Animated.timing(apparition, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  }, [rect, apparition]);

  const mesurerRacine = (e) => {
    setH(e.nativeEvent.layout.height);
    racine.current?.measureInWindow((x, y) => setOrigine({ x, y }));
  };

  const o = origine || { x: 0, y: 0 };
  const trou = rect && origine && !rect.enMouvement
    ? { x: Math.max(rect.x - o.x - MARGE, 0), y: Math.max(rect.y - o.y - MARGE, 0), w: rect.w + MARGE * 2, h: rect.h + MARGE * 2 }
    : null;
  const voile = 'rgba(8, 15, 35, 0.72)';
  // Carte sous l'élément s'il est dans la moitié haute, sinon au-dessus
  const carteEnBas = !trou || trou.y + trou.h / 2 < H / 2;
  // Pendant le défilement vers l'élément suivant, la carte reste là où elle était
  const dernierePosition = useRef(null);
  if (trou) {
    dernierePosition.current = carteEnBas
      ? { top: Math.min(trou.y + trou.h + 14, H - 240) }
      : { bottom: Math.max(H - trou.y + 14, 20) };
  }
  const positionCarte = dernierePosition.current || { top: H * 0.35 };
  const dernier = numero === total;

  return (
    <View ref={racine} onLayout={mesurerRacine} style={styles.racine} collapsable={false}>
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {trou ? (
          <>
            <View style={[styles.voile, { backgroundColor: voile, top: 0, left: 0, right: 0, height: trou.y }]} />
            <View style={[styles.voile, { backgroundColor: voile, top: trou.y + trou.h, left: 0, right: 0, bottom: 0 }]} />
            <View style={[styles.voile, { backgroundColor: voile, top: trou.y, left: 0, width: trou.x, height: trou.h }]} />
            <View style={[styles.voile, { backgroundColor: voile, top: trou.y, left: trou.x + trou.w, right: 0, height: trou.h }]} />
            <View
              pointerEvents="none"
              style={[styles.anneau, { top: trou.y, left: trou.x, width: trou.w, height: trou.h, borderColor: '#ffffff' }]}
            />
          </>
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: voile }]} />
        )}

        <Animated.View
          style={[
            styles.carte,
            positionCarte,
            { width: Math.min(L - 32, 420), left: (L - Math.min(L - 32, 420)) / 2, backgroundColor: theme.card, borderColor: theme.border },
            { opacity: apparition, transform: [{ translateY: apparition.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] },
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.entete}>
            <Text style={{ color: theme.textSub, fontSize: 12, fontWeight: '700' }}>
              {t('guide.etape', { n: numero, total })}
            </Text>
            <View style={[styles.progression, { backgroundColor: theme.border }]}>
              <View style={{ width: `${(numero / total) * 100}%`, height: '100%', backgroundColor: theme.primary, borderRadius: 2 }} />
            </View>
          </View>
          <Text style={[styles.titre, { color: theme.textMain }]} accessibilityRole="header">
            {t(etape.titre)}
          </Text>
          <Text style={[styles.texte, { color: theme.textMuted }]}>{t(etape.texte)}</Text>
          <View style={{ marginTop: 8 }}>
            <BoutonEcouter cles={[etape.titre, etape.texte]} couleur={theme.primary} fond={theme.surface} />
          </View>
          <View style={[styles.actions, { borderTopColor: theme.border }]}>
            <TouchableOpacity onPress={onPasser} style={styles.passer} accessibilityRole="button">
              <Text style={{ color: theme.textSub, fontWeight: '700', fontSize: 15 }}>{t('commun.passer')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onSuivant}
              style={[styles.suivant, { backgroundColor: theme.primary }]}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <Text style={styles.suivantTexte}>{dernier ? t('commun.terminer') : t('commun.suivant')}</Text>
              <Ionicons name={dernier ? 'checkmark-circle' : 'arrow-forward'} size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

export function useVisite() {
  const ctx = useContext(VisiteContext);
  if (!ctx) throw new Error('useVisite doit être utilisé dans VisiteProvider');
  return ctx;
}

/** Référence à poser sur l'élément à présenter. `defiler(delta)` : fait défiler l'écran pour le montrer. */
export function useCibleVisite(id, defiler) {
  const { enregistrer } = useVisite();
  const defilerRef = useRef(defiler);
  defilerRef.current = defiler;
  return useCallback(
    (noeud) => enregistrer(id, noeud, defilerRef.current ? (d) => defilerRef.current?.(d) : null),
    [enregistrer, id]
  );
}

const styles = StyleSheet.create({
  racine: { ...StyleSheet.absoluteFillObject, zIndex: 100000, elevation: 100 },
  voile: { position: 'absolute' },
  anneau: { position: 'absolute', borderWidth: 2, borderRadius: 16 },
  carte: {
    position: 'absolute',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  progression: { flex: 1, maxWidth: 150, height: 4, borderRadius: 2, overflow: 'hidden' },
  titre: { fontSize: 20, fontWeight: '800', marginTop: 12 },
  texte: { fontSize: 15, lineHeight: 22, marginTop: 6 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  passer: { paddingVertical: 12, paddingHorizontal: 8 },
  suivant: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 13, paddingHorizontal: 22, borderRadius: 16 },
  suivantTexte: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
});
