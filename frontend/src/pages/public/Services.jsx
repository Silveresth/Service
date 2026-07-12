import '../../styles/services.css';
import { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import SmartMatchButton from '../../components/SmartMatchButton';
import { Geolocation } from '@capacitor/geolocation';

const PRIX_TRANCHES = [
  { id: 'all',        label: 'Tous les prix' },
  { id: '0-5000',    label: '< 5 000 F' },
  { id: '5000-20000', label: '5k – 20k' },
  { id: '20000-50000',label: '20k – 50k' },
  { id: '50000+',    label: '> 50 000 F' },
];

const TRIS = [
  { id: 'pertinence', label: '✦ Pertinence' },
  { id: 'prix_asc',   label: '↑ Prix croissant' },
  { id: 'prix_desc',  label: '↓ Prix décroissant' },
  { id: 'nom_asc',    label: 'A–Z Nom' },
  { id: 'note_desc',  label: '★ Mieux notés' },
];

const GRADIENTS = [
  'linear-gradient(135deg, #0f172a 0%, #0284c7 100%)',
  'linear-gradient(135deg, #0c2340 0%, #4f46e5 100%)',
  'linear-gradient(135deg, #0f172a 0%, #059669 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #db2777 100%)',
  'linear-gradient(135deg, #1a0a2e 0%, #7c3aed 100%)',
  'linear-gradient(135deg, #0c2340 0%, #d97706 100%)',
];



function SkeletonCard() {
  return (
    <div style={{ background: 'white', borderRadius: 24, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
      <div className="sv-skeleton" style={{ height: 190 }} />
      <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <div className="sv-skeleton" style={{ width: '40%', height: 11 }} />
          <div className="sv-skeleton" style={{ width: '20%', height: 11 }} />
        </div>
        <div className="sv-skeleton" style={{ width: '85%', height: 18 }} />
        <div className="sv-skeleton" style={{ width: '100%', height: 11 }} />
        <div className="sv-skeleton" style={{ width: '70%', height: 11 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 12, borderTop: '1px solid #f1f5f9' }}>
          <div className="sv-skeleton" style={{ width: '30%', height: 20 }} />
          <div className="sv-skeleton" style={{ width: '28%', height: 38, borderRadius: 14 }} />
        </div>
      </div>
    </div>
  );
}

const RANK_CFG = [
  { emoji: '🥇', label: 'Meilleur match', scoreColor: '#0284c7', scoreBg: '#dbeafe', cardBg: '#f8fbff', border: '#bfdbfe' },
  { emoji: '🥈', label: '2ᵉ choix',       scoreColor: '#7c3aed', scoreBg: '#ede9fe', cardBg: '#fafafa',  border: '#e5e7eb' },
  { emoji: '🥉', label: '3ᵉ choix',       scoreColor: '#b45309', scoreBg: '#fef3c7', cardBg: '#fafafa',  border: '#e5e7eb' },
];



export default function Services() {
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [services,    setServices]    = useState([]);
  const [categories,  setCategories]  = useState([]);
  const [activeFomo,  setActiveFomo]  = useState(null);
  const [fomoList,    setFomoList]    = useState([]);

  useEffect(() => {
    api.get('/services/fomo/')
      .then(res => setFomoList(res.data || []))
      .catch(err => console.error("Error fetching FOMO:", err));
  }, []);

  useEffect(() => {
    if (fomoList.length === 0) return;

    let index = 0;
    const showFomo = () => {
      setActiveFomo(fomoList[index]);
      index = (index + 1) % fomoList.length;
      
      const hideTimeout = setTimeout(() => {
        setActiveFomo(null);
      }, 2000);
      
      return hideTimeout;
    };

    let activeTimeout = setTimeout(showFomo, 2000);
    const interval = setInterval(() => {
      activeTimeout = showFomo();
    }, 20000);

    return () => {
      clearTimeout(activeTimeout);
      clearInterval(interval);
    };
  }, [fomoList]);
  const [loading,     setLoading]     = useState(true);
  const [showWakeupBanner, setShowWakeupBanner] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const [matches,    setMatches]    = useState([]);
  const [showModal,  setShowModal]  = useState(false);
  const [matchIds,   setMatchIds]   = useState(new Set());
  const [parsedFilters, setParsedFilters] = useState(null);
  const [nlpLoading, setNlpLoading] = useState(false);

  const [query,      setQuery]      = useState(searchParams.get('q') || '');
  const [inputVal,   setInputVal]   = useState(searchParams.get('q') || '');
  const [catFiltre,  setCatFiltre]  = useState('all');
  const [dispoOnly,  setDispoOnly]  = useState(false);
  const [prixTranche,setPrixTranche]= useState('all');
  const [triBy,      setTriBy]      = useState('pertinence');
  const [suggestions,setSuggestions]= useState([]);
  const [showSugg,   setShowSugg]   = useState(false);
  const debounceRef = useRef(null);
  const searchWrapRef = useRef(null);

  const handleNLPSearch = async (e, customQuery) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const queryText = typeof customQuery === 'string' ? customQuery : inputVal;
    if (!queryText.trim()) return;
    setNlpLoading(true);
    setParsedFilters(null);
    
    let coords = { lat: 6.125, lon: 1.232 };
    try {
      const permStatus = await Geolocation.checkPermissions();
      if (permStatus.location !== 'granted' && permStatus.coarseLocation !== 'granted') {
        await Geolocation.requestPermissions();
      }
      const coordinates = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 3500 });
      coords = { lat: coordinates.coords.latitude, lon: coordinates.coords.longitude };
    } catch (err) {
      console.warn('Geolocation failed, falling back to Lome defaults:', err);
    }

    try {
      const res = await api.post('/smart-match/nlp_match/', {
        query: queryText,
        lat: coords.lat,
        lon: coords.lon
      });
      if (res.data) {
        setMatches(res.data.top_matches || []);
        setParsedFilters(res.data.filters || null);
        setMatchIds(new Set((res.data.top_matches || []).map(m => m.service_id)));
        setShowModal(true);
      }
    } catch (err) {
      console.error('NLP search failed:', err);
      // repli sur la recherche textuelle classique en cas d'erreur
      applySearch(queryText);
    } finally {
      setNlpLoading(false);
    }
  };

  /* ── auto-trigger NLP search from URL query ── */
  useEffect(() => {
    const isNlp = searchParams.get('nlp') === 'true';
    const qVal = searchParams.get('q') || '';
    if (isNlp && qVal.trim()) {
      setSearchParams({ q: qVal }, { replace: true });
      handleNLPSearch(null, qVal);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams]);

  /* ── fetch ── */
  useEffect(() => {
    setLoading(true);
    setShowWakeupBanner(false);
    
    const timer = setTimeout(() => {
      setShowWakeupBanner(true);
    }, 2500);

    Promise.all([
      api.get(`/services/${query ? `?search=${encodeURIComponent(query)}` : ''}`),
      api.get('/categories/'),
    ]).then(([sRes, cRes]) => {
      setServices(sRes.data);
      setCategories(cRes.data);
    }).catch(console.error).finally(() => {
      clearTimeout(timer);
      setLoading(false);
      setShowWakeupBanner(false);
    });

    return () => clearTimeout(timer);
  }, [query]);

  /* ── suggestions autocomplete ── */
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (inputVal.length < 2) { setSuggestions([]); return; }
    debounceRef.current = setTimeout(() => {
      const normalizeText = (text) => {
        if (!text) return "";
        return text
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/-/g, " ")
          .replace(/'/g, " ");
      };

      const qNorm = normalizeText(inputVal);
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

      const matchedSynonymCategories = [];
      for (const [catName, synonyms] of Object.entries(categorySynonyms)) {
        if (synonyms.some(syn => qWords.some(qw => wordRootMatch(syn, qw)) || qNorm.includes(syn))) {
          matchedSynonymCategories.push(catName);
        }
      }

      const sugg = services
        .filter(s => {
          const nomNorm = normalizeText(s.nom);
          const catNorm = normalizeText(s.categorie?.nom);
          const descNorm = normalizeText(s.description);
          const specNorm = normalizeText(s.prestataire?.specialite);

          if (textMatches(nomNorm, qNorm, qWords) || textMatches(catNorm, qNorm, qWords) || textMatches(descNorm, qNorm, qWords) || textMatches(specNorm, qNorm, qWords)) {
            return true;
          }

          if (catNorm && matchedSynonymCategories.some(cat => textMatches(cat, catNorm, catNorm.split(" ").filter(w => w.length >= 3)))) {
            return true;
          }

          return false;
        })
        .slice(0, 6)
        .map(s => ({ label: s.nom, cat: s.categorie?.nom, id: s.id }));
      setSuggestions(sugg);
      setShowSugg(sugg.length > 0);
    }, 200);
  }, [inputVal, services]);

  /* ── close suggestions on outside click ── */
  useEffect(() => {
    const handler = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) setShowSugg(false);
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  const applySearch = (val) => {
    setQuery(val); setInputVal(val); setShowSugg(false);
    setSearchParams(val ? { q: val } : {});
  };

  const handleSmartMatches = useCallback((newMatches) => {
    if (!newMatches.length) return;
    setMatches(newMatches);
    setMatchIds(new Set(newMatches.map(m => m.service_id)));
    setShowModal(true);
  }, []);

  /* ── filter + sort ── */
  const servicesFiltres = services.filter(s => {
    const matchCat = catFiltre === 'all' ||
      String(s.categorie?.id) === catFiltre ||
      s.categorie?.nom === catFiltre;
    const matchDispo = !dispoOnly || s.disponibilite;
    const prix = parseFloat(s.prix) || 0;
    let matchPrix = true;
    if (prixTranche === '0-5000')     matchPrix = prix < 5000;
    else if (prixTranche === '5000-20000')  matchPrix = prix >= 5000 && prix <= 20000;
    else if (prixTranche === '20000-50000') matchPrix = prix > 20000 && prix <= 50000;
    else if (prixTranche === '50000+')     matchPrix = prix > 50000;
    return matchCat && matchDispo && matchPrix;
  }).sort((a, b) => {
    const planA = a.prestataire?.type_abonnement || 'standard';
    const planB = b.prestataire?.type_abonnement || 'standard';
    const rank = { prestige: 3, pro: 2, standard: 1, gratuit: 1 };
    const rankA = rank[planA] || 1;
    const rankB = rank[planB] || 1;
    
    if (rankA !== rankB) {
      return rankB - rankA;
    }

    if (triBy === 'prix_asc')  return parseFloat(a.prix || 0) - parseFloat(b.prix || 0);
    if (triBy === 'prix_desc') return parseFloat(b.prix || 0) - parseFloat(a.prix || 0);
    if (triBy === 'nom_asc')   return a.nom.localeCompare(b.nom);
    if (triBy === 'note_desc') return (parseFloat(b.note_avg) || 0) - (parseFloat(a.note_avg) || 0);
    return 0;
  });

  const hasActiveFilters = catFiltre !== 'all' || dispoOnly || prixTranche !== 'all' || triBy !== 'pertinence';
  const resetFilters = () => {
    setCatFiltre('all'); setDispoOnly(false);
    setPrixTranche('all'); setTriBy('pertinence');
  };

  /* ── Smart Match Modal ── */
  const SmartMatchModal = () => (
    <div className="sv-modal-backdrop" onClick={() => setShowModal(false)}>
      <div className="sv-modal-box" onClick={e => e.stopPropagation()}>

        {/* head */}
        <div className="sv-modal-head">
          <div className="sv-modal-head-icon">
            <i className="bi bi-stars" style={{ color: 'white' }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ margin: 0, color: 'white', fontWeight: 800, fontSize: '1.08rem', lineHeight: 1.2 }}>
              {matches.length} recommandation{matches.length > 1 ? 's' : ''} IA
            </h3>
            <p style={{ margin: '3px 0 0', color: 'rgba(255,255,255,0.62)', fontSize: '0.77rem' }}>
              Classées par pertinence · distance · note
            </p>
          </div>
          <button className="sv-modal-close" onClick={() => setShowModal(false)}>
            <i className="bi bi-x-lg" />
          </button>
        </div>

        {/* body */}
        <div className="sv-modal-body">
          {parsedFilters && (
            <div style={{
              background: '#f8fafc',
              border: '1.5px dashed #bae6fd',
              borderRadius: '16px',
              padding: '12px 14px',
              marginBottom: '16px',
              fontSize: '0.8rem',
              color: '#0369a1'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, marginBottom: 6 }}>
                <i className="bi bi-stars" style={{ color: '#0284c7' }} />
                <span>Interprétation IA de votre recherche :</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {parsedFilters.categories && parsedFilters.categories.length > 0 && (
                  <span className="sv-match-tag" style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', padding: '2px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600 }}>
                    🔍 {parsedFilters.categories.join(', ')}
                  </span>
                )}
                {parsedFilters.distance_max && (
                  <span className="sv-match-tag" style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '2px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600 }}>
                    📍 Rayon: {parsedFilters.distance_max} km
                  </span>
                )}
                {parsedFilters.mieux_note && (
                  <span className="sv-match-tag" style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600 }}>
                    ⭐ Mieux notés
                  </span>
                )}
                {parsedFilters.disponibilite && (
                  <span className="sv-match-tag" style={{ background: '#f5f3ff', color: '#6d28d9', border: '1px solid #ddd6fe', padding: '2px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600 }}>
                    ⚡ Disponible
                  </span>
                )}
              </div>
            </div>
          )}

          {matches.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted, #64748b)', padding: '30px 10px', fontSize: '0.85rem' }}>
              <i className="bi bi-exclamation-circle" style={{ fontSize: '2rem', color: '#94a3b8', display: 'block', marginBottom: 8 }} />
              Aucun prestataire ne correspond à ces critères dans notre base de données.
            </div>
          ) : (
            matches.slice(0, 3).map((match, idx) => {
              const cfg = RANK_CFG[idx] || RANK_CFG[2];
              const score = Math.round((match.similarity || 0) * 100);
              const isTop = idx === 0;
              return (
                <div
                  key={match.service_id}
                  className="sv-match-card"
                  style={{ background: cfg.cardBg, border: `1.5px solid ${cfg.border}` }}
                >
                  <div className="sv-match-body">
                    <div className="sv-match-rank">
                      <span className="sv-match-emoji">{cfg.emoji}</span>
                      <span
                        className="sv-match-score"
                        style={{ color: cfg.scoreColor, background: cfg.scoreBg }}
                      >
                        {score}%
                      </span>
                    </div>
                    <div className="sv-match-info">
                      <div className="sv-match-nom">{match.nom}</div>
                      <div className="sv-match-prest">
                        <i className="bi bi-person" />
                        {match.prestataire}
                        {match.note_moyenne > 0 && (
                          <span style={{ color: '#f59e0b', fontWeight: 700, marginLeft: 4 }}>
                            ★ {match.note_moyenne.toFixed(1)}
                          </span>
                        )}
                      </div>
                      {/* Match badges */}
                      {match.badges && match.badges.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                          {match.badges.filter(b => b.id !== 'disponible').map(b => (
                            <span
                              key={b.id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                background: b.bg,
                                border: `1px solid ${b.border}`,
                                color: b.color,
                                padding: '1px 5px',
                                borderRadius: '4px',
                                fontSize: '0.6rem',
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                letterSpacing: '0.02em'
                              }}
                            >
                              <i className={`bi ${b.icon}`} /> {b.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="sv-match-bar-wrap">
                    <div
                      className="sv-match-bar-fill"
                      style={{
                        width: `${score}%`,
                        background: `linear-gradient(90deg, ${cfg.scoreColor}80, ${cfg.scoreColor})`,
                      }}
                    />
                  </div>

                  <div className="sv-match-footer">
                    {match.distance != null && (
                      <span className="sv-match-tag" style={{ background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0' }}>
                        <i className="bi bi-geo-alt-fill" style={{ fontSize: '0.68rem' }} />
                        {match.distance.toFixed(1)} km
                      </span>
                    )}
                    {match.categorie && (
                      <span className="sv-match-tag" style={{ background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe' }}>
                        {match.categorie}
                      </span>
                    )}
                    <Link
                      to={`/services/${match.service_id}`}
                      onClick={() => setShowModal(false)}
                      className="sv-match-btn"
                      style={{
                        background: isTop ? 'linear-gradient(135deg,#0c2340,#0284c7)' : '#f1f5f9',
                        color: isTop ? 'white' : 'var(--text-muted, #475569)',
                        boxShadow: isTop ? '0 4px 14px rgba(2,132,199,0.3)' : 'none',
                      }}
                    >
                      <i className="bi bi-calendar-plus" />
                      Réserver
                    </Link>
                  </div>
                </div>
              );
            })
          )}

          <p style={{ textAlign: 'center', fontSize: '0.74rem', color: '#94a3b8', margin: '4px 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
            <i className="bi bi-info-circle" />
            Algorithme combinant distance et notations clients
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      
      {showModal && <SmartMatchModal />}

      <div className="sv-page">

        {/* ── COMPACT HEADER ── */}
        <div className="sv-compact-header">
          <div className="sv-compact-header-orb" />
          <div className="container sv-compact-header-inner">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <h1 className="sv-compact-title">
                  Catalogue des <span className="highlight">Services</span>
                </h1>
                <p className="sv-compact-sub">
                  Trouvez et réservez instantanément des professionnels certifiés au Togo.
                </p>
              </div>
              <div className="sv-compact-kpis">
                <div className="sv-compact-kpi">
                  <span className="sv-compact-kpi-val">{services.length || '—'}</span>
                  <span className="sv-compact-kpi-lbl">Services</span>
                </div>
                <div className="sv-compact-kpi">
                  <span className="sv-compact-kpi-val">{categories.length || '—'}</span>
                  <span className="sv-compact-kpi-lbl">Catégories</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="container">

          {/* ── FILTER CARD ── */}
          <div className="sv-filter-card">

            {/* Search + SmartMatch + Filters */}
            <div className="sv-search-row">
              <div className="sv-search-and-filter">
                <div className="sv-search-wrap" ref={searchWrapRef}>
                <i className="bi bi-search sv-search-icon-left" />
                <input
                  type="text"
                  placeholder="Que cherchez-vous ? (plombier, ménage, électricité…)"
                  value={inputVal}
                  className="sv-search-input"
                  onChange={e => { setInputVal(e.target.value); }}
                  onKeyDown={e => { if (e.key === 'Enter') applySearch(inputVal); }}
                  onFocus={() => suggestions.length > 0 && setShowSugg(true)}
                />
                {inputVal && (
                  <button 
                    className="sv-search-clear" 
                    onClick={() => applySearch('')}
                    style={{ right: inputVal.trim().length > 3 ? '52px' : '16px' }}
                  >
                    <i className="bi bi-x" />
                  </button>
                )}
                {inputVal.trim().length > 3 && (
                  <button 
                    className="sv-nlp-search-btn" 
                    onClick={handleNLPSearch}
                    disabled={nlpLoading}
                    title="Recherche intelligente par IA"
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'linear-gradient(135deg, #7c3aed, #0284c7)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      zIndex: 10,
                      boxShadow: '0 2px 8px rgba(124, 58, 237, 0.3)',
                      transition: 'all 0.2s',
                      opacity: nlpLoading ? 0.7 : 1
                    }}
                  >
                    {nlpLoading ? (
                      <span style={{
                        width: 10,
                        height: 10,
                        border: '1.5px solid #fff',
                        borderTop: '1.5px solid transparent',
                        borderRadius: '50%',
                        display: 'inline-block',
                        animation: 'smSpin .8s linear infinite',
                        marginRight: 2
                      }} />
                    ) : (
                      <i className="bi bi-stars" />
                    )}
                    IA
                  </button>
                )}
                {showSugg && suggestions.length > 0 && (
                  <div className="sv-suggestions">
                    {suggestions.map((s, i) => (
                      <div key={i} className="sv-sugg-item" onClick={() => applySearch(s.label)}>
                        <i className="bi bi-search" style={{ color: '#94a3b8', fontSize: '0.85rem', flexShrink: 0 }} />
                        <span style={{ fontWeight: 600, color: 'var(--text-dark, #0c2340)' }}>{s.label}</span>
                        {s.cat && <span className="sv-sugg-cat">{s.cat}</span>}
                      </div>
                    ))}
                  </div>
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

            <div className="sv-smart-match-wrap">
              <SmartMatchButton
                onMatches={handleSmartMatches}
                setMatches={setMatches}
                setShowModal={setShowModal}
                categories={categories}
              />
            </div>
          </div>

          {/* Secondary filters */}
          <div className={`sv-sec-filters ${showMobileFilters ? 'show' : ''}`}>
              <select
                value={catFiltre}
                onChange={e => setCatFiltre(e.target.value)}
                className="sv-select"
              >
                <option value="all">Toutes les catégories</option>
                {categories.map(c => (
                  <option key={c.id} value={String(c.id)}>{c.nom}</option>
                ))}
              </select>
              <select value={triBy} onChange={e => setTriBy(e.target.value)} className="sv-select">
                {TRIS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>

              <select value={prixTranche} onChange={e => setPrixTranche(e.target.value)} className="sv-select">
                {PRIX_TRANCHES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>

              <label className={`sv-toggle-label ${dispoOnly ? 'on' : ''}`}>
                <input
                  type="checkbox"
                  checked={dispoOnly}
                  onChange={e => setDispoOnly(e.target.checked)}
                />
                <span className="sv-toggle-dot">
                  {dispoOnly && <i className="bi bi-check" />}
                </span>
                Disponibles
              </label>

              {hasActiveFilters && (
                <button className="sv-reset-btn" onClick={resetFilters}>
                  <i className="bi bi-x-circle-fill" /> Réinitialiser
                </button>
              )}
            </div>
          </div>

          {/* ── RESULTS BAR ── */}
          {!loading && (
            <div className="sv-results-bar">
              <p className="sv-results-txt">
                {query && (
                  <>Résultats pour <span className="sv-query">"{query}"</span> · </>
                )}
                <strong>{servicesFiltres.length}</strong> service{servicesFiltres.length !== 1 ? 's' : ''} trouvé{servicesFiltres.length !== 1 ? 's' : ''}
                {(query || hasActiveFilters) && (
                  <span
                    style={{ marginLeft: 10, color: '#0284c7', cursor: 'pointer', fontWeight: 700 }}
                    onClick={() => { applySearch(''); resetFilters(); }}
                  >
                    — Tout effacer
                  </span>
                )}
              </p>
              <span className="sv-view-count">{servicesFiltres.length} résultats</span>
            </div>
          )}

          {showWakeupBanner && (
            <div style={{
              background: 'rgba(2, 132, 199, 0.08)',
              border: '1.5px dashed rgba(2, 132, 199, 0.3)',
              borderRadius: '16px',
              padding: '14px 20px',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              color: '#0369a1',
              fontSize: '0.88rem',
              fontWeight: 600,
            }}>
              <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" style={{ width: '1.1rem', height: '1.1rem', color: '#0284c7', border: '2px solid currentColor', borderRightColor: 'transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.75s linear infinite' }}></span>
              <span>💡 Connexion en cours : réveil du serveur sécurisé (veuillez patienter quelques secondes lors du premier chargement)...</span>
            </div>
          )}

          {/* Mobile horizontal marquee for PRO & Prestige */}
          {!loading && services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')).length > 0 && (
            <div className="sv-mobile-showcase">
              <div style={{ color: '#fff', fontSize: '0.78rem', fontWeight: 800, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6, paddingLeft: 4 }}>
                <i className="bi bi-patch-check-fill" style={{ color: '#38bdf8' }} />
                <span>Artisans à la Une</span>
              </div>
              <div className="pro-slider-container" style={{ padding: 0 }}>
                <div className="pro-slider-track-animated">
                  {[
                    ...services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')),
                    ...services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')),
                    ...services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige'))
                  ].map((svc, idx) => {
                    const isPres = svc.prestataire?.type_abonnement === 'prestige';
                    return (
                      <Link key={`${svc.id}-mob-scroll-${idx}`} to={`/services/${svc.id}`} style={{ textDecoration: 'none', flexShrink: 0, width: 220 }}>
                        <div style={{
                          background: 'var(--text-dark, #1e293b)',
                          borderRadius: 12,
                          border: `1px solid ${isPres ? '#fbbf24' : '#22c55e'}`,
                          padding: 8,
                          display: 'flex',
                          gap: 8,
                          alignItems: 'center',
                          textAlign: 'left'
                        }}>
                          <img src={svc.image_url || "/SM.jpg"} alt={svc.nom} style={{ width: 45, height: 45, borderRadius: 8, objectFit: 'cover' }} />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.72rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{svc.nom}</div>
                            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.62rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Par {svc.prestataire_nom || svc.prestataire?.user?.username}</div>
                            <div style={{ color: '#38bdf8', fontWeight: 800, fontSize: '0.7rem', marginTop: 2 }}>
                              {svc.tarif ? `${parseFloat(svc.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                            </div>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── MAIN LAYOUT WITH SHOWCASE SIDEBAR ── */}
          <div className="sv-main-layout">
            <div className="sv-grid-column">
              <div className="sv-grid">
                {loading
                  ? Array(8).fill(0).map((_, i) => <SkeletonCard key={i} />)
                  : servicesFiltres.length === 0
                    ? (
                      <div className="sv-empty">
                        <div className="sv-empty-icon">
                          <i className="bi bi-inbox" />
                        </div>
                        <h3 style={{ fontFamily: "'Outfit',sans-serif", fontWeight: 800, color: 'var(--text-dark, #0c2340)', fontSize: '1.4rem', margin: '0 0 10px' }}>
                          Aucun service trouvé
                        </h3>
                        <p style={{ color: 'var(--text-muted, #64748b)', fontSize: '0.92rem', marginBottom: 24 }}>
                          Essayez de modifier vos filtres ou simplifier vos termes de recherche.
                        </p>
                        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                          {query && (
                            <button
                              onClick={() => applySearch('')}
                              style={{ padding: '11px 24px', background: 'linear-gradient(135deg,#0c2340,#0284c7)', color: 'white', border: 'none', borderRadius: 14, fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem', boxShadow: '0 4px 14px rgba(2,132,199,0.2)', fontFamily: 'inherit' }}
                            >
                              Voir tout le catalogue
                            </button>
                          )}
                          {hasActiveFilters && (
                            <button
                              onClick={resetFilters}
                              style={{ padding: '11px 24px', background: '#f1f5f9', color: 'var(--text-muted, #475569)', border: 'none', borderRadius: 14, fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem', fontFamily: 'inherit' }}
                            >
                              Réinitialiser les filtres
                            </button>
                          )}
                        </div>
                      </div>
                    )
                    : servicesFiltres.map((svc, idx) => {
                      const isMatch = matchIds.has(svc.id);
                      const gradIdx = (svc.id || 0) % GRADIENTS.length;
                      const abonneTier = svc.prestataire?.type_abonnement || 'gratuit';
                      const isPremium = abonneTier === 'pro' || abonneTier === 'prestige';
                      return (
                        <div
                          key={svc.id}
                          className={`sv-card ${abonneTier !== 'gratuit' ? `sv-premium-${abonneTier}` : ''} ${isMatch ? 'sv-matched-highlight' : ''}`}
                          style={{ animationDelay: `${Math.min(idx, 8) * 0.045}s` }}
                        >
                          {isMatch && (
                            <div className="sv-match-banner">
                              <i className="bi bi-stars" /> IA RECOMMANDÉ
                            </div>
                          )}

                          {/* Image */}
                          <div className="sv-card-img">
                            {svc.image_url
                              ? <img src={svc.image_url} alt={svc.nom} />
                              : (
                                <div
                                  className="sv-card-img-placeholder"
                                  style={{ background: GRADIENTS[gradIdx] }}
                                >
                                  <i className={`bi ${svc.categorie?.icone || 'bi-briefcase'}`} />
                                </div>
                              )
                            }

                            {isPremium && (
                              <span className={`sv-tier-badge badge-${abonneTier}`}>
                                {abonneTier === 'prestige' ? (
                                  <><i className="bi bi-gem" /> Prestige</>
                                ) : (
                                  <><i className="bi bi-patch-check-fill" /> Pro</>
                                )}
                              </span>
                            )}
                          </div>

                          {/* Body */}
                          <div className="sv-card-body">
                            {/* Provider information */}
                            <div className="sv-provider-row">
                              <div className="sv-provider-avatar-container">
                                {svc.prestataire?.photo_url ? (
                                  <img src={svc.prestataire.photo_url} alt="" className="sv-provider-avatar" />
                                ) : (
                                  <div className="sv-provider-avatar-text">
                                    {(svc.prestataire_nom || svc.prestataire?.user?.first_name || svc.prestataire?.user?.username || 'P')[0].toUpperCase()}
                                  </div>
                                )}
                                {svc.disponibilite && (
                                  <span className="sv-provider-status-dot" title="Disponible" />
                                )}
                              </div>
                              
                              <span className="sv-provider-name-text">
                                {svc.prestataire_nom || svc.prestataire?.user?.first_name || svc.prestataire?.user?.username || 'Prestataire'}
                              </span>

                              {svc.note_avg && (
                                <span className="sv-card-rating-badge">
                                  <i className="bi bi-star-fill" /> {parseFloat(svc.note_avg).toFixed(1)}
                                </span>
                              )}
                            </div>

                            {/* Category text above title */}
                            <div className="sv-card-category-text">
                              {svc.categorie?.nom || 'Général'}
                            </div>

                            {/* Badges / Reputation */}
                            {svc.prestataire?.badges && svc.prestataire.badges.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, margin: '4px 0 8px' }}>
                                {svc.prestataire.badges.filter(b => b.id !== 'disponible' && b.id !== 'pro' && b.id !== 'prestige').map(b => (
                                  <span
                                    key={b.id}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 3,
                                      background: b.bg,
                                      border: `1px solid ${b.border}`,
                                      color: b.color,
                                      padding: '2px 6px',
                                      borderRadius: '6px',
                                      fontSize: '0.65rem',
                                      fontWeight: 800,
                                      textTransform: 'uppercase',
                                      letterSpacing: '0.02em'
                                    }}
                                  >
                                    <i className={`bi ${b.icon}`} /> {b.label}
                                  </span>
                                ))}
                              </div>
                            )}

                            <h4 className="sv-card-title">{svc.nom}</h4>
                            <p className="sv-card-desc">
                              {svc.description || 'Aucune description disponible pour ce service.'}
                            </p>

                            <div className="sv-card-footer">
                              <div>
                                <div className="sv-price-lbl">Tarif</div>
                                <div className="sv-price-val" style={{ fontSize: '0.95rem' }}>
                                  {svc.tarif ? `${parseFloat(svc.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                                </div>
                              </div>
                              <Link to={`/services/${svc.id}`} className="sv-btn-detail">
                                Réserver <i className="bi bi-arrow-right-short" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      );
                    })
                }
              </div>
            </div>

            {/* Sidebar Infinite Showcase for PRO & Prestige */}
            {!loading && (
              <div className="sv-sidebar-showcase">
                <div className="sv-sidebar-title">
                  <i className="bi bi-patch-check-fill" style={{ color: '#0284c7' }} />
                  <span>Artisans à la Une</span>
                </div>
                <div className="sv-sidebar-scroll-wrapper">
                  <div className="sv-sidebar-track">
                    {services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')).length === 0 ? (
                      <div style={{ color: 'rgba(255,255,255,0.4)', textAlign: 'center', fontSize: '0.8rem', padding: '20px 0' }}>
                        Aucun artisan PRO/Prestige disponible.
                      </div>
                    ) : (
                      [
                        ...services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')), 
                        ...services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige'))
                      ].map((svc, idx) => {
                        const isPres = svc.prestataire?.type_abonnement === 'prestige';
                        return (
                          <Link key={`${svc.id}-scroll-${idx}`} to={`/services/${svc.id}`} style={{ textDecoration: 'none' }}>
                            <div style={{
                              background: 'var(--text-dark, #1e293b)',
                              borderRadius: 16,
                              border: `1.5px solid ${isPres ? '#fbbf24' : '#22c55e'}`,
                              padding: 12,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                              transition: 'all 0.25s',
                              cursor: 'pointer'
                            }} className="pro-sidebar-card">
                              <div style={{ height: 100, borderRadius: 10, overflow: 'hidden', position: 'relative' }}>
                                <img src={svc.image_url || "/SM.jpg"} alt={svc.nom} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                <span style={{
                                  position: 'absolute',
                                  top: 6,
                                  left: 6,
                                  background: isPres ? 'linear-gradient(135deg,#fbbf24,#d97706)' : 'linear-gradient(135deg,#22c55e,#15803d)',
                                  color: '#fff',
                                  padding: '2px 8px',
                                  borderRadius: 4,
                                  fontSize: '0.62rem',
                                  fontWeight: 800,
                                  textTransform: 'uppercase'
                                }}>
                                  {svc.prestataire?.type_abonnement}
                                </span>
                              </div>
                              <div>
                                <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{svc.nom}</div>
                                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.72rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Par {svc.prestataire_nom || svc.prestataire?.user?.username}</div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                                  <span style={{ color: '#38bdf8', fontWeight: 800, fontSize: '0.82rem' }}>
                                    {svc.tarif ? `${parseFloat(svc.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                                  </span>
                                  {svc.note_avg && (
                                    <span style={{ color: '#fbbf24', fontSize: '0.72rem', fontWeight: 700 }}>
                                      ★ {parseFloat(svc.note_avg).toFixed(1)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </Link>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pop-up Live Fomo */}
      {activeFomo && (
        <div className="fomo-popup-custom" onClick={() => setActiveFomo(null)}>
          <style>{`
            @keyframes slideInFomo {
              from { opacity: 0; transform: translateY(-24px) scale(0.95); }
              to { opacity: 1; transform: translateY(0) scale(1); }
            }
            .fomo-popup-custom {
              position: fixed;
              top: 90px;
              right: 24px;
              background: rgba(15, 23, 42, 0.95);
              backdrop-filter: blur(8px);
              border: 1.5px solid rgba(255, 255, 255, 0.1);
              border-radius: 16px;
              padding: 12px 18px;
              color: #fff;
              max-width: 340px;
              width: calc(100% - 48px);
              box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
              z-index: 99999;
              display: flex;
              align-items: center;
              gap: 12px;
              animation: slideInFomo 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
              cursor: pointer;
              transition: all 0.3s ease;
            }
            @media (max-width: 600px) {
              .fomo-popup-custom {
                top: calc(env(safe-area-inset-top, 0px) + 16px);
                right: 16px;
                left: 16px;
                width: calc(100% - 32px);
                max-width: none;
              }
            }
          `}</style>
          
          <div style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            background: activeFomo.type === 'evaluation' ? 'rgba(245, 158, 11, 0.2)' 
                       : activeFomo.type === 'reservation' ? 'rgba(56, 189, 248, 0.2)'
                       : activeFomo.type === 'trend' ? 'rgba(239, 68, 68, 0.2)'
                       : 'rgba(16, 185, 129, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <i className={`bi ${activeFomo.icon}`} style={{
              color: activeFomo.type === 'evaluation' ? '#fbbf24' 
                     : activeFomo.type === 'reservation' ? '#38bdf8'
                     : activeFomo.type === 'trend' ? '#f87171'
                     : '#34d399',
              fontSize: '1.1rem'
            }} />
          </div>
          
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: 2 }}>
              Activité en direct Lomé
            </div>
            <p style={{ margin: 0, fontSize: '0.8rem', color: '#e2e8f0', lineHeight: 1.3, fontWeight: 500 }}>
              {activeFomo.msg}
            </p>
          </div>
          
          <button style={{ background: 'none', border: 'none', color: 'var(--text-muted, #64748b)', fontSize: '0.9rem', cursor: 'pointer', padding: 0, alignSelf: 'flex-start' }} onClick={(e) => { e.stopPropagation(); setActiveFomo(null); }}>✕</button>
        </div>
      )}
    </>
  );
}
