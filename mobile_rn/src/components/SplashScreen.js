import React, { useEffect, useRef } from 'react';
import { View, Text, Image, StyleSheet, Animated, ActivityIndicator } from 'react-native';

export default function SplashScreen({ onDone, loading = false }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Entrée animée
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        useNativeDriver: true,
      }),
    ]).start();

    // Pulse continu
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.08,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    // Minuteur de transition si auth est prêt
    const timer = setTimeout(() => {
      if (!loading && onDone) {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }).start(() => onDone());
      }
    }, 1200);

    return () => {
      clearTimeout(timer);
      pulseLoop.stop();
    };
  }, [loading, onDone]);

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      {/* Pulsing ring background */}
      <Animated.View
        style={[
          styles.ring,
          {
            transform: [{ scale: pulseAnim }],
          },
        ]}
      />

      {/* App Logo */}
      <Animated.View
        style={[
          styles.logoContainer,
          {
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <Image
          source={require('../../assets/SM.jpg')}
          style={styles.logo}
          resizeMode="cover"
        />
      </Animated.View>

      {/* Brand text */}
      <View style={styles.textContainer}>
        <Text style={styles.brandTitle}>Service Market</Text>
        <Text style={styles.brandSubtitle}>Togo · Artisans & Services à domicile</Text>
      </View>

      {/* Loading Spinner */}
      <View style={styles.spinnerContainer}>
        <ActivityIndicator size="small" color="#10b981" />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0f172a',
    zIndex: 99999,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  ring: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  logoContainer: {
    width: 110,
    height: 110,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(16, 185, 129, 0.4)',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 12,
    marginBottom: 24,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  textContainer: {
    alignItems: 'center',
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  brandSubtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
  },
  spinnerContainer: {
    marginTop: 28,
  },
});
