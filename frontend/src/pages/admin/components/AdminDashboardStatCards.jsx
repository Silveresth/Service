import AnimatedNumber from '../../../components/AnimatedNumber';

/**
 * Renders the top stats cards grid for the Admin Dashboard.
 *
 * @param {object} props
 * @param {object} props.stats - Stats object containing total counts
 */
export default function AdminDashboardStatCards({ stats }) {
  const cards = [
    { label: 'Utilisateurs', value: stats.total_comptes, icon: 'people-fill', bg: 'var(--primary-light)', ic: 'var(--primary-color)', trend: '+12%' },
    { label: 'Services actifs', value: stats.total_services, icon: 'briefcase-fill', bg: '#d1fae5', ic: '#10b981', trend: '+8%' },
    { label: 'Réservations', value: stats.total_reservations, icon: 'calendar-check-fill', bg: '#fef3c7', ic: '#d97706', trend: '+24%' },
    { label: 'Prestataires', value: stats.total_prestataires, icon: 'person-badge-fill', bg: '#ede9fe', ic: '#8b5cf6', trend: '+5%' },
    { label: 'Litiges actifs', value: stats.total_litiges_actifs, icon: 'shield-exclamation', bg: '#fee2e2', ic: '#dc2626', trend: 'À arbitrer', urgent: true },
    { label: 'KYC en attente', value: stats.total_kyc_en_attente, icon: 'patch-exclamation-fill', bg: '#fef3c7', ic: '#d97706', trend: 'À valider', urgent: false },
  ];

  return (
    <div className="adash-stats-container">
      {cards.map((s, i) => {
        const hasUrgency = s.urgent && (stats.total_litiges_actifs || 0) > 0;
        return (
          <div
            key={i}
            className={`adash-stat adash-fade ${hasUrgency ? 'adash-stat--urgent' : ''}`}
            style={{ animationDelay: `${i * 0.1}s` }}
          >
            <div className="adash-stat-icon-wrap" style={{ background: s.bg }}>
              <i className={`bi bi-${s.icon}`} style={{ color: s.ic }} />
              {s.urgent && (stats.total_litiges_actifs || 0) > 0 && (
                <span className="adash-stat-badge-urgent">
                  {stats.total_litiges_actifs}
                </span>
              )}
            </div>
            <div className="adash-stat-content">
              <div className={`adash-stat-val ${hasUrgency ? 'adash-stat-val--urgent' : ''}`}>
                <AnimatedNumber value={s.value} />
              </div>
              <div className="adash-stat-lbl">{s.label}</div>
              {s.value > 0 && (
                <div className={`adash-stat-trend ${s.urgent ? 'adash-stat-trend--urgent' : 'adash-stat-trend--warning'}`}>
                  {s.trend}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
