import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { tr } from '../i18n';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const fmt = (s) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

function VideoContent({ url }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return (
    <VideoView
      player={player}
      style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.7 }}
      nativeControls
      contentFit="contain"
    />
  );
}

// Lecteur audio compact, réutilisé dans le chat et les réservations
export function AudioPlayerInline({ url, color = '#388e3c', textColor = '#f8fafc', label = 'Message vocal', autoPlay = false }) {
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);

  React.useEffect(() => {
    if (autoPlay) player.play();
  }, [autoPlay, player]);

  React.useEffect(() => {
    if (status.didJustFinish) player.seekTo(0);
  }, [status.didJustFinish, player]);

  const toggle = () => (status.playing ? player.pause() : player.play());
  const progress = status.duration ? Math.min(1, status.currentTime / status.duration) : 0;

  return (
    <View style={styles.audioRow}>
      <TouchableOpacity style={[styles.audioBtn, { backgroundColor: color }]} onPress={toggle}>
        <Ionicons name={status.playing ? 'pause' : 'play'} size={16} color="#ffffff" />
      </TouchableOpacity>
      <View style={styles.flex}>
        <View style={[styles.audioTrack, { backgroundColor: `${textColor}33` }]}>
          <View style={[styles.audioFill, { width: `${progress * 100}%`, backgroundColor: color }]} />
        </View>
        <Text style={[styles.duree, { color: textColor }]}>
          {tr(label)} • {fmt(status.currentTime)}{status.duration ? ` / ${fmt(status.duration)}` : ''}
        </Text>
      </View>
    </View>
  );
}

/**
 * media = { url, type: 'image' | 'video' | 'audio' } | null
 */
export default function MediaLightbox({ media, onClose }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!media} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={[styles.closeBtn, { top: insets.top + 16 }]} onPress={onClose}>
          <Ionicons name="close" size={26} color="#ffffff" />
        </TouchableOpacity>
        {media?.type === 'image' && (
          <Image source={{ uri: media.url }} style={styles.image} contentFit="contain" />
        )}
        {media?.type === 'video' && <VideoContent url={media.url} />}
        {media?.type === 'audio' && (
          <View style={styles.audioCard}>
            <Ionicons name="mic" size={42} color="#388e3c" style={styles.micro} />
            <AudioPlayerInline url={media.url} label={tr('Note vocale')} autoPlay />
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  duree: { fontSize: 11, marginTop: 4, fontWeight: '600' },
  micro: { alignSelf: 'center', marginBottom: 14 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    position: 'absolute',
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  image: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.8,
  },
  audioCard: {
    width: '85%',
    backgroundColor: '#132040',
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: '#23386b',
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 170,
  },
  audioBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  audioFill: {
    height: 4,
    borderRadius: 2,
  },
});
