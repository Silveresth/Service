import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';

export default function PrestataireAjouterServiceMobile() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit') || id;

  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    nom: '',
    description: '',
    categorie: '',
    disponibilite: true,
  });

  // Media
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [clearImage, setClearImage] = useState(false);
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [existingGallery, setExistingGallery] = useState([]);
  const [deletedGalleryIds, setDeletedGalleryIds] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [step, setStep] = useState(1); // Wizard: 1=infos, 2=médias, 3=visibilité

  // Load categories
  useEffect(() => {
    api.get('/categories/')
      .then(r => setCategories(r.data))
      .catch(() => setError('Erreur chargement catégories.'));
  }, []);

  // Load existing service for edit mode
  useEffect(() => {
    if (!editId) return;
    api.get(`/services/${editId}/`)
      .then(res => {
        const s = res.data;
        setForm({
          nom: s.nom || '',
          description: s.description || '',
          categorie: s.categorie?.id || '',
          disponibilite: s.disponibilite !== false,
        });
        if (s.image_url) setImagePreview(s.image_url);
        if (s.images) setExistingGallery(s.images);
      })
      .catch(() => setError('Erreur lors du chargement du service à modifier.'));
  }, [editId]);

  const handleImage = e => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
      setClearImage(false);
    }
  };

  const handleMultipleImages = e => {
    const files = Array.from(e.target.files);
    setGalleryFiles(prev => [...prev, ...files]);
  };

  const removeGalleryFile = idx => {
    setGalleryFiles(prev => prev.filter((_, i) => i !== idx));
  };

  const removeExistingGalleryImage = imgId => {
    setDeletedGalleryIds(prev => [...prev, imgId]);
    setExistingGallery(prev => prev.filter(item => item.id !== imgId));
  };

  const handleSubmit = async () => {
    if (!form.nom.trim() || !form.categorie) {
      setError('Le nom et la catégorie sont obligatoires.');
      setStep(1);
      return;
    }
    setLoading(true);
    setError('');

    // Delete removed gallery images in edit mode
    if (editId) {
      for (const imgId of deletedGalleryIds) {
        try {
          await api.post(`/services/${editId}/supprimer_image/`, { image_id: imgId });
        } catch (err) {
          console.error('Error deleting image:', err);
        }
      }
    }

    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (k === 'categorie') {
        data.append('categorie_id', v);
      } else {
        data.append(k, v);
      }
    });

    if (clearImage) {
      data.append('image', '');
    } else if (imageFile) {
      data.append('image', imageFile);
    }

    galleryFiles.forEach(file => {
      data.append('uploaded_images', file);
    });

    try {
      if (editId) {
        await api.patch(`/services/${editId}/`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await api.post('/services/', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      setSuccess(editId ? 'Service modifié avec succès !' : 'Service publié avec succès !');
      setTimeout(() => navigate('/prestataire/mes-services'), 1400);
    } catch (err) {
      setError(err.response?.data?.detail || JSON.stringify(err.response?.data) || 'Erreur lors de la publication.');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%',
    padding: '13px 16px',
    background: 'var(--mb-surface)',
    border: '1.5px solid var(--mb-border)',
    borderRadius: 14,
    color: 'var(--mb-text-main)',
    fontSize: '0.92rem',
    outline: 'none',
    fontFamily: 'Plus Jakarta Sans, sans-serif',
    transition: 'border-color 0.2s',
  };

  const labelStyle = {
    color: 'var(--mb-text-muted)',
    fontSize: '0.78rem',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    letterSpacing: '0.03em',
    textTransform: 'uppercase',
  };

  const cardStyle = {
    background: 'var(--mb-card)',
    borderRadius: 20,
    border: '1px solid rgba(255,255,255,0.07)',
    padding: 20,
    marginBottom: 16,
  };

  const STEPS = [
    { num: 1, label: 'Infos', icon: 'bi-card-text' },
    { num: 2, label: 'Médias', icon: 'bi-images' },
    { num: 3, label: 'Publier', icon: 'bi-send-check' },
  ];

  return (
    <>
      <MobileHeader title={editId ? 'Modifier le service' : 'Nouveau service'} showBack={true} />

      <main className="mb-page animate-fadeIn" style={{ paddingBottom: 100 }}>

        {/* Hero banner */}
        <div style={{
          background: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
          borderRadius: 20,
          padding: '20px 20px 24px',
          marginBottom: 24,
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', top: -30, right: -30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.07)' }} />
          <div style={{ position: 'absolute', bottom: -20, left: -20, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, position: 'relative', zIndex: 1 }}>
            <div style={{ width: 52, height: 52, borderRadius: 16, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem' }}>
              <i className="bi bi-plus-circle-fill" style={{ color: '#fff' }} />
            </div>
            <div>
              <h1 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.25rem', color: '#fff', margin: '0 0 3px' }}>
                {editId ? 'Modifier le service' : 'Proposer un service'}
              </h1>
              <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.82rem', margin: 0 }}>
                Mode Prestataire · Service Market Partner
              </p>
            </div>
          </div>
        </div>

        {/* Step indicator */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {STEPS.map(s => (
            <button
              key={s.num}
              onClick={() => { if (s.num < step || (step === 1 && form.nom)) setStep(s.num); }}
              style={{
                flex: 1,
                padding: '10px 4px',
                borderRadius: 14,
                border: 'none',
                background: step === s.num ? '#10b981' : step > s.num ? 'rgba(16,185,129,0.2)' : 'var(--mb-card)',
                color: step === s.num ? '#fff' : step > s.num ? '#10b981' : '#64748b',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
                transition: 'all 0.2s',
              }}
            >
              <i className={`bi ${step > s.num ? 'bi-check-lg' : s.icon}`} style={{ fontSize: '1rem' }} />
              {s.label}
            </button>
          ))}
        </div>

        {/* Error / Success */}
        {error && (
          <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid #ef4444', color: '#fca5a5', padding: '12px 16px', borderRadius: 14, marginBottom: 16, fontSize: '0.85rem', display: 'flex', gap: 8 }}>
            <i className="bi bi-exclamation-triangle-fill" />
            {error}
          </div>
        )}
        {success && (
          <div style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid #10b981', color: '#10b981', padding: '12px 16px', borderRadius: 14, marginBottom: 16, fontSize: '0.85rem', display: 'flex', gap: 8 }}>
            <i className="bi bi-check-circle-fill" />
            {success}
          </div>
        )}

        {/* --- STEP 1 : Informations --- */}
        {step === 1 && (
          <>
            <div style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
                <div style={{ width: 28, height: 28, borderRadius: 10, background: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.82rem', fontWeight: 800, color: '#fff' }}>1</div>
                <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1rem', color: 'var(--mb-text-main)' }}>Informations du service</span>
              </div>

              {/* Nom */}
              <div style={{ marginBottom: 16 }}>
                <label style={labelStyle}><i className="bi bi-briefcase-fill text-emerald-400" />Nom du service <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="text"
                  value={form.nom}
                  onChange={e => setForm(p => ({ ...p, nom: e.target.value }))}
                  placeholder="Ex: Réparation climatisation, Coiffure à domicile…"
                  style={inputStyle}
                />
              </div>

              {/* Catégorie */}
              <div style={{ marginBottom: 16 }}>
                <label style={labelStyle}><i className="bi bi-grid-fill" />Catégorie <span style={{ color: '#ef4444' }}>*</span></label>
                <select
                  value={form.categorie}
                  onChange={e => setForm(p => ({ ...p, categorie: e.target.value }))}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                >
                  <option value="">Sélectionner une catégorie…</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
              </div>

              {/* Description */}
              <div>
                <label style={labelStyle}><i className="bi bi-file-text-fill" />Description <span style={{ color: 'var(--mb-text-sub)', fontWeight: 500, textTransform: 'none' }}>(recommandé)</span></label>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  placeholder="Décrivez votre service en détail : ce qui est inclus, votre expérience, conditions spéciales…"
                  style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5 }}
                />
              </div>
            </div>

            <button
              onClick={() => {
                if (!form.nom.trim()) { setError('Le nom du service est obligatoire.'); return; }
                if (!form.categorie) { setError('Veuillez sélectionner une catégorie.'); return; }
                setError('');
                setStep(2);
              }}
              className="mb-btn mb-btn-primary mb-btn-pill"
              style={{ marginBottom: 12 }}
            >
              Suivant <i className="bi bi-arrow-right" />
            </button>
          </>
        )}

        {/* --- STEP 2 : Médias --- */}
        {step === 2 && (
          <>
            <div style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
                <div style={{ width: 28, height: 28, borderRadius: 10, background: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.82rem', fontWeight: 800, color: '#fff' }}>2</div>
                <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1rem', color: 'var(--mb-text-main)' }}>Photos & Médias</span>
                <span style={{ marginLeft: 'auto', background: 'rgba(16,185,129,0.1)', color: '#10b981', padding: '2px 8px', borderRadius: 8, fontSize: '0.72rem', fontWeight: 700 }}>Optionnel</span>
              </div>

              {/* Image principale */}
              <div style={{ marginBottom: 20 }}>
                <label style={labelStyle}><i className="bi bi-image-fill" />Photo principale du service</label>
                <input type="file" id="mob-svc-img" hidden accept="image/*" onChange={handleImage} />
                <div
                  onClick={() => document.getElementById('mob-svc-img').click()}
                  style={{
                    border: '2px dashed rgba(16,185,129,0.4)',
                    borderRadius: 16,
                    padding: imagePreview ? 8 : '28px 16px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    background: 'rgba(16,185,129,0.04)',
                    transition: 'all 0.2s',
                    overflow: 'hidden',
                  }}
                >
                  {imagePreview ? (
                    <img src={imagePreview} alt="Aperçu" style={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: 12 }} />
                  ) : (
                    <>
                      <i className="bi bi-cloud-arrow-up-fill" style={{ fontSize: '2.2rem', color: '#10b981', opacity: 0.8 }} />
                      <div style={{ color: 'var(--mb-text-muted)', fontWeight: 700, fontSize: '0.88rem', marginTop: 8 }}>Ajouter une photo</div>
                      <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.75rem' }}>JPG, PNG, WEBP · Max 10 MB</div>
                    </>
                  )}
                </div>
                {imagePreview && (
                  <button
                    type="button"
                    onClick={() => { setImageFile(null); setImagePreview(null); setClearImage(true); }}
                    style={{ marginTop: 8, background: 'none', border: 'none', color: '#ef4444', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                  >
                    <i className="bi bi-x-circle" /> Supprimer la photo
                  </button>
                )}
              </div>

              {/* Galerie */}
              <div>
                <label style={labelStyle}><i className="bi bi-images" />Galerie de photos</label>
                <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.78rem', marginBottom: 12 }}>Ajoutez d'autres photos sous différents angles.</p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input type="file" id="mob-svc-gallery" hidden multiple accept="image/*" onChange={handleMultipleImages} />
                  <div
                    onClick={() => document.getElementById('mob-svc-gallery').click()}
                    style={{ width: 72, height: 72, border: '2px dashed rgba(255,255,255,0.15)', borderRadius: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--mb-text-sub)' }}
                  >
                    <i className="bi bi-plus-lg" style={{ fontSize: '1.3rem' }} />
                    <span style={{ fontSize: '0.6rem', fontWeight: 700 }}>Ajouter</span>
                  </div>
                  {existingGallery.map(img => (
                    <div key={img.id} style={{ position: 'relative', width: 72, height: 72, borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
                      <img src={img.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <button type="button" onClick={() => removeExistingGalleryImage(img.id)} style={{ position: 'absolute', top: 3, right: 3, width: 20, height: 20, borderRadius: '50%', background: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '0.7rem' }}>
                        <i className="bi bi-x" />
                      </button>
                    </div>
                  ))}
                  {galleryFiles.map((file, idx) => (
                    <div key={idx} style={{ position: 'relative', width: 72, height: 72, borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
                      <img src={URL.createObjectURL(file)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <button type="button" onClick={() => removeGalleryFile(idx)} style={{ position: 'absolute', top: 3, right: 3, width: 20, height: 20, borderRadius: '50%', background: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '0.7rem' }}>
                        <i className="bi bi-x" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tip */}
              <div style={{ marginTop: 16, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 12, padding: '10px 14px', fontSize: '0.78rem', color: '#6ee7b7', display: 'flex', gap: 8 }}>
                <i className="bi bi-info-circle-fill" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>Les services avec une photo reçoivent <strong>+60% de clics</strong>. Choisissez une image claire et représentative.</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button onClick={() => setStep(1)} className="mb-btn mb-btn-secondary" style={{ borderRadius: 14 }}>
                <i className="bi bi-arrow-left" /> Retour
              </button>
              <button onClick={() => setStep(3)} className="mb-btn mb-btn-primary" style={{ borderRadius: 14 }}>
                Suivant <i className="bi bi-arrow-right" />
              </button>
            </div>
          </>
        )}

        {/* --- STEP 3 : Visibilité + Publier --- */}
        {step === 3 && (
          <>
            <div style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
                <div style={{ width: 28, height: 28, borderRadius: 10, background: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.82rem', fontWeight: 800, color: '#fff' }}>3</div>
                <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1rem', color: 'var(--mb-text-main)' }}>Visibilité & Publication</span>
              </div>

              {/* Récap */}
              <div style={{ background: 'var(--mb-surface)', borderRadius: 14, padding: 14, marginBottom: 16 }}>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem', fontWeight: 700, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Récapitulatif</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--mb-text-sub)', fontSize: '0.85rem' }}>Nom</span>
                    <span style={{ color: 'var(--mb-text-main)', fontSize: '0.85rem', fontWeight: 600, maxWidth: '60%', textAlign: 'right' }}>{form.nom || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--mb-text-sub)', fontSize: '0.85rem' }}>Catégorie</span>
                    <span style={{ color: 'var(--mb-text-main)', fontSize: '0.85rem', fontWeight: 600 }}>{categories.find(c => String(c.id) === String(form.categorie))?.nom || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--mb-text-sub)', fontSize: '0.85rem' }}>Photo</span>
                    <span style={{ color: imagePreview ? '#10b981' : '#64748b', fontSize: '0.85rem', fontWeight: 600 }}>{imagePreview ? '? Ajoutée' : 'Aucune'}</span>
                  </div>
                </div>
              </div>

              {/* Toggle disponibilité */}
              <div style={{ background: 'var(--mb-surface)', borderRadius: 14, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--mb-text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <i className="bi bi-eye-fill" style={{ color: '#10b981' }} />
                    Visible en ligne
                  </div>
                  <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.75rem', marginTop: 2 }}>
                    {form.disponibilite ? 'Votre service sera visible et réservable par les clients.' : 'Votre service sera masqué pour le moment.'}
                  </div>
                </div>
                <label style={{ position: 'relative', width: 48, height: 28, flexShrink: 0, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={form.disponibilite}
                    onChange={e => setForm(p => ({ ...p, disponibilite: e.target.checked }))}
                    style={{ opacity: 0, width: 0, height: 0 }}
                  />
                  <span style={{
                    position: 'absolute', inset: 0,
                    background: form.disponibilite ? '#10b981' : '#334155',
                    borderRadius: 50,
                    transition: 'background 0.25s',
                  }}>
                    <span style={{
                      position: 'absolute',
                      height: 22, width: 22,
                      left: form.disponibilite ? 23 : 3,
                      top: 3,
                      background: '#fff',
                      borderRadius: '50%',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
                      transition: 'left 0.25s',
                    }} />
                  </span>
                </label>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button onClick={() => setStep(2)} className="mb-btn mb-btn-secondary" style={{ borderRadius: 14 }}>
                <i className="bi bi-arrow-left" /> Retour
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="mb-btn mb-btn-primary"
                style={{ borderRadius: 14, opacity: loading ? 0.7 : 1 }}
              >
                {loading ? (
                  <><span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite', display: 'inline-block' }} /> Publication…</>
                ) : (
                  <><i className="bi bi-check-circle-fill" /> {editId ? 'Modifier' : 'Publier'}</>
                )}
              </button>
            </div>
          </>
        )}

      </main>

      <MobileBottomNav />
    </>
  );
}

