/* Codes de remise (retrait en boutique, récupération par le livreur, livraison) :
   - CodeRemise : celui qui se déplace montre son code, en chiffres ET en QR code ;
   - SaisieCode : celui qui remet tape le code ou scanne le QR code avec l'appareil photo.
   Le QR code contient « SM|<TYPE>|<référence>|<code> » : un QR d'une autre commande
   (ou d'un autre type de remise) est refusé avant tout envoi au serveur. */
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { Bouton } from './ui';
import { tr } from '../i18n';

export const TYPES_CODE = { RETRAIT: 'RETRAIT', RECUPERATION: 'RECUP', LIVRAISON: 'LIVRAISON' };

const contenuQR = (type, reference, code) => `SM|${type}|${reference}|${code}`;

/** Code à montrer : grands chiffres + QR code. */
export function CodeRemise({ libelle, code, type, reference }) {
  const { theme } = useTheme();
  const [qrVisible, setQrVisible] = useState(true);
  return (
    <View style={[s.boite, { backgroundColor: theme.primaryGlow }]}>
      <Text style={[s.libelleCode, { color: theme.textMuted }]}>{tr(libelle)}</Text>
      <Text style={[s.code, { color: theme.primary }]}>{code}</Text>
      {qrVisible && (
        <View style={s.qr}>
          <QRCode value={contenuQR(type, reference, code)} size={170} backgroundColor="#ffffff" color="#0b1329" />
        </View>
      )}
      <TouchableOpacity onPress={() => setQrVisible((v) => !v)} hitSlop={8}>
        <Text style={[s.lien, { color: theme.primary }]}>
          {qrVisible ? tr('Masquer le QR code') : tr('Afficher le QR code')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/** Lecteur de QR code plein écran. */
function Scanner({ type, reference, onCode, onFermer }) {
  const insets = useSafeAreaInsets();
  const [permission, demanderPermission] = useCameraPermissions();
  const [erreur, setErreur] = useState('');
  const [lu, setLu] = useState(false);

  const lire = ({ data }) => {
    if (lu) return;
    const [prefixe, t, ref, code] = String(data || '').split('|');
    if (prefixe !== 'SM' || t !== type || ref !== reference || !/^\d{4}$/.test(code || '')) {
      setErreur(tr('Ce QR code ne correspond pas à cette commande.'));
      return;
    }
    setLu(true);
    onCode(code);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onFermer}>
      <View style={s.ecranNoir}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={lu ? undefined : lire}
          />
        ) : (
          <View style={s.centre}>
            <Text style={s.texteBlanc}>{tr("Autorisez l'appareil photo pour scanner le QR code.")}</Text>
            <Bouton titre={tr('Autoriser')} onPress={demanderPermission} style={s.espace16} />
          </View>
        )}
        {permission?.granted && (
          <View pointerEvents="none" style={s.centre}>
            <View style={s.cadre} />
            <Text style={[s.texteBlanc, s.espace18]}>{tr('Visez le QR code de la personne')}</Text>
            {erreur ? <Text style={[s.texteBlanc, s.erreur]}>{tr(erreur)}</Text> : null}
          </View>
        )}
        <TouchableOpacity onPress={onFermer} style={[s.fermer, { top: insets.top + 14 }]} accessibilityLabel={tr('Fermer')}>
          <Ionicons name="close" size={26} color="#fff" />
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

/** Saisie du code (4 chiffres) ou lecture du QR code, puis validation. */
export function SaisieCode({ label, type, reference, onValider, titreBouton }) {
  const { theme } = useTheme();
  const [code, setCode] = useState('');
  const [scanner, setScanner] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const valider = async (valeur) => {
    if (!/^\d{4}$/.test(valeur)) return;
    setEnvoi(true);
    try {
      await onValider(valeur);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <View style={s.pile}>
      <Text style={[s.libelle, { color: theme.textMuted }]}>{tr(label)}</Text>
      <View style={s.rangee}>
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          maxLength={4}
          placeholder="• • • •"
          placeholderTextColor={theme.textSub}
          style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        />
        <TouchableOpacity
          onPress={() => setScanner(true)}
          style={[s.boutonScan, { backgroundColor: theme.surface, borderColor: theme.border }]}
          accessibilityRole="button"
          accessibilityLabel={tr('Scanner le QR code')}
        >
          <Ionicons name="qr-code" size={22} color={theme.primary} />
          <Text style={[s.scanner, { color: theme.primary }]}>{tr('Scanner')}</Text>
        </TouchableOpacity>
      </View>
      <Bouton titre={titreBouton || tr('Valider')} onPress={() => valider(code)} chargement={envoi} desactive={code.length !== 4} />
      {scanner && (
        <Scanner
          type={type}
          reference={reference}
          onFermer={() => setScanner(false)}
          onCode={(c) => {
            setScanner(false);
            setCode(c);
            valider(c);
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  libelleCode: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  code: { fontSize: 36, fontWeight: '900', letterSpacing: 10 },
  lien: { fontWeight: '700', fontSize: 15 },
  ecranNoir: { flex: 1, backgroundColor: '#000' },
  espace16: { marginTop: 16 },
  espace18: { marginTop: 18 },
  erreur: { color: '#fca5a5', marginTop: 8 },
  pile: { gap: 8 },
  rangee: { flexDirection: 'row', gap: 8 },
  libelle: { fontSize: 16, fontWeight: '700' },
  scanner: { fontWeight: '800', fontSize: 14 },
  boite: { borderRadius: 14, padding: 14, alignItems: 'center', gap: 8 },
  qr: { padding: 10, backgroundColor: '#ffffff', borderRadius: 12 },
  champ: { flex: 1, minHeight: 60, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 12, fontSize: 22, fontWeight: '800', letterSpacing: 8, textAlign: 'center' },
  boutonScan: { minWidth: 72, minHeight: 60, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', gap: 2 },
  centre: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 24 },
  cadre: { width: 240, height: 240, borderWidth: 3, borderColor: '#ffffff', borderRadius: 20 },
  texteBlanc: { color: '#ffffff', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  fermer: { position: 'absolute', right: 18, width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
});
