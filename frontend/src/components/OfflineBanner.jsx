import { usePWA } from '../hooks/usePWA';

export default function OfflineBanner() {
  const { isOffline } = usePWA();
  if (!isOffline) return null;

  return (
    <>
      <style>{`
        .offline-banner {
          position: fixed;
          bottom: 16px;
          left: 50%;
          transform: translateX(-50%);
          background: #1e293b;
          color: #fff;
          border-radius: 12px;
          padding: 10px 20px;
          z-index: 9999;
          display: flex;
          align-items: center;
          gap: 10px;
          box-shadow: 0 4px 20px rgba(0,0,0,.3);
          font-size: .88rem;
          font-weight: 600;
          max-width: 90vw;
          white-space: nowrap;
          border: 1px solid rgba(255,255,255,0.1);
          transition: all 0.3s ease;
        }
        @media (max-width: 900px) {
          .offline-banner {
            bottom: calc(76px + env(safe-area-inset-bottom, 0px));
          }
        }
      `}</style>
      <div className="offline-banner">
        <span>📶</span>
        Mode hors-ligne — Contenu en cache disponible
      </div>
    </>
  );
}
