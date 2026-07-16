// Carte "squelette" affichée pendant le chargement des services d'un prestataire.
export default function SkeletonServiceCard() {
  return (
    <div style={{ background: 'white', borderRadius: 20, border: '1px solid var(--border-light)', overflow: 'hidden' }}>
      <div className="pp-skeleton" style={{ height: 160 }} />
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="pp-skeleton" style={{ width: '70%', height: 16 }} />
        <div className="pp-skeleton" style={{ width: '100%', height: 10 }} />
        <div className="pp-skeleton" style={{ width: '85%', height: 10 }} />
        <div className="pp-skeleton" style={{ width: '100%', height: 40, borderRadius: 12, marginTop: 6 }} />
      </div>
    </div>
  );
}
