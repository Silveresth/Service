import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef, navigate, flushNavigation } from './navigationRef';
import { on } from '../utils/events';
import { listenNotificationTaps } from '../services/pushNotifications';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, StyleSheet } from 'react-native';
import { PlatformPressable } from '@react-navigation/elements';
import { useLangue } from '../i18n';
import { useCibleVisite } from '../components/Visite';

// Contexts
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

// Screens
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';

// Client Screens
import HomeScreen from '../screens/client/HomeScreen';
import ServicesScreen from '../screens/client/ServicesScreen';
import ServiceDetailScreen from '../screens/client/ServiceDetailScreen';
import BookingWizardScreen from '../screens/client/BookingWizardScreen';
import SmartMatchScreen from '../screens/client/SmartMatchScreen';
import SecteursScreen from '../screens/client/SecteursScreen';
import AteliersScreen from '../screens/client/AteliersScreen';
import ReservationsScreen from '../screens/client/ReservationsScreen';
import EvaluerScreen from '../screens/client/EvaluerScreen';
import AbonnementClientScreen from '../screens/client/AbonnementClientScreen';
import FideliteScreen from '../screens/client/FideliteScreen';

// Prestataire Screens
import DashboardScreen from '../screens/prestataire/DashboardScreen';
import MesServicesScreen from '../screens/prestataire/MesServicesScreen';
import AjouterServiceScreen from '../screens/prestataire/AjouterServiceScreen';
import AtelierScreen from '../screens/prestataire/AtelierScreen';
import AbonnementScreen from '../screens/prestataire/AbonnementScreen';

// Devis en photos
import DemandeDevisScreen from '../screens/devis/DemandeDevisScreen';
import MesDevisScreen from '../screens/devis/MesDevisScreen';
import DevisArtisanScreen from '../screens/devis/DevisArtisanScreen';

// Matériaux
import MateriauxScreen from '../screens/materiaux/MateriauxScreen';
import BoutiqueScreen from '../screens/materiaux/BoutiqueScreen';
import PanierScreen from '../screens/materiaux/PanierScreen';
import CommandesScreen from '../screens/materiaux/CommandesScreen';
import MaBoutiqueScreen from '../screens/materiaux/MaBoutiqueScreen';

// Livraisons et courses
import NouvelleCourseScreen from '../screens/livraison/NouvelleCourseScreen';
import MesCoursesScreen from '../screens/livraison/MesCoursesScreen';
import EspaceLivreurScreen from '../screens/livraison/EspaceLivreurScreen';

// Shared Screens
import ChatScreen from '../screens/shared/ChatScreen';
import CallScreen from '../screens/shared/CallScreen';
import CompteScreen from '../screens/shared/CompteScreen';
import NotificationsScreen from '../screens/shared/NotificationsScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Bouton d'onglet enveloppé pour être présenté par le guide de découverte
function BoutonOnglet({ cible, style, ...props }) {
  const ref = useCibleVisite(cible);
  return (
    <View ref={ref} collapsable={false} style={s.flex}>
      {/* Le style d'origine (centrage de l'icône et du libellé) reste sur le bouton */}
      <PlatformPressable {...props} style={[style, s.flex]} />
    </View>
  );
}
const bouton = (cible) => {
  const Bouton = (props) => <BoutonOnglet cible={cible} {...props} />;
  Bouton.displayName = `Onglet(${cible})`;
  return Bouton;
};

function MainTabs() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { t } = useLangue();
  const insets = useSafeAreaInsets();
  const isPrestataire = user?.type_compte === 'prestataire' || user?.is_prestataire;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: theme.navBg,
          borderTopColor: theme.border,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 6,
        },
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSub,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
      }}
    >
      {isPrestataire ? (
        <>
          <Tab.Screen
            name="DashboardTab"
            component={DashboardScreen}
            options={{
              tabBarLabel: t('onglet.dashboard'),
              tabBarButton: bouton('onglet.dashboard'),
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="speedometer" size={size || 22} color={color} />
              ),
            }}
          />
          <Tab.Screen
            name="MesServicesTab"
            component={MesServicesScreen}
            options={{
              tabBarLabel: t('onglet.services'),
              tabBarButton: bouton('onglet.mes_services'),
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="grid" size={size || 22} color={color} />
              ),
            }}
          />
        </>
      ) : (
        <>
          <Tab.Screen
            name="HomeTab"
            component={HomeScreen}
            options={{
              tabBarLabel: t('onglet.accueil'),
              tabBarButton: bouton('onglet.accueil'),
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="home" size={size || 22} color={color} />
              ),
            }}
          />
          <Tab.Screen
            name="ServicesTab"
            component={ServicesScreen}
            options={{
              tabBarLabel: t('onglet.explorer'),
              tabBarButton: bouton('onglet.explorer'),
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="grid" size={size || 22} color={color} />
              ),
            }}
          />
        </>
      )}

      <Tab.Screen
        name="ReservationsTab"
        component={ReservationsScreen}
        options={{
          tabBarLabel: t('onglet.reservations'),
          tabBarButton: bouton('onglet.reservations'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="receipt" size={size || 22} color={color} />
          ),
        }}
      />

      <Tab.Screen
        name="ChatTab"
        component={ChatScreen}
        options={{
          tabBarLabel: t('onglet.messages'),
          tabBarButton: bouton('onglet.messages'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubbles" size={size || 22} color={color} />
          ),
        }}
      />

      <Tab.Screen
        name="CompteTab"
        component={CompteScreen}
        options={{
          tabBarLabel: t('onglet.profil'),
          tabBarButton: bouton('onglet.profil'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size || 22} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  useEffect(() => listenNotificationTaps(), []);

  // Appel entrant pendant que l'app est ouverte (événement WebSocket)
  useEffect(
    () =>
      on('ws_message', (data) => {
        if (data?.type === 'incoming_call' && data.reservation_id) {
          navigate('Call', { reservationId: data.reservation_id, correspondant: data.caller_name, incoming: true });
        }
      }),
    []
  );

  return (
    <NavigationContainer ref={navigationRef} onReady={flushNavigation}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* Main Tabs */}
        <Stack.Screen name="MainTabs" component={MainTabs} />

        {/* Auth flow */}
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />

        {/* Client Flow */}
        <Stack.Screen name="Services" component={ServicesScreen} />
        <Stack.Screen name="ServiceDetail" component={ServiceDetailScreen} />
        <Stack.Screen name="BookingWizard" component={BookingWizardScreen} />
        <Stack.Screen name="SmartMatch" component={SmartMatchScreen} />
        <Stack.Screen name="Secteurs" component={SecteursScreen} />
        <Stack.Screen name="Ateliers" component={AteliersScreen} />
        <Stack.Screen name="Reservations" component={ReservationsScreen} />
        <Stack.Screen name="Evaluer" component={EvaluerScreen} />
        <Stack.Screen name="AbonnementClient" component={AbonnementClientScreen} />
        <Stack.Screen name="Fidelite" component={FideliteScreen} />

        {/* Prestataire Flow */}
        <Stack.Screen name="Dashboard" component={DashboardScreen} />
        <Stack.Screen name="MesServices" component={MesServicesScreen} />
        <Stack.Screen name="AjouterService" component={AjouterServiceScreen} />
        <Stack.Screen name="MonAtelier" component={AtelierScreen} />
        <Stack.Screen name="MonAbonnement" component={AbonnementScreen} />

        {/* Devis en photos */}
        <Stack.Screen name="DemandeDevis" component={DemandeDevisScreen} />
        <Stack.Screen name="MesDevis" component={MesDevisScreen} />
        <Stack.Screen name="DevisArtisan" component={DevisArtisanScreen} />

        {/* Matériaux */}
        <Stack.Screen name="Materiaux" component={MateriauxScreen} />
        <Stack.Screen name="Boutique" component={BoutiqueScreen} />
        <Stack.Screen name="Panier" component={PanierScreen} />
        <Stack.Screen name="Commandes" component={CommandesScreen} />
        <Stack.Screen name="MaBoutique" component={MaBoutiqueScreen} />

        {/* Livraisons et courses */}
        <Stack.Screen name="NouvelleCourse" component={NouvelleCourseScreen} />
        <Stack.Screen name="MesCourses" component={MesCoursesScreen} />
        <Stack.Screen name="EspaceLivreur" component={EspaceLivreurScreen} />

        {/* Shared Flow */}
        <Stack.Screen name="Chat" component={ChatScreen} />
        <Stack.Screen
          name="Call"
          component={CallScreen}
          options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }}
        />
        <Stack.Screen name="Compte" component={CompteScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
});
