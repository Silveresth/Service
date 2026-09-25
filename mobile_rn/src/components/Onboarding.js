import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const ONBOARDING_SLIDES = [
  {
    icon: 'search',
    iconColor: '#0284c7',
    bgColor: 'rgba(2, 132, 199, 0.12)',
    title: 'Trouvez un artisan de confiance',
    description:
      'Recherchez parmi des centaines de professionnels vérifiés au Togo (plombiers, électriciens, mécaniciens, maçons...).',
  },
  {
    icon: 'chatbubbles',
    iconColor: '#10b981',
    bgColor: 'rgba(16, 185, 129, 0.12)',
    title: 'Discutez et négociez en direct',
    description:
      'Échangez des messages et photos avec les artisans pour préciser vos besoins et obtenir un devis transparent.',
  },
  {
    icon: 'shield-checkmark',
    iconColor: '#0284c7',
    bgColor: 'rgba(2, 132, 199, 0.12)',
    title: 'Prestations 100% sécurisées',
    description:
      'Paiement sécurisé par compte séquestre via T-Money ou Flooz. Laissez une évaluation pour récompenser le travail bien fait.',
  },
];

export default function Onboarding({ onFinish }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(0);

  const handleNext = () => {
    if (current < ONBOARDING_SLIDES.length - 1) {
      setCurrent(current + 1);
    } else {
      onFinish();
    }
  };

  const handlePrev = () => {
    if (current > 0) {
      setCurrent(current - 1);
    }
  };

  const slide = ONBOARDING_SLIDES[current];

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.bg,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 20,
        },
      ]}
    >
      {/* Top Header */}
      <View style={styles.topHeader}>
        <View style={[styles.brandBadge, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.brandBadgeText, { color: theme.primary }]}>Service Market</Text>
        </View>
        <TouchableOpacity style={[styles.skipButton, { backgroundColor: theme.surface }]} onPress={onFinish}>
          <Text style={[styles.skipButtonText, { color: theme.textSub }]}>Passer</Text>
        </TouchableOpacity>
      </View>

      {/* Main Illustration Box */}
      <View style={[styles.illustrationCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={[styles.iconCircle, { backgroundColor: slide.bgColor }]}>
          <Ionicons name={slide.icon} size={64} color={slide.iconColor} />
        </View>
      </View>

      {/* Info Card */}
      <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.textMain }]}>{slide.title}</Text>
        <Text style={[styles.description, { color: theme.textMuted }]}>{slide.description}</Text>
      </View>

      {/* Navigation Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          onPress={handlePrev}
          disabled={current === 0}
          style={[
            styles.arrowButton,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              opacity: current === 0 ? 0.3 : 1,
            },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={theme.textMain} />
        </TouchableOpacity>

        {/* Dots */}
        <View style={styles.dotsContainer}>
          {ONBOARDING_SLIDES.map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                {
                  backgroundColor: idx === current ? theme.primary : theme.border,
                  width: idx === current ? 18 : 8,
                },
              ]}
            />
          ))}
        </View>

        {/* Next / Start Button */}
        <TouchableOpacity
          onPress={handleNext}
          style={[styles.nextButton, { backgroundColor: theme.primary }]}
          activeOpacity={0.85}
        >
          <Text style={styles.nextButtonText}>
            {current === ONBOARDING_SLIDES.length - 1 ? 'Commencer' : 'Suivant'}
          </Text>
          <Ionicons name="arrow-forward" size={16} color="#ffffff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  brandBadgeText: {
    fontWeight: '800',
    fontSize: 13,
  },
  skipButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  skipButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  illustrationCard: {
    height: 260,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCard: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    marginBottom: 'auto',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
    marginBottom: 10,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  arrowButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 16,
    gap: 8,
  },
  nextButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});

