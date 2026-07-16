import '../../styles/services.css';
import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useServicesList from '../../hooks/useServicesList';
import SmartMatchModal from '../../components/SmartMatchModal';
import ServiceCard from '../../components/ServiceCard';
import FomoPopup from '../../components/FomoPopup';
import ServicesSidebar from '../../components/ServicesSidebar';
import SkeletonCard from '../../components/SkeletonCard';
import SmartMatchButton from '../../components/SmartMatchButton';
import { PRIX_TRANCHES, TRIS } from './services.constants';
import { formatFCFA } from '../../utils/formatters';

export default function Services() {
  const { t } = useTranslation();
  const {
    showMobileFilters,
    setShowMobileFilters,
    services,
    categories,
    activeFomo,
    setActiveFomo,
    loading,
    showWakeupBanner,
    matches,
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
    searchWrapRef,
    applySearch,
    handleNLPSearch,
    handleSmartMatches,
    servicesFiltres,
    hasActiveFilters,
    resetFilters,
    query,
  } = useServicesList();

  return (
    <>
      <SmartMatchModal
        showModal={showModal}
        setShowModal={setShowModal}
        matches={matches}
        parsedFilters={parsedFilters}
      />

      <div className="sv-page">
        {/* ── COMPACT HEADER ── */}
        <div className="sv-compact-header">
          <div className="sv-compact-header-orb" />
          <div className="container sv-compact-header-inner">
            <div className="sv-header-flex-container">
              <div>
                <h1 className="sv-compact-title">
                  {t('services_title_1', 'Catalogue des ')}
                  <span className="highlight">{t('services_title_2', 'Services')}</span>
                </h1>
                <p className="sv-compact-sub">
                  {t('services_sub', 'Trouvez et réservez instantanément des professionnels certifiés au Togo.')}
                </p>
              </div>
              <div className="sv-compact-kpis">
                <div className="sv-compact-kpi">
                  <span className="sv-compact-kpi-val">{services.length || '—'}</span>
                  <span className="sv-compact-kpi-lbl">{t('services_lbl', 'Services')}</span>
                </div>
                <div className="sv-compact-kpi">
                  <span className="sv-compact-kpi-val">{categories.length || '—'}</span>
                  <span className="sv-compact-kpi-lbl">{t('categories_lbl', 'Catégories')}</span>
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
                    placeholder={t('search_placeholder', 'Que cherchez-vous ? (plombier, ménage, électricité…)')}
                    value={inputVal}
                    className="sv-search-input"
                    onChange={e => setInputVal(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') applySearch(inputVal); }}
                    onFocus={() => suggestions.length > 0 && setInputVal(inputVal)}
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
                    >
                      {nlpLoading ? (
                        <span className="sv-nlp-spinner" />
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
                          <i className="bi bi-search sv-sugg-icon" />
                          <span className="sv-sugg-text">{s.label}</span>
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
                  setMatches={handleNLPSearch}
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
                Disponible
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
                    className="sv-clear-all-btn"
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
            <div className="sv-wakeup-banner">
              <span className="sv-wakeup-spinner" />
              <span>💡 Connexion en cours : réveil du serveur sécurisé (veuillez patienter quelques secondes lors du premier chargement)...</span>
            </div>
          )}

          {/* Mobile horizontal marquee for PRO & Prestige */}
          {!loading && services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')).length > 0 && (
            <div className="sv-mobile-showcase">
              <div className="sv-mobile-showcase-title">
                <i className="bi bi-patch-check-fill text-sky" />
                <span>Artisans à la Une</span>
              </div>
              <div className="pro-slider-container">
                <div className="pro-slider-track-animated">
                  {[
                    ...services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')),
                    ...services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')),
                    ...services.filter(s => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige'))
                  ].map((svc, idx) => {
                    const isPres = svc.prestataire?.type_abonnement === 'prestige';
                    return (
                      <Link key={`${svc.id}-mob-scroll-${idx}`} to={`/services/${svc.id}`} className="sv-mobile-slider-link">
                        <div className={`sv-mobile-slider-card ${isPres ? 'prestige' : 'pro'}`}>
                          <img src={svc.image_url || "/SM.jpg"} alt={svc.nom} className="sv-mobile-slider-img" />
                          <div className="sv-mobile-slider-info">
                            <div className="sv-mobile-slider-name">{svc.nom}</div>
                            <div className="sv-mobile-slider-author">Par {svc.prestataire_nom || svc.prestataire?.user?.username}</div>
                            <div className="sv-mobile-slider-price">
                              {formatFCFA(svc.tarif)}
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
                        <h3 className="sv-empty-title">
                          Aucun service trouvé
                        </h3>
                        <p className="sv-empty-desc">
                          Essayez de modifier vos filtres ou simplifier vos termes de recherche.
                        </p>
                        <div className="sv-empty-actions">
                          {query && (
                            <button
                              onClick={() => applySearch('')}
                              className="sv-empty-btn-primary"
                            >
                              Voir tout le catalogue
                            </button>
                          )}
                          {hasActiveFilters && (
                            <button
                              onClick={resetFilters}
                              className="sv-empty-btn-secondary"
                            >
                              Réinitialiser les filtres
                            </button>
                          )}
                        </div>
                      </div>
                    )
                    : servicesFiltres.map((svc, idx) => (
                      <ServiceCard
                        key={svc.id}
                        svc={svc}
                        idx={idx}
                        isMatch={matchIds.has(svc.id)}
                      />
                    ))
                }
              </div>
            </div>

            <ServicesSidebar services={services} loading={loading} />
          </div>
        </div>
      </div>

      <FomoPopup activeFomo={activeFomo} setActiveFomo={setActiveFomo} />
    </>
  );
}
