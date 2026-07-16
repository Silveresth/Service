// Carte "squelette" affichée pendant le chargement de la liste des services.
export default function SkeletonCard() {
  return (
    <div style={{ background: 'white', borderRadius: 24, overflow: 'hidden', border: '1px solid var(--border-light)' }}>
      <div className="sv-skeleton" style={{ height: 190 }} />
      <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <div className="sv-skeleton" style={{ width: '40%', height: 11 }} />
          <div className="sv-skeleton" style={{ width: '20%', height: 11 }} />
        </div>
        <div className="sv-skeleton" style={{ width: '85%', height: 18 }} />
        <div className="sv-skeleton" style={{ width: '100%', height: 11 }} />
        <div className="sv-skeleton" style={{ width: '70%', height: 11 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 12, borderTop: '1px solid var(--bg-primary)' }}>
          <div className="sv-skeleton" style={{ width: '30%', height: 20 }} />
          <div className="sv-skeleton" style={{ width: '28%', height: 38, borderRadius: 14 }} />
        </div>
      </div>
    </div>
  );
}
