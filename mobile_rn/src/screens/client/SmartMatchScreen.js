/* Trouver un artisan : « Trouver vite » (radar express) ou « Recherche guidée ».
   Les blocs sont dans smartmatch/. */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import useExpressMatch from '../../hooks/useExpressMatch';
import api from '../../api/axios';
import { ESPACE, RAYON, TEXTE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useRechercheGuidee from './smartmatch/useRechercheGuidee';
import RadarExpress from './smartmatch/RadarExpress';
import RechercheGuidee from './smartmatch/RechercheGuidee';

const MODES = [
  { id: 'express', icone: 'flash', libelle: 'Trouver vite' },
  { id: 'guided', icone: 'options', libelle: 'Recherche Guidée' },
];

function Onglets({ actif, onChoisir }) {
  const { theme } = useTheme();
  return (
    <View style={[s.onglets, { backgroundColor: theme.surface }]}>
      {MODES.map((m) => {
        const choisi = actif === m.id;
        return (
          <TouchableOpacity
            key={m.id}
            style={[s.onglet, choisi && [s.ongletActif, { backgroundColor: theme.card }]]}
            onPress={() => onChoisir(m.id)}
            activeOpacity={0.8}
          >
            <Ionicons name={m.icone} size={16} color={choisi ? theme.primary : theme.textSub} />
            <Text style={[s.ongletTexte, { color: choisi ? theme.textMain : theme.textSub }]}>{tr(m.libelle)}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function SmartMatchScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const express = useExpressMatch(); // même moteur que l'accueil
  const guidee = useRechercheGuidee();
  // « Parler » (accueil) ouvre la recherche guidée, champ de description prêt pour la dictée
  const [mode, setMode] = useState(route?.params?.mode === 'guided' ? 'guided' : 'express');
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    api
      .get('/categories/')
      .then((res) => setCategories(Array.isArray(res.data) ? res.data : res.data?.results || []))
      .catch((err) => console.warn('[SmartMatch] Cat error:', err));
  }, []);

  const lancerExpress = (categorie) => {
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    express.launch(categorie);
  };

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Trouver un Artisan')} showBack navigation={navigation} />
      <ScrollView contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}>
        <Onglets actif={mode} onChoisir={setMode} />
        {mode === 'express' ? (
          <RadarExpress express={express} categories={categories} onChoisir={lancerExpress} navigation={navigation} />
        ) : (
          <RechercheGuidee g={guidee} categories={categories} navigation={navigation} dicter={!!route?.params?.dicter} />
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l },
  onglets: { flexDirection: 'row', borderRadius: 14, padding: ESPACE.xs, gap: 6 },
  onglet: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.s + 2, borderRadius: RAYON.moyen, gap: 6 },
  ongletActif: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  ongletTexte: { fontSize: TEXTE.normal, fontWeight: '800' },
});
