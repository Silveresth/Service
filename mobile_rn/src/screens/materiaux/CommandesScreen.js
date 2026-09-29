/* Commandes de matériaux : « Mes achats » (client) et « Reçues » (boutique). */
import React, { useCallback, useState } from 'react';
import { View, Text, Linking } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ecran, Carte, Bouton, Champ, Puces, Vide, Chargement, Statut, Ligne, fcfa, erreurApi } from '../../components/ui';
import { STATUTS_COMMANDE, STATUTS_COURSE } from './constantes';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

function CodeSecret({ libelle, code }) {
  const { theme } = useTheme();
  return (
    <View style={{ backgroundColor: theme.primaryGlow, borderRadius: 12, padding: 12, alignItems: 'center' }}>
      <Text style={{ color: theme.textMuted, fontSize: 12 }}>{libelle}</Text>
      <Text style={{ color: theme.primary, fontSize: 28, fontWeight: '900', letterSpacing: 8 }}>{code}</Text>
    </View>
  );
}

function CarteCommande({ c, role, onAction }) {
  const { theme } = useTheme();
  const [code, setCode] = useState('');
  const [texte, couleur] = STATUTS_COMMANDE[c.statut] || STATUTS_COMMANDE.en_attente;
  const course = c.course;

  return (
    <Carte>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: theme.textMain, fontWeight: '800', flex: 1 }}>
          {role === 'boutique' ? c.client_nom : c.boutique.nom} · n° {c.id}
        </Text>
        <Statut texte={texte} couleur={couleur} />
      </View>
      {c.lignes.map((l) => (
        <Text key={l.id} style={{ color: theme.textMuted, fontSize: 13 }}>
          {l.quantite} × {l.nom_produit} — {fcfa(l.sous_total)}
        </Text>
      ))}
      <Text style={{ color: theme.textMain, fontWeight: '900' }}>
        Total {fcfa(c.total)}{c.frais_livraison ? ` (dont livraison ${fcfa(c.frais_livraison)})` : ''}
      </Text>
      <Ligne icone={c.mode === 'livraison' ? 'bicycle' : 'walk-outline'}>
        {c.mode === 'livraison' ? `Livraison : ${c.adresse_livraison || 'position GPS'}` : 'Retrait en boutique'}
      </Ligne>
      {c.note ? <Ligne icone="chatbox-outline">{c.note}</Ligne> : null}
      {role === 'boutique' && c.client_telephone ? (
        <Bouton titre="Appeler le client" icone="call" variante="clair" style={{ paddingVertical: 10 }} onPress={() => Linking.openURL(`tel:${c.client_telephone}`)} />
      ) : null}

      {course && (
        <View style={{ gap: 4 }}>
          <Statut texte={(STATUTS_COURSE[course.statut] || [])[0] || course.statut} couleur={(STATUTS_COURSE[course.statut] || [])[1]} />
          {course.livreur ? (
            <Ligne icone="bicycle">{course.livreur.nom} · {course.livreur.vehicule} {course.livreur.immatriculation}</Ligne>
          ) : null}
        </View>
      )}

      {/* Client : les codes à donner */}
      {role === 'client' && c.code_retrait && c.mode === 'retrait' && ['confirmee', 'prete'].includes(c.statut) && (
        <CodeSecret libelle="Code de retrait à donner à la boutique" code={c.code_retrait} />
      )}
      {role === 'client' && course?.code_livraison && ['acceptee', 'recuperee'].includes(course.statut) && (
        <CodeSecret libelle="Code à donner au livreur à l’arrivée" code={course.code_livraison} />
      )}
      {role === 'client' && c.statut === 'en_attente' && (
        <Bouton titre="Annuler la commande" variante="danger" style={{ paddingVertical: 10 }} onPress={() => onAction(c, 'annuler')} />
      )}

      {/* Boutique : étapes */}
      {role === 'boutique' && c.statut === 'en_attente' && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Bouton titre="Refuser" variante="danger" style={{ flex: 1, paddingVertical: 10 }} onPress={() => onAction(c, 'refuser')} />
          <Bouton titre="Accepter" style={{ flex: 1, paddingVertical: 10 }} onPress={() => onAction(c, 'confirmer')} />
        </View>
      )}
      {role === 'boutique' && c.statut === 'confirmee' && (
        <Bouton
          titre={c.mode === 'livraison' ? 'Prête : appeler un livreur' : 'Prête à retirer'}
          icone={c.mode === 'livraison' ? 'bicycle' : 'checkmark'}
          onPress={() => onAction(c, 'prete')}
        />
      )}
      {role === 'boutique' && c.statut === 'prete' && c.mode === 'retrait' && (
        <View style={{ gap: 8 }}>
          <Champ label="Code de retrait donné par le client" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={4} />
          <Bouton titre="Remettre la commande" onPress={() => onAction(c, 'remettre', { code })} />
        </View>
      )}
    </Carte>
  );
}

export default function CommandesScreen({ navigation }) {
  const { showToast, showConfirm } = useNotification();
  const [role, setRole] = useState('client');
  const [commandes, setCommandes] = useState(null);
  const [rafraichir, setRafraichir] = useState(false);

  const charger = useCallback(async () => {
    try {
      const r = await api.get('/commerce/commandes/', { params: { role } });
      setCommandes(Array.isArray(r.data) ? r.data : r.data?.results || []);
    } catch (err) {
      setCommandes([]);
      showToast(erreurApi(err), 'error');
    } finally {
      setRafraichir(false);
    }
  }, [role]);

  useFocusEffect(useCallback(() => void charger(), [charger]));

  const action = async (c, nom, donnees = {}) => {
    if (['refuser', 'annuler'].includes(nom) && !(await showConfirm(nom === 'refuser' ? 'Refuser cette commande ?' : 'Annuler cette commande ?', 'Confirmer'))) return;
    try {
      await api.post(`/commerce/commandes/${c.id}/${nom}/`, donnees);
      charger();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    }
  };

  return (
    <Ecran navigation={navigation} titre="Commandes de matériaux" onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      <Puces
        options={[{ valeur: 'client', label: 'Mes achats', icone: 'cart' }, { valeur: 'boutique', label: 'Reçues (ma boutique)', icone: 'storefront' }]}
        valeur={role}
        onChange={(r) => { setCommandes(null); setRole(r); }}
      />
      {commandes === null ? (
        <Chargement />
      ) : !commandes.length ? (
        <Vide
          icone="receipt-outline"
          texte={role === 'client' ? 'Aucune commande pour le moment.' : 'Aucune commande reçue. Publiez vos prix dans « Ma boutique ».'}
          action={role === 'client' ? <Bouton titre="Voir les matériaux" variante="clair" onPress={() => navigation.navigate('Materiaux')} /> : null}
        />
      ) : (
        commandes.map((c) => <CarteCommande key={c.id} c={c} role={role} onAction={action} />)
      )}
    </Ecran>
  );
}
