import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import api from '../api/axios';

// Le plugin Android utilise 'clientId' pour requestIdToken() → doit être le Web client (type 3)
const WEB_CLIENT_ID = '1011767823412-9bp177ucmrk0atmoqq200o592p3n0cga.apps.googleusercontent.com';
// Android client (type 1) avec SHA-1 → pour la vérification native du package
const ANDROID_CLIENT_ID = '1011767823412-1mdeue1ge577b2hqib9jj3fcpqv8nbc4.apps.googleusercontent.com';

export default function GoogleLoginButton({ onSuccess, onError, typeCompte = 'client' }) {
  const buttonRef = useRef(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [nativeLoading, setNativeLoading] = useState(false);
  const isNative = Capacitor.isNativePlatform();

  // ── Web SDK init ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (isNative) return; // handled by native path below

    let attempts = 0;
    const interval = setInterval(() => {
      attempts += 1;
      if (window.google?.accounts?.id) {
        setScriptReady(true);
        clearInterval(interval);
      } else if (attempts > 40) {
        clearInterval(interval);
        onError?.('Impossible de charger le service Google. Vérifiez votre connexion.');
      }
    }, 250);
    return () => clearInterval(interval);
  }, [onError, isNative]);

  // ── Render Google button (web) ────────────────────────────────────────────
  useEffect(() => {
    if (isNative || !scriptReady) return;

    const handleCredentialResponse = async (response) => {
      try {
        const res = await api.post('/auth/google/', {
          id_token: response.credential,
          type_compte: typeCompte,
        });
        onSuccess?.(res.data);
      } catch (err) {
        const status = err.response?.status;
        const data = err.response?.data;
        if (!status || status >= 500) {
          onError?.('Le serveur a rencontré un problème. Merci de réessayer.');
          return;
        }
        const msg = (data && typeof data === 'object' && data.error) || 'Connexion Google impossible.';
        onError?.(msg);
      }
    };

    window.google.accounts.id.initialize({
      client_id: WEB_CLIENT_ID,
      callback: handleCredentialResponse,
      auto_select: false,
    });

    if (buttonRef.current) {
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'continue_with',
        shape: 'pill',
        locale: 'fr',
      });
    }
  }, [scriptReady, onSuccess, onError, typeCompte, isNative]);

  // ── Native: initialize once on mount ─────────────────────────────────────
  useEffect(() => {
    if (!isNative) return;
    (async () => {
      try {
        const { GoogleAuth } = await import('@codetrix-studio/capacitor-google-auth');
        await GoogleAuth.initialize({
          clientId: WEB_CLIENT_ID,  // Web client (type 3) requis par requestIdToken() sur Android
          scopes: ['profile', 'email'],
          grantOfflineAccess: false,
        });
        console.log('[GoogleAuth] Initialized successfully');
      } catch (err) {
        console.warn('[GoogleAuth] Initialize error:', err);
      }
    })();
  }, [isNative]);

  // ── Native sign-in ────────────────────────────────────────────────────────
  const handleNativeGoogleSignIn = async () => {
    setNativeLoading(true);
    onError?.(null);
    try {
      const { GoogleAuth } = await import('@codetrix-studio/capacitor-google-auth');
      const googleUser = await GoogleAuth.signIn();
      console.log('[GoogleAuth] SignIn result:', JSON.stringify(googleUser));
      localStorage.setItem('sm_login_method', 'google');
      const idToken = googleUser?.authentication?.idToken || googleUser?.idToken;
      if (!idToken) {
        onError?.('Impossible de récupérer le token Google.');
        return;
      }
      const res = await api.post('/auth/google/', {
        id_token: idToken,
        type_compte: typeCompte,
      });
      onSuccess?.(res.data);
    } catch (err) {
      console.error('[GoogleAuth] Native login error:', JSON.stringify(err), err?.message, err?.code);
      const errCode = err?.code || err?.message || '';
      const cancelled =
        String(errCode).includes('12501') ||
        String(errCode).toLowerCase().includes('cancel');
      if (!cancelled) {
        const displayMsg = err?.message
          ? `Erreur Google: ${err.message}`
          : 'La connexion Google a échoué.';
        onError?.(displayMsg);
      }
    } finally {
      setNativeLoading(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  if (isNative) {
    return (
      <button
        onClick={handleNativeGoogleSignIn}
        disabled={nativeLoading}
        style={{
          width: '100%',
          maxWidth: 320,
          height: 48,
          borderRadius: 24,
          border: '1.5px solid var(--mb-border, rgba(255,255,255,0.08))',
          background: 'var(--mb-card, rgba(255,255,255,0.04))',
          color: 'var(--mb-text-main, white)',
          fontWeight: 700,
          fontSize: '0.88rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          cursor: nativeLoading ? 'not-allowed' : 'pointer',
          fontFamily: 'inherit',
          transition: 'all 0.2s',
          margin: '0 auto',
          opacity: nativeLoading ? 0.6 : 1,
          boxShadow: '0 2px 8px var(--mb-shadow, rgba(0,0,0,0.05))'
        }}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" style={{ flexShrink: 0 }}>
          <path fill="#4285F4" d="M17.64 9.2c0-.63-.06-1.25-.16-1.84H9v3.47h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.91c1.7-1.56 2.69-3.86 2.69-6.6z" />
          <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.2l-2.91-2.26c-.8.54-1.83.86-3.05.86-2.34 0-4.32-1.58-5.03-3.7H1.02v2.33A9 9 0 0 0 9 18z" />
          <path fill="#FBBC05" d="M3.97 10.7a5.4 5.4 0 0 1 0-3.4V4.97H1.02a9 9 0 0 0 0 8.06l2.95-2.33z" />
          <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35L15 2.1A9 9 0 0 0 1.02 4.97l2.95 2.33c.7-2.12 2.69-3.72 5.03-3.72z" />
        </svg>
        {nativeLoading ? 'Connexion...' : 'Continuer avec Google'}
      </button>
    );
  }

  // Web: Google renders its own button into the div
  return <div ref={buttonRef} style={{ display: 'flex', justifyContent: 'center' }} />;
}