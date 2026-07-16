import React from 'react';
import { Link } from 'react-router-dom';

export default function PolitiqueConfidentialite() {
  return (
    <div style={{ background: 'var(--bg-tertiary)', minHeight: '100vh', padding: '100px 0 60px' }}>
      <div className="container" style={{ maxWidth: '800px' }}>
        
        {/* Back Button */}
        <Link 
          to="/" 
          style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: 8, 
            color: 'var(--text-muted)', 
            textDecoration: 'none', 
            fontSize: '0.9rem', 
            fontWeight: 600, 
            marginBottom: 24,
            padding: '8px 16px',
            background: 'white',
            borderRadius: 12,
            border: '1px solid var(--border-light)',
            transition: 'all 0.2s'
          }}
          onMouseOver={(e) => e.currentTarget.style.color = 'var(--primary-color)'}
          onMouseOut={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
        >
          <i className="bi bi-arrow-left" /> Retour à l'accueil
        </Link>

        {/* Document Card */}
        <div style={{ background: 'white', borderRadius: 28, border: '1px solid var(--border-light)', padding: 'clamp(24px, 6vw, 48px)', boxShadow: '0 10px 30px rgba(0,0,0,0.02)' }}>
          
          <div style={{ borderBottom: '2px solid var(--bg-primary)', paddingBottom: 28, marginBottom: 28 }}>
            <span style={{ color: 'var(--primary-color)', fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Juridique & RGPD</span>
            <h1 style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: 'var(--text-dark)', fontSize: 'clamp(1.8rem, 4vw, 2.4rem)', margin: '8px 0 0' }}>
              Politique de Confidentialité
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '8px 0 0' }}>
              Dernière mise à jour : 12 juillet 2026
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, color: 'var(--text-dark, #334155)', lineHeight: 1.8, fontSize: '0.96rem' }}>
            
            <p>
              Chez <strong>Service Market</strong>, la protection de vos données personnelles est une priorité absolue. Cette politique de confidentialité détaille la manière dont nous collectons, utilisons, partageons et protégeons vos informations personnelles lorsque vous utilisez notre plateforme web et mobile au Togo.
            </p>

            <section>
              <h2 style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--primary-color)' }}>1.</span> Les données que nous collectons
              </h2>
              <p>Nous collectons les données nécessaires à la bonne exécution des prestations et au bon fonctionnement de la mise en relation :</p>
              <ul style={{ paddingLeft: 20 }}>
                <li><strong>Informations de compte :</strong> Nom, prénom, adresse e-mail, numéro de téléphone (indispensable pour les paiements Mobile Money et contacts), mot de passe chiffré.</li>
                <li><strong>Pour les prestataires (Artisans) :</strong> Documents justificatifs d'identité (CNI, Passeport, permis de conduire), photo de profil, descriptifs et photos de vos réalisations (Portfolio) aux fins de validation du dossier KYC (Know Your Customer).</li>
                <li><strong>Données de géolocalisation :</strong> Avec votre consentement préalable, nous collectons les coordonnées GPS de votre atelier ou de votre appareil mobile pour vous proposer les prestataires ou les demandes les plus proches de chez vous (système de mise en relation SmartMatch).</li>
                <li><strong>Données de messagerie :</strong> Historique de vos discussions écrites et images échangées au sein du chat sécurisé pour le suivi des commandes.</li>
              </ul>
            </section>

            <section>
              <h2 style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--primary-color)' }}>2.</span> Utilisation de vos données
              </h2>
              <p>Vos informations sont traitées pour les finalités suivantes :</p>
              <ul style={{ paddingLeft: 20 }}>
                <li><strong>Mise en relation :</strong> Permettre aux clients de trouver, contacter et réserver un artisan qualifié à proximité.</li>
                <li><strong>Traitement des paiements sécurisés :</strong> Gérer le système d'engagement (Escrow) via Mobile Money (T-Money, Flooz) pour bloquer les fonds de la réservation et les reverser de manière sécurisée à l'artisan après livraison.</li>
                <li><strong>Résolution des litiges (Arbitrage) :</strong> En cas de litige déclaré, le personnel administratif autorisé de Service Market a accès à la transcription de l'historique du chat lié à la réservation litigieuse pour analyser objectivement la situation et trancher équitablement.</li>
                <li><strong>Notifications et alertes :</strong> Envoi de SMS ou notifications push pour le suivi des réservations, les confirmations de paiements et les rappels d'ateliers.</li>
              </ul>
            </section>

            <section>
              <h2 style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--primary-color)' }}>3.</span> Partage et transmission des données
              </h2>
              <p>
                Service Market ne vend ni ne loue vos informations personnelles à des tiers. Vos données ne sont partagées qu'avec :
              </p>
              <ul style={{ paddingLeft: 20 }}>
                <li><strong>La partie adverse de la mise en relation :</strong> Le prestataire reçoit les coordonnées de contact (nom, téléphone, adresse) du client pour effectuer la prestation, et réciproquement.</li>
                <li><strong>Les autorités judiciaires ou de régulation :</strong> En cas d'obligation légale, de réquisition administrative ou de fraude avérée.</li>
              </ul>
            </section>

            <section>
              <h2 style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--primary-color)' }}>4.</span> Sécurité et stockage des informations
              </h2>
              <p>
                Toutes les informations sont stockées dans des bases de données sécurisées. Les mots de passe sont hashés avec des algorithmes de cryptographie asymétrique (PBKDF2/bcrypt) et les échanges d'API sont chiffrés via le protocole HTTPS / SSL.
              </p>
            </section>

            <section>
              <h2 style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--primary-color)' }}>5.</span> Vos droits
              </h2>
              <p>
                Conformément à la législation sur la protection des données personnelles, vous disposez d'un droit d'accès, de rectification, de portabilité et de suppression de vos données. Vous pouvez modifier vos informations depuis l'espace "Mon Compte" ou demander la suppression de votre compte utilisateur en envoyant une demande écrite au support technique.
              </p>
            </section>

            <section style={{ background: 'var(--bg-tertiary)', padding: 20, borderRadius: 16, border: '1px solid var(--border-light)', marginTop: 12 }}>
              <h3 style={{ margin: '0 0 8px', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-dark)' }}>Contact de support</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted, #475569)' }}>
                Pour toute question ou demande concernant la gestion de vos données personnelles, veuillez nous écrire à : <strong>privacy@servicemarket.tg</strong>
              </p>
            </section>

          </div>
        </div>

      </div>
    </div>
  );
}
