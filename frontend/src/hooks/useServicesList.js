import { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import { Geolocation } from '@capacitor/geolocation';

export default function useServicesList() {
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeFomo, setActiveFomo] = useState(null);
  const [fomoList, setFomoList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showWakeupBanner, setShowWakeupBanner] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const [matches, setMatches] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [matchIds, setMatchIds] = useState(new Set());
  const [parsedFilters, setParsedFilters] = useState(null);
  const [nlpLoading, setNlpLoading] = useState(false);

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [inputVal, setInputVal] = useState(searchParams.get('q') || '');
  const [catFiltre, setCatFiltre] = useState('all');
  const [dispoOnly, setDispoOnly] = useState(false);
  const [prixTranche, setPrixTranche] = useState('all');
  const [triBy, setTriBy] = useState('pertinence');
  const [suggestions, setSuggestions] = useState([]);
  const [showSugg, setShowSugg] = useState(false);
  const debounceRef = useRef(null);
  const searchWrapRef = useRef(null);

  // Fetch FOMO activities
  useEffect(() => {
    api.get('/services/fomo/')
      .then(res => setFomoList(res.data || []))
      .catch(err => console.error("Error fetching FOMO:", err));
  }, []);

  // FOMO interval management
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

  // Apply a text search
  const applySearch = (val) => {
    setQuery(val);
    setInputVal(val);
    setShowSugg(false);
    setSearchParams(val ? { q: val } : {});
  };

  // NLP Search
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
      // Fallback to classic search on failure
      applySearch(queryText);
    } finally {
      setNlpLoading(false);
    }
  };

  // Auto-trigger NLP search from URL query
  useEffect(() => {
    const isNlp = searchParams.get('nlp') === 'true';
    const qVal = searchParams.get('q') || '';
    if (isNlp && qVal.trim()) {
      setSearchParams({ q: qVal }, { replace: true });
      handleNLPSearch(null, qVal);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Fetch services and categories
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

  // Suggestions autocomplete logic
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

  // Close suggestions on outside click
  useEffect(() => {
    const handler = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) setShowSugg(false);
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  const handleSmartMatches = useCallback((newMatches) => {
    if (!newMatches.length) return;
    setMatches(newMatches);
    setMatchIds(new Set(newMatches.map(m => m.service_id)));
    setShowModal(true);
  }, []);

  // Filter + sort services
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
    setCatFiltre('all');
    setDispoOnly(false);
    setPrixTranche('all');
    setTriBy('pertinence');
  };

  return {
    showMobileFilters,
    setShowMobileFilters,
    services,
    categories,
    activeFomo,
    setActiveFomo,
    loading,
    showWakeupBanner,
    matches,
    setMatches,
    showModal,
    setShowModal,
    matchIds,
    parsedFilters,
    nlpLoading,
    inputVal,
    setInputVal,
    catFiltre,
    setCatFiltre,
    dispoOnly,
    setDispoOnly,
    prixTranche,
    setPrixTranche,
    triBy,
    setTriBy,
    suggestions,
    showSugg,
    setShowSugg,
    searchWrapRef,
    applySearch,
    handleNLPSearch,
    handleSmartMatches,
    servicesFiltres,
    hasActiveFilters,
    resetFilters,
    query,
  };
}
