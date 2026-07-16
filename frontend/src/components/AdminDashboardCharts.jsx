import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const COLORS = ['var(--primary-color)', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function AdminDashboardCharts({ stats }) {
  const monthlyData = useMemo(() => {
    const labels = stats?.monthly_labels || stats?.labels || ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin'];
    const revenue_monthly = stats?.revenue_monthly || stats?.revenues_monthly || [];

    return revenue_monthly.map((v, idx) => ({
      month: labels[idx] || `M${idx + 1}`,
      revenue: Number(v) || 0,
    }));
  }, [stats]);

  const pieData = useMemo(() => {
    const top = stats?.top_services || stats?.services_top || [];
    return top.slice(0, 5).map((s, i) => ({
      name: s?.nom?.substring(0, 18) || `Service ${i + 1}`,
      value: Number(s?.revenue ?? s?.prix ?? 0) || 0,
      fill: COLORS[i % COLORS.length],
    }));
  }, [stats]);

  return (
    <div style={{ marginTop: 24 }}>
      <div
        className="adminChartsGrid"
        style={{
          display: 'grid',
          gridTemplateColumns: '2fr 1fr',
          gap: 16,
          maxWidth: 1200,
          margin: '0 auto',
        }}
      >
        <div
          className="adash-chart-card"
          style={{
            padding: 16,
          }}
        >
          <div style={{ fontWeight: 800, color: 'var(--text-dark)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className="bi bi-graph-up" style={{ color: 'var(--primary-color)' }} />
            Évolution revenus (6 mois)
          </div>
          <div style={{ padding: '8px 0' }}>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={monthlyData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light, var(--bg-primary))" />
                <XAxis dataKey="month" fontSize={12} tick={{ fill: 'var(--text-muted)' }} />
                <YAxis fontSize={12} tick={{ fill: 'var(--text-muted)' }} />
                <Tooltip
                  formatter={(v) => [`${Number(v).toLocaleString()} FCFA`, 'Revenus']}
                  contentStyle={{ 
                    borderRadius: 10, 
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-secondary, #fff)',
                    color: 'var(--text-dark)'
                  }}
                  itemStyle={{ color: 'var(--text-dark)' }}
                  labelStyle={{ color: 'var(--text-dark)' }}
                />
                <Line type="monotone" dataKey="revenue" stroke="var(--primary-color)" strokeWidth={3} dot={{ fill: 'var(--primary-color)', r: 4 }} activeDot={{ r: 7 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div
          className="adash-chart-card"
          style={{
            padding: 16,
          }}
        >
          <div style={{ fontWeight: 800, color: 'var(--text-dark)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className="bi bi-pie-chart-fill" style={{ color: '#f59e0b' }} />
            Top services
          </div>
          <div>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    innerRadius={45}
                    label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(v) => [`${Number(v).toLocaleString()} FCFA`]} 
                    contentStyle={{ 
                      borderRadius: 10,
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-secondary, #fff)',
                      color: 'var(--text-dark)'
                    }} 
                    itemStyle={{ color: 'var(--text-dark)' }}
                    labelStyle={{ color: 'var(--text-dark)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
                <i className="bi bi-pie-chart" style={{ fontSize: '2rem', display: 'block', marginBottom: 8 }} />
                Aucune donnée
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @media(max-width:768px){
          div{ }
        }
        @media(max-width:768px){
          .adminChartsGrid{ grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

