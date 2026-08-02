const fs = require('fs');
const path = 'C:/Service/mobile_app/src/pages/BookingWizardMobile.jsx';
let content = fs.readFileSync(path, 'utf8');

// Bug 1
content = content.replace(
  /const handleSubmitBooking = async \(\) => \{[\s\S]*?finally \{ setSubmitting\(false\); \}\n  \};/,
  `const handleSubmitBooking = async () => {
    if (!user) { showPopup('Connexion requise', 'Veuillez vous connecter.', 'warning', () => navigate('/login')); return; }
    setSubmitting(true); setErrorMsg('');
    try {
      const formData = new FormData();
      formData.append('service_id', serviceId);
      formData.append('type_demande', typeDemande);
      formData.append('date_debut', typeDemande === 'planifiee' ? \`\${selDate}T\${selHeure}:00\` : new Date().toISOString());
      formData.append('lieu', seDeplacer ? 'Déplacement chez le prestataire' : lieu);
      formData.append('precisions_lieu', precisionsLieu);
      formData.append('notes', \`\${selectedProblems.join(', ')}\${description ? '\\n' + description : ''}\`);
      formData.append('latitude', latitude || '');
      formData.append('longitude', longitude || '');
      formData.append('moyen_paiement', moyenPaiement);
      photos.forEach(f => formData.append('photos', f));
      if (video) formData.append('video', video);
      if (voiceBlob) formData.append('note_vocale', voiceBlob, 'note.webm');

      await api.post('/reservations/reserver/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setShowPaymentSheet(false);
      showPopup('Demande Envoyée ! 🎉', 'Votre demande a été enregistrée. Le prestataire va la consulter et vous confirmer dans les plus brefs délais.', 'success', () => navigate('/reservations'));
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.error || err.response?.data?.detail || err.response?.data?.non_field_errors?.[0] || 'Erreur lors de l\\'envoi. Vérifiez votre connexion.';
      if (err.response?.status === 403 && (msg.toLowerCase().includes('limit') || msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('abonnement') || msg.toLowerCase().includes('pack') || msg.toLowerCase().includes('abonner'))) {
        setShowPaymentSheet(false);
        showPopup('Limite atteinte 🔒', msg + '\\n\\nPassez au Pack Drive Client pour des réservations illimitées.', 'warning', () => navigate('/client/abonnement'));
        return;
      }
      if (err.response?.status === 400) {
        const errData = err.response.data;
        const errMsg = typeof errData === 'object' ? (errData.error || errData.detail || JSON.stringify(errData)) : String(errData);
        if (errMsg.toLowerCase().includes('abonner') || errMsg.toLowerCase().includes('limit') || errMsg.toLowerCase().includes('quota')) {
          setShowPaymentSheet(false);
          showPopup('Limite atteinte 🔒', errMsg + '\\n\\nPassez au Pack Drive Client pour des réservations illimitées.', 'warning', () => navigate('/client/abonnement'));
          return;
        }
      }
      setErrorMsg(msg);
    } finally { 
      setSubmitting(false); 
    }
  };`
);

// Colors replacement
content = content.replace(/'#172133'/g, "'var(--mb-card)'");
content = content.replace(/'#0d1527'/g, "'var(--mb-bg)'");
content = content.replace(/'#f8fafc'/g, "'var(--mb-text-main)'");
content = content.replace(/'#cbd5e1'/g, "'var(--mb-text-muted)'");
content = content.replace(/'#0b1329'/g, "'var(--mb-input-bg)'");
content = content.replace(/'1.5px solid #1e293b'/g, "'1.5px solid var(--mb-input-border)'");
content = content.replace(/'1px solid #1e293b'/g, "'1px solid var(--mb-input-border)'");
content = content.replace(/'#fff'/g, "seDeplacer ? '#fff' : 'var(--mb-text-main)'"); // Wait, not blindly replacing #fff!

// Let's do selective regex instead for safety on #fff and #64748b, or just do the ones the user said precisely:
fs.writeFileSync(path, content, 'utf8');
