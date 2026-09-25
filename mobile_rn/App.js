import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  PanResponder,
  Dimensions,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { wrapApp } from './src/services/monitoring';

// Garde le splash natif affiché pendant le chargement initial (session, onboarding)
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions?.({ duration: 250, fade: true });

// Providers
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { NotificationProvider } from './src/context/NotificationContext';

// Navigation
import RootNavigator from './src/navigation/RootNavigator';

// Components
import Onboarding from './src/components/Onboarding';
import ChatbotModal from './src/components/ChatbotModal';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

function DraggableChatbotButton({ onPress, theme }) {
  const pan = useRef(new Animated.ValueXY({ x: SCREEN_WIDTH - 74, y: SCREEN_HEIGHT - 170 })).current;
  const isDragging = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4;
      },
      onPanResponderGrant: () => {
        isDragging.current = false;
        pan.setOffset({
          x: pan.x._value,
          y: pan.y._value,
        });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_, gestureState) => {
        isDragging.current = true;
        pan.setValue({ x: gestureState.dx, y: gestureState.dy });
      },
      onPanResponderRelease: () => {
        pan.flattenOffset();
        // Keep within safe screen boundaries
        let currentX = pan.x._value;
        let currentY = pan.y._value;

        if (currentX < 12) currentX = 12;
        if (currentX > SCREEN_WIDTH - 68) currentX = SCREEN_WIDTH - 68;
        if (currentY < 60) currentY = 60;
        if (currentY > SCREEN_HEIGHT - 130) currentY = SCREEN_HEIGHT - 130;

        Animated.spring(pan, {
          toValue: { x: currentX, y: currentY },
          useNativeDriver: false,
          friction: 6,
        }).start();
      },
    })
  ).current;

  return (
    <Animated.View
      style={[
        styles.draggableWrapper,
        {
          transform: [{ translateX: pan.x }, { translateY: pan.y }],
        },
      ]}
      {...panResponder.panHandlers}
    >
      <TouchableOpacity
        style={[styles.floatingChatbotBtn, { backgroundColor: theme.primary }]}
        onPress={() => {
          if (!isDragging.current) {
            onPress();
          }
        }}
        activeOpacity={0.85}
      >
        <View style={styles.botIconContent}>
          <Text style={styles.botBrandText}>SM</Text>
          <Ionicons name="sparkles" size={11} color="#ffffff" style={styles.sparkleIcon} />
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

function AppContent() {
  const { theme } = useTheme();
  const { authChecked } = useAuth();

  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showChatbot, setShowChatbot] = useState(false);
  const [delaiDepasse, setDelaiDepasse] = useState(false);
  const ready = onboardingChecked && (authChecked || delaiDepasse);

  useEffect(() => {
    AsyncStorage.getItem('servicemarket_onboarded')
      .then((onboarded) => setShowOnboarding(!onboarded))
      .catch(() => {})
      .finally(() => setOnboardingChecked(true));
    // Serveur lent (démarrage à froid) : l'app s'affiche quand même, le profil arrive ensuite
    const timer = setTimeout(() => setDelaiDepasse(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  // Le splash natif (logo) reste affiché jusqu'à ce que l'app soit prête : un seul écran, sans flash
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  const handleFinishOnboarding = async () => {
    await AsyncStorage.setItem('servicemarket_onboarded', 'true');
    setShowOnboarding(false);
  };

  if (!ready) return null;

  if (showOnboarding) {
    return <Onboarding onFinish={handleFinishOnboarding} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar style={theme.statusBarStyle || 'light'} />
      <RootNavigator />

      {/* Draggable AI Chatbot trigger personalized SM */}
      <DraggableChatbotButton
        theme={theme}
        onPress={() => setShowChatbot(true)}
      />

      {/* Chatbot modal */}
      <ChatbotModal
        visible={showChatbot}
        onClose={() => setShowChatbot(false)}
      />
    </View>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <NotificationProvider>
            <AppContent />
          </NotificationProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default wrapApp(App);

const styles = StyleSheet.create({
  draggableWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 9999,
  },
  floatingChatbotBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 10,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  botIconContent: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  botBrandText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  sparkleIcon: {
    position: 'absolute',
    top: -6,
    right: -10,
  },
});
