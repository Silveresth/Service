# 📱 DeyDey Togo — Application Mobile

> **Capacitor 6 + React 18 · App ID: `tg.servicemarket.app`**

---

## 🗂️ Structure de l'App

```
mobile_app/
├── src/
│   ├── App.js                        ← Routes principales
│   ├── index.js                      ← Point d'entrée React
│   ├── api/
│   │   └── axios.js                  ← Client HTTP
│   ├── context/
│   │   └── AuthContext.js            ← Auth JWT
│   ├── components/
│   │   ├── MobileHeader.jsx          ← Header sticky (back, notif)
│   │   ├── MobileBottomNav.jsx       ← Navigation bas (client/prestataire)
│   │   └── Onboarding.jsx            ← Écran de bienvenue 3 slides
│   ├── styles/
│   │   └── mobile-theme.css          ← Thème global dark + variables CSS
│   └── pages/
│       ├── HomeMobile.jsx            ← Accueil client
│       ├── LoginMobile.jsx           ← Connexion
│       ├── RegisterMobile.jsx        ← Inscription (client / prestataire)
│       ├── ServicesMobile.jsx        ← Liste services + filtres secteurs
│       ├── ServiceDetailMobile.jsx   ← Détail d'un service
│       ├── SecteursMobile.jsx        ← Secteurs activité
│       ├── BookingWizardMobile.jsx   ← Demande en 5 étapes
│       ├── MesReservationsMobile.jsx ← Réservations client
│       ├── EvaluerMobile.jsx         ← Évaluation prestataire
│       ├── PrestataireDashboardMobile.jsx ← Dashboard prestataire
│       ├── MonAtelierMobile.jsx      ← Atelier prestataire
│       ├── MonAbonnementMobile.jsx   ← Abonnements Partner
│       ├── ChatMobile.jsx            ← Messagerie (liste + conversation)
│       ├── MonCompteMobile.jsx       ← Profil + paramètres
│       └── NotificationsMobile.jsx  ← Notifications
├── android/                          ← Projet Android natif (Capacitor)
├── public/
│   ├── index.html                    ← HTML avec fonts + Bootstrap Icons
│   └── manifest.json                 ← PWA manifest
├── build/                            ← Build React (généré)
├── capacitor.config.json             ← Config Capacitor
└── package.json                      ← Dépendances npm
```

---

## ⚙️ Commandes de développement

```bash
# Démarrer en mode développement
npm start

# Builder pour la production
set DISABLE_ESLINT_PLUGIN=true && node_modules\.bin\react-scripts build

# Synchroniser le build vers Android
npx cap sync android

# Ouvrir dans Android Studio
npx cap open android
```

---

## 🏗️ Générer l'APK (debug)

### Prérequis
- **Android Studio** installé
- **Java JDK 17+** installé
- **Android SDK** configuré (`ANDROID_HOME` dans les variables d'environnement)

### Option 1 — Via Android Studio (recommandé)
1. Ouvrir Android Studio
2. Ouvrir le dossier : `C:\Service\mobile_app\android`
3. Menu → **Build** → **Build Bundle(s) / APK(s)** → **Build APK(s)**
4. APK généré dans : `android\app\build\outputs\apk\debug\app-debug.apk`

### Option 2 — Via ligne de commande (si JDK configuré)
```bash
cd C:\Service\mobile_app\android
.\gradlew assembleDebug
```
APK généré : `app\build\outputs\apk\debug\app-debug.apk`

### Pour une version Release (signé)
```bash
.\gradlew assembleRelease
```
> Vous devez d'abord créer un keystore de signature.

---

## 🔄 Workflow complet : Modifier → Builder → Tester

```bash
# 1. Modifier le code React
# 2. Builder React
set DISABLE_ESLINT_PLUGIN=true && node_modules\.bin\react-scripts build
# 3. Syncer vers Android
npx cap sync android
# 4. Builder l'APK dans Android Studio ou via Gradle
```

---

## 📱 Pages et Routes

| Route | Page | Rôle |
|-------|------|------|
| `/` | HomeMobile | Client · Accueil |
| `/login` | LoginMobile | Public · Connexion |
| `/register` | RegisterMobile | Public · Inscription |
| `/services` | ServicesMobile | Public · Liste services |
| `/services/:id` | ServiceDetailMobile | Public · Détail service |
| `/secteurs` | SecteursMobile | Public · Secteurs |
| `/booking-wizard` | BookingWizardMobile | Client · Demande 5 étapes |
| `/reservations` | MesReservationsMobile | Client · Réservations |
| `/evaluer` | EvaluerMobile | Client · Évaluation |
| `/prestataire/dashboard` | PrestataireDashboardMobile | Prestataire · Dashboard |
| `/prestataire/atelier` | MonAtelierMobile | Prestataire · Atelier |
| `/prestataire/abonnement` | MonAbonnementMobile | Prestataire · Abonnement |
| `/chat` | ChatMobile | Partagé · Messagerie |
| `/compte` | MonCompteMobile | Partagé · Profil |
| `/notifications` | NotificationsMobile | Partagé · Notifications |

---

## 🎨 Design System

- **Couleurs** : Dark `#0d1527` · Vert primary `#10b981` · Cards `#172133`
- **Fonts** : Outfit (titres) · Plus Jakarta Sans (corps)
- **Icons** : Bootstrap Icons 1.11
- **Animations** : fade-in + slide-up sur les modals

---

## 🔌 API

L'app se connecte au backend via `axios.js` (baseURL configurable).
Les tokens JWT sont stockés dans `localStorage` (converti en `Preferences` Capacitor pour l'APK natif si besoin).
