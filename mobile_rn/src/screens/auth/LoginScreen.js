import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import api from '../../api/axios';

// Google OAuth Client IDs (mêmes que la version Capacitor)
const WEB_CLIENT_ID = '1011767823412-9bp177ucmrk0atmoqq200o592p3n0cga.apps.googleusercontent.com';
const ANDROID_CLIENT_ID = '1011767823412-1mdeue1ge577b2hqib9jj3fcpqv8nbc4.apps.googleusercontent.com';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Mot de passe oublié
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotError, setForgotError] = useState('');

  // Google Auth via expo-auth-session
  const [googleRequest, googleResponse, promptGoogleAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID,
    androidClientId: ANDROID_CLIENT_ID,
  });

  // Traiter la réponse Google OAuth
  useEffect(() => {
    if (googleResponse?.type === 'success') {
      const idToken = googleResponse.authentication?.idToken || googleResponse.params?.id_token;
      if (idToken) {
        handleGoogleAuthWithToken(idToken);
      } else {
        setError('Impossible de récupérer le token Google.');
        setGoogleLoading(false);
      }
    } else if (googleResponse?.type === 'error') {
      setError('Erreur lors de la connexion Google.');
      setGoogleLoading(false);
    } else if (googleResponse?.type === 'dismiss') {
      setGoogleLoading(false);
    }
  }, [googleResponse]);

  useEffect(() => {
    if (route.params?.registered) {
      setSuccessMsg('Inscription réussie ! Vous pouvez maintenant vous connecter.');
    }
  }, [route.params]);

  const handleSubmit = async () => {
    if (!identifier.trim() || !password) {
      setError('Veuillez renseigner votre identifiant et mot de passe.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await api.post('/auth/login/', {
        username: identifier.trim(),
        password: password,
      });

      await login(res.data);
      setLoading(false);

      // Instant redirection according to role
      const isPrestataire =
        res.data?.user?.type_compte === 'prestataire' ||
        res.data?.user?.is_prestataire;

      if (isPrestataire) {
        navigation.replace('MainTabs', { screen: 'DashboardTab' });
      } else {
        navigation.replace('MainTabs', { screen: 'HomeTab' });
      }
    } catch (err) {
      console.error('[Login] Error:', err);
      const detail =
        err.response?.data?.detail ||
        err.response?.data?.error ||
        "Identifiants invalides ou problème de connexion au serveur.";
      setError(detail);
      setLoading(false);
    }
  };

  // Envoyer le token Google au backend
  const handleGoogleAuthWithToken = async (idToken) => {
    try {
      const res = await api.post('/auth/google/', {
        id_token: idToken,
        type_compte: 'client',
      });

      if (res?.data?.access) {
        await AsyncStorage.setItem('sm_login_method', 'google');
        await login(res.data);

        const isPrestataire =
          res.data?.user?.type_compte === 'prestataire' ||
          res.data?.user?.is_prestataire;

        if (isPrestataire) {
          navigation.replace('MainTabs', { screen: 'DashboardTab' });
        } else {
          navigation.replace('MainTabs', { screen: 'HomeTab' });
        }
      } else {
        setError('Authentification Google temporairement indisponible.');
      }
    } catch (e) {
      const detail =
        e.response?.data?.error ||
        'Impossible de se connecter avec Google.';
      setError(detail);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError('');
    try {
      await promptGoogleAsync();
    } catch (e) {
      setError('Impossible de lancer la connexion Google.');
      setGoogleLoading(false);
    }
  };

  const handleSkip = async () => {
    await AsyncStorage.setItem('sm_skipped_login', 'true');
    navigation.replace('MainTabs', { screen: 'HomeTab' });
  };

  const handleForgotPassword = async () => {
    if (!forgotEmail.trim()) {
      setForgotError('Veuillez entrer votre adresse email.');
      return;
    }
    setForgotError('');
    setForgotLoading(true);
    try {
      await api.post('/auth/forgot-password/', { email: forgotEmail.trim().toLowerCase() });
      setForgotSent(true);
    } catch (err) {
      setForgotError(err.response?.data?.error || 'Erreur. Veuillez réessayer.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          {
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header Branding */}
        <View style={styles.header}>
          <View style={[styles.brandIconBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="briefcase" size={32} color={theme.primary} />
          </View>
          <Text style={[styles.title, { color: theme.textMain }]}>Service Market</Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            Connectez-vous pour gérer vos services et interventions
          </Text>
        </View>

        {/* Success Alert */}
        {!!successMsg && (
          <View style={[styles.alertBox, { backgroundColor: 'rgba(16, 185, 129, 0.12)', borderColor: '#10b981' }]}>
            <Ionicons name="checkmark-circle" size={18} color="#10b981" />
            <Text style={[styles.alertText, { color: '#10b981' }]}>{successMsg}</Text>
          </View>
        )}

        {/* Error Alert */}
        {!!error && (
          <View style={[styles.alertBox, { backgroundColor: 'rgba(239, 68, 68, 0.12)', borderColor: '#ef4444' }]}>
            <Ionicons name="alert-circle" size={18} color="#ef4444" />
            <Text style={[styles.alertText, { color: '#ef4444' }]}>{error}</Text>
          </View>
        )}

        {/* Main Card Form */}
        <View style={[styles.cardForm, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {/* Identifiant Input */}
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textMain }]}>
              Identifiant / Téléphone / Email
            </Text>
            <View
              style={[
                styles.inputWrapper,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
              ]}
            >
              <Ionicons name="person-outline" size={18} color={theme.textSub} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: theme.textMain }]}
                placeholder="Ex: 90 00 00 00 ou nom d'utilisateur"
                placeholderTextColor={theme.textSub}
                value={identifier}
                onChangeText={(t) => {
                  setIdentifier(t);
                  setError('');
                }}
                autoCapitalize="none"
              />
            </View>
          </View>

          {/* Mot de passe Input */}
          <View style={[styles.inputGroup, { marginTop: 14 }]}>
            <View style={styles.labelRow}>
              <Text style={[styles.inputLabel, { color: theme.textMain }]}>Mot de passe</Text>
              <TouchableOpacity onPress={() => setShowForgot(true)}>
                <Text style={[styles.forgotLink, { color: theme.primary }]}>Mot de passe oublié ?</Text>
              </TouchableOpacity>
            </View>
            <View
              style={[
                styles.inputWrapper,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
              ]}
            >
              <Ionicons name="lock-closed-outline" size={18} color={theme.textSub} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: theme.textMain }]}
                placeholder="Entrez votre mot de passe"
                placeholderTextColor={theme.textSub}
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  setError('');
                }}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={theme.textSub}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Bouton Se Connecter */}
          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: theme.primary, marginTop: 22 }]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.submitBtnText}>Se connecter</Text>
            )}
          </TouchableOpacity>

          {/* Séparateur */}
          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
            <Text style={[styles.dividerText, { color: theme.textSub }]}>OU</Text>
            <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
          </View>

          {/* Google Login Button */}
          <TouchableOpacity
            style={[styles.googleBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
            onPress={handleGoogleLogin}
            disabled={googleLoading}
            activeOpacity={0.8}
          >
            {googleLoading ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <>
                <Ionicons name="logo-google" size={18} color="#ea4335" style={{ marginRight: 8 }} />
                <Text style={[styles.googleBtnText, { color: theme.textMain }]}>
                  Continuer avec Google
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Footer Link Inscription & Skip */}
        <View style={styles.footerSection}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.textMuted, fontSize: 13 }}>Vous n'avez pas de compte ? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 13 }}>S'inscrire</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={handleSkip} style={{ marginTop: 14 }}>
            <Text style={{ color: theme.textSub, fontSize: 12, textAlign: 'center' }}>
              Continuer sans compte (Mode Découverte) →
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Forgot Password Modal */}
      <Modal visible={showForgot} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Mot de passe oublié</Text>
              <TouchableOpacity onPress={() => setShowForgot(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            {forgotSent ? (
              <View style={{ alignItems: 'center', paddingVertical: 14 }}>
                <Ionicons name="mail-unread" size={44} color="#10b981" />
                <Text style={[styles.modalTitle, { color: theme.textMain, marginTop: 10 }]}>
                  Email envoyé !
                </Text>
                <Text style={{ color: theme.textMuted, textAlign: 'center', fontSize: 13, marginTop: 4 }}>
                  Un lien de réinitialisation vous a été envoyé à {forgotEmail}.
                </Text>
                <TouchableOpacity
                  style={[styles.submitBtn, { backgroundColor: theme.primary, width: '100%', marginTop: 20 }]}
                  onPress={() => setShowForgot(false)}
                >
                  <Text style={styles.submitBtnText}>Fermer</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 14 }}>
                  Entrez votre adresse email pour recevoir un lien de réinitialisation :
                </Text>
                <TextInput
                  style={[
                    styles.modalInput,
                    { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                  ]}
                  placeholder="votre.email@domaine.com"
                  placeholderTextColor={theme.textSub}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={forgotEmail}
                  onChangeText={setForgotEmail}
                />
                {!!forgotError && (
                  <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 6 }}>{forgotError}</Text>
                )}
                <TouchableOpacity
                  style={[styles.submitBtn, { backgroundColor: theme.primary, marginTop: 16 }]}
                  onPress={handleForgotPassword}
                  disabled={forgotLoading}
                >
                  {forgotLoading ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.submitBtnText}>Envoyer le lien</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    paddingHorizontal: 20,
    justifyContent: 'center',
    minHeight: '100%',
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  brandIconBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 280,
    lineHeight: 18,
  },
  alertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    marginBottom: 16,
  },
  alertText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  cardForm: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  inputGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  forgotLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 48,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
  },
  eyeBtn: {
    padding: 6,
  },
  submitBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '800',
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  footerSection: {
    marginTop: 24,
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  modalInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
  },
});
