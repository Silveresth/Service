import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import Footer from './components/Footer';
import Chatbot from './components/Chatbot';
import OfflineBanner from './components/OfflineBanner';
import SplashScreen from './components/SplashScreen';
import InAppCallScreen from './components/InAppCallScreen';
import Home from './pages/public/Home';
import Services from './pages/public/Services';
import Servicedetail from './pages/public/Servicedetail';
import { CarteAteliers, AjouterAtelier } from './pages/public/Ateliers';
import Prestataires from './pages/public/Prestataires';

import MonCompte from './pages/shared/MonCompte';
import AdminDashboard from './pages/admin/AdminDashboard';
import MesReservations from './pages/client/MesReservations';
import MesAteliers from './pages/prestataire/MesAteliers';
import ModifierAtelier from './pages/prestataire/ModifierAtelier';
import MonAbonnement from './pages/prestataire/MonAbonnement';
import MonAbonnementClient from './pages/client/MonAbonnementClient';
import SuppressionCompte from './pages/shared/SuppressionCompte';
import Reserver from './pages/client/Reserver';
import Evaluer from './pages/client/Evaluer';
import ChatPage from './pages/shared/ChatPage';
import RegisterPrestataire from './pages/public/RegisterPresataire';
import Login from './pages/public/Login';
import Register from './pages/public/Register';
import PrestataireDashboard from './pages/prestataire/PrestataireDashboard';
import PrestataireAjouterService from './pages/prestataire/PrestataireAjouterService';
import PrestataireMesServices from './pages/prestataire/PrestataireMesServices';
import ServicesCRUD from './pages/admin/ServicesCRUD';
import CategoriesCRUD from './pages/admin/CategoriesCRUD';
import ReservationsCRUD from './pages/admin/ReservationsCRUD';
import EvaluationsCRUD from './pages/admin/EvaluationsCRUD';
import AteliersCRUD from './pages/admin/AteliersCRUD';
import PrestatairesCRUD from './pages/admin/PrestatairesCRUD';
import AdminAllAteliers from './pages/admin/AdminAllAteliers';
import AdminAllReservations from './pages/admin/AdminAllReservations';
import AdminAllComptes from './pages/admin/AdminAllComptes';
import AdminEvaluations from './pages/admin/AdminEvaluations';
import AdminAllPaiements from './pages/admin/AdminAllPaiements';
import AdminAllCategories from './pages/admin/AdminAllCategories';
import AdminAllServices from './pages/admin/AdminAllServices';
import AdminAllSignalements from './pages/admin/AdminAllSignalements';
import AdminAllKYC from './pages/admin/AdminAllKYC';
import AdminLivreurs from './pages/admin/AdminLivreurs';
import AdminAllLitiges from './pages/admin/AdminAllLitiges';
import AdminAllRetraits from './pages/admin/AdminAllRetraits';
import PrivateRoute from './components/PrivateRoute';
import PrestataireProfile from './pages/public/PrestataireProfile';
import PolitiqueConfidentialite from './pages/public/PolitiqueConfidentialite';
import TermsConditions from './pages/public/TermsConditions';
import RefundPolicy from './pages/public/RefundPolicy';
import NotFound from './pages/public/NotFound';
import CookieBanner from './components/CookieBanner';
import api from './api/axios';


import './App.css';
import './styles/global.css';
import './styles/admin.css';
import './styles/mobile.css';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    // Pre-emptive background ping to wake up the Django backend on Render (avoid cold start latency)
    api.get('/services/').catch(() => {});
  }, []);

  // Listen for unread count updates from Navbar WebSocket
  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.type === 'notification') {
        setUnreadCount(prev => prev + 1);
      }
    };
    window.addEventListener('app_notification', handler);
    return () => window.removeEventListener('app_notification', handler);
  }, []);

  // Reset unread when user visits account/profile page
  useEffect(() => {
    if (location.pathname === '/mon-compte') {
      setUnreadCount(0);
    }
  }, [location.pathname]);

  useEffect(() => {
    let backButtonListener;
    
    const setupListener = async () => {
      backButtonListener = await CapApp.addListener('backButton', ({ canGoBack }) => {
        if (location.pathname === '/' || location.pathname === '/home') {
          CapApp.exitApp();
        } else if (canGoBack) {
          navigate(-1);
        } else {
          // Fallback if canGoBack is false but we're not on home
          navigate('/');
        }
      });
    };

    setupListener();

    return () => {
      if (backButtonListener) {
        backButtonListener.remove();
      }
    };
  }, [navigate, location]);

  return (
    <div className="App">
      <Navbar />
      <OfflineBanner />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:id" element={<Servicedetail />} />
          <Route path="/ateliers" element={<CarteAteliers />} />
          <Route path="/prestataires" element={<Prestataires />} />
          <Route path="/dashboard" element={<PrivateRoute prestataireOnly><PrestataireDashboard /></PrivateRoute>} />
          <Route path="/mon-compte" element={<MonCompte />} />
          <Route path="/admin-dashboard" element={<PrivateRoute adminOnly><AdminDashboard /></PrivateRoute>} />
          <Route path="/admin/dashboard" element={<PrivateRoute adminOnly><AdminDashboard /></PrivateRoute>} />
          <Route path="/prestataire-reservations" element={<PrivateRoute prestataireOnly><MesReservations /></PrivateRoute>} />
          <Route path="/mes-reservations" element={<MesReservations />} />
          <Route path="/mes-ateliers" element={<PrivateRoute prestataireOnly><MesAteliers /></PrivateRoute>} />
          <Route path="/modifier-service/:id" element={<PrivateRoute prestataireOnly><PrestataireAjouterService /></PrivateRoute>} />
          <Route path="/modifier-atelier/:id" element={<PrivateRoute prestataireOnly><ModifierAtelier /></PrivateRoute>} />
          <Route path="/reserver/:id" element={<Reserver />} />
          <Route path="/evaluer/:id" element={<Evaluer />} />
          <Route path="/chat/:id" element={<ChatPage />} />
          <Route path="/ajouter-atelier" element={<PrivateRoute prestataireOnly><AjouterAtelier /></PrivateRoute>} />
          <Route path="/mon-abonnement" element={<PrivateRoute><MonAbonnement /></PrivateRoute>} />
          <Route path="/client/abonnement" element={<PrivateRoute><MonAbonnementClient /></PrivateRoute>} />
          {/* Lien de suppression de compte déclaré dans la Play Console (connexion demandée si besoin) */}
          <Route path="/supprimer-mon-compte" element={<PrivateRoute><SuppressionCompte /></PrivateRoute>} />
          <Route path="/register-prestataire" element={<RegisterPrestataire />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/prestataire-dashboard" element={<PrivateRoute prestataireOnly><PrestataireDashboard /></PrivateRoute>} />
          <Route path="/prestataire/:id" element={<PrestataireProfile />} />
          <Route path="/prestataire-ajouter-service" element={<PrivateRoute prestataireOnly><PrestataireAjouterService /></PrivateRoute>} />
          <Route path="/prestataire-mes-services" element={<PrivateRoute prestataireOnly><PrestataireMesServices /></PrivateRoute>} />
          <Route path="/admin/services" element={<PrivateRoute adminOnly><ServicesCRUD /></PrivateRoute>} />
          <Route path="/admin/categories" element={<PrivateRoute adminOnly><CategoriesCRUD /></PrivateRoute>} />
          <Route path="/admin/reservations" element={<PrivateRoute adminOnly><ReservationsCRUD /></PrivateRoute>} />
          <Route path="/admin/crud-evaluations" element={<PrivateRoute adminOnly><EvaluationsCRUD /></PrivateRoute>} />
          <Route path="/admin/ateliers" element={<PrivateRoute adminOnly><AteliersCRUD /></PrivateRoute>} />
          <Route path="/admin/prestataires" element={<PrivateRoute adminOnly><PrestatairesCRUD /></PrivateRoute>} />
          <Route path="/admin/all-ateliers" element={<PrivateRoute adminOnly><AdminAllAteliers /></PrivateRoute>} />
          <Route path="/admin/all-reservations" element={<PrivateRoute adminOnly><AdminAllReservations /></PrivateRoute>} />
          <Route path="/admin/all-comptes" element={<PrivateRoute adminOnly><AdminAllComptes /></PrivateRoute>} />
          <Route path="/admin/all-evaluations" element={<PrivateRoute adminOnly><AdminEvaluations /></PrivateRoute>} />
          <Route path="/admin/evaluations" element={<PrivateRoute adminOnly><AdminEvaluations /></PrivateRoute>} />
          <Route path="/admin/all-paiements" element={<PrivateRoute adminOnly><AdminAllPaiements /></PrivateRoute>} />
          <Route path="/admin/all-categories" element={<PrivateRoute adminOnly><AdminAllCategories /></PrivateRoute>} />
          <Route path="/admin/all-services" element={<PrivateRoute adminOnly><AdminAllServices /></PrivateRoute>} />
          <Route path="/admin/all-signalements" element={<PrivateRoute adminOnly><AdminAllSignalements /></PrivateRoute>} />
          <Route path="/admin/all-kyc" element={<PrivateRoute adminOnly><AdminAllKYC /></PrivateRoute>} />
          <Route path="/admin/livreurs" element={<PrivateRoute adminOnly><AdminLivreurs /></PrivateRoute>} />
          <Route path="/admin/all-litiges" element={<PrivateRoute adminOnly><AdminAllLitiges /></PrivateRoute>} />
          <Route path="/admin/retraits" element={<PrivateRoute adminOnly><AdminAllRetraits /></PrivateRoute>} />
          <Route path="/inscription-client" element={<Register />} />
          <Route path="/inscription-prestataire" element={<RegisterPrestataire />} />
          <Route path="/politique-confidentialite" element={<PolitiqueConfidentialite />} />
          <Route path="/conditions-generales" element={<TermsConditions />} />
          <Route path="/cgu" element={<TermsConditions />} />
          <Route path="/remboursements" element={<RefundPolicy />} />
          <Route path="/reclamation" element={<RefundPolicy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <CookieBanner />
      <Chatbot />
      <InAppCallScreen />
      {/* Mobile Bottom Navigation — visible only on small screens */}
      <MobileBottomNav unreadCount={unreadCount} />
    </div>
  );
}

function App() {
  const [showSplash, setShowSplash] = useState(() => {
    return !sessionStorage.getItem('splashShown');
  });

  const handleSplashFinish = () => {
    setShowSplash(false);
    sessionStorage.setItem('splashShown', '1');
  };

  if (showSplash) {
    return <SplashScreen onFinish={handleSplashFinish} />;
  }

  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ScrollToTop />
      <AppContent />
    </HashRouter>
  );
}

export default App;
