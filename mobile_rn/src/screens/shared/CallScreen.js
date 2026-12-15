import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Vibration } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AudioModule } from 'expo-audio';
import api from '../../api/axios';

import { tr } from '../../i18n';
const DELAI_SANS_REPONSE_MS = 45000;

// URL WebSocket de signalisation (même hôte que l'API)
const wsBase = () => {
  const base = api.defaults.baseURL || 'https://apk-back.onrender.com/api/';
  return base.replace(/^http/, 'ws').replace(/\/api\/?$/, '');
};

/* Page WebRTC exécutée dans la WebView : audio pair-à-pair chiffré (DTLS-SRTP).
   La configuration est injectée en JSON (échappé) — aucune donnée utilisateur en HTML. */
const buildCallHtml = (config) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#000"><audio id="remote" autoplay playsinline></audio>
<script>
const CFG = ${JSON.stringify(config).replace(/</g, '\\u003c')};
const post = (m) => window.ReactNativeWebView.postMessage(JSON.stringify(m));
let pc, ws, local, offerSent = false, ended = false, connecte = false;
let file = Promise.resolve();          // messages traités strictement dans l'ordre
let icesEnAttente = [];                // candidats reçus avant la description distante
let minuteurCoupure = null, minuteurDepart = null;
const envoyer = (m) => { try { ws && ws.readyState === 1 && ws.send(JSON.stringify(m)); } catch(e){} };
function end(reason){ if(ended) return; ended = true;
  clearTimeout(minuteurCoupure); clearTimeout(minuteurDepart);
  if (reason !== 'remote' && reason !== 'refused') envoyer({type:'hangup'});
  try{ pc && pc.close(); }catch(e){} try{ local && local.getTracks().forEach(t=>t.stop()); }catch(e){}
  try{ ws && ws.close(); }catch(e){} post({type:'ended', reason}); }
window.hangup = () => end('local');
window.setMuted = (m) => { local && local.getAudioTracks().forEach(t => t.enabled = !m); };
async function makeOffer(iceRestart){
  if(offerSent && !iceRestart) return; offerSent = true;
  const o = await pc.createOffer({offerToReceiveAudio: true, iceRestart: !!iceRestart});
  await pc.setLocalDescription(o);
  envoyer({type:'offer', data: pc.localDescription}); }
async function viderIces(){
  const liste = icesEnAttente; icesEnAttente = [];
  for (const c of liste) { try { await pc.addIceCandidate(c); } catch(e){} } }
async function traiter(m){
  if(ended) return;
  if((m.type === 'ready' || m.type === 'peer_joined') && CFG.isCaller){
    post({type:'state', state:'connecting'}); await makeOffer(false); }
  else if(m.type === 'peer_joined'){ post({type:'state', state:'connecting'}); }
  else if(m.type === 'offer' && !CFG.isCaller){
    await pc.setRemoteDescription(m.data); await viderIces();
    const a = await pc.createAnswer(); await pc.setLocalDescription(a);
    envoyer({type:'answer', data: pc.localDescription}); }
  else if(m.type === 'answer' && CFG.isCaller){
    if(pc.signalingState === 'have-local-offer'){ await pc.setRemoteDescription(m.data); await viderIces(); } }
  else if(m.type === 'ice' && m.data){
    if(pc.remoteDescription && pc.remoteDescription.type){ try { await pc.addIceCandidate(m.data); } catch(e){} }
    else icesEnAttente.push(m.data); }
  else if(m.type === 'hangup'){ end('remote'); }
  else if(m.type === 'peer_left'){
    // Coupure réseau passagère de l'autre côté : on lui laisse le temps de revenir
    if(!connecte) return;
    clearTimeout(minuteurDepart); minuteurDepart = setTimeout(() => end('remote'), 15000); }
  else if(m.type === 'refuse'){ end('refused'); } }
function ouvrirSignalisation(){
  ws = new WebSocket(CFG.wsUrl);
  ws.onopen = () => { post({type:'state', state: 'signaling'}); envoyer({type:'ready'}); };
  ws.onerror = () => {};
  ws.onclose = () => {
    if(ended) return;
    // Signalisation perdue : on se reconnecte (l'audio pair-à-pair continue s'il est établi)
    setTimeout(() => { if(!ended) ouvrirSignalisation(); }, 1500); };
  ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch(e){ return; }
    if(m.type === 'peer_joined' || m.type === 'ready') clearTimeout(minuteurDepart);
    file = file.then(() => traiter(m)).catch((e) => post({type:'log', message: String(e && e.message || e)})); };
}
(async () => {
  if (CFG.refuse) {
    ws = new WebSocket(CFG.wsUrl);
    ws.onopen = () => { ws.send(JSON.stringify({type:'refuse'})); setTimeout(() => end('refused_local'), 300); };
    ws.onerror = () => end('refused_local');
    return;
  }
  try { local = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation:true, noiseSuppression:true, autoGainControl:true}, video:false}); }
  catch(e){ post({type:'error', message:'Micro inaccessible : ' + e.message}); return; }
  pc = new RTCPeerConnection({iceServers: CFG.iceServers, iceCandidatePoolSize: 4, bundlePolicy: 'max-bundle'});
  local.getTracks().forEach(t => pc.addTrack(t, local));
  pc.ontrack = (e) => { const a = document.getElementById('remote'); a.srcObject = e.streams[0]; a.play && a.play().catch(()=>{}); };
  pc.onicecandidate = (e) => { if(e.candidate) envoyer({type:'ice', data:e.candidate}); };
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState; post({type:'state', state: s});
    if(s === 'connected'){ connecte = true; clearTimeout(minuteurCoupure); }
    else if(s === 'disconnected'){
      // Perte réseau (changement Wi-Fi / 4G…) : relance ICE puis abandon au bout de 20 s
      clearTimeout(minuteurCoupure);
      minuteurCoupure = setTimeout(() => { if(pc.connectionState !== 'connected') end('failed'); }, 20000);
      if(CFG.isCaller) setTimeout(() => { if(!ended && pc.connectionState !== 'connected') makeOffer(true).catch(()=>{}); }, 2500); }
    else if(s === 'failed'){
      if(CFG.isCaller && !minuteurCoupure){ makeOffer(true).catch(()=>{});
        minuteurCoupure = setTimeout(() => { if(pc.connectionState !== 'connected') end('failed'); }, 15000); }
      else if(!CFG.isCaller && !minuteurCoupure){
        minuteurCoupure = setTimeout(() => { if(pc.connectionState !== 'connected') end('failed'); }, 15000); } } };
  ouvrirSignalisation();
})();
</script></body></html>`;

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/**
 * Appel audio interne à l'application entre le client et le prestataire d'une réservation.
 * params : { reservationId, correspondant, incoming }
 */
export default function CallScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { reservationId, correspondant: nomParam, incoming, autoAnswer } = route.params || {};
  const webRef = useRef(null);
  const [config, setConfig] = useState(null);
  const [etat, setEtat] = useState(incoming && !autoAnswer ? 'incoming' : 'preparing');
  const [nom, setNom] = useState(nomParam || 'Correspondant');
  const [muted, setMuted] = useState(false);
  const [secondes, setSecondes] = useState(0);
  const [erreur, setErreur] = useState('');

  const fermer = () => {
    Vibration.cancel();
    if (navigation.canGoBack()) navigation.goBack();
  };

  // Préparation : micro + configuration serveur (+ sonnerie chez le destinataire si on appelle)
  const demarrer = async ({ refuse = false } = {}) => {
    Vibration.cancel();
    try {
      if (!refuse) {
        const perm = await AudioModule.requestRecordingPermissionsAsync();
        if (!perm.granted) {
          setErreur(tr('Autorisez l\'accès au micro pour passer l\'appel.'));
          setEtat('error');
          return;
        }
      }
      // Ticket d'appel lié à cette réservation (la page se reconnecte seule après une coupure)
      const { data: ticket } = await api.get('/comptes/ticket-ws/', { params: { reservation: reservationId } });
      // Refus : pas besoin de configuration ICE, on prévient simplement l'appelant
      const res = refuse
        ? { data: {} }
        : await api.post(`/reservations/${reservationId}/appel/`, { sonner: !incoming });
      if (res.data?.correspondant) setNom(res.data.correspondant);
      setEtat(refuse ? 'ending' : incoming ? 'connecting' : 'ringing');
      setConfig({
        wsUrl: `${wsBase()}/ws/call/${reservationId}/?ticket=${encodeURIComponent(ticket.ticket)}`,
        iceServers: res.data?.ice_servers || [],
        isCaller: !incoming,
        refuse,
      });
    } catch (e) {
      setErreur(e.response?.data?.error || tr('Impossible de lancer l\'appel.'));
      setEtat('error');
    }
  };

  // demarrer est asynchrone de bout en bout (micro, puis serveur) : lancé hors du rendu en cours
  useEffect(() => {
    if (incoming && !autoAnswer) {
      Vibration.vibrate([0, 800, 600], true); // sonnerie
      return () => Vibration.cancel();
    }
    // Appel sortant, ou « Répondre » depuis la notification : on décroche directement
    Promise.resolve().then(() => demarrer());
    return undefined;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- une fois, à l'ouverture de l'écran d'appel

  // Pas de réponse au bout de 45 s
  useEffect(() => {
    if (etat !== 'ringing' && etat !== 'incoming') return undefined;
    const t = setTimeout(() => {
      webRef.current?.injectJavaScript('window.hangup && window.hangup(); true;');
      setErreur(tr('Pas de réponse.'));
      setEtat('ended');
    }, DELAI_SANS_REPONSE_MS);
    return () => clearTimeout(t);
  }, [etat]);

  // Chronomètre de la communication
  useEffect(() => {
    if (etat !== 'connected') return undefined;
    const i = setInterval(() => setSecondes((s) => s + 1), 1000);
    return () => clearInterval(i);
  }, [etat]);

  // Fermeture automatique après la fin de l'appel
  useEffect(() => {
    if (etat !== 'ended') return undefined;
    const t = setTimeout(fermer, 1800);
    return () => clearTimeout(t);
  }, [etat]); // eslint-disable-line react-hooks/exhaustive-deps -- déclenché par la fin de l'appel

  const onMessage = (event) => {
    let m;
    try {
      m = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === 'state') {
      if (m.state === 'connected') setEtat('connected');
      else if (m.state === 'connecting') setEtat((e) => (e === 'ringing' || e === 'preparing' ? 'connecting' : e));
      else if (m.state === 'disconnected' || m.state === 'failed') {
        setEtat((e) => (e === 'connected' || e === 'reconnecting' ? 'reconnecting' : e));
      }
    } else if (m.type === 'ended') {
      setErreur(
        { refused: 'Appel refusé.', failed: 'Connexion audio impossible (réseau).', remote: 'Appel terminé.' }[m.reason] || ''
      );
      setEtat('ended');
    } else if (m.type === 'error') {
      setErreur(m.message);
      setEtat('error');
    }
  };

  const raccrocher = () => {
    Vibration.cancel();
    if (config) webRef.current?.injectJavaScript('window.hangup && window.hangup(); true;');
    setEtat('ended');
  };

  const basculerMicro = () => {
    const next = !muted;
    setMuted(next);
    webRef.current?.injectJavaScript(`window.setMuted && window.setMuted(${next}); true;`);
  };

  const libelle = {
    incoming: 'Appel entrant…',
    preparing: 'Préparation…',
    ringing: 'Sonnerie…',
    connecting: 'Connexion…',
    reconnecting: 'Reconnexion…',
    connected: fmt(secondes),
    ending: 'Refus…',
    ended: erreur || 'Appel terminé',
    error: erreur,
  }[etat];

  return (
    <View style={[styles.container, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 }]}>
      <View style={styles.badge}>
        <Ionicons name="lock-closed" size={12} color="#10b981" />
        <Text style={styles.badgeText}>{tr('APPEL INTERNE CHIFFRÉ')}</Text>
      </View>

      <View style={styles.centre}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={54} color="#ffffff" />
        </View>
        <Text style={styles.nom} numberOfLines={1}>
          {tr(nom)}
        </Text>
        <View style={styles.etatLigne}>
          {['preparing', 'connecting', 'ringing', 'reconnecting'].includes(etat) && <ActivityIndicator size="small" color="#94a3b8" />}
          <Text style={[styles.etat, etat === 'error' && styles.etatErreur]}>{tr(libelle)}</Text>
        </View>
      </View>

      {etat === 'incoming' ? (
        <View style={styles.controls}>
          <TouchableOpacity
            style={[styles.roundBtn, styles.rouge]}
            onPress={() => demarrer({ refuse: true })}
            accessibilityLabel={tr('Refuser l\'appel')}
          >
            <Ionicons name="call" size={30} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.roundBtn, styles.vert]}
            onPress={() => demarrer()}
            accessibilityLabel={tr('Répondre')}
          >
            <Ionicons name="call" size={30} color="#fff" />
          </TouchableOpacity>
        </View>
      ) : etat === 'ended' || etat === 'error' ? (
        <View style={styles.controls}>
          <TouchableOpacity style={[styles.roundBtn, styles.gris]} onPress={fermer} accessibilityLabel={tr('Fermer')}>
            <Ionicons name="close" size={30} color="#fff" />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.controls}>
          <TouchableOpacity
            style={[styles.smallBtn, muted && styles.micCoupe]}
            onPress={basculerMicro}
            accessibilityLabel={muted ? tr('Réactiver le micro') : tr('Couper le micro')}
          >
            <Ionicons name={muted ? 'mic-off' : 'mic'} size={24} color={muted ? '#0f172a' : '#fff'} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.roundBtn, styles.rouge]} onPress={raccrocher} accessibilityLabel={tr('Raccrocher')}>
            <Ionicons name="call" size={30} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
          </TouchableOpacity>
        </View>
      )}

      {/* Moteur WebRTC invisible */}
      {!!config && (
        <View style={styles.invisible}>
          <WebView
            ref={webRef}
            source={{ html: buildCallHtml(config), baseUrl: 'https://localhost' }}
            originWhitelist={['https://localhost']}
            onMessage={onMessage}
            javaScriptEnabled
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback
            mediaCapturePermissionGrantType="grant"
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center' },
  etatLigne: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  etatErreur: { color: '#f87171' },
  rouge: { backgroundColor: '#ef4444' },
  vert: { backgroundColor: '#10b981' },
  gris: { backgroundColor: '#334155' },
  micCoupe: { backgroundColor: '#f8fafc' },
  invisible: { width: 1, height: 1, opacity: 0 },
  container: { flex: 1, backgroundColor: '#0b1329', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(16,185,129,0.12)',
  },
  badgeText: { color: '#10b981', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#1e3a5f',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'rgba(56,189,248,0.3)',
  },
  nom: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 20, maxWidth: 300 },
  etat: { color: '#94a3b8', fontSize: 15, fontWeight: '600' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 36 },
  roundBtn: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  smallBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
