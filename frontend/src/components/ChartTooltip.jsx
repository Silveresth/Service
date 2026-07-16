// Tooltip personnalisé pour les graphiques Recharts du dashboard prestataire.
export default function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="pd-tt">
      <div className="pd-tt-label">{label}</div>
      <div className="pd-tt-val">{Number(payload[0]?.value || 0).toLocaleString()} FCFA</div>
    </div>
  );
}
