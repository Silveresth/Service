import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import useSmartMatch from '../hooks/useSmartMatch';

const triggerHaptic = async (style) => {
  try { await Haptics.impact({ style }); } catch (_) {}
};
const triggerNotification = async (type) => {
  try { await Haptics.notification({ type }); } catch (_) {}
};

const STEPS = ['Catégorie', 'Zone', 'Options'];

const SmartMatchButton = ({ onMatches, setMatches, setShowModal, categories = [] }) => {
  const { runMatch } = useSmartMatch();
  const [step, setStep] = useState('idle'); // idle | wizard | loading | done | error
  const [wizardStep, setWizardStep] = useState(0); // 0=cat, 1=distance, 2=options
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState('');
  const [selectedCat, setSelectedCat] = useState('');
  const [distanceMax, setDistanceMax] = useState(20);
  const [mieuxNote, setMieuxNote] = useState(false);
  const [disponibleMaintenant, setDisponibleMaintenant] = useState(false);
  const [matchCount, setMatchCount] = useState(0);

  const getCurrentLocation = async () => {
    try {
      const permStatus = await Geolocation.checkPermissions();
      if (permStatus.location !== 'granted' && permStatus.coarseLocation !== 'granted') {
        const reqStatus = await Geolocation.requestPermissions();
        if (reqStatus.location !== 'granted' && reqStatus.coarseLocation !== 'granted') {
          throw new Error('geoloc_permission_denied');
        }
      }
      const coordinates = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 3500 });
      return { lat: coordinates.coords.latitude, lon: coordinates.coords.longitude };
    } catch (e) {
      return new Promise((resolve, reject) => {
        if (!navigator.geolocation) { reject('Géolocalisation non supportée.'); return; }
        navigator.geolocation.getCurrentPosition(
          pos => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
          err => reject(err),
          { enableHighAccuracy: false, timeout: 3500 }
        );
      });
    }
  };

  const handleSearch = async () => {
    setStep('loading');
    setError('');
    setLoadingStep(1);
    await triggerHaptic(ImpactStyle.Medium);

    try {
      const pos = await getCurrentLocation();
      setLoadingStep(2);

      const params = {
        lat: pos.lat,
        lon: pos.lon,
        categories: selectedCat ? [selectedCat] : [],
        distance_max: distanceMax,
        mieux_note: mieuxNote,
        debug: true,
      };

      const { matches, raw } = await runMatch(params);
      setLoadingStep(3);

      const matchesFinal = matches || [];
      setMatchCount(matchesFinal.length);
      setMatches(matchesFinal);
      onMatches?.(matchesFinal);

      if (matchesFinal.length > 0) {
        setStep('done');
        await triggerNotification(NotificationType.Success);
        setTimeout(() => { setShowModal?.(true); reset(); }, 1200);
      } else {
        setError(raw?.message || "Aucun prestataire trouvé. Essayez d'élargir la zone.");
        setStep('error');
        await triggerNotification(NotificationType.Warning);
      }
    } catch (err) {
      const errMsg = (typeof err === 'string' ? err : err?.message || '').toLowerCase();
      const isGeo = errMsg.includes('geoloc') || errMsg.includes('permission') || errMsg.includes('location') || errMsg.includes('denied');
      setError(isGeo
        ? 'Localisation refusée. Activez le GPS dans les paramètres de votre appareil.'
        : 'Erreur réseau. Vérifiez votre connexion internet.');
      setStep('error');
      await triggerNotification(NotificationType.Error);
    }
  };

  const reset = () => {
    setStep('idle');
    setError('');
    setLoadingStep(0);
    setWizardStep(0);
  };

  const openWizard = async () => {
    await triggerHaptic(ImpactStyle.Light);
    setStep('wizard');
    setWizardStep(0);
  };

  const nextStep = async () => {
    await triggerHaptic(ImpactStyle.Light);
    if (wizardStep < 2) setWizardStep(s => s + 1);
    else handleSearch();
  };

  const prevStep = async () => {
    await triggerHaptic(ImpactStyle.Light);
    if (wizardStep > 0) setWizardStep(s => s - 1);
    else reset();
  };

  const selectedCategory = categories.find(c => String(c.id) === String(selectedCat));

  const css = `
    @keyframes sm-fade { from{opacity:0} to{opacity:1} }
    @keyframes sm-pop  { from{transform:scale(0.9) translateY(20px);opacity:0} to{transform:scale(1) translateY(0);opacity:1} }
    @keyframes sm-step-in { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:translateX(0)} }
    @keyframes sm-step-out{ from{opacity:1;transform:translateX(0)} to{opacity:0;transform:translateX(-20px)} }
    @keyframes sm-spin { to{transform:rotate(360deg)} }
    @keyframes sm-slide-bar { from{width:0} to{width:var(--w)} }
    @keyframes sm-success-ring { 0%{transform:scale(0.8);opacity:0} 60%{transform:scale(1.15)} 100%{transform:scale(1);opacity:1} }
    @keyframes sm-particle { 0%{transform:translate(0,0) scale(1);opacity:1} 100%{transform:translate(var(--tx),var(--ty)) scale(0);opacity:0} }
    @keyframes sm-pulse-glow { 0%,100%{box-shadow:0 0 0 0 rgba(2,132,199,0.4)} 50%{box-shadow:0 0 0 12px rgba(2,132,199,0)} }

    .sm-backdrop {
      position:fixed; inset:0; z-index:99999;
      background:rgba(0,0,0,0.55);
      -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px);
      display:flex; align-items:center; justify-content:center;
      animation:sm-fade .2s ease;
      padding:16px;
    }
    .sm-sheet {
      background:white;
      border-radius:24px;
      width:100%;
      max-width:380px;
      box-shadow:0 12px 60px rgba(0,0,0,0.35);
      overflow:hidden;
      animation:sm-pop .35s cubic-bezier(0.22,1,0.36,1) both;
    }
    .sm-handle {
      display:none;
    }
    .sm-header {
      background:linear-gradient(135deg, var(--text-dark), var(--primary-color));
      padding:14px 18px 16px;
      position:relative; overflow:hidden;
    }
    .sm-header-orb {
      position:absolute; top:-50px; right:-30px;
      width:180px; height:180px; border-radius:50%;
      background:radial-gradient(circle, rgba(56,189,248,0.18) 0%, transparent 70%);
      pointer-events:none;
    }
    .sm-header-top {
      display:flex; align-items:center; justify-content:space-between;
      position:relative; z-index:1;
    }
    .sm-header-title {
      display:flex; align-items:center; gap:8px;
      color:white; font-weight:800; font-size:1rem;
    }
    .sm-header-title i { font-size:1.1rem; }
    .sm-close-btn {
      width:32px; height:32px; border-radius:10px;
      background:rgba(255,255,255,0.15); border:none;
      color:rgba(255,255,255,0.8); cursor:pointer; display:flex;
      align-items:center; justify-content:center; font-size:0.9rem;
    }
    .sm-close-btn:hover { background:rgba(255,255,255,0.25); }

    /* Step progress bar */
    .sm-progress {
      display:flex; gap:6px; margin-top:14px;
      position:relative; z-index:1;
    }
    .sm-progress-step {
      flex:1; height:3px; border-radius:3px;
      background:rgba(255,255,255,0.2);
      transition:background 0.3s;
    }
    .sm-progress-step.done { background:white; }
    .sm-progress-step.active { background:rgba(255,255,255,0.7); }

    .sm-progress-labels {
      display:flex; margin-top:6px; position:relative; z-index:1;
    }
    .sm-progress-label {
      flex:1; font-size:0.62rem; font-weight:700; text-align:center;
      color:rgba(255,255,255,0.5); transition:color 0.3s;
    }
    .sm-progress-label.done,.sm-progress-label.active { color:rgba(255,255,255,0.9); }

    /* Wizard body */
    .sm-body { padding:16px; animation:sm-step-in 0.3s cubic-bezier(0.22,1,0.36,1) both; }
    .sm-field-label {
      font-size:0.72rem; font-weight:800; color:var(--primary-color);
      text-transform:uppercase; letter-spacing:0.07em;
      margin:0 0 10px; display:flex; align-items:center; gap:6px;
    }

    /* Category chips/select */
    .sm-select-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      background: #f8fafc;
      border: 1.5px solid #cbd5e1;
      border-radius: 14px;
      padding: 0 16px;
      transition: all 0.25s ease;
      margin-top: 8px;
    }
    .sm-select-wrapper:focus-within {
      border-color: var(--primary-color);
      box-shadow: 0 0 0 4px rgba(2, 132, 199, 0.15);
      background: white;
    }
    .sm-select-icon {
      color: #64748b;
      font-size: 1.1rem;
      margin-right: 12px;
    }
    .sm-select-arrow {
      color: #64748b;
      font-size: 0.9rem;
      pointer-events: none;
      position: absolute;
      right: 16px;
    }
    .sm-select-field {
      flex: 1;
      padding: 14px 28px 14px 0;
      border: none;
      outline: none;
      font-size: 0.95rem;
      color: #0f172a;
      background: transparent;
      font-family: inherit;
      cursor: pointer;
      -webkit-appearance: none;
      -moz-appearance: none;
      appearance: none;
    }
    .sm-select-field option {
      background: white;
      color: #0f172a;
    }

    /* Distance slider */
    .sm-distance-display {
      display:flex; align-items:baseline; gap:4px; margin-bottom:12px;
    }
    .sm-distance-value {
      font-size:2.5rem; font-weight:900; color: var(--text-dark); line-height:1;
    }
    .sm-distance-unit { font-size:1rem; font-weight:700; color: var(--text-muted); }
    .sm-slider {
      width:100%; -webkit-appearance:none; appearance:none;
      height:6px; border-radius:6px; cursor:pointer;
      background:linear-gradient(to right, var(--primary-color) var(--pct), var(--border-light) var(--pct));
      outline:none;
    }
    .sm-slider::-webkit-slider-thumb {
      -webkit-appearance:none; width:22px; height:22px; border-radius:50%;
      background:white; border:2.5px solid var(--primary-color);
      box-shadow:0 2px 8px rgba(2,132,199,0.35);
      cursor:pointer; transition:transform 0.2s;
    }
    .sm-slider::-webkit-slider-thumb:active { transform:scale(1.3); }
    .sm-slider::-moz-range-thumb {
      width:22px; height:22px; border-radius:50%;
      background:white; border:2.5px solid var(--primary-color);
      box-shadow:0 2px 8px rgba(2,132,199,0.35); cursor:pointer;
    }
    .sm-slider-marks {
      display:flex; justify-content:space-between;
      font-size:0.65rem; color:#94a3b8; font-weight:700; margin-top:4px;
    }

    /* Toggle switches */
    .sm-toggle-row {
      display:flex; align-items:center; justify-content:space-between;
      padding:10px 12px; border-radius:12px; margin-bottom:8px;
      border:1.5px solid var(--border-light); cursor:pointer; transition:all 0.2s;
    }
    .sm-toggle-row.on { border-color:var(--primary-color); background:#f0f9ff; }
    .sm-toggle-row:hover { border-color:var(--border-color); }
    .sm-toggle-info { display:flex; align-items:center; gap:8px; }
    .sm-toggle-icon {
      width:32px; height:32px; border-radius:8px;
      display:flex; align-items:center; justify-content:center;
      font-size:1rem; background:var(--bg-primary); flex-shrink:0;
      transition:background 0.2s;
    }
    .sm-toggle-row.on .sm-toggle-icon { background:var(--primary-light); }
    .sm-toggle-text { font-size:0.84rem; font-weight:600; color: var(--text-dark); }
    .sm-toggle-desc { font-size:0.7rem; color:#94a3b8; font-weight:500; }
    .sm-switch {
      width:44px; height:25px; border-radius:20px; border:none;
      background:var(--border-light); position:relative; cursor:pointer;
      transition:background 0.2s; flex-shrink:0; outline:none;
    }
    .sm-switch.on { background:var(--primary-color); }
    .sm-switch::after {
      content:''; position:absolute; top:3px; left:3px;
      width:19px; height:19px; border-radius:50%; background:white;
      box-shadow:0 1px 4px rgba(0,0,0,0.15);
      transition:transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sm-switch.on::after { transform:translateX(19px); }

    /* Summary card */
    .sm-summary {
      background:#f0f9ff; border:1px solid var(--border-color); border-radius:12px;
      padding:12px 14px; margin-top:14px; margin-bottom:4px;
      font-size:0.78rem; color:var(--primary-dark); display:flex; flex-wrap:wrap; gap:6px;
    }
    .sm-tag {
      background:var(--primary-light); border-radius:20px; padding:3px 10px;
      font-weight:700; font-size:0.72rem; color:var(--primary-color);
      display:flex; align-items:center; gap:4px;
    }

    /* Actions */
    .sm-actions {
      display:flex; gap:10px; padding:0 16px 16px; margin-top:4px;
    }
    .sm-btn-back {
      flex: 0 0 auto; padding:13px 18px; border-radius:14px;
      border:1.5px solid var(--border-light); background:var(--bg-tertiary);
      color: var(--text-muted); font-weight:700; font-size:0.85rem;
      cursor:pointer; font-family:inherit; display:flex; align-items:center; gap:6px;
      transition:all 0.2s; white-space:nowrap;
    }
    .sm-btn-back:hover { border-color:#94a3b8; color: var(--text-dark); }
    .sm-btn-next {
      flex:1; padding:13px; border-radius:14px; border:none;
      background:linear-gradient(135deg, var(--text-dark), var(--primary-color));
      color:white; font-weight:800; font-size:0.9rem;
      cursor:pointer; font-family:inherit;
      display:flex; align-items:center; justify-content:center; gap:8px;
      box-shadow:0 6px 20px rgba(2,132,199,0.35);
      transition:all 0.2s; animation:sm-pulse-glow 2.5s infinite;
    }
    .sm-btn-next:hover { transform:translateY(-1px); box-shadow:0 10px 28px rgba(2,132,199,0.45); animation:none; }
    .sm-btn-next:active { transform:translateY(0); }

    /* Loading state */
    .sm-loading { padding:20px 16px; text-align:center; }
    .sm-loading-ring {
      width:64px; height:64px; border-radius:50%;
      border:4px solid var(--primary-light); border-top-color:var(--primary-color);
      margin:0 auto 16px; animation:sm-spin 0.8s linear infinite;
    }
    .sm-loading-title { font-weight:800; color: var(--text-dark); font-size:1rem; margin-bottom:4px; }
    .sm-loading-sub { font-size:0.78rem; color:#94a3b8; font-weight:600; }
    .sm-loading-steps {
      display:flex; justify-content:center; gap:24px; margin-top:20px;
    }
    .sm-loading-step { display:flex; flex-direction:column; align-items:center; gap:4px; }
    .sm-loading-dot {
      width:10px; height:10px; border-radius:50%;
      background:var(--border-light); transition:all 0.4s;
    }
    .sm-loading-dot.done { background:var(--primary-color); box-shadow:0 0 8px rgba(2,132,199,0.4); transform:scale(1.2); }
    .sm-loading-step-label { font-size:0.65rem; color:#94a3b8; font-weight:700; }
    .sm-loading-step-label.done { color:var(--primary-color); }
    .sm-progress-bar-wrap { height:4px; background:var(--primary-light); margin:0; }
    .sm-progress-bar-fill {
      height:100%; background:linear-gradient(90deg, var(--text-dark), var(--primary-color));
      border-radius:0 3px 3px 0;
      transition:width 0.6s ease;
    }

    /* Done state */
    .sm-done { padding:24px 16px; display:flex; flex-direction:column; align-items:center; gap:10px; }
    .sm-done-ring {
      width:72px; height:72px; border-radius:50%;
      background:linear-gradient(135deg, #22c55e, #16a34a);
      display:flex; align-items:center; justify-content:center;
      font-size:2rem; color:white;
      box-shadow:0 8px 24px rgba(34,197,94,0.4);
      animation:sm-success-ring 0.5s cubic-bezier(0.34,1.56,0.64,1) both;
    }
    .sm-done-count {
      font-size:1.6rem; font-weight:900; color: var(--text-dark);
    }
    .sm-done-label { font-size:0.88rem; color: var(--text-muted); font-weight:600; text-align:center; }

    /* Error state */
    .sm-error { padding:16px; display:flex; flex-direction:column; gap:12px; }
    .sm-error-box {
      background:#fff5f5; border:1px solid #fecaca;
      border-radius:14px; padding:14px;
      display:flex; align-items:flex-start; gap:10px;
    }
    .sm-error-box i { color:#ef4444; font-size:1.2rem; flex-shrink:0; margin-top:1px; }
    .sm-error-text { font-size:0.84rem; color:#b91c1c; line-height:1.5; font-weight:500; }
    .sm-error-actions { display:flex; gap:8px; }
    .sm-btn-retry {
      flex:1; padding:12px; border-radius:12px;
      border:2px solid var(--primary-color); background:var(--primary-light);
      color:var(--primary-color); font-weight:800; font-size:0.84rem; cursor:pointer;
      font-family:inherit; display:flex; align-items:center; justify-content:center; gap:6px;
    }
    .sm-btn-cancel {
      padding:12px 16px; border-radius:12px;
      border:1.5px solid var(--border-light); background:var(--bg-tertiary);
      color: var(--text-muted); font-weight:600; font-size:0.84rem; cursor:pointer;
      font-family:inherit;
    }

    /* Main launcher card */
    .sm-launcher {
      display:flex; align-items:center; gap:12px;
      background:linear-gradient(135deg, var(--text-dark) 0%, var(--primary-color) 100%);
      border-radius:16px; padding:14px 18px;
      cursor:pointer; transition:all .25s;
      box-shadow:0 6px 24px rgba(2,132,199,0.3);
      position:relative; overflow:hidden;
    }
    .sm-launcher::after {
      content:'';
      position:absolute; inset:0;
      background:radial-gradient(circle at top right, rgba(56,189,248,0.2), transparent 60%);
      pointer-events:none;
    }
    .sm-launcher:hover { transform:translateY(-2px); box-shadow:0 10px 30px rgba(2,132,199,0.45); }
    .sm-launcher:active { transform:translateY(0); }
    .sm-launcher-icon {
      width:40px; height:40px; border-radius:12px; flex-shrink:0;
      background:rgba(255,255,255,0.15); -webkit-backdrop-filter:blur(6px); backdrop-filter:blur(6px);
      display:flex; align-items:center; justify-content:center;
      border:1px solid rgba(255,255,255,0.25); font-size:1.2rem; color:#fff; position:relative; z-index:1;
    }
    .sm-launcher-text { flex:1; min-width:0; position:relative; z-index:1; }
    .sm-launcher-title { color:#fff; font-weight:800; font-size:0.9rem; line-height:1.2; margin:0 0 2px; }
    .sm-launcher-sub { color:rgba(255,255,255,0.65); font-size:0.72rem; line-height:1.2; margin:0; }
    .sm-launcher-arrow { color:rgba(255,255,255,0.5); font-size:0.9rem; position:relative; z-index:1; }
  `;

  const renderWizardStep = () => {
    if (wizardStep === 0) return (
      <div className="sm-body">
        <p className="sm-field-label"><i className="bi bi-grid-3x3-gap" /> Quel service cherchez-vous ?</p>
        <div className="sm-select-wrapper">
          <i className="bi bi-search sm-select-icon" />
          <select
            className="sm-select-field"
            value={selectedCat}
            onChange={(e) => setSelectedCat(e.target.value)}
          >
            <option value="">✨ Tous les services</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.nom}
              </option>
            ))}
          </select>
          <i className="bi bi-chevron-down sm-select-arrow" />
        </div>
      </div>
    );

    if (wizardStep === 1) return (
      <div className="sm-body">
        <p className="sm-field-label"><i className="bi bi-geo-alt" /> Rayon de recherche</p>
        <div className="sm-distance-display">
          <span className="sm-distance-value">{distanceMax}</span>
          <span className="sm-distance-unit">km</span>
        </div>
        <input
          type="range"
          className="sm-slider"
          min={1} max={80} step={1}
          value={distanceMax}
          style={{ '--pct': `${((distanceMax - 1) / 79) * 100}%` }}
          onChange={(e) => setDistanceMax(Number(e.target.value))}
        />
        <div className="sm-slider-marks">
          <span>1 km</span>
          <span>20 km</span>
          <span>40 km</span>
          <span>80 km</span>
        </div>


      </div>
    );

    return (
      <div className="sm-body">
        <p className="sm-field-label"><i className="bi bi-sliders" /> Préférences</p>

        {/* Mieux notés */}
        <div className={`sm-toggle-row ${mieuxNote ? 'on' : ''}`} onClick={() => setMieuxNote(!mieuxNote)}>
          <div className="sm-toggle-info">
            <div className="sm-toggle-icon">⭐</div>
            <div>
              <div className="sm-toggle-text">Mieux notés en priorité</div>
              <div className="sm-toggle-desc">Prestataires avec note ≥ 4/5</div>
            </div>
          </div>
          <button
            className={`sm-switch ${mieuxNote ? 'on' : ''}`}
            onClick={(e) => { e.stopPropagation(); setMieuxNote(!mieuxNote); }}
            aria-checked={mieuxNote}
            role="switch"
          />
        </div>

        {/* Disponible maintenant */}
        <div className={`sm-toggle-row ${disponibleMaintenant ? 'on' : ''}`} onClick={() => setDisponibleMaintenant(!disponibleMaintenant)}>
          <div className="sm-toggle-info">
            <div className="sm-toggle-icon">🕐</div>
            <div>
              <div className="sm-toggle-text">Disponible maintenant</div>
              <div className="sm-toggle-desc">Réponse rapide garantie</div>
            </div>
          </div>
          <button
            className={`sm-switch ${disponibleMaintenant ? 'on' : ''}`}
            onClick={(e) => { e.stopPropagation(); setDisponibleMaintenant(!disponibleMaintenant); }}
            aria-checked={disponibleMaintenant}
            role="switch"
          />
        </div>

        {/* Summary */}
        <div className="sm-summary">
          <div className="sm-tag">
            🔍 {selectedCategory?.nom || 'Tous services'}
          </div>
          <div className="sm-tag">
            📍 {distanceMax} km
          </div>

          {mieuxNote && <div className="sm-tag">⭐ Top notés</div>}
          {disponibleMaintenant && <div className="sm-tag">🟢 Dispo maintenant</div>}
        </div>
      </div>
    );
  };

  const renderContent = () => {
    if (step === 'loading') return (
      <div>
        <div className="sm-progress-bar-wrap">
          <div className="sm-progress-bar-fill" style={{ width: `${(loadingStep / 3) * 100}%` }} />
        </div>
        <div className="sm-loading">
          <div className="sm-loading-ring" />
          <p className="sm-loading-title">
            {['Localisation en cours…', 'Analyse des prestataires…', 'Calcul du meilleur match…'][loadingStep - 1] || 'Analyse…'}
          </p>
          <p className="sm-loading-sub">Étape {loadingStep} sur 3 • IA en action</p>
          <div className="sm-loading-steps">
            {['Position', 'Analyse', 'Match'].map((label, i) => (
              <div key={i} className="sm-loading-step">
                <div className={`sm-loading-dot ${i < loadingStep ? 'done' : ''}`} />
                <span className={`sm-loading-step-label ${i < loadingStep ? 'done' : ''}`}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );

    if (step === 'done') return (
      <div className="sm-done">
        <div className="sm-done-ring">✓</div>
        <div className="sm-done-count">{matchCount} prestataire{matchCount > 1 ? 's' : ''}</div>
        <p className="sm-done-label">trouvé{matchCount > 1 ? 's' : ''} près de vous !<br />Ouverture des résultats…</p>
      </div>
    );

    if (step === 'error') return (
      <div className="sm-error">
        <div className="sm-error-box">
          <i className="bi bi-exclamation-triangle-fill" />
          <p className="sm-error-text">{error}</p>
        </div>
        <div className="sm-error-actions">
          <button className="sm-btn-retry" onClick={() => setStep('wizard')}>
            <i className="bi bi-arrow-counterclockwise" /> Réessayer
          </button>
          <button className="sm-btn-cancel" onClick={reset}>Annuler</button>
        </div>
      </div>
    );

    // Wizard
    return (
      <>
        <div className="sm-header">
          <div className="sm-header-orb" />
          <div className="sm-header-top">
            <div className="sm-header-title">
              <i className="bi bi-stars" />
              Smart Matching IA
            </div>
            <button className="sm-close-btn" onClick={reset}><i className="bi bi-x-lg" /></button>
          </div>
          <div className="sm-progress" style={{ marginTop: 14 }}>
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`sm-progress-step ${i < wizardStep ? 'done' : i === wizardStep ? 'active' : ''}`}
              />
            ))}
          </div>
          <div className="sm-progress-labels">
            {STEPS.map((label, i) => (
              <span
                key={i}
                className={`sm-progress-label ${i <= wizardStep ? 'done' : ''}`}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        {renderWizardStep()}

        <div className="sm-actions">
          <button className="sm-btn-back" onClick={prevStep}>
            <i className="bi bi-chevron-left" />
            {wizardStep === 0 ? 'Annuler' : 'Retour'}
          </button>
          <button className="sm-btn-next" onClick={nextStep}>
            {wizardStep < 2 ? (
              <>Suivant <i className="bi bi-chevron-right" /></>
            ) : (
              <><i className="bi bi-stars" /> Lancer le matching</>
            )}
          </button>
        </div>
      </>
    );
  };

  return (
    <div>
      <style>{css}</style>

      {/* Launcher card */}
      <div className="sm-launcher" onClick={openWizard}>
        <div className="sm-launcher-icon">
          <i className="bi bi-stars" />
        </div>
        <div className="sm-launcher-text">
          <p className="sm-launcher-title">Smart Matching IA</p>
          <p className="sm-launcher-sub">Trouvez votre prestataire idéal</p>
        </div>
        <i className="bi bi-chevron-right sm-launcher-arrow" />
      </div>

      {/* Wizard / Loading / Result portal */}
      {step !== 'idle' && createPortal(
        <div className="sm-backdrop" onClick={['loading', 'done'].includes(step) ? undefined : reset}>
          <div
            className="sm-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm-handle" />
            {renderContent()}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default SmartMatchButton;
