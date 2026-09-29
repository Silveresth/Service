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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { signInWithGoogle } from '../../services/googleAuth';
import api from '../../api/axios';
import { tr } from '../../i18n';

import BoutonLecturePage from '../../components/BoutonLecturePage';
import BoutonMaPosition from '../../components/BoutonMaPosition';
export default function RegisterScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [step, setStep] = useState(1); // 1: Type, 2: Identité, 3: Contact, 4: Sécurité
  const [typeCompte, setTypeCompte] = useState(route.params?.role || 'client');
  const [categories, setCategories] = useState([]);

  const [form, setForm] = useState({
    prenom: '',
    nom: '',
    username: '',
    email: '',
    telephone: '',
    adresse: '',
    specialite: '',
    password: '',
    confirm_password: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleAuthWithToken = async (idToken) => {
    try {
      const res = await api.post('/auth/google/', {
        id_token: idToken,
        type_compte: typeCompte,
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
        setError(tr('Inscription Google temporairement indisponible.'));
      }
    } catch (e) {
      const detail =
        e.response?.data?.error ||
        "Impossible de s'inscrire avec Google.";
      setError(detail);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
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

  useEffect(() => {
    api.get('/categories/')
      .then((res) => {
        if (Array.isArray(res.data)) {
          setCategories(res.data);
          if (res.data.length > 0 && !form.specialite) {
            setForm((f) => ({ ...f, specialite: String(res.data[0].id) }));
          }
        }
      })
      .catch((err) => console.warn('[Register] Categories fetch:', err));
  }, []);

  // Auto-generate username from prenom + nom
  const updateName = (field, val) => {
    setForm((prev) => {
      const updated = { ...prev, [field]: val };
      if (step === 2) {
        const cleanP = updated.prenom.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanN = updated.nom.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanP || cleanN) {
          updated.username = `${cleanP}${cleanN}`.substring(0, 20);
        }
      }
      return updated;
    });
  };

  // Vérification serveur de disponibilité (username / email / téléphone).
  // En cas d'erreur réseau on ne bloque pas : le backend revalide à l'inscription.
  const checkAvailable = async (field, value) => {
    try {
      const res = await api.post('/auth/validate_field/', { field, value: value.trim() });
      return res.data?.valid ? null : res.data?.error || 'Valeur déjà utilisée.';
    } catch (e) {
      return null;
    }
  };

  const handleNext = async () => {
    setError('');

    if (step === 1) {
      if (!typeCompte) {
        setError(tr('Veuillez choisir un type de profil.'));
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!form.prenom.trim()) {
        setError(tr('Le prénom est obligatoire.'));
        return;
      }
      if (!form.nom.trim()) {
        setError(tr('Le nom de famille est obligatoire.'));
        return;
      }
      if (!form.username.trim()) {
        setError(tr('Le nom d\'utilisateur est obligatoire.'));
        return;
      }
      setLoading(true);
      const usernameErr = await checkAvailable('username', form.username);
      setLoading(false);
      if (usernameErr) {
        setError(usernameErr);
        return;
      }
      setStep(3);
      return;
    }

    if (step === 3) {
      if (!form.email.trim()) {
        setError(tr('L\'adresse email est obligatoire.'));
        return;
      }
      if (!/\S+@\S+\.\S+/.test(form.email)) {
        setError(tr('Format de l\'adresse email invalide.'));
        return;
      }
      if (!form.telephone.trim()) {
        setError(tr('Le numéro de téléphone est obligatoire.'));
        return;
      }
      if (form.telephone.replace(/\D/g, '').length < 8) {
        setError(tr('Le numéro de téléphone doit contenir au moins 8 chiffres.'));
        return;
      }
      if (!form.adresse.trim()) {
        setError(tr('L\'adresse / quartier est obligatoire.'));
        return;
      }
      if (typeCompte === 'prestataire' && !form.specialite) {
        setError(tr('Veuillez sélectionner une spécialité.'));
        return;
      }
      setLoading(true);
      const emailErr = await checkAvailable('email', form.email);
      const telErr = emailErr ? null : await checkAvailable('telephone', form.telephone);
      setLoading(false);
      if (emailErr || telErr) {
        setError(emailErr || telErr);
        return;
      }
      setStep(4);
      return;
    }

    if (step === 4) {
      if (!form.password || form.password.length < 8) {
        setError(tr('Le mot de passe doit contenir au moins 8 caractères.'));
        return;
      }
      if (/^\d+$/.test(form.password)) {
        setError(tr('Le mot de passe ne peut pas être composé uniquement de chiffres.'));
        return;
      }
      if (form.password !== form.confirm_password) {
        setError(tr('Les mots de passe ne correspondent pas.'));
        return;
      }
      handleSubmit();
    }
  };

  // Connexion automatique juste après l'inscription (comme la version Capacitor)
  const finishAfterRegister = async (username) => {
    const loginRes = await api.post('/auth/login/', { username, password: form.password });
    await login(loginRes.data);
    if (typeCompte === 'prestataire') {
      // Le prestataire complète d'abord son atelier (localisation GPS)
      navigation.reset({ index: 1, routes: [{ name: 'MainTabs' }, { name: 'MonAtelier', params: { fromRegister: true } }] });
    } else {
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    }
  };

  const handleSubmit = async () => {
    setError('');
    setLoading(true);
    const username = form.username.trim().substring(0, 30);

    try {
      const payload = {
        username,
        first_name: form.prenom.trim(),
        last_name: form.nom.trim(),
        email: form.email.trim().toLowerCase(),
        telephone: form.telephone.trim(),
        adresse: form.adresse.trim(),
        password: form.password,
        type_compte: typeCompte,
      };

      // Le backend attend "specialite" (texte) : on envoie le nom de la catégorie choisie
      if (typeCompte === 'prestataire') {
        const cat = categories.find((c) => String(c.id) === String(form.specialite));
        payload.specialite = cat?.nom || String(form.specialite);
      }

      await api.post('/auth/register/', payload);
      try {
        await finishAfterRegister(username);
      } catch (loginErr) {
        navigation.navigate('Login', { registered: true });
      }
    } catch (err) {
      console.error('[Register] Error:', err?.response?.data || err?.message);

      // Hors erreur de validation (400), le compte a pu être créé malgré un timeout / 502 :
      // on tente une connexion directe.
      if (err.response?.status !== 400) {
        try {
          await finishAfterRegister(username);
          return;
        } catch (retryErr) {}
      }

      const data = err.response?.data;
      if (data && typeof data === 'object') {
        const msg =
          data.detail ||
          data.message ||
          data.non_field_errors?.[0] ||
          data.username?.[0] ||
          data.email?.[0] ||
          data.telephone?.[0] ||
          data.password?.[0] ||
          data.specialite?.[0] ||
          Object.values(data).flat()[0] ||
          "Erreur lors de l'inscription. Veuillez réessayer.";
        setError(String(msg));
      } else {
        setError(tr('Erreur lors de l\'inscription. Vérifiez votre connexion et réessayez.'));
      }
    } finally {
      setLoading(false);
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
          styles.container,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top header navigation */}
        <View style={styles.topNav}>
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => (step > 1 ? setStep(step - 1) : navigation.goBack())}
          >
            <Ionicons name="arrow-back" size={20} color={theme.textMain} />
          </TouchableOpacity>
          <Text style={[styles.stepIndicator, { color: theme.textMuted }]}>
            {tr('Étape')} {step} {tr('sur 4')}
          </Text>
        </View>

        {/* Progress Bar */}
        <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
          <View
            style={[
              styles.progressBar,
              { backgroundColor: theme.primary, width: `${(step / 4) * 100}%` },
            ]}
          />
        </View>

        {/* Title */}
        <View style={styles.titleSection}>
          <Text style={[styles.screenTitle, { color: theme.textMain }]}>
            {step === 1 && tr('Choisissez votre profil')}
            {step === 2 && tr('Votre identité')}
            {step === 3 && tr('Vos coordonnées')}
            {step === 4 && tr('Sécurité du compte')}
          </Text>
          <Text style={[styles.screenSub, { color: theme.textMuted }]}>
            {step === 1 && tr('Souhaitez-vous commander un service ou en proposer ?')}
            {step === 2 && tr('Indiquez vos nom, prénom et identifiant')}
            {step === 3 && tr('Comment pouvons-nous vous joindre à Lomé / Togo ?')}
            {step === 4 && tr('Choisissez un mot de passe sécurisé')}
          </Text>
        </View>

        {/* Error notification */}
        {!!error && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color="#ef4444" />
            <Text style={styles.errorText}>{tr(error)}</Text>
          </View>
        )}

        {/* STEP 1: Type de compte */}
        {step === 1 && (
          <View>
            <View style={styles.typeCardsContainer}>
              <TouchableOpacity
                style={[
                  styles.typeCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                  typeCompte === 'client' && { borderColor: theme.primary, borderWidth: 2 },
                ]}
                onPress={() => setTypeCompte('client')}
                activeOpacity={0.8}
              >
                <View style={[styles.typeIcon, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                  <Ionicons name="person" size={28} color="#10b981" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.typeTitle, { color: theme.textMain }]}>{tr('Client / Particulier')}</Text>
                  <Text style={[styles.typeDesc, { color: theme.textMuted }]}>
                    {tr('Je cherche des artisans et services de qualité à domicile.')}
                  </Text>
                </View>
                {typeCompte === 'client' && (
                  <Ionicons name="checkmark-circle" size={22} color={theme.primary} />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typeCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                  typeCompte === 'prestataire' && { borderColor: '#38bdf8', borderWidth: 2 },
                ]}
                onPress={() => setTypeCompte('prestataire')}
                activeOpacity={0.8}
              >
                <View style={[styles.typeIcon, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
                  <Ionicons name="construct" size={28} color="#38bdf8" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.typeTitle, { color: theme.textMain }]}>{tr('Artisan / Prestataire')}</Text>
                  <Text style={[styles.typeDesc, { color: theme.textMuted }]}>
                    {tr('Je propose mes compétences, reçois des clients et développe mon atelier.')}
                  </Text>
                </View>
                {typeCompte === 'prestataire' && (
                  <Ionicons name="checkmark-circle" size={22} color="#38bdf8" />
                )}
              </TouchableOpacity>
            </View>

            {/* Séparateur Google */}
            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              <Text style={[styles.dividerText, { color: theme.textSub }]}>{tr('OU VIA GOOGLE')}</Text>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
            </View>

            {/* Google Register Button */}
            <TouchableOpacity
              style={[styles.googleBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={handleGoogleRegister}
              disabled={googleLoading}
              activeOpacity={0.8}
            >
              {googleLoading ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={18} color="#ea4335" style={{ marginRight: 8 }} />
                  <Text style={[styles.googleBtnText, { color: theme.textMain }]}>
                    {tr('S\'inscrire avec Google (')}{typeCompte === 'prestataire' ? tr('Prestataire') : tr('Client')})
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* STEP 2: Identité */}
        {step === 2 && (
          <View style={styles.formGroup}>
            <View style={styles.inputField}>
              <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Prénom')}</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder={tr('Ex: Koffi')}
                placeholderTextColor={theme.textSub}
                value={form.prenom}
                onChangeText={(val) => updateName('prenom', val)}
              />
            </View>

            <View style={styles.inputField}>
              <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Nom de famille')}</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder={tr('Ex: Mensah')}
                placeholderTextColor={theme.textSub}
                value={form.nom}
                onChangeText={(val) => updateName('nom', val)}
              />
            </View>

            <View style={styles.inputField}>
              <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Nom d\'utilisateur')}</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder={tr('koffimensah')}
                placeholderTextColor={theme.textSub}
                value={form.username}
                onChangeText={(val) => setForm((f) => ({ ...f, username: val }))}
                autoCapitalize="none"
              />
            </View>
          </View>
        )}

        {/* STEP 3: Contact */}
        {step === 3 && (
          <View style={styles.formGroup}>
            <View style={styles.inputField}>
              <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Numéro de téléphone')}</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder={tr('Ex: +228 90 00 00 00')}
                placeholderTextColor={theme.textSub}
                value={form.telephone}
                onChangeText={(val) => setForm((f) => ({ ...f, telephone: val }))}
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.inputField}>
              <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Adresse Email')}</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder={tr('Ex: koffi.mensah@gmail.com')}
                placeholderTextColor={theme.textSub}
                value={form.email}
                onChangeText={(val) => setForm((f) => ({ ...f, email: val }))}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputField}>
              <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Ville / Quartier')}</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder={tr('Ex: Lomé, Tokoin')}
                placeholderTextColor={theme.textSub}
                value={form.adresse}
                onChangeText={(val) => setForm((f) => ({ ...f, adresse: val }))}
              />
              <BoutonMaPosition onPosition={(pos) => setForm((f) => ({ ...f, adresse: pos.adresse || pos.ville || f.adresse }))} />
            </View>

            {typeCompte === 'prestataire' && categories.length > 0 && (
              <View style={styles.inputField}>
                <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Spécialité / Métier')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {categories.map((cat) => (
                      <TouchableOpacity
                        key={cat.id}
                        style={[
                          styles.categoryPill,
                          { backgroundColor: theme.card, borderColor: theme.border },
                          form.specialite === String(cat.id) && {
                            borderColor: theme.primary,
                            backgroundColor: 'rgba(16, 185, 129, 0.15)',
                          },
                        ]}
                        onPress={() => setForm((f) => ({ ...f, specialite: String(cat.id) }))}
                      >
                        <Text
                          style={[
                            styles.categoryText,
                            { color: theme.textMain },
                            form.specialite === String(cat.id) && { color: theme.primary, fontWeight: '700' },
                          ]}
                        >
                          {tr(cat.nom)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}
          </View>
        )}

        {/* STEP 4: Sécurité */}
        {step === 4 && (
          <View style={styles.formGroup}>
            <View style={styles.inputField}>
              <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Mot de passe')}</Text>
              <View
                style={[
                  styles.passwordWrapper,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
                ]}
              >
                <TextInput
                  style={[styles.passwordInput, { color: theme.textMain }]}
                  placeholder={tr('Minimum 6 caractères')}
                  placeholderTextColor={theme.textSub}
                  secureTextEntry={!showPassword}
                  value={form.password}
                  onChangeText={(val) => setForm((f) => ({ ...f, password: val }))}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 6 }}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color={theme.textSub}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputField}>
              <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Confirmer le mot de passe')}</Text>
              <View
                style={[
                  styles.passwordWrapper,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
                ]}
              >
                <TextInput
                  style={[styles.passwordInput, { color: theme.textMain }]}
                  placeholder={tr('Répétez le mot de passe')}
                  placeholderTextColor={theme.textSub}
                  secureTextEntry={!showConfirm}
                  value={form.confirm_password}
                  onChangeText={(val) => setForm((f) => ({ ...f, confirm_password: val }))}
                />
                <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={{ padding: 6 }}>
                  <Ionicons
                    name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color={theme.textSub}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Next / Submit Button */}
        <TouchableOpacity
          onPress={handleNext}
          disabled={loading}
          style={[
            styles.submitBtn,
            { backgroundColor: theme.primary, shadowColor: theme.primary },
            loading && { opacity: 0.75 },
          ]}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={step === 4 ? tr('Finaliser l\'inscription') : tr('Continuer')}
        >
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <>
              <Text style={styles.btnText}>{step === 4 ? tr('Finaliser l\'inscription') : tr('Continuer')}</Text>
              <Ionicons name={step === 4 ? 'checkmark-circle' : 'arrow-forward'} size={20} color="#ffffff" />
            </>
          )}
        </TouchableOpacity>

        {/* Already have account */}
        <View style={styles.loginRow}>
          <Text style={{ color: theme.textMuted, fontSize: 14 }}>{tr('Vous avez déjà un compte ?')} </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 14 }}>{tr('Se connecter')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    flexGrow: 1,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIndicator: {
    fontSize: 13,
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 24,
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  titleSection: {
    marginBottom: 24,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
  },
  screenSub: {
    fontSize: 14,
    lineHeight: 20,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  typeCardsContainer: {
    gap: 14,
    marginBottom: 24,
  },
  typeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    gap: 14,
  },
  typeIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  typeDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  formGroup: {
    gap: 16,
    marginBottom: 24,
  },
  inputField: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 50,
    fontSize: 15,
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 50,
  },
  passwordInput: {
    flex: 1,
    fontSize: 15,
  },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 54,
    paddingHorizontal: 20,
    borderRadius: 16,
    marginTop: 12,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  btnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
