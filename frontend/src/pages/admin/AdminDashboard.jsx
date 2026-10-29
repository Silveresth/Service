import '../../styles/admindashboard.css';
import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';
import '../../styles/admin.css';
import { jsPDF } from 'jspdf';

const COLORS = ['#b4532a','#2e7a4c','#c98a1f','#4f6d8f','#b42318'];

// ── Animated counter ──
function AnimatedNumber({ value, duration = 1200 }) {
  const [display, setDisplay] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    const start = performance.now();
    const end = Number(value) || 0;
    const step = (ts) => {
      const progress = Math.min((ts - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(ease * end));
      if (progress < 1) ref.current = requestAnimationFrame(step);
    };
    ref.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(ref.current);
  }, [value, duration]);
  return <span>{display.toLocaleString()}</span>;
}

const MOIS = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc'];

const QUICK_LINKS = [
  { to:'/admin/all-comptes',       icon:'people-fill',      label:'Comptes',       desc:'Gérer les utilisateurs',    color:'var(--accent)', bg:'var(--accent-soft)' },
  { to:'/admin/all-services',     icon:'briefcase-fill',   label:'Services',      desc:'Tous les services',         color:'var(--success)', bg:'var(--success-soft)' },
  { to:'/admin/all-reservations', icon:'calendar-check',   label:'Réservations',  desc:'Historique complet',        color:'var(--warning)', bg:'var(--warning-soft)' },
  { to:'/admin/all-paiements',    icon:'credit-card-fill', label:'Paiements',     desc:'Toutes les transactions',   color:'var(--accent-2)', bg:'var(--accent-2-soft)' },
  { to:'/admin/all-evaluations',  icon:'star-fill',        label:'Évaluations',   desc:'Avis et notes clients',     color:'var(--accent-2)', bg:'var(--accent-2-soft)' },
  { to:'/admin/all-categories',   icon:'tags-fill',        label:'Catégories',    desc:'Types de services',         color:'var(--accent-2)', bg:'var(--accent-2-soft)' },
  { to:'/admin/all-ateliers',     icon:'geo-alt-fill',     label:'Ateliers',      desc:'Localisations',             color:'#14b8a6', bg:'#ccfbf1' },
  { to:'/admin/all-signalements', icon:'exclamation-octagon-fill', label:'Signalements', desc:'Signalements clients',    color:'var(--danger)', bg:'var(--danger-soft)' },
  { to:'/admin/all-kyc',          icon:'patch-check-fill',  label:'Dossiers KYC',  desc:'Vérification prestataires', color:'var(--accent)', bg:'var(--accent-soft)' },
  { to:'/admin/livreurs',          icon:'bicycle',           label:'Livreurs',      desc:'Vérification des zémidjans', color:'var(--success)', bg:'var(--success-soft)' },
  { to:'/admin/all-litiges',      icon:'shield-exclamation', label:'Litiges',       desc:'Arbitrage & remboursements', color:'var(--danger)', bg:'var(--danger-soft)' },
  { to:'/admin/retraits',         icon:'cash-stack',          label:'Retraits',      desc:'Demandes de retrait',        color:'var(--success)', bg:'var(--success-soft)' },
];


export default function AdminDashboard() {
  const { showMessage } = useNotification();
  const [stats, setStats]  = useState({ services:[], comptes:[], total_comptes:0, total_services:0, total_reservations:0, total_prestataires:0 });
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [mois, setMois]     = useState(new Date().getMonth() + 1);
  const [annee, setAnnee]   = useState(new Date().getFullYear());

  const [retraits, setRetraits] = useState([]);
  const [kycList, setKycList] = useState([]);
  const [litigeList, setLitigeList] = useState([]);

  useEffect(() => { 
    fetchStats();
    fetchRetraits();

    const refreshStatsAndRetraits = () => {
      api.get('/admin/stats/')
        .then(r => { setStats(r.data); })
        .catch(() => {});
      api.get('/retraits/').then(r => setRetraits(r.data || [])).catch(() => {});
      api.get('/admin/all_kyc/').then(r => setKycList(r.data || [])).catch(() => {});
      api.get('/admin/all_litiges/').then(r => setLitigeList(r.data || [])).catch(() => {});
    };

    const handleNotif = (e) => {
      refreshStatsAndRetraits();
    };

    window.addEventListener('app_notification', handleNotif);
    return () => {
      window.removeEventListener('app_notification', handleNotif);
    };
  }, []);

  const fetchStats = () => {
    setLoading(true);
    api.get('/admin/stats/')
      .then(r => { setStats(r.data); setError(null); })
      .catch(() => setError('Impossible de récupérer les statistiques.'))
      .finally(() => setLoading(false));
    api.get('/admin/all_kyc/').then(r => setKycList(r.data || [])).catch(() => {});
    api.get('/admin/all_litiges/').then(r => setLitigeList(r.data || [])).catch(() => {});
  };

  const fetchRetraits = () => {
    api.get('/retraits/').then(r => setRetraits(r.data || [])).catch(() => {});
  };



  const downloadPDF = () => {
    setPdfLoading(true);
    try {
      const MOIS_LABELS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
      const nomMois = MOIS_LABELS[mois - 1];
      const dateGen = new Date().toLocaleDateString('fr-FR', { day:'2-digit', month:'long', year:'numeric' });

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const W = 210; const H = 297;
      const margin = 18;
      const contentW = W - margin * 2;

      // ── Helpers ──────────────────────────────────────────────
      const hex2rgb = hex => {
        const r = parseInt(hex.slice(1,3),16);
        const g = parseInt(hex.slice(3,5),16);
        const b = parseInt(hex.slice(5,7),16);
        return [r,g,b];
      };
      const setFill = (hex) => { const [r,g,b] = hex2rgb(hex); doc.setFillColor(r,g,b); };
      const setStroke = (hex) => { const [r,g,b] = hex2rgb(hex); doc.setDrawColor(r,g,b); };
      const setTextCol = (hex) => { const [r,g,b] = hex2rgb(hex); doc.setTextColor(r,g,b); };

      // ── PAGE 1 ── COVER ───────────────────────────────────────

      // Fond header dégradé (simulé par 2 rectangles)
      setFill('#221c15'); doc.rect(0, 0, W, 68, 'F');
      setFill('#b4532a'); doc.rect(0, 52, W, 16, 'F');

      // Ligne accent
      setFill('#b4532a'); doc.rect(0, 52, W, 2, 'F');

      // Logo / titre principal
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      setTextCol('#ffffff');
      doc.text('SERVICE MARKET TOGO', margin, 28);

      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      setTextCol('#b4532a');
      doc.text('Plateforme de mise en relation prestataires & clients', margin, 36);

      // Badge "RAPPORT MENSUEL"
      setFill('#b4532a');
      doc.roundedRect(margin, 43, 52, 8, 2, 2, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      setTextCol('#221c15');
      doc.text('RAPPORT MENSUEL', margin + 26, 48.2, { align: 'center' });

      // Mois / Année à droite
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      setTextCol('#ffffff');
      doc.text(`${nomMois} ${annee}`, W - margin, 28, { align: 'right' });
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      setTextCol('#b4532a');
      doc.text(`Généré le ${dateGen}`, W - margin, 35, { align: 'right' });

      // ── KPI cards ─────────────────────────────────────────────
      const kpis = [
        { label: 'Utilisateurs',   value: stats.total_comptes, color: '#b4532a', bg: '#f6e5d9' },
        { label: 'Services actifs', value: stats.total_services, color: '#2e7a4c', bg: '#e2efe5' },
        { label: 'Réservations',    value: stats.total_reservations, color: '#c98a1f', bg: '#f9edd3' },
        { label: 'Prestataires',    value: stats.total_prestataires, color: '#4f6d8f', bg: '#e3e9f0' },
      ];
      const cardW = (contentW - 12) / 4;
      const cardY = 76;
      kpis.forEach((k, i) => {
        const x = margin + i * (cardW + 4);
        // Card shadow (simulé)
        setFill('#e4dbcc'); doc.roundedRect(x + 0.5, cardY + 0.5, cardW, 32, 3, 3, 'F');
        // Card bg
        setFill('#ffffff'); doc.roundedRect(x, cardY, cardW, 32, 3, 3, 'F');
        // Left accent bar
        const [r,g,b] = hex2rgb(k.color);
        doc.setFillColor(r,g,b); doc.roundedRect(x, cardY, 2.5, 32, 1, 1, 'F');
        // Icon bg
        setFill(k.bg); doc.roundedRect(x + 5, cardY + 7, 12, 12, 2, 2, 'F');
        // Icon
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); setTextCol(k.color);
        doc.text(k.label[0], x + 11, cardY + 15, { align: 'center' });
        // Value
        doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
        setTextCol('#221c15');
        doc.text(String(k.value ?? 0), x + cardW / 2 + 2, cardY + 14, { align: 'center' });
        // Label
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
        setTextCol('#75695b');
        doc.text(k.label, x + cardW / 2 + 2, cardY + 22, { align: 'center' });
        // Trend
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7);
        setTextCol('#2e7a4c');
        doc.text('+12% ce mois', x + cardW / 2 + 2, cardY + 28, { align: 'center' });
      });

      // ── Section revenus ───────────────────────────────────────
      const secY1 = cardY + 42;
      // Titre de section
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      setTextCol('#b4532a');
      doc.text('ÉVOLUTION DES REVENUS (6 MOIS)', margin, secY1);
      setStroke('#f6e5d9'); doc.setLineWidth(0.3);
      doc.line(margin + 72, secY1 - 1, W - margin, secY1 - 1);

      // Graphique à barres manuel
      const revenueData2 = (stats.revenue_monthly || Array(6).fill(0)).map((v, i) => ({
        month: MOIS[i], revenue: Number(v) || 0
      }));
      const chartY = secY1 + 6;
      const chartH2 = 38;
      const chartW2 = contentW;
      const maxRev = Math.max(...revenueData2.map(d => d.revenue), 1);
      const barW2 = (chartW2 - 20) / (revenueData2.length * 2 - 1);

      // Grille
      setStroke('#f0eadf'); doc.setLineWidth(0.2);
      [0.25, 0.5, 0.75, 1].forEach(ratio => {
        const y = chartY + chartH2 - ratio * chartH2;
        doc.line(margin + 14, y, margin + chartW2, y);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6);
        setTextCol('#a2968a');
        doc.text(`${Math.round(maxRev * ratio / 1000)}k`, margin + 12, y + 1.5, { align: 'right' });
      });

      revenueData2.forEach((d, i) => {
        const bH = (d.revenue / maxRev) * chartH2;
        const bX = margin + 14 + i * (barW2 * 2);
        const bY = chartY + chartH2 - bH;
        // Gradient simulé (2 teintes)
        setFill('#b4532a'); doc.roundedRect(bX, bY, barW2, bH, 1.5, 1.5, 'F');
        setFill('#b4532a'); doc.roundedRect(bX, bY, barW2, Math.min(bH, 4), 1.5, 1.5, 'F');
        // Valeur au-dessus si assez haute
        if (d.revenue > 0) {
          doc.setFont('helvetica', 'bold'); doc.setFontSize(5.5);
          setTextCol('#b4532a');
          doc.text(`${Math.round(d.revenue/1000)}k`, bX + barW2/2, bY - 1, { align: 'center' });
        }
        // Label mois
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6);
        setTextCol('#75695b');
        doc.text(d.month, bX + barW2/2, chartY + chartH2 + 5, { align: 'center' });
      });

      // ── Section top services ──────────────────────────────────
      const secY2 = chartY + chartH2 + 14;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      setTextCol('#b4532a');
      doc.text('TOP SERVICES DE LA PLATEFORME', margin, secY2);
      setStroke('#f6e5d9'); doc.setLineWidth(0.3);
      doc.line(margin + 72, secY2 - 1, W - margin, secY2 - 1);

      const topServices = (stats.top_services || stats.services || []).slice(0, 5);
      const maxVal = Math.max(...topServices.map(s => Number(s.revenue ?? s.prix ?? 0)), 1);
      topServices.forEach((s, i) => {
        const rowY = secY2 + 8 + i * 9;
        const val = Number(s.revenue ?? s.prix ?? 0);
        const pct = val / maxVal;
        const barMaxW = contentW - 60;

        // Rang badge
        const rankColors = ['#b4532a','#2e7a4c','#c98a1f','#4f6d8f','#a8466b'];
        setFill(rankColors[i % rankColors.length]);
        doc.roundedRect(margin, rowY - 3.5, 6, 6, 1, 1, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5);
        setTextCol('#ffffff');
        doc.text(String(i + 1), margin + 3, rowY + 0.5, { align: 'center' });

        // Nom service
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
        setTextCol('#221c15');
        const nomTronc = (s.nom || `Service ${i+1}`).substring(0, 28);
        doc.text(nomTronc, margin + 9, rowY + 0.5);

        // Barre de progression
        setFill('#f0eadf');
        doc.roundedRect(margin + 70, rowY - 2.5, barMaxW, 4.5, 1, 1, 'F');
        setFill(rankColors[i % rankColors.length] + '88');
        // Fallback: inline rgb
        const [r2,g2,b2] = hex2rgb(rankColors[i % rankColors.length]);
        doc.setFillColor(r2, g2, b2, 0.6);
        doc.roundedRect(margin + 70, rowY - 2.5, barMaxW * pct, 4.5, 1, 1, 'F');

        // Valeur
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7);
        setTextCol(rankColors[i % rankColors.length]);
        doc.text(`${val.toLocaleString()} F`, W - margin, rowY + 0.5, { align: 'right' });
      });
      if (topServices.length === 0) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
        setTextCol('#a2968a');
        doc.text('Aucun service enregistré pour cette période.', margin, secY2 + 12);
      }

      // ── Section répartition ───────────────────────────────────
      const secY3 = secY2 + 10 + Math.max(topServices.length, 1) * 9;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      setTextCol('#b4532a');
      doc.text('RÉPARTITION DE LA PLATEFORME', margin, secY3);
      setStroke('#f6e5d9'); doc.setLineWidth(0.3);
      doc.line(margin + 60, secY3 - 1, W - margin, secY3 - 1);

      const repart = [
        { label: 'Clients',       value: Math.max((stats.total_comptes || 0) - (stats.total_prestataires || 0), 0), color: 'var(--accent)' },
        { label: 'Prestataires',  value: stats.total_prestataires || 0,  color: 'var(--success)' },
        { label: 'Services actifs', value: stats.total_services || 0,   color: 'var(--warning)' },
        { label: 'Réservations',  value: stats.total_reservations || 0, color: 'var(--accent-2)' },
      ];
      const total3 = repart.reduce((s, d) => s + d.value, 0) || 1;
      const repartW = (contentW - 8) / repart.length;
      repart.forEach((r, i) => {
        const x = margin + i * (repartW + 2.5);
        const y = secY3 + 5;
        const pct2 = Math.round((r.value / total3) * 100);
        // Card
        setFill('#f7f3ec'); doc.roundedRect(x, y, repartW, 20, 2, 2, 'F');
        const [rr,gg,bb] = hex2rgb(r.color);
        doc.setFillColor(rr,gg,bb); doc.roundedRect(x, y, repartW, 2, 1, 1, 'F');
        // Pct
        doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
        doc.setFillColor(rr,gg,bb); doc.setTextColor(rr,gg,bb);
        doc.text(`${pct2}%`, x + repartW/2, y + 11, { align: 'center' });
        // Label
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
        setTextCol('#75695b');
        doc.text(r.label, x + repartW/2, y + 16.5, { align: 'center' });
        // Valeur brute
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7);
        setTextCol('#221c15');
        doc.text(String(r.value), x + repartW/2, y + 21, { align: 'center' });
      });

      // ── PAGE 2 — Tableaux détaillés ───────────────────────────
      doc.addPage();

      // Header page 2 (compact)
      setFill('#221c15'); doc.rect(0, 0, W, 20, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
      setTextCol('#ffffff');
      doc.text('SERVICE MARKET TOGO', margin, 13);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
      setTextCol('#b4532a');
      doc.text(`Rapport détaillé — ${nomMois} ${annee}`, W - margin, 13, { align: 'right' });
      setFill('#b4532a'); doc.rect(0, 18, W, 2, 'F');

      let curY = 30;

      // ── Table comptes ─────────────────────────────────────────
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      setTextCol('#b4532a');
      doc.text('INSCRIPTIONS RÉCENTES', margin, curY);
      setStroke('#f6e5d9'); doc.setLineWidth(0.3);
      doc.line(margin + 55, curY - 1, W - margin, curY - 1);
      curY += 5;

      // En-têtes tableau
      const th1 = ['#', 'Utilisateur', 'Email', 'Type', 'Statut'];
      const tw1 = [8, 45, 55, 28, 28];
      setFill('#f7f3ec');
      doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'F');
      setStroke('#e4dbcc'); doc.setLineWidth(0.2);
      doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'S');

      doc.setFont('helvetica', 'bold'); doc.setFontSize(7);
      setTextCol('#75695b');
      let txX = margin + 3;
      th1.forEach((h, i) => { doc.text(h, txX, curY + 5); txX += tw1[i]; });
      curY += 9;

      const comptes = (stats.comptes || []).slice(0, 8);
      comptes.forEach((c, i) => {
        const rowBg = i % 2 === 0 ? '#ffffff' : '#f7f3ec';
        setFill(rowBg); doc.rect(margin, curY, contentW, 7.5, 'F');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
        setTextCol('#221c15');
        let cx = margin + 3;
        const nom = ((`${c.first_name||''} ${c.last_name||''}`).trim() || c.username || '—').substring(0, 22);
        const vals = [String(i+1), nom, (c.email||'—').substring(0,26), c.type_compte || 'client', c.is_active ? 'Actif' : 'Inactif'];
        vals.forEach((v, j) => {
          if (j === 3) {
            const bc = c.type_compte === 'prestataire' ? '#e2efe5' : '#f6e5d9';
            const tc = c.type_compte === 'prestataire' ? '#1e5434' : '#8e3c1a';
            setFill(bc); doc.roundedRect(cx - 1, curY + 1.5, tw1[j] - 2, 5, 1, 1, 'F');
            setTextCol(tc); doc.setFont('helvetica', 'bold');
            doc.text(v, cx + (tw1[j]-4)/2, curY + 5, { align: 'center' });
            doc.setFont('helvetica', 'normal'); setTextCol('#221c15');
          } else if (j === 4) {
            const dotCol = c.is_active ? '#2e7a4c' : '#b42318';
            const [dr,dg,db] = hex2rgb(dotCol);
            doc.setFillColor(dr,dg,db); doc.circle(cx + 2, curY + 4, 1.5, 'F');
            setTextCol(dotCol); doc.setFont('helvetica', 'bold');
            doc.text(v, cx + 5.5, curY + 5.5);
            doc.setFont('helvetica', 'normal'); setTextCol('#221c15');
          } else {
            doc.text(v, cx, curY + 5.5);
          }
          cx += tw1[j];
        });
        // Séparateur léger
        setStroke('#f0eadf'); doc.setLineWidth(0.15);
        doc.line(margin, curY + 7.5, margin + contentW, curY + 7.5);
        curY += 7.5;
      });
      if (comptes.length === 0) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
        setTextCol('#a2968a');
        doc.text('Aucun compte enregistré.', margin + contentW/2, curY + 6, { align: 'center' });
        curY += 12;
      }
      curY += 10;

      // ── Table services ────────────────────────────────────────
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      setTextCol('#2e7a4c');
      doc.text('SERVICES PUBLIÉS', margin, curY);
      setStroke('#e2efe5'); doc.setLineWidth(0.3);
      doc.line(margin + 40, curY - 1, W - margin, curY - 1);
      curY += 5;

      const th2 = ['#', 'Service', 'Catégorie', 'Prix (FCFA)', 'Prestataire'];
      const tw2 = [8, 52, 38, 32, 44];
      setFill('#e2efe5'); doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'F');
      setStroke('#e2efe5'); doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'S');

      doc.setFont('helvetica', 'bold'); doc.setFontSize(7);
      setTextCol('#1e5434');
      txX = margin + 3;
      th2.forEach((h, i) => { doc.text(h, txX, curY + 5); txX += tw2[i]; });
      curY += 9;

      const services2 = (stats.services || []).slice(0, 8);
      services2.forEach((s, i) => {
        const rowBg = i % 2 === 0 ? '#ffffff' : '#e2efe5';
        setFill(rowBg); doc.rect(margin, curY, contentW, 7.5, 'F');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
        setTextCol('#221c15');
        let sx = margin + 3;
        const prest = ((`${s.prestataire?.user?.first_name||''} ${s.prestataire?.user?.last_name||''}`).trim() || s.prestataire?.user?.username || '—').substring(0, 20);
        const vals2 = [
          String(i+1),
          (s.nom||'—').substring(0, 24),
          (s.categorie?.nom||'—').substring(0, 16),
          Number(s.prix||0).toLocaleString(),
          prest,
        ];
        vals2.forEach((v, j) => {
          if (j === 3) {
            doc.setFont('helvetica', 'bold'); setTextCol('#b4532a');
            doc.text(v, sx, curY + 5.5);
            doc.setFont('helvetica', 'normal'); setTextCol('#221c15');
          } else {
            doc.text(v, sx, curY + 5.5);
          }
          sx += tw2[j];
        });
        setStroke('#f0eadf'); doc.setLineWidth(0.15);
        doc.line(margin, curY + 7.5, margin + contentW, curY + 7.5);
        curY += 7.5;
      });
      if (services2.length === 0) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
        setTextCol('#a2968a');
        doc.text('Aucun service enregistré.', margin + contentW/2, curY + 6, { align: 'center' });
        curY += 12;
      }
      curY += 10;


      // ── PAGE 3 — KYC, Litiges & Retraits ─────────────────────────
      doc.addPage();

      // Header page 3 (compact)
      setFill('#221c15'); doc.rect(0, 0, W, 20, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
      setTextCol('#ffffff');
      doc.text('SERVICE MARKET TOGO', margin, 13);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
      setTextCol('#b4532a');
      doc.text(`Rapport détaillé (suite) — ${nomMois} ${annee}`, W - margin, 13, { align: 'right' });
      setFill('#b4532a'); doc.rect(0, 18, W, 2, 'F');

      curY = 30;

      // ── Table KYC ─────────────────────────────────────────────
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      setTextCol('#b4532a');
      doc.text('DOSSIERS DE VÉRIFICATION (KYC)', margin, curY);
      setStroke('#f6e5d9'); doc.setLineWidth(0.3);
      doc.line(margin + 58, curY - 1, W - margin, curY - 1);
      curY += 5;

      const thKyc = ['#', 'Prestataire', 'Spécialité', 'Téléphone', 'Statut'];
      const twKyc = [8, 52, 44, 34, 32];
      setFill('#f6e5d9'); doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'F');
      setStroke('#f6e5d9'); doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'S');

      doc.setFont('helvetica', 'bold'); doc.setFontSize(7);
      setTextCol('#8e3c1a');
      txX = margin + 3;
      thKyc.forEach((h, i) => { doc.text(h, txX, curY + 5); txX += twKyc[i]; });
      curY += 9;

      const kycRows = (kycList || []).slice(0, 6);
      kycRows.forEach((k, i) => {
        const rowBg = i % 2 === 0 ? '#ffffff' : '#f6e5d9';
        setFill(rowBg); doc.rect(margin, curY, contentW, 7.5, 'F');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
        setTextCol('#221c15');
        let kx = margin + 3;
        const name = ((k.user?.first_name || k.user?.username || '—')).substring(0, 24);
        const statusText = k.statut_verification === 'verifie' ? 'Vérifié' : k.statut_verification === 'rejete' ? 'Rejeté' : k.statut_verification === 'en_cours' ? 'À vérifier' : 'Non soumis';
        const vals = [
          String(i+1),
          name,
          (k.specialite || '—').substring(0, 20),
          k.user?.telephone || '—',
          statusText
        ];
        vals.forEach((v, j) => {
          if (j === 4) {
            const sc = k.statut_verification === 'verifie' ? '#1e5434' : k.statut_verification === 'rejete' ? '#861a11' : k.statut_verification === 'en_cours' ? '#774d0f' : '#75695b';
            setTextCol(sc); doc.setFont('helvetica', 'bold');
            doc.text(v, kx, curY + 5.5);
            doc.setFont('helvetica', 'normal'); setTextCol('#221c15');
          } else {
            doc.text(v, kx, curY + 5.5);
          }
          kx += twKyc[j];
        });
        setStroke('#f0eadf'); doc.setLineWidth(0.15);
        doc.line(margin, curY + 7.5, margin + contentW, curY + 7.5);
        curY += 7.5;
      });
      if (kycRows.length === 0) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
        setTextCol('#a2968a');
        doc.text('Aucun dossier de vérification.', margin + contentW/2, curY + 6, { align: 'center' });
        curY += 12;
      }
      curY += 10;

      // ── Table Litiges ──────────────────────────────────────────
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      setTextCol('#b42318');
      doc.text('LITIGES & ARBITRAGES', margin, curY);
      setStroke('#fae3df'); doc.setLineWidth(0.3);
      doc.line(margin + 42, curY - 1, W - margin, curY - 1);
      curY += 5;

      const thLit = ['#', 'Rés. #', 'Service', 'Client', 'Artisan', 'Motif'];
      const twLit = [8, 16, 44, 34, 34, 34];
      setFill('#fae3df'); doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'F');
      setStroke('#fae3df'); doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'S');

      doc.setFont('helvetica', 'bold'); doc.setFontSize(7);
      setTextCol('#861a11');
      txX = margin + 3;
      thLit.forEach((h, i) => { doc.text(h, txX, curY + 5); txX += twLit[i]; });
      curY += 9;

      const litRows = (litigeList || []).slice(0, 6);
      litRows.forEach((l, i) => {
        const rowBg = i % 2 === 0 ? '#ffffff' : '#fae3df';
        setFill(rowBg); doc.rect(margin, curY, contentW, 7.5, 'F');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
        setTextCol('#221c15');
        let lx = margin + 3;
        const vals = [
          String(i+1),
          `#${l.id}`,
          (l.service_nom || '—').substring(0, 20),
          (l.client_nom || '—').substring(0, 16),
          (l.prestataire_nom || '—').substring(0, 16),
          (l.litige_motif || '—').substring(0, 16)
        ];
        vals.forEach((v, j) => {
          if (j === 1) {
            doc.setFont('helvetica', 'bold');
            doc.text(v, lx, curY + 5.5);
            doc.setFont('helvetica', 'normal');
          } else {
            doc.text(v, lx, curY + 5.5);
          }
          lx += twLit[j];
        });
        setStroke('#f0eadf'); doc.setLineWidth(0.15);
        doc.line(margin, curY + 7.5, margin + contentW, curY + 7.5);
        curY += 7.5;
      });
      if (litRows.length === 0) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
        setTextCol('#a2968a');
        doc.text('Aucun litige actif.', margin + contentW/2, curY + 6, { align: 'center' });
        curY += 12;
      }
      curY += 10;

      // ── Table Retraits ─────────────────────────────────────────
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      setTextCol('#2e7a4c');
      doc.text('DEMANDES DE RETRAIT', margin, curY);
      setStroke('#e2efe5'); doc.setLineWidth(0.3);
      doc.line(margin + 42, curY - 1, W - margin, curY - 1);
      curY += 5;

      const th3 = ['#', 'Prestataire', 'Montant', 'Méthode', 'Numéro', 'Statut'];
      const tw3 = [8, 48, 30, 24, 34, 30];
      setFill('#e2efe5'); doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'F');
      setStroke('#e2efe5'); doc.roundedRect(margin, curY, contentW, 8, 1.5, 1.5, 'S');

      doc.setFont('helvetica', 'bold'); doc.setFontSize(7);
      setTextCol('#1e5434');
      txX = margin + 3;
      th3.forEach((h, i) => { doc.text(h, txX, curY + 5); txX += tw3[i]; });
      curY += 9;

      const monthRetraits = retraits.filter(r => {
        if (!r.date_demande) return false;
        const d = new Date(r.date_demande);
        return (d.getMonth() + 1) === mois && d.getFullYear() === annee;
      }).slice(0, 6);

      monthRetraits.forEach((r, i) => {
        const rowBg = i % 2 === 0 ? '#ffffff' : '#e2efe5';
        setFill(rowBg); doc.rect(margin, curY, contentW, 7.5, 'F');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
        setTextCol('#221c15');
        let rx = margin + 3;
        const statusText = r.statut === 'validee' ? 'Validé' : r.statut === 'rejetee' ? 'Rejeté' : 'En attente';
        const vals3 = [
          String(i+1),
          (r.prestataire_nom || '—').substring(0, 22),
          Number(r.montant || 0).toLocaleString() + ' F',
          r.methode.toUpperCase(),
          r.numero_paiement,
          statusText
        ];
        vals3.forEach((v, j) => {
          if (j === 2) {
            doc.setFont('helvetica', 'bold'); setTextCol('#b4532a');
            doc.text(v, rx, curY + 5.5);
            doc.setFont('helvetica', 'normal'); setTextCol('#221c15');
          } else if (j === 5) {
            const sc = r.statut === 'validee' ? '#1e5434' : r.statut === 'rejetee' ? '#861a11' : '#774d0f';
            setTextCol(sc); doc.setFont('helvetica', 'bold');
            doc.text(v, rx, curY + 5.5);
            doc.setFont('helvetica', 'normal'); setTextCol('#221c15');
          } else {
            doc.text(v, rx, curY + 5.5);
          }
          rx += tw3[j];
        });
        setStroke('#f0eadf'); doc.setLineWidth(0.15);
        doc.line(margin, curY + 7.5, margin + contentW, curY + 7.5);
        curY += 7.5;
      });
      if (monthRetraits.length === 0) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
        setTextCol('#a2968a');
        doc.text('Aucun retrait pour cette période.', margin + contentW/2, curY + 6, { align: 'center' });
        curY += 12;
      }

      // ── Footer ────────────────────────────────────────────────
      [1, 2, 3].forEach(pNum => {
        doc.setPage(pNum);
        setFill('#f7f3ec'); doc.rect(0, H - 12, W, 12, 'F');
        setStroke('#e4dbcc'); doc.setLineWidth(0.3);
        doc.line(0, H - 12, W, H - 12);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
        setTextCol('#a2968a');
        doc.text('Service Market Togo — Plateforme de mise en relation', margin, H - 5);
        doc.text(`Rapport ${nomMois} ${annee} — Page ${pNum}/3`, W - margin, H - 5, { align: 'right' });
      });

      // ── Numérotation pages ────────────────────────────────────
      doc.save(`rapport_SM_${annee}_${String(mois).padStart(2,'0')}.pdf`);
      showMessage('Rapport téléchargé.', 'success');
    } catch(e) {
      console.error(e);
      showMessage('Erreur lors de la génération du PDF.', 'error');
    } finally {
      setPdfLoading(false);
    }
  };

  // Données charts
  const revenueData = (stats.revenue_monthly || Array(6).fill(0)).map((v, i) => ({
    month: MOIS[i], revenue: Number(v) || 0,
  }));

  const pieData = (stats.top_services || []).slice(0,5).map((s, i) => ({
    name: (s.nom || `Service ${i+1}`).substring(0,16),
    value: Number(s.revenue ?? s.prix ?? 0) || (i+1)*1000,
    fill: COLORS[i],
  }));

  const barData = [
    { name:'Comptes',       value: stats.total_comptes || 0 },
    { name:'Services',      value: stats.total_services || 0 },
    { name:'Réservations',  value: stats.total_reservations || 0 },
    { name:'Prestataires',  value: stats.total_prestataires || 0 },
  ];

  if (loading) return (
    <div className="admin-page">
      <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', minHeight:'60vh', gap:16 }}>
        <div className="admin-loading-spinner"></div>
        <p style={{ color: 'var(--text-muted)', fontWeight:500 }}>Chargement du dashboard…</p>
      </div>
    </div>
  );

  const getAdminUrl = () => {
    const apiUrl = process.env.REACT_APP_API_URL;
    if (apiUrl) {
      return `${apiUrl.replace(/\/$/, '')}/admin/login/?next=/admin/`;
    }
    if (process.env.NODE_ENV === 'production') {
      return 'https://apk-back.onrender.com/admin/login/?next=/admin/';
    }
    return `http://${window.location.hostname}:8000/admin/login/?next=/admin/`;
  };

  return (
    <>
      

      <div className="admin-page" style={{ padding:0, paddingBottom:48 }}>

        {/* ── Hero ── */}
        <div className="adash-hero">
          <div className="adash-hero-inner">
            <div>
              <h1>Dashboard Admin</h1>
              <p>Vue d'ensemble en temps réel — Service Market Togo</p>
            </div>
            <div className="adash-hero-btns">
              <a href={getAdminUrl()} target="_blank" rel="noopener noreferrer" className="adash-btn-white">
                <i className="bi bi-gear-fill"></i> Django Admin
              </a>
              <Link to="/" className="adash-btn-white" style={{ background:'rgba(255,255,255,.15)', color:'var(--on-inverse)', border:'1px solid rgba(255,255,255,.25)' }}>
                <i className="bi bi-house"></i> Site
              </Link>
            </div>
          </div>
        </div>

        {error && (
          <div className="adash-section" style={{ marginTop:16, padding: '0 24px' }}>
            <div style={{ background:'var(--danger-soft)', color:'var(--danger-ink)', borderRadius:'var(--r-md)', padding:'12px 16px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
              <span><i className="bi bi-exclamation-triangle-fill me-2"></i>{error}</span>
              <button onClick={fetchStats} style={{ background:'var(--danger)', color:'var(--on-accent)', border:'none', borderRadius:'var(--r-sm)', padding:'6px 14px', fontWeight:700, cursor:'pointer' }}>Réessayer</button>
            </div>
          </div>
        )}

        {/* ── Stats cards ── */}
        <div className="adash-stats-container" style={{ 
          display:'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', 
          gap:'16px', 
          maxWidth:'1400px', 
          margin:'32px auto 0', 
          padding:'0 24px', 
          position:'relative', 
          zIndex:2 
        }}>
          {[
            { label:'Utilisateurs',   value:stats.total_comptes,      icon:'people-fill',    bg:'var(--accent-soft)', ic:'var(--accent)', trend:'+12%' },
            { label:'Services actifs',value:stats.total_services,     icon:'briefcase-fill', bg:'var(--success-soft)', ic:'var(--success)', trend:'+8%' },
            { label:'Réservations',   value:stats.total_reservations, icon:'calendar-check-fill', bg:'var(--warning-soft)', ic:'var(--warning)', trend:'+24%' },
            { label:'Prestataires',   value:stats.total_prestataires, icon:'person-badge-fill',   bg:'var(--accent-2-soft)', ic:'var(--accent-2)', trend:'+5%' },
            { label:'Litiges actifs', value:stats.total_litiges_actifs, icon:'shield-exclamation', bg:'var(--danger-soft)', ic:'var(--danger)', trend:'À arbitrer', urgent: true },
            { label:'KYC en attente', value:stats.total_kyc_en_attente, icon:'patch-exclamation-fill', bg:'var(--warning-soft)', ic:'var(--warning)', trend:'À valider', urgent: false, to:'/admin/all-kyc' },
            { label:'Livreurs à vérifier', value:stats.total_livreurs_en_attente, icon:'bicycle', bg:'var(--success-soft)', ic:'var(--success)', trend:'À valider', urgent: false, to:'/admin/livreurs' },
          ].map((s,i) => (
            <Link key={i} to={s.to || '#'} onClick={(e) => { if (!s.to) e.preventDefault(); }} className="adash-stat adash-fade" style={{ textDecoration: 'none', cursor: s.to ? 'pointer' : 'default', 
              display: 'flex', 
              flexDirection: 'row', 
              alignItems: 'center', 
              gap: '16px',
              padding: '20px',
              borderRadius: 'var(--r-xl)',
              background: 'var(--bg-secondary, var(--surface))',
              border: s.urgent && (stats.total_litiges_actifs || 0) > 0
                ? '2px solid #b42318'
                : '1.5px solid var(--border-light, var(--accent-line))',
              boxShadow: s.urgent && (stats.total_litiges_actifs || 0) > 0
                ? '0 4px 12px rgba(var(--danger-rgb),0.12)'
                : '0 4px 12px rgba(var(--accent-rgb),0.05)',
              transition: 'all 0.2s ease',
              animationDelay: `${i * 0.1}s`
            }}>
              <div className="adash-stat-icon" style={{ 
                background: s.bg, 
                width: '56px', 
                height: '56px', 
                borderRadius: 'var(--r-lg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.5rem',
                flexShrink: 0,
                position: 'relative',
              }}>
                <i className={`bi bi-${s.icon}`} style={{ color:s.ic }}></i>
                {s.urgent && (stats.total_litiges_actifs || 0) > 0 && (
                  <span style={{ position: 'absolute', top: -6, right: -6, width: 18, height: 18, background: 'var(--danger)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 900, color: 'var(--on-accent)', border: '2px solid white', boxShadow: 'var(--shadow-md)' }}>
                    {stats.total_litiges_actifs}
                  </span>
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="adash-stat-val" style={{ fontSize: '1.6rem', fontWeight: 800, color: s.urgent && (stats.total_litiges_actifs || 0) > 0 ? 'var(--danger)' : 'var(--text-dark, var(--ink))', lineHeight: 1.1 }}><AnimatedNumber value={s.value} /></div>
                <div className="adash-stat-lbl" style={{ fontSize: '0.85rem', color: 'var(--text-muted, var(--ink-3))', fontWeight: 600, marginTop: 4 }}>{s.label}</div>
                {s.value > 0 && (
                  <div style={{ fontSize: '0.72rem', color: s.urgent ? 'var(--danger)' : 'var(--warning)', fontWeight: 700, marginTop: 3 }}>{s.trend}</div>
                )}
              </div>
            </Link>
          ))}
        </div>

        {/* ── Quick links ── */}
        <div className="adash-section" style={{ marginTop:32 }}>
          <div className="adash-section-title"><i className="bi bi-grid-fill"></i>Accès rapide</div>
          <div className="adash-quick">
            {QUICK_LINKS.map((q,i) => (
              <Link key={i} to={q.to} className="adash-quick-card adash-fade">
                <div className="adash-quick-icon" style={{ background:q.bg }}>
                  <i className={`bi bi-${q.icon}`} style={{ color:q.color }}></i>
                </div>
                <div className="adash-quick-label">{q.label}</div>
                <div className="adash-quick-desc">{q.desc}</div>
              </Link>
            ))}
          </div>
        </div>

        {/* ── Charts ── */}
        <div className="adash-section" style={{ marginTop:28 }}>
          <div className="adash-section-title"><i className="bi bi-bar-chart-fill"></i>Analytiques</div>
          <div className="adash-charts">
            {/* Area chart revenus */}
            <div className="adash-chart-card">
              <div className="adash-chart-header">
                <i className="bi bi-graph-up" style={{ color:'var(--accent)' }}></i>
                Évolution revenus (6 mois)
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={revenueData} margin={{ top:10, right:20, left:0, bottom:0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="var(--accent)" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="var(--accent)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)"/>
                  <XAxis dataKey="month" fontSize={11} tick={{ fill:'var(--line-strong)' }} axisLine={false} tickLine={false}/>
                  <YAxis fontSize={11} tick={{ fill:'var(--line-strong)' }} axisLine={false} tickLine={false}/>
                  <Tooltip formatter={v => [`${Number(v).toLocaleString()} FCFA`,'Revenus']} contentStyle={{ borderRadius:'var(--r-md)', border:'1px solid var(--accent-line)', fontSize:'.82rem' }}/>
                  <Area type="monotone" dataKey="revenue" stroke="var(--accent)" strokeWidth={2.5} fill="url(#revGrad)" dot={{ fill:'var(--accent)', r:3 }} activeDot={{ r:6 }}/>
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Pie top services */}
            <div className="adash-chart-card">
              <div className="adash-chart-header">
                <i className="bi bi-pie-chart-fill" style={{ color:'var(--warning)' }}></i>
                Top services
              </div>
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" cx="50%" cy="50%" outerRadius={85} innerRadius={40}
                      label={({ percent }) => `${(percent*100).toFixed(0)}%`} labelLine={false}>
                      {pieData.map((e,i) => <Cell key={i} fill={e.fill}/>)}
                    </Pie>
                    <Tooltip formatter={v => [`${Number(v).toLocaleString()} FCFA`]} contentStyle={{ borderRadius:'var(--r-md)', fontSize:'.82rem' }}/>
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ padding:40, textAlign:'center', color:'var(--ink-3)' }}>
                  <i className="bi bi-pie-chart" style={{ fontSize:'2.5rem', display:'block', marginBottom:8 }}></i>
                  Pas encore de données
                </div>
              )}
            </div>
          </div>

          {/* Bar chart global */}
          <div className="adash-chart-card" style={{ marginTop:16 }}>
            <div className="adash-chart-header">
              <i className="bi bi-bar-chart-fill" style={{ color:'var(--success)' }}></i>
              Vue globale de la plateforme
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={barData} margin={{ top:10, right:20, left:0, bottom:0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)"/>
                <XAxis dataKey="name" fontSize={11} tick={{ fill:'var(--line-strong)' }} axisLine={false} tickLine={false}/>
                <YAxis fontSize={11} tick={{ fill:'var(--line-strong)' }} axisLine={false} tickLine={false}/>
                <Tooltip contentStyle={{ borderRadius:'var(--r-md)', border:'1px solid var(--accent-line)', fontSize:'.82rem' }}/>
                <Bar dataKey="value" radius={[6,6,0,0]}>
                  {barData.map((e,i) => <Cell key={i} fill={COLORS[i % COLORS.length]}/>)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ── Rapport PDF ── */}
        <div className="adash-section" style={{ marginTop:28 }}>
          <div className="adash-section-title"><i className="bi bi-file-earmark-pdf-fill"></i>Rapport mensuel</div>
          <div className="adash-pdf">
            <div className="adash-pdf-icon"></div>
            <div style={{ flex:1 }}>
              <div className="adash-pdf-title">Télécharger le rapport PDF</div>
              <div className="adash-pdf-sub">Statistiques complètes, revenus et activité de la plateforme</div>
              <div className="adash-pdf-controls">
                <select className="adash-pdf-select" value={mois} onChange={e => setMois(Number(e.target.value))}>
                  {['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre']
                    .map((m,i) => <option key={i+1} value={i+1}>{m}</option>)}
                </select>
                <select className="adash-pdf-select" value={annee} onChange={e => setAnnee(Number(e.target.value))}>
                  {[2024,2025,2026].map(a => <option key={a} value={a}>{a}</option>)}
                </select>
                <button className="adash-pdf-btn" onClick={downloadPDF} disabled={pdfLoading}>
                  {pdfLoading
                    ? <><span className="adash-spinner"></span> Génération…</>
                    : <><i className="bi bi-download"></i> Télécharger PDF</>
                  }
                </button>
              </div>
            </div>
          </div>
        </div>



        {/* ── Tableaux récents ── */}
        <div className="adash-section" style={{ marginTop:28 }}>
          <div className="adash-section-title"><i className="bi bi-clock-history"></i>Activité récente</div>
          <div className="adash-recent">
            {/* Derniers comptes */}
            <div className="adash-table-card">
              <div className="adash-table-head">
                <i className="bi bi-person-plus" style={{ color:'var(--accent)' }}></i>
                Inscriptions récentes
              </div>
              <div style={{ overflowX:'auto' }}>
                <table className="adash-tbl">
                  <thead><tr><th>Utilisateur</th><th>Type</th><th>Statut</th></tr></thead>
                  <tbody>
                    {(stats.comptes || []).slice(0,6).map(c => (
                      <tr key={c.id}>
                        <td>
                          <div style={{ fontWeight:700 }}>{(`${c.first_name||''} ${c.last_name||''}`).trim() || c.username}</div>
                          <div style={{ fontSize:'.72rem', color:'var(--ink-3)' }}>@{c.username}</div>
                        </td>
                        <td>
                          <span style={{
                            background: c.type_compte==='prestataire' ? 'var(--success-soft)' : 'var(--accent-soft)',
                            color: c.type_compte==='prestataire' ? 'var(--success-ink)' : 'var(--accent-strong)',
                            borderRadius:50, padding:'3px 10px', fontSize:'.72rem', fontWeight:700
                          }}>
                            {c.type_compte || 'client'}
                          </span>
                        </td>
                        <td>
                          <i className={`bi bi-circle-fill`} style={{ fontSize:'.5rem', color: c.is_active ? 'var(--success)' : 'var(--danger)', marginRight:5 }}></i>
                          <span style={{ fontSize:'.8rem' }}>{c.is_active ? 'Actif' : 'Bloqué'}</span>
                        </td>
                      </tr>
                    ))}
                    {(!stats.comptes || stats.comptes.length === 0) && (
                      <tr><td colSpan={3} style={{ textAlign:'center', color:'var(--ink-3)', padding:24 }}>Aucune donnée</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Derniers services */}
            <div className="adash-table-card">
              <div className="adash-table-head">
                <i className="bi bi-stars" style={{ color:'var(--warning)' }}></i>
                Derniers services publiés
              </div>
              <div style={{ overflowX:'auto' }}>
                <table className="adash-tbl">
                  <thead><tr><th>Service</th><th>Prix</th><th>Prestataire</th></tr></thead>
                  <tbody>
                    {(stats.services || []).slice(0,6).map(s => (
                      <tr key={s.id}>
                        <td style={{ fontWeight:700 }}>{s.nom}</td>
                        <td style={{ color:'var(--accent)', fontWeight:700 }}>{Number(s.prix).toLocaleString()} F</td>
                        <td style={{ fontSize:'.8rem', color: 'var(--text-muted)' }}>
                          {(`${s.prestataire?.user?.first_name||''} ${s.prestataire?.user?.last_name||''}`).trim() || s.prestataire?.user?.username || '—'}
                        </td>
                      </tr>
                    ))}
                    {(!stats.services || stats.services.length === 0) && (
                      <tr><td colSpan={3} style={{ textAlign:'center', color:'var(--ink-3)', padding:24 }}>Aucun service</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

      </div>
    </>
  );
}