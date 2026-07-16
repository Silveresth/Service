import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import '../../styles/prestataire-ajouter-service.css';

export default function PrestataireAjouterService() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit') || id;

  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    nom: '', description: '', categorie: '', disponibilite: true,
  });
  const [imageFile, setImageFile]   = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [clearImage, setClearImage] = useState(false);

  const [model3dFile, setModel3dFile] = useState(null);
  const [model3dFileName, setModel3dFileName] = useState('');
  const [model3dPreviewUrl, setModel3dPreviewUrl] = useState('');
  const [clearModel3D, setClearModel3D] = useState(false);

  const [galleryFiles, setGalleryFiles] = useState([]);
  const [existingGallery, setExistingGallery] = useState([]);
  const [deletedGalleryIds, setDeletedGalleryIds] = useState([]);

  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');

  useEffect(() => {
    api.get('/categories/').then(r => setCategories(r.data)).catch(() => setError('Erreur chargement catégories.'));
  }, []);

  useEffect(() => {
    if (!editId) return;
    api.get(`/services/${editId}/`).then(res => {
      const s = res.data;
      setForm({
        nom: s.nom || '',
        description: s.description || '',
        categorie: s.categorie?.id || '',
        disponibilite: s.disponibilite !== false,
      });

      if (s.image_url) {
        setImagePreview(s.image_url);
      } else {
        setImagePreview(null);
      }

      if (s.model_3d_url) {
        setModel3dPreviewUrl(s.model_3d_url);
      } else {
        setModel3dPreviewUrl('');
      }

      if (s.images) {
        setExistingGallery(s.images);
      } else {
        setExistingGallery([]);
      }
    }).catch(() => setError('Erreur lors du chargement du service à modifier.'));
  }, [editId]);

  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  const handleImage = e => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
      setClearImage(false);
    }
  };

  const handleModel3D = e => {
    const file = e.target.files[0];
    if (file) {
      setModel3dFile(file);
      setModel3dFileName(file.name);
      setClearModel3D(false);
    }
  };

  const handleMultipleImages = e => {
    const files = Array.from(e.target.files);
    setGalleryFiles(prev => [...prev, ...files]);
  };

  const removeGalleryFile = idx => {
    setGalleryFiles(prev => prev.filter((_, i) => i !== idx));
  };

  const removeExistingGalleryImage = id => {
    setDeletedGalleryIds(prev => [...prev, id]);
    setExistingGallery(prev => prev.filter(item => item.id !== id));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!form.nom.trim() || !form.categorie) { setError('Nom et catégorie sont obligatoires.'); return; }
    setLoading(true); setError('');

    // If there are deleted images, call API to delete them
    if (editId) {
      for (const imgId of deletedGalleryIds) {
        try {
          await api.post(`/services/${editId}/supprimer_image/`, { image_id: imgId });
        } catch (err) {
          console.error("Error deleting image from gallery:", err);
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

    if (clearModel3D) {
      data.append('model_3d', '');
    } else if (model3dFile) {
      data.append('model_3d', model3dFile);
    }

    // Append new gallery images
    galleryFiles.forEach(file => {
      data.append('uploaded_images', file);
    });

    try {
      if (editId) {
        await api.patch(`/services/${editId}/`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await api.post('/services/', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      navigate('/prestataire-mes-services');
    } catch (err) {
      setError(err.response?.data?.detail || JSON.stringify(err.response?.data) || 'Erreur lors de la publication.');
    } finally { setLoading(false); }
  };

  return (
    <>
      <div className="pas-page">

        {/* Hero */}
        <div className="pas-hero">
          <div className="pas-hero-deco" style={{ width: 280, height: 280, top: -80, right: -70 }}></div>
          <div className="pas-hero-inner">
            <div className="pas-hero-top">
              <div className="pas-hero-icon"><i className="bi bi-plus-circle-fill"></i></div>
              <div>
                <h1 className="pas-hero-title">{editId ? 'Modifier le service' : 'Créer un nouveau service'}</h1>
                <p className="pas-hero-sub"><i className="bi bi-lightning-charge-fill me-1"></i>Mode Prestataire · Remplissez les informations ci-dessous</p>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="pas-content">
          <form onSubmit={handleSubmit}>

            {error && (
              <div className="pas-error">
                <i className="bi bi-exclamation-triangle-fill"></i> {error}
              </div>
            )}

            {/* Section 1 : Infos de base */}
            <div className="pas-card">
              <div className="pas-section-head">
                <div className="pas-section-num">1</div>
                <span className="pas-section-title">Informations du service</span>
              </div>
              <div className="pas-card-body">
                <div className="pas-grid2">
                  <div className="pas-field pas-field-full">
                    <label className="pas-label">Nom du service <span className="pas-required">*</span></label>
                    <div className="pas-input-wrap">
                      <i className="bi bi-briefcase-fill pas-icon"></i>
                      <input type="text" className="pas-input" placeholder="Ex: Réparation climatisation, Coiffure à domicile…"
                        value={form.nom} onChange={set('nom')} required />
                    </div>
                  </div>

                  <div className="pas-field">
                    <label className="pas-label">Catégorie <span className="pas-required">*</span></label>
                    <select className="pas-select" value={form.categorie} onChange={set('categorie')} required>
                      <option value="">Sélectionner une catégorie…</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                    </select>
                  </div>

                  <div className="pas-field pas-field-full">
                    <label className="pas-label">Description détaillée <span className="pas-optional">(recommandé)</span></label>
                    <textarea className="pas-textarea" rows={4}
                      placeholder="Décrivez votre service en détail : ce qui est inclus, votre expérience, conditions spéciales…"
                      value={form.description} onChange={set('description')} />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2 : Médias */}
            <div className="pas-card">
              <div className="pas-section-head">
                <div className="pas-section-num">2</div>
                <span className="pas-section-title">Photos & Médias</span>
                <span className="pas-section-sub">Optionnel</span>
              </div>
              <div className="pas-card-body">
                <div className="pas-upload-grid">
                  {/* Image */}
                  <div>
                    <label className="pas-label pas-text-center">Photo du service</label>
                    <div className="pas-upload-zone" onClick={() => document.getElementById('pas-img').click()}>
                      <input type="file" id="pas-img" hidden accept="image/*" onChange={handleImage} />
                      {imagePreview
                        ? <img src={imagePreview} alt="Aperçu" className="pas-upload-preview" />
                        : <>
                          <i className="bi bi-cloud-arrow-up-fill pas-upload-icon pas-upload-icon-blue"></i>
                          <span className="pas-upload-label">Ajouter une image</span>
                          <span className="pas-upload-hint">JPG, PNG, WEBP</span>
                        </>
                      }
                    </div>
                    {imagePreview && (
                      <button type="button" onClick={() => { setImageFile(null); setImagePreview(null); setClearImage(true); }}
                        className="pas-btn-remove">
                        <i className="bi bi-x-circle"></i> Supprimer
                      </button>
                    )}
                  </div>

                  {/* Modèle 3D */}
                  <div>
                    <label className="pas-label pas-text-center">Modèle 3D (AR Preview)</label>
                    <div className="pas-upload-zone" onClick={() => document.getElementById('pas-model3d').click()}>
                      <input type="file" id="pas-model3d" hidden accept=".gltf,.glb" onChange={handleModel3D} />
                      {model3dFileName || model3dPreviewUrl
                        ? <div className="pas-text-center">
                            <i className="bi bi-box-seam-fill pas-upload-icon pas-upload-icon-purple"></i>
                            <span className="pas-upload-filename">
                              {model3dFileName || "Modèle 3D existant"}
                            </span>
                          </div>
                        : <>
                          <i className="bi bi-box-seam pas-upload-icon pas-upload-icon-light-purple"></i>
                          <span className="pas-upload-label">Ajouter modèle 3D</span>
                          <span className="pas-upload-hint">GLTF, GLB (Optionnel)</span>
                        </>
                      }
                    </div>
                    {(model3dFileName || model3dPreviewUrl) && (
                      <button type="button" onClick={() => { setModel3dFile(null); setModel3dFileName(''); setModel3dPreviewUrl(''); setClearModel3D(true); }}
                        className="pas-btn-remove">
                        <i className="bi bi-x-circle"></i> Supprimer
                      </button>
                    )}
                  </div>
                </div>

                <div className="pas-section-divider">
                  <label className="pas-label">Galerie de photos du service (Optionnel)</label>
                  <p className="pas-field-desc">
                    Ajoutez d'autres photos sous différents angles pour mieux présenter votre réalisation.
                  </p>

                  <div className="pas-gallery-list">
                    {/* Add button */}
                    <div onClick={() => document.getElementById('pas-gallery-input').click()} className="pas-gallery-add">
                      <input type="file" id="pas-gallery-input" hidden multiple accept="image/*" onChange={handleMultipleImages} />
                      <i className="bi bi-plus-lg" />
                      <span>Ajouter</span>
                    </div>

                    {/* Existing uploaded gallery images */}
                    {existingGallery.map(img => (
                      <div key={img.id} className="pas-gallery-item">
                        <img src={img.image_url} alt="" />
                        <button type="button" onClick={() => removeExistingGalleryImage(img.id)} className="pas-gallery-item-remove">
                          <i className="bi bi-x" />
                        </button>
                      </div>
                    ))}

                    {/* New selected files */}
                    {galleryFiles.map((file, idx) => (
                      <div key={idx} className="pas-gallery-item">
                        <img src={URL.createObjectURL(file)} alt="" />
                        <button type="button" onClick={() => removeGalleryFile(idx)} className="pas-gallery-item-remove">
                          <i className="bi bi-x" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pas-info-box">
                  <i className="bi bi-info-circle-fill"></i>
                  <span>Les services avec une photo reçoivent <strong>+60% de clics</strong>. Choisissez une image claire et représentative.</span>
                </div>
              </div>
            </div>

            {/* Section 3 : Visibilité */}
            <div className="pas-card">
              <div className="pas-section-head">
                <div className="pas-section-num">3</div>
                <span className="pas-section-title">Visibilité</span>
              </div>
              <div className="pas-card-body">
                <div className="pas-toggle-wrap">
                  <div>
                    <div className="pas-toggle-label">
                      <i className="bi bi-eye-fill"></i> Visible en ligne
                    </div>
                    <div className="pas-toggle-desc">
                      {form.disponibilite ? 'Votre service est visible et réservable par les clients.' : 'Votre service est masqué pour le moment.'}
                    </div>
                  </div>
                  <label className="pas-switch">
                    <input type="checkbox" checked={form.disponibilite}
                      onChange={e => setForm(p => ({ ...p, disponibilite: e.target.checked }))} />
                    <span className="pas-slider"></span>
                  </label>
                </div>
              </div>
            </div>

            {/* Submit */}
            <div className="pas-submit-wrap">
              <button type="submit" className="pas-btn-submit" disabled={loading}>
                {loading
                  ? <><span className="pas-spinner"></span> Publication en cours…</>
                  : <><i className="bi bi-check-circle-fill"></i> Confirmer et Publier</>
                }
              </button>
              <Link to="/prestataire-mes-services" className="pas-btn-cancel">
                <i className="bi bi-arrow-left"></i> Annuler et revenir
              </Link>
            </div>

          </form>
        </div>
      </div>
    </>
  );
}