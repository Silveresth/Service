import { Capacitor } from '@capacitor/core';

export default function FomoPopup({ activeFomo, setActiveFomo }) {
  if (!activeFomo || Capacitor.isNativePlatform() || window.innerWidth < 900) return null;

  const getAvatarClass = () => {
    switch (activeFomo.type) {
      case 'evaluation':
        return 'fomo-popup-avatar-evaluation';
      case 'reservation':
        return 'fomo-popup-avatar-reservation';
      case 'trend':
        return 'fomo-popup-avatar-trend';
      default:
        return 'fomo-popup-avatar-default';
    }
  };

  const getIconClass = () => {
    switch (activeFomo.type) {
      case 'evaluation':
        return 'fomo-popup-icon-evaluation';
      case 'reservation':
        return 'fomo-popup-icon-reservation';
      case 'trend':
        return 'fomo-popup-icon-trend';
      default:
        return 'fomo-popup-icon-default';
    }
  };

  return (
    <div className="fomo-popup-custom" onClick={() => setActiveFomo(null)}>
      <div className={`fomo-popup-avatar-wrap ${getAvatarClass()}`}>
        <i className={`bi ${activeFomo.icon} ${getIconClass()}`} style={{ fontSize: '1.1rem' }} />
      </div>
      
      <div className="fomo-popup-content-wrap">
        <div className="fomo-popup-eyebrow">
          Activité en direct Lomé
        </div>
        <p className="fomo-popup-message">
          {activeFomo.msg}
        </p>
      </div>
      
      <button 
        className="fomo-popup-close-btn" 
        onClick={(e) => { 
          e.stopPropagation(); 
          setActiveFomo(null); 
        }}
      >
        ✕
      </button>
    </div>
  );
}
