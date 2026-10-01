import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

const LOGO = require('../../assets/assistant-logo.png');

/** Logo de l'assistant : emblème Services Market dans un disque blanc cerclé d'un dégradé. */
export default function ChatbotAvatar({ size = 40, enLigne = false }) {
  const anneau = Math.max(2, Math.round(size * 0.06));
  return (
    <View style={{ width: size, height: size }}>
      <LinearGradient
        colors={['#1e3a8a', '#0284c7', '#22c55e']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.anneau, { width: size, height: size, borderRadius: size / 2, padding: anneau }]}
      >
        <View style={[styles.disque, { borderRadius: size / 2 }]}>
          <Image source={LOGO} style={styles.plein} contentFit="contain" />
        </View>
      </LinearGradient>
      {enLigne && (
        <View
          style={[
            styles.pastille,
            { width: size * 0.28, height: size * 0.28, borderRadius: size * 0.14, borderWidth: Math.max(2, size * 0.05) },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  plein: { width: '100%', height: '100%' },
  anneau: { alignItems: 'center', justifyContent: 'center' },
  disque: { flex: 1, alignSelf: 'stretch', backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pastille: { position: 'absolute', right: 0, bottom: 0, backgroundColor: '#22c55e', borderColor: '#ffffff' },
});
