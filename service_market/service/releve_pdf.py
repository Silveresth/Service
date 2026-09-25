"""Relevé des transactions (PDF) d'un utilisateur : paiements (et, pour un
prestataire, montants nets reçus + retraits). Généré avec reportlab."""
import io

from django.db.models import Q
from django.utils import timezone

from .models import Paiement, DemandeRetrait

STATUTS_PAIEMENT = {'confirme': 'Confirmé', 'pending': 'En attente', 'echoue': 'Échoué'}
STATUTS_RETRAIT = {'validee': 'Validé', 'en_attente': 'En attente', 'rejetee': 'Rejeté'}


def _fcfa(v):
    # Franc CFA (XOF, ISO 4217) : sans décimales, espace fine comme séparateur de milliers
    return f"{int(round(float(v or 0))):,}".replace(',', ' ') + ' FCFA'


def _libelle(p):
    if p.reservation_id and p.reservation and p.reservation.service_id:
        return f"Réservation – {p.reservation.service.nom}"[:48]
    if p.type_abonnement_vise:
        return f"Abonnement {p.type_abonnement_vise}"
    return "Paiement"


def generer_releve_pdf(user, annee=None):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import cm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    est_prestataire = user.type_compte == 'prestataire'
    if est_prestataire:
        paiements = Paiement.objects.filter(
            Q(prestataire__user=user) | Q(reservation__service__prestataire__user=user))
    else:
        paiements = Paiement.objects.filter(Q(client__user=user) | Q(reservation__client__user=user))
    paiements = paiements.select_related('reservation__service', 'reservation__service__prestataire').distinct()
    retraits = DemandeRetrait.objects.filter(prestataire__user=user) if est_prestataire else DemandeRetrait.objects.none()
    if annee:
        paiements = paiements.filter(date_paiement__year=annee)
        retraits = retraits.filter(date_demande__year=annee)
    paiements = paiements.order_by('-date_paiement')[:500]
    retraits = retraits.order_by('-date_demande')[:200]

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=1.6 * cm, rightMargin=1.6 * cm,
                            topMargin=1.5 * cm, bottomMargin=1.5 * cm,
                            title="Relevé de transactions — Service Market", author="Service Market")
    st = getSampleStyleSheet()
    vert = colors.HexColor('#10b981')
    elements = [
        Paragraph("<b>Service Market</b> — Relevé de transactions", st['Title']),
        Paragraph(f"Titulaire : {user.get_full_name() or user.username}"
                  f"{' (prestataire)' if est_prestataire else ''}", st['Normal']),
        Paragraph(f"Période : {annee or 'toutes les transactions'} · "
                  f"Édité le {timezone.localtime().strftime('%d/%m/%Y à %H:%M')}", st['Normal']),
        Spacer(1, 0.5 * cm),
    ]

    def tableau(titre, entetes, lignes, largeurs):
        elements.append(Paragraph(f"<b>{titre}</b>", st['Heading3']))
        if not lignes:
            elements.append(Paragraph("Aucune opération.", st['Normal']))
            elements.append(Spacer(1, 0.4 * cm))
            return
        t = Table([entetes] + lignes, colWidths=largeurs, repeatRows=1)
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), vert),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 8.5),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
            ('ALIGN', (-2, 1), (-2, -1), 'RIGHT'),
            ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#cbd5e1')),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        elements.append(t)
        elements.append(Spacer(1, 0.5 * cm))

    total = 0
    lignes = []
    for p in paiements:
        montant = p.montant_prestataire if (est_prestataire and p.reservation_id) else p.montant_total
        if p.statut == 'confirme':
            total += float(montant or 0)
        lignes.append([
            p.date_paiement.strftime('%d/%m/%Y') if p.date_paiement else '—',
            _libelle(p),
            (p.transaction_ref or '—')[:20],
            str(p.methode or '').upper(),
            _fcfa(montant),
            STATUTS_PAIEMENT.get(p.statut, p.statut),
        ])
    tableau("Paiements reçus (net)" if est_prestataire else "Paiements effectués",
            ['Date', 'Libellé', 'Référence', 'Moyen', 'Montant', 'Statut'], lignes,
            [2 * cm, 5.4 * cm, 3 * cm, 1.8 * cm, 2.8 * cm, 2 * cm])

    if est_prestataire:
        lignes_r = [[
            r.date_demande.strftime('%d/%m/%Y'),
            r.get_methode_display(),
            '*' * max(len(r.numero_paiement) - 2, 0) + r.numero_paiement[-2:],
            _fcfa(r.montant),
            STATUTS_RETRAIT.get(r.statut, r.statut),
        ] for r in retraits]
        tableau("Retraits", ['Date', 'Moyen', 'Numéro', 'Montant', 'Statut'], lignes_r,
                [2.4 * cm, 3.6 * cm, 3.6 * cm, 3.6 * cm, 3.4 * cm])

    elements.append(Paragraph(f"<b>Total des opérations confirmées : {_fcfa(total)}</b>", st['Normal']))
    elements.append(Spacer(1, 0.3 * cm))
    elements.append(Paragraph(
        "Document généré automatiquement. Montants en francs CFA (XOF). "
        "Pour toute réclamation, contactez le support Service Market.", st['Italic']))
    doc.build(elements)
    return buf.getvalue()
