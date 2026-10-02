import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useWindowDimensions, Animated, Modal, Dimensions } from 'react-native';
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
 * Mise en place (App.js) :
 *   <View ref={visite.racineRef} collapsable={false} style={{ flex: 1 }}>  … l'application …  <SurimpressionVisite /></View>
 * La surimpression est une fenêtre transparente plein écran (au-dessus de tout, barres
 * système comprises) ; chaque élément présenté est mesuré dans ce même repère (measureInWindow).
 * Un élément introuvable n'interrompt pas le guide : la carte s'affiche alors au centre.
 *
 * Utilisation dans un écran :
 *   const ref = useCibleVisite('proximite');   <View ref={ref} collapsable={false}>…</View>
 *   visite.demarrer('client', ETAPES_CLIENT);   // une étape = { cible, titre, texte } (clés de traduction)
 */
const VisiteContext = createContext(null);
const MARGE = 6;

/** Position {x, y, w, h} d'un élément dans la fenêtre (null si la mesure ne répond pas). */
function mesurer(noeud, rappel) {
  let fait = false;
  const une = (r) => {
    if (fait) return;
    fait = true;
    rappel(r);
  };
  setTimeout(() => une(null), 500);
  try {
    noeud.measureInWindow((x, y, w, h) => une(Number.isFinite(x) && Number.isFinite(y) ? { x, y, w, h } : null));
  } catch {
    une(null);
  }
}

// Rôles dont la visite est terminée pendant cette session (évite toute relance avant l'écriture du stockage)
const vuesSession = new Set();

export function VisiteProvider({ children }) {
  const cibles = useRef(new Map());
  const defileurs = useRef(new Map()); // cible → fonction(delta) qui fait défiler l'écran
  const racineRef = useRef(null);
  const [hauteur, setHauteur] = useState(0); // hauteur de la racine
  const [etapes, setEtapes] = useState(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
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
    if (roleRef.current) {
      vuesSession.add(roleRef.current);
      AsyncStorage.setItem(`sm_visite_${roleRef.current}`, '1').catch(() => {});
    }
    setEtapes(null);
    setRect(null);
  }, []);

  const demarrer = useCallback((role, liste) => {
    roleRef.current = role;
    setIndex(0);
    setRect(null);
    setEtapes(liste);
  }, []);

  const dejaVue = useCallback(async (role) => vuesSession.has(role) || (await AsyncStorage.getItem(`sm_visite_${role}`)) === '1', []);

  const suivant = useCallback(() => {
    if (etapes && index + 1 < etapes.length) setIndex(index + 1);
    else terminer();
  }, [etapes, index, terminer]);

  // Mesure de l'élément de l'étape courante (défilement préalable s'il est hors écran)
  useEffect(() => {
    if (!etapes || !hauteur) return undefined;
    let annule = false;
    const etape = etapes[index];
    // Le premier élément peut attendre l'affichage de l'écran (navigation, chargement)
    const essaisMax = index === 0 ? 16 : 8;
    // Introuvable : la carte reste affichée au centre (l'utilisateur continue avec « Suivant »)
    const abandonner = () => !annule && setRect(null);
    // recherche : tentatives pour trouver l'élément (écran ou liste encore en cours d'affichage)
    const essayer = (essai = 0, recherche = 0) => {
      if (annule) return;
      const noeud = cibles.current.get(etape.cible);
      if (!noeud?.measureInWindow) {
        if (recherche < essaisMax) setTimeout(() => essayer(essai, recherche + 1), 250);
        else abandonner();
        return;
      }
      mesurer(noeud, (r) => {
        if (annule) return;
        if (!r || r.w === 0 || r.h === 0) {
          if (recherche < essaisMax) setTimeout(() => essayer(essai, recherche + 1), 250);
          else abandonner();
          return;
        }
        const defiler = defileurs.current.get(etape.cible);
        const horsEcran = r.y < 90 || r.y + r.h > hauteur - 260;
        if (horsEcran && defiler && essai < 2) {
          setRect((ancien) => (ancien ? { ...ancien, enMouvement: true } : ancien));
          defiler(r.y - hauteur * 0.3);
          setTimeout(() => essayer(essai + 1, recherche), 400);
          return;
        }
        setRect(r);
      });
    };
    const minuteur = setTimeout(() => essayer(0), 150);
    return () => {
      annule = true;
      clearTimeout(minuteur);
    };
  }, [etapes, index, hauteur]);

  const valeur = useMemo(
    () => ({
      enregistrer, demarrer, dejaVue, active: !!etapes,
      // Pour la surimpression
      racineRef, hauteur, setHauteur, etapes, index, rect, suivant, terminer,
    }),
    [enregistrer, demarrer, dejaVue, etapes, hauteur, index, rect, suivant, terminer]
  );

  return <VisiteContext.Provider value={valeur}>{children}</VisiteContext.Provider>;
}

/** À placer en dernier enfant de la racine de l'application (voir App.js). */
export function SurimpressionVisite() {
  const { etapes, index, rect, suivant, terminer } = useVisite();
  // Taille de l'écran entier (la fenêtre passe sous les barres système) : donnée explicitement, car
  // sur Android le conteneur d'une fenêtre transparente peut mesurer 0 de haut — tout ce qui était
  // placé depuis le bas (carte au-dessus de l'élément, voile du bas) devenait alors invisible.
  const ecran = useWindowDimensions();
  const { width, height } = Dimensions.get('screen');
  const taille = { width: width || ecran.width, height: height || ecran.height };
  if (!etapes) return null;
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={terminer}>
      <View style={[styles.plein, taille]}>
        <Surimpression
          etape={etapes[index]}
          numero={index + 1}
          total={etapes.length}
          rect={rect}
          H={taille.height}
          onSuivant={suivant}
          onPasser={terminer}
        />
      </View>
    </Modal>
  );
}

function Surimpression({ etape, numero, total, rect, H, onSuivant, onPasser }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  const { width: L } = useWindowDimensions();
  const [apparition] = useState(() => new Animated.Value(1)); // valeur animée stable
  const [hauteurCarte, setHauteurCarte] = useState(0);

  // Légère animation seulement quand la nouvelle position est connue (pas de retour au centre)
  useEffect(() => {
    if (!rect || rect.enMouvement) return;
    apparition.setValue(0.6);
    Animated.timing(apparition, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  }, [rect, apparition]);

  const trou = rect && !rect.enMouvement
    ? { x: Math.max(rect.x - MARGE, 0), y: Math.max(rect.y - MARGE, 0), w: rect.w + MARGE * 2, h: rect.h + MARGE * 2 }
    : null;
  // Carte sous l'élément s'il est dans la moitié haute, sinon au-dessus. Toujours placée par « top »
  // (calculé avec la hauteur mesurée de la carte) : un passage de « top » à « bottom » la faisait
  // disparaître sur Android. Pendant un défilement, rect garde l'ancienne position.
  const hCarte = hauteurCarte || 260;
  let positionCarte = { top: Math.max((H - hCarte) / 2, 20) };
  if (rect) {
    const y = Math.max(rect.y - MARGE, 0);
    const h = rect.h + MARGE * 2;
    positionCarte = y + h / 2 < H / 2
      ? { top: Math.max(Math.min(y + h + 14, H - hCarte - 20), 20) }
      : { top: Math.max(y - 14 - hCarte, 20) };
  }
  const dernier = numero === total;
  // Quatre bandes sombres autour de l'élément présenté, et son anneau (géométrie mesurée).
  // Uniquement top / left / width / height : « bottom » n'est pas appliqué dans cette fenêtre sur Android.
  const bandes = trou
    ? [
        { top: 0, left: 0, width: L, height: trou.y },
        { top: trou.y + trou.h, left: 0, width: L, height: Math.max(H - trou.y - trou.h, 0) },
        { top: trou.y, left: 0, width: trou.x, height: trou.h },
        { top: trou.y, left: trou.x + trou.w, width: Math.max(L - trou.x - trou.w, 0), height: trou.h },
      ]
    : [{ top: 0, left: 0, width: L, height: H }];
  const anneau = trou ? { top: trou.y, left: trou.x, width: trou.w, height: trou.h } : null;
  const largeurCarte = Math.min(L - 32, 420);
  const placementCarte = { width: largeurCarte, left: (L - largeurCarte) / 2 };
  const avancement = { width: `${(numero / total) * 100}%` };

  return (
    <View style={[styles.racine, { width: L, height: H }]} pointerEvents="box-none">
      <View style={[styles.racine, { width: L, height: H }]} pointerEvents="box-none">
        {bandes.map((bande, i) => (
          <View key={i} style={[styles.voile, styles.voileCouleur, bande]} />
        ))}
        {anneau && <View pointerEvents="none" style={[styles.anneau, styles.anneauCouleur, anneau]} />}

        <Animated.View
          style={[
            styles.carte,
            positionCarte,
            placementCarte,
            { backgroundColor: theme.card, borderColor: theme.border },
            { opacity: apparition, transform: [{ translateY: apparition.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] },
          ]}
          accessibilityViewIsModal
          onLayout={(e) => setHauteurCarte(Math.round(e.nativeEvent.layout.height))}
        >
          <View style={styles.entete}>
            <Text style={[styles.etape, { color: theme.textSub }]}>
              {t('guide.etape', { n: numero, total })}
            </Text>
            <View style={[styles.progression, { backgroundColor: theme.border }]}>
              <View style={[styles.avancement, avancement, { backgroundColor: theme.primary }]} />
            </View>
          </View>
          <Text style={[styles.titre, { color: theme.textMain }]} accessibilityRole="header">
            {t(etape.titre)}
          </Text>
          <Text style={[styles.texte, { color: theme.textMuted }]}>{t(etape.texte)}</Text>
          <View style={styles.ecouter}>
            <BoutonEcouter cles={[etape.titre, etape.texte]} couleur={theme.primary} fond={theme.surface} />
          </View>
          <View style={[styles.actions, { borderTopColor: theme.border }]}>
            <TouchableOpacity onPress={onPasser} style={styles.passer} accessibilityRole="button">
              <Text style={[styles.passerTexte, { color: theme.textSub }]}>{t('commun.passer')}</Text>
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
  useEffect(() => {
    defilerRef.current = defiler; // dernière fonction de défilement, lue au moment du guide
  });
  return useCallback(
    (noeud) => enregistrer(id, noeud, defilerRef.current ? (d) => defilerRef.current?.(d) : null),
    [enregistrer, id]
  );
}

const styles = StyleSheet.create({
  plein: { position: 'absolute', top: 0, left: 0 },
  voileCouleur: { backgroundColor: 'rgba(8, 15, 35, 0.72)' },
  anneauCouleur: { borderColor: '#ffffff' },
  etape: { fontSize: 12, fontWeight: '700' },
  avancement: { height: '100%', borderRadius: 2 },
  ecouter: { marginTop: 8 },
  passerTexte: { fontWeight: '700', fontSize: 15 },
  racine: { position: 'absolute', top: 0, left: 0 },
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
