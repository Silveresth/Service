import { useEffect, useState, useCallback, useMemo } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import api from '../../api/axios';
import GoogleMapAtelierPicker from '../../components/GoogleMapAtelierPicker';
import LeafletGPSInterne from '../../components/LeafletGPSInterne';
import '../../styles/ateliers.css';

export function CarteAteliers() {
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [ateliers, setAteliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFiltre, setCatFiltre] = useState('all');
  const [filtreVille, setFiltreVille] = useState('all');
  const [filtreActif, setFiltreActif] = useState(true);
  const [sortBy, setSortBy] = useState('nom');
  const [gpsAtelier, setGpsAtelier] = useState(null);
  const [selectedAtelier, setSelectedAtelier] = useState(null);
  const [center, setCenter] = useState({ lat: 6.125580, lng: 1.232456 });
  const [googleZoom, setGoogleZoom] = useState(7);


  useEffect(() => {
    Promise.all([
      api.get('/ateliers/'),
      api.get('/categories/'),
    ]).then(([aRes, cRes]) => {
      const allAteliers = aRes.data || [];
      const verifiedAteliers = allAteliers.filter(a =>
        a.prestataire?.statut_verification === 'verifie' ||
        ['pro', 'prestige'].includes(a.prestataire?.type_abonnement)
      );
      setAteliers(verifiedAteliers);
      setCategories(cRes.data);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const villes = useMemo(() =>
    ['all', ...new Set(ateliers.map(a => {
      const parts = a.adresse?.split(',');
      return parts?.[parts.length - 1]?.trim() || '';
    }).filter(Boolean))],
    [ateliers]
  );

  const ateliersFiltres = useMemo(() => {
    // Normalization helper
    const normalizeText = (text) => {
      if (!text) return "";
      return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "") // Remove accents
        .toLowerCase()
        .replace(/-/g, " ")
        .replace(/'/g, " ");
    };

    const qNorm = normalizeText(search);
    const qWords = qNorm.split(" ").filter(w => w.length >= 3);

    const wordRootMatch = (a, b) => {
      if (!a || !b) return false;
      if (a === b) return true;
      const shortest = Math.min(a.length, b.length);
      if (shortest < 4) return false;
      let common = 0;
      for (let i = 0; i < shortest; i++) {
        if (a[i] !== b[i]) break;
        common++;
      }
      return common >= 5 || (common >= 4 && common >= shortest - 1);
    };

    const textMatches = (refNorm, queryNorm, queryWords) => {
      if (!refNorm) return false;
      if (refNorm.includes(queryNorm) || queryNorm.includes(refNorm)) return true;
      const refWords = refNorm.split(" ");
      for (const refWord of refWords) {
        if (refWord.length < 4) continue;
        if (queryWords.some(qw => wordRootMatch(refWord, qw))) return true;
      }
      return false;
    };

    const categorySynonyms = {
      "plomberie": ["plombier", "plombiers", "plomberie", "fuite", "tuyau", "tuyauterie", "robinet", "wc", "douche"],
      "electricite": ["electricien", "electriciens", "electricite", "courant", "panne", "cable", "prise", "ampoule", "compteur"],
      "menage": ["menage", "nettoyage", "propre", "balayer", "lessive", "lavage", "nettoyer", "proprete"],
      "menuiserie": ["menuisier", "menuisiers", "menuiserie", "bois", "porte", "table", "chaise", "meuble", "lit"],
      "informatique": ["informaticien", "informaticiens", "informatique", "ordinateur", "pc", "reparation", "logiciel", "depannage", "reseau"],
      "mecanique": ["mecanicien", "mecaniciens", "mecanique", "voiture", "moto", "panne", "moteur", "garage", "frein"],
      "coiffure": ["coiffeur", "coiffeuse", "coiffeuses", "coiffeurs", "coiffure", "tresses", "cheveux", "tresse", "maquillage", "ongles", "esthetique"],
      "peinture": ["peintre", "peintres", "peinture", "peintures", "peindre", "badigeon", "badigeonner", "mur", "murs", "facade", "facades", "decoration", "laque", "enduit"],
      "maconnerie": ["macon", "macons", "maconnerie", "beton", "ciment", "construction", "chantier", "carrelage"],
      "climatisation": ["climatiseur", "climatiseurs", "climatisation", "clim", "froid", "frigoriste", "refrigerateur", "congelateur"],
    };

    // Check which categories are matched by synonyms
    const matchedSynonymCategories = [];
    for (const [catName, synonyms] of Object.entries(categorySynonyms)) {
      if (synonyms.some(syn => qWords.some(qw => wordRootMatch(syn, qw)) || qNorm.includes(syn))) {
        matchedSynonymCategories.push(catName);
      }
    }

    return ateliers.filter(a => {
      const matchSearch = !search || (() => {
        const nomNorm = normalizeText(a.nom);
        const descNorm = normalizeText(a.description);
        const addrNorm = normalizeText(a.adresse);
        const userNorm = normalizeText(a.prestataire?.user?.username);
        const specNorm = normalizeText(a.prestataire?.specialite);

        // Direct / root match on fields
        if (textMatches(nomNorm, qNorm, qWords) ||
            textMatches(descNorm, qNorm, qWords) ||
            textMatches(addrNorm, qNorm, qWords) ||
            textMatches(userNorm, qNorm, qWords) ||
            textMatches(specNorm, qNorm, qWords)) {
          return true;
        }

        // Synonym match on prestataire specialite
        if (specNorm && matchedSynonymCategories.some(cat => textMatches(cat, specNorm, specNorm.split(" ").filter(w => w.length >= 3)))) {
          return true;
        }

        return false;
      })();

      const matchCat = catFiltre === 'all' ||
        String(a.prestataire?.specialite?.toLowerCase()).includes(catFiltre.toLowerCase()) ||
        String(a.description?.toLowerCase()).includes(catFiltre.toLowerCase()) ||
        categories.find(c => String(c.id) === catFiltre)?.nom?.toLowerCase() === a.prestataire?.specialite?.toLowerCase();

      const matchVille = filtreVille === 'all' || a.adresse?.toLowerCase().includes(filtreVille.toLowerCase());
      const matchActif = !filtreActif || a.est_actif;
      return matchSearch && matchCat && matchVille && matchActif;
    }).sort((a, b) => {
      if (sortBy === 'nom') return a.nom.localeCompare(b.nom);
      if (sortBy === 'recents') return new Date(b.date_creation) - new Date(a.date_creation);
      return 0;
    });
  }, [ateliers, search, catFiltre, filtreVille, filtreActif, sortBy, categories]);

  const zoomToAtelier = useCallback((a) => {
    setSelectedAtelier(a);
    if (a.latitude && a.longitude) {
      setCenter({ lat: parseFloat(a.latitude), lng: parseFloat(a.longitude) });
      setGoogleZoom(16);
    }
  }, []);

  const handleUseCurrentPosition = async () => {
    try {
      const coordinates = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 3500 });
      setCenter({ lat: coordinates.coords.latitude, lng: coordinates.coords.longitude });
      setGoogleZoom(13);
      setSelectedAtelier(null);
    } catch {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          pos => { setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGoogleZoom(13); setSelectedAtelier(null); },
          err => alert('Erreur de localisation : ' + err.message),
          { enableHighAccuracy: false, timeout: 3500 }
        );
      }
    }
  };

  const locateMe = handleUseCurrentPosition;

  const resetFilters = () => {
    setSearch(''); setCatFiltre('all'); setFiltreVille('all');
    setFiltreActif(true); setSortBy('nom');
  };

  const hasFilters = search || catFiltre !== 'all' || filtreVille !== 'all' || !filtreActif;

  if (loading) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 360, gap: 16 }}>
      <div className="at-spinner" />
      <p style={{ color: '#94a3b8', fontSize: '0.9rem', fontFamily: "'Plus Jakarta Sans',sans-serif", fontWeight: 600 }}>
        Chargement des ateliers…
      </p>
    </div>
  );

  return (
    <>
      <div className="at-page">

        {/* ── COMPACT HEADER ── */}
        <div className="at-compact-header">
          <div className="at-compact-header-orb" />
          <div className="container at-compact-header-inner">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <h1 className="at-compact-title">
                  Carte des <span className="highlight">Ateliers</span>
                </h1>
                <p className="at-compact-sub">
                  Localisez les ateliers de vos artisans au Togo et obtenez leur itinéraire GPS.
                </p>
              </div>
              <div className="at-compact-kpis">
                <div className="at-compact-kpi">
                  <span className="at-compact-kpi-val">{ateliers.filter(a => a.est_actif).length}</span>
                  <span className="at-compact-kpi-lbl">Ateliers</span>
                </div>
                <div className="at-compact-kpi">
                  <span className="at-compact-kpi-val">{villes.length - 1}</span>
                  <span className="at-compact-kpi-lbl">Villes</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {gpsAtelier && <LeafletGPSInterne atelier={gpsAtelier} onClose={() => setGpsAtelier(null)} />}

        <div className="container">

          {/* ── FILTER CARD ── */}
          <div className="at-filter-card">
            <div className="at-search-row">
              <div className="at-search-and-filter">
                <div className="at-search-wrap">
                  <i className="bi bi-search at-search-icon" />
                  <input
                    type="text"
                    placeholder="Rechercher un atelier, une adresse, un artisan…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="at-search-input"
                  />
                  {search && (
                    <button onClick={() => setSearch('')} className="at-search-clear">
                      <i className="bi bi-x" />
                    </button>
                  )}
                </div>
                <button 
                  className="sv-mobile-filter-btn" 
                  onClick={() => setShowMobileFilters(!showMobileFilters)}
                  title="Filtres"
                >
                  <i className="bi bi-sliders" />
                </button>
              </div>
            </div>

            {/* Secondary filters */}
            <div className={`at-filters-row ${showMobileFilters ? 'show' : ''}`}>
              <select
                value={catFiltre}
                onChange={e => setCatFiltre(e.target.value)}
                className="at-select"
              >
                <option value="all">Toutes les catégories</option>
                {categories.map(c => (
                  <option key={c.id} value={String(c.id)}>{c.nom}</option>
                ))}
              </select>

              <select
                value={filtreVille}
                onChange={e => setFiltreVille(e.target.value)}
                className="at-select"
              >
                {villes.map(v => (
                  <option key={v} value={v}>{v === 'all' ? 'Toutes les villes' : v}</option>
                ))}
              </select>

              <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="at-select">
                <option value="nom">Nom A–Z</option>
                <option value="recents">Plus récents</option>
              </select>

              <label className="at-toggle-label">
                <div
                  className="at-toggle-track"
                  onClick={() => setFiltreActif(v => !v)}
                  style={{ background: filtreActif ? 'var(--primary-color)' : '#cbd5e1', cursor: 'pointer' }}
                >
                  <div
                    className="at-toggle-thumb"
                    style={{ left: filtreActif ? 22 : 3 }}
                  />
                </div>
                Actifs uniquement
              </label>

              <button onClick={locateMe} className="at-btn-locate">
                <i className="bi bi-crosshair2" /> Ma position
              </button>

              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
                {hasFilters && (
                  <button onClick={resetFilters} className="at-btn-reset">
                    <i className="bi bi-x-circle" /> Reset
                  </button>
                )}
                <span className="at-count-badge">{ateliersFiltres.length}</span>
              </div>
            </div>
          </div>

          {/* ── MAP + LIST ── */}
          <div className="at-layout">

            {/* MAP */}
            <div className="at-map-wrap">
              <GoogleMapAtelierPicker
                ateliers={ateliersFiltres}
                selectedAtelier={selectedAtelier}
                onSelectAtelier={zoomToAtelier}
                zoom={googleZoom}
                searchLatLng={center}
                mapHeight="100%"
              />
            </div>

            {/* LIST */}
            <div className="at-list-wrap">
              {ateliersFiltres.length === 0 ? (
                <div className="at-empty">
                  <div style={{ fontSize: '2rem', marginBottom: 10 }}>📍</div>
                  <p style={{ fontWeight: 700, color: 'var(--text-dark)', fontSize: '0.9rem', margin: '0 0 6px', fontFamily: "'Outfit',sans-serif" }}>
                    Aucun atelier trouvé
                  </p>
                  <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: 0 }}>
                    Essayez de modifier vos filtres.
                  </p>
                </div>
              ) : ateliersFiltres.map((a, idx) => {
                const isSelected = selectedAtelier?.id === a.id;
                return (
                  <div
                    key={a.id}
                    onClick={() => zoomToAtelier(a)}
                    className={`at-item ${isSelected ? 'selected' : ''}`}
                    style={{ animationDelay: `${idx * 0.03}s`, animation: 'at-up 0.4s cubic-bezier(0.22,1,0.36,1) both' }}
                  >
                    <div className="at-item-header">
                      <div className={`at-item-icon ${!a.est_actif ? 'inactive' : ''}`}>
                        <i className="bi bi-shop" />
                      </div>
                      <div className="at-item-info">
                        <div className="at-item-name">{a.nom}</div>
                        <div className="at-item-addr">{a.adresse}</div>
                      </div>
                      <span className={`at-item-status ${a.est_actif ? 'active' : 'inactive'}`}>
                        <i className={`bi bi-circle-fill`} style={{ fontSize: '0.5rem' }} />
                        {a.est_actif ? 'Ouvert' : 'Fermé'}
                      </span>
                    </div>

                    {a.description && (
                      <div className="at-item-desc">{a.description}</div>
                    )}

                    <div className="at-item-actions">
                      {a.telephone && (
                        <a
                          href={`tel:${a.telephone}`}
                          onClick={e => e.stopPropagation()}
                          className="at-btn-call"
                        >
                          <i className="bi bi-telephone-fill" /> Appeler
                        </a>
                      )}
                      <button
                        onClick={e => { e.stopPropagation(); setGpsAtelier(a); }}
                        className="at-btn-gps"
                      >
                        <i className="bi bi-navigation-fill" /> GPS
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
