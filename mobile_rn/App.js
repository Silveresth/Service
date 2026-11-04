import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Animated, PanResponder, Dimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { wrapApp } from './src/services/monitoring';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { NotificationProvider } from './src/context/NotificationContext';
import RootNavigator from './src/navigation/RootNavigator';
import EviterClavier from './src/components/EviterClavier';
import Onboarding from './src/components/Onboarding';
import ChatbotModal from './src/components/ChatbotModal';
import ChatbotAvatar from './src/components/ChatbotAvatar';
import { LangueProvider, useLangue, tr } from './src/i18n';
import { VisiteProvider, useCibleVisite, useVisite, SurimpressionVisite } from './src/components/Visite';
import { surveillerConnexion } from './src/services/fileAttente';
import { surveillerReveil } from './src/services/reveilServeur';
import { on } from './src/utils/events';

// Garde le splash natif affiché pendant le chargement initial (session, onboarding)
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions?.({ duration: 250, fade: true });

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

function DraggableChatbotButton({ onPress, theme }) {
  const refVisite = useCibleVisite('assistant');
  // Position animée et geste de déplacement : créés une seule fois (valeurs stables)
  const [pan] = useState(() => new Animated.ValueXY({ x: SCREEN_WIDTH - 74, y: SCREEN_HEIGHT - 170 }));
  // Le geste retient lui-même s'il y a eu glissement (un appui sans glisser ouvre l'assistant)
  const [geste] = useState(() => {
    const isDragging = { current: false };
    const panResponder = PanResponder.create({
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
    });
    return { panHandlers: panResponder.panHandlers, aGlisse: () => isDragging.current };
  });

  return (
    <Animated.View
      ref={refVisite}
      collapsable={false}
      style={[
        styles.draggableWrapper,
        {
          transform: [{ translateX: pan.x }, { translateY: pan.y }],
        },
      ]}
      {...geste.panHandlers}
    >
      <TouchableOpacity
        style={styles.floatingChatbotBtn}
        onPress={() => {
          if (!geste.aGlisse()) {
            onPress();
          }
        }}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={tr('Ouvrir l’assistant Service Market')}
      >
        <ChatbotAvatar size={58} enLigne />
      </TouchableOpacity>
    </Animated.View>
  );
}

function AppContent() {
  const { theme } = useTheme();
  const { langue } = useLangue();
  const { racineRef, setHauteur } = useVisite();
  const { authChecked, user } = useAuth();

  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showChatbot, setShowChatbot] = useState(false);
  const [delaiDepasse, setDelaiDepasse] = useState(false);
  // Bulle de l'assistant cachée pendant une conversation (elle couvrirait le bouton micro)
  const [conversationOuverte, setConversationOuverte] = useState(false);
  useEffect(() => on('conversation_ouverte', setConversationOuverte), []);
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

  // Réveil du serveur à l'ouverture et au retour au premier plan
  useEffect(() => surveillerReveil(), []);

  // Envoi automatique, au retour du réseau, de ce qui a été fait hors connexion
  useEffect(() => (user ? surveillerConnexion(user.id) : undefined), [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- seul le changement de compte compte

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
    // key={langue} : changer de langue redessine tous les écrans dans la nouvelle langue
    // La racine sert aussi de repère au guide de découverte (mesures et surimpression).
    // key : changer de langue, de compte ou de mode (client / artisan) repart d'écrans
    // vierges — aucune donnée du compte précédent ne peut rester affichée.
    <View
      key={`${langue}-${user?.id || 'visiteur'}-${user?.type_compte || ''}`}
      ref={racineRef}
      collapsable={false}
      onLayout={(e) => setHauteur(e.nativeEvent.layout.height)}
      style={{ flex: 1, backgroundColor: theme.bg }}
    >
      <StatusBar style={theme.statusBarStyle || 'light'} />
      {/* Le clavier ne masque jamais un champ de saisie (Android bord à bord compris) */}
      <EviterClavier>
        <RootNavigator />
      </EviterClavier>

      {/* Draggable AI Chatbot trigger personalized SM */}
      {!conversationOuverte && (
        <DraggableChatbotButton
          theme={theme}
          onPress={() => setShowChatbot(true)}
        />
      )}

      {/* Chatbot modal */}
      <ChatbotModal
        visible={showChatbot}
        onClose={() => setShowChatbot(false)}
      />

      {/* Guide de découverte : au-dessus de tout, dans le même repère que les éléments présentés */}
      <SurimpressionVisite />
    </View>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LangueProvider>
          <AuthProvider>
            <NotificationProvider>
              <VisiteProvider>
                <AppContent />
              </VisiteProvider>
            </NotificationProvider>
          </AuthProvider>
        </LangueProvider>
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
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0b1329',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
});
