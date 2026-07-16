// Constantes de la page admin des évaluations — extraites de EvaluationsCRUD.jsx.

export const columns = [
  {
    label: 'SERVICE',
    key: 'service_nom',
    render: (item) => item.service_nom || 'Service inconnu'
  },
  {
    label: 'PRESTATAIRE',
    key: 'prestataire_nom',
    render: (item) => (
      <div className="d-flex align-items-center">
        <span className="badge bg-light-primary text-primary me-2">P</span>
        {item.prestataire_nom || 'Non assigné'}
      </div>
    )
  },
  {
    label: 'CLIENT',
    key: 'client_nom',
    render: (item) => (
      <div className="d-flex align-items-center">
        <span className="badge bg-light-success text-success me-2">C</span>
        {item.client_nom || 'Anonyme'}
      </div>
    )
  },
  // ... tes colonnes Note, Commentaire et Date restent identiques
];
