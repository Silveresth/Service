import React, { useState, useEffect, useRef } from 'react';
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
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { signInWithGoogle } from '../../services/googleAuth';
import { useLangue, tr } from '../../i18n';
import BoutonLecturePage from '../../components/BoutonLecturePage';
import { capaciteBiometrique, compteBiometrique, connexionBiometrique } from '../../services/biometrie';
import api from '../../api/axios';

export default function LoginScreen({ navigation, route }) {
  const { theme } = useTheme();
  const { t } = useLangue();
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
  const [forgotCode, setForgotCode] = useState('');
  const [forgotPassword, setForgotPassword] = useState('');

  // Retour de l'inscription : message de réussite, sauf si un autre message l'a remplacé
  const messageSucces =
    successMsg || (route.params?.registered ? tr('Inscription réussie ! Vous pouvez maintenant vous connecter.') : '');

  const handleSubmit = async () => {
    if (!identifier.trim() || !password) {
      setError(tr('Veuillez renseigner votre identifiant et mot de passe.'));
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

  /* ── Connexion par empreinte digitale ─────────────────────────────── */
  const [bioCompte, setBioCompte] = useState(null); // { nom } si activée sur ce téléphone
  const [bioCapacite, setBioCapacite] = useState(null);
  const [bioLoading, setBioLoading] = useState(false);
  const bioProposeRef = useRef(false);

  const handleBiometrie = async () => {
    setError('');
    setBioLoading(true);
    try {
      const data = await connexionBiometrique();
      if (data.annule) return;
      await login(data);
      const isPrestataire = data?.user?.type_compte === 'prestataire' || data?.user?.is_prestataire;
      navigation.replace('MainTabs', { screen: isPrestataire ? 'DashboardTab' : 'HomeTab' });
    } catch (e) {
      setError(e.message);
      setBioCompte(await compteBiometrique());
    } finally {
      setBioLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      const [compte, capacite] = await Promise.all([compteBiometrique(), capaciteBiometrique()]);
      setBioCompte(compte);
      setBioCapacite(capacite);
      // Proposition automatique à l'ouverture de l'écran (une seule fois)
      if (compte && capacite.disponible && !bioProposeRef.current && !route.params?.registered) {
        bioProposeRef.current = true;
        handleBiometrie();
      }
    })();
  }, []);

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
        setError(tr('Authentification Google temporairement indisponible.'));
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
      const result = await signInWithGoogle();
      if (result.cancelled) {
        setGoogleLoading(false);
        return;
      }
      await handleGoogleAuthWithToken(result.idToken);
    } catch (e) {
      setError(e.message || tr('Impossible de lancer la connexion Google.'));
      setGoogleLoading(false);
    }
  };

  const handleSkip = async () => {
    await AsyncStorage.setItem('sm_skipped_login', 'true');
    navigation.replace('MainTabs', { screen: 'HomeTab' });
  };

  // Étape 1 : envoi d'un code (WhatsApp / SMS si numéro vérifié, sinon email)
  const handleForgotPassword = async () => {
    if (!forgotEmail.trim()) {
      setForgotError(tr('Entrez votre email, votre numéro ou votre nom d’utilisateur.'));
      return;
    }
    setForgotError('');
    setForgotLoading(true);
    try {
      await api.post('/auth/reset-code/', { identifiant: forgotEmail.trim() });
      setForgotCode('');
      setForgotPassword('');
      setForgotSent(true);
    } catch (err) {
      setForgotError(err.response?.data?.error || tr('Erreur. Veuillez réessayer.'));
    } finally {
      setForgotLoading(false);
    }
  };

  // Étape 2 : code + nouveau mot de passe
  const handleResetConfirm = async () => {
    if (!/^\d{6}$/.test(forgotCode.trim())) {
      setForgotError(tr('Saisissez le code à 6 chiffres reçu.'));
      return;
    }
    if (forgotPassword.length < 8 || /^\d+$/.test(forgotPassword)) {
      setForgotError(tr('Mot de passe : 8 caractères minimum, pas uniquement des chiffres.'));
      return;
    }
    setForgotError('');
    setForgotLoading(true);
    try {
      await api.post('/auth/reset-code/confirmer/', {
        identifiant: forgotEmail.trim(),
        code: forgotCode.trim(),
        password: forgotPassword,
      });
      setShowForgot(false);
      setForgotSent(false);
      setIdentifier(forgotEmail.trim());
      setPassword('');
      setError('');
      setSuccessMsg(tr('Mot de passe modifié. Connectez-vous avec le nouveau mot de passe.'));
    } catch (err) {
      setForgotError(err.response?.data?.error || tr('Code invalide ou expiré.'));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Lire la page à voix haute */}
      <BoutonLecturePage style={{ position: 'absolute', top: insets.top + 10, right: 16, zIndex: 10 }} />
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
          <Text style={[styles.title, { color: theme.textMain }]}>{tr('Service Market')}</Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            {tr('Connectez-vous pour gérer vos services et interventions')}
          </Text>
        </View>

        {/* Success Alert */}
        {!!messageSucces && (
          <View style={[styles.alertBox, { backgroundColor: 'rgba(16, 185, 129, 0.12)', borderColor: '#10b981' }]}>
            <Ionicons name="checkmark-circle" size={18} color="#10b981" />
            <Text style={[styles.alertText, { color: '#10b981' }]}>{tr(messageSucces)}</Text>
          </View>
        )}

        {/* Error Alert */}
        {!!error && (
          <View style={[styles.alertBox, { backgroundColor: 'rgba(239, 68, 68, 0.12)', borderColor: '#ef4444' }]}>
            <Ionicons name="alert-circle" size={18} color="#ef4444" />
            <Text style={[styles.alertText, { color: '#ef4444' }]}>{tr(error)}</Text>
          </View>
        )}

        {/* Main Card Form */}
        <View style={[styles.cardForm, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {/* Identifiant Input */}
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textMain }]}>
              {tr('Identifiant / Téléphone / Email')}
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
                placeholder={t('connexion.identifiant')}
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
              <Text style={[styles.inputLabel, { color: theme.textMain }]}>{tr('Mot de passe')}</Text>
              <TouchableOpacity
                onPress={() => {
                  setForgotSent(false);
                  setForgotError('');
                  setForgotEmail(identifier.trim());
                  setShowForgot(true);
                }}
              >
                <Text style={[styles.forgotLink, { color: theme.primary }]}>{t('connexion.oublie')}</Text>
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
                placeholder={t('connexion.mot_de_passe')}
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
              <Text style={styles.submitBtnText}>{t('connexion.se_connecter')}</Text>
            )}
          </TouchableOpacity>

          {/* Connexion biométrique (si activée sur ce téléphone) */}
          {!!bioCompte && bioCapacite?.disponible && (
            <TouchableOpacity
              style={[styles.bioBtn, { borderColor: theme.primary, backgroundColor: theme.surface }]}
              onPress={handleBiometrie}
              disabled={bioLoading}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={tr('Se connecter avec l\'{0}', [tr(bioCapacite.libelle)])}
            >
              {bioLoading ? (
                <ActivityIndicator color={theme.primary} />
              ) : (
                <>
                  <Ionicons name={bioCapacite.icone} size={24} color={theme.primary} />
                  <View>
                    <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 14 }}>
                      {tr('Continuer en tant que')} {tr(bioCompte.nom)}
                    </Text>
                    <Text style={{ color: theme.textSub, fontSize: 12 }}>{tr('Avec votre')} {tr(bioCapacite.libelle)}</Text>
                  </View>
                </>
              )}
            </TouchableOpacity>
          )}

          {/* Séparateur */}
          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
            <Text style={[styles.dividerText, { color: theme.textSub }]}>{tr('OU')}</Text>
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
                  {t('connexion.google')}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Footer Link Inscription & Skip */}
        <View style={styles.footerSection}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.textMuted, fontSize: 13 }}>{tr('Vous n\'avez pas de compte ?')} </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 13 }}>{tr('S\'inscrire')}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={handleSkip} style={{ marginTop: 14 }}>
            <Text style={{ color: theme.textSub, fontSize: 12, textAlign: 'center' }}>
              {tr('Continuer sans compte (Mode Découverte) →')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Forgot Password Modal */}
      <Modal visible={showForgot} transparent animationType="slide" onRequestClose={() => setShowForgot(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Mot de passe oublié')}</Text>
              <TouchableOpacity onPress={() => setShowForgot(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            {forgotSent ? (
              <View>
                <View style={{ alignItems: 'center', marginBottom: 12 }}>
                  <Ionicons name="logo-whatsapp" size={40} color="#25D366" />
                  <Text style={{ color: theme.textMuted, textAlign: 'center', fontSize: 13, marginTop: 8 }}>
                    {tr('Si un compte correspond, un code à 6 chiffres vient d’être envoyé par WhatsApp (ou SMS / email si votre numéro n’est pas encore vérifié).')}
                  </Text>
                </View>
                <TextInput
                  style={[
                    styles.modalInput,
                    { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain, textAlign: 'center', letterSpacing: 8, fontSize: 20, fontWeight: '800' },
                  ]}
                  placeholder="••••••"
                  placeholderTextColor={theme.textSub}
                  keyboardType="number-pad"
                  maxLength={6}
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  value={forgotCode}
                  onChangeText={setForgotCode}
                  accessibilityLabel={tr('Code à 6 chiffres')}
                />
                <TextInput
                  style={[
                    styles.modalInput,
                    { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain, marginTop: 10 },
                  ]}
                  placeholder={tr('Nouveau mot de passe (8 caractères min.)')}
                  placeholderTextColor={theme.textSub}
                  secureTextEntry
                  autoCapitalize="none"
                  textContentType="newPassword"
                  autoComplete="new-password"
                  value={forgotPassword}
                  onChangeText={setForgotPassword}
                />
                {!!forgotError && (
                  <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 6 }}>{tr(forgotError)}</Text>
                )}
                <TouchableOpacity
                  style={[styles.submitBtn, { backgroundColor: theme.primary, marginTop: 16 }]}
                  onPress={handleResetConfirm}
                  disabled={forgotLoading}
                >
                  {forgotLoading ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.submitBtnText}>{tr('Changer mon mot de passe')}</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={handleForgotPassword} disabled={forgotLoading} style={{ alignItems: 'center', marginTop: 12 }}>
                  <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{tr('Renvoyer un code')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 14 }}>
                  {tr('Entrez votre email, votre numéro de téléphone ou votre nom d’utilisateur. Vous recevrez un code de réinitialisation sur WhatsApp.')}
                </Text>
                <TextInput
                  style={[
                    styles.modalInput,
                    { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                  ]}
                  placeholder={tr('Email, téléphone ou nom d’utilisateur')}
                  placeholderTextColor={theme.textSub}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={forgotEmail}
                  onChangeText={setForgotEmail}
                />
                {!!forgotError && (
                  <Text style={{ color: '#ef4444', fontSize: 12, marginTop: 6 }}>{tr(forgotError)}</Text>
                )}
                <TouchableOpacity
                  style={[styles.submitBtn, { backgroundColor: theme.primary, marginTop: 16 }]}
                  onPress={handleForgotPassword}
                  disabled={forgotLoading}
                >
                  {forgotLoading ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.submitBtnText}>{tr('Recevoir le code')}</Text>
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
  bioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    minHeight: 56,
    borderWidth: 1.5,
    borderRadius: 14,
    marginTop: 12,
    paddingHorizontal: 16,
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
