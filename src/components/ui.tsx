import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { elapsed, platformName, timeOf } from '../lib/schedule';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Broadcast, Platform, Streamer } from '../lib/types';

export const openUrl = (url: string) => {
  if (!url.startsWith('https://')) return;
  Linking.openURL(url).catch(() => Alert.alert('開けませんでした', url));
};

export function Avatar({ streamer, size = 44 }: { streamer: Streamer; size?: number }) {
  const c = useTheme();
  const shape = { width: size, height: size, borderRadius: size / 2, backgroundColor: c.sunken };
  if (streamer.avatar) return <Image source={streamer.avatar} style={shape} transition={120} accessible={false} />;
  return (
    <View style={[shape, styles.center]}>
      <Text style={{ color: c.sub, fontSize: size * 0.4, fontWeight: '600' }}>{[...streamer.name][0]}</Text>
    </View>
  );
}

export function PlatformButtons({ links }: { links: { platform: Platform; url: string }[] }) {
  const c = useTheme();
  return (
    <View style={styles.wrap}>
      {links.map((l) => (
        <Pressable
          key={l.platform}
          onPress={() => openUrl(l.url)}
          hitSlop={{ top: 8, bottom: 8 }}
          accessibilityRole="link"
          accessibilityLabel={`${platformName[l.platform]}で開く`}
          style={({ pressed }) => [styles.pill, { borderColor: c.platform[l.platform], opacity: pressed ? 0.5 : 1 }]}
        >
          <Text style={[styles.pillText, { color: c.platform[l.platform] }]}>{platformName[l.platform]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Star({ id, name }: { id: string; name: string }) {
  const c = useTheme();
  const { favorites, toggleFavorite } = useStore();
  const on = favorites.has(id);
  return (
    <Pressable
      onPress={() => toggleFavorite(id)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${name}を${on ? 'お気に入りから外す' : 'お気に入りに追加'}`}
      style={styles.star}
    >
      <Ionicons name={on ? 'star' : 'star-outline'} size={22} color={on ? c.star : c.sub} />
    </Pressable>
  );
}

export function BroadcastRow({ item, streamer, linked = true }: { item: Broadcast; streamer: Streamer; linked?: boolean }) {
  const c = useTheme();
  const { now } = useStore();
  const live = item.status === 'live';
  const late = !live && Date.parse(item.start) < now.getTime();
  const note = [item.premiere && 'プレミア公開', item.category].filter(Boolean).join(' / ');
  const face = <Avatar streamer={streamer} />;
  return (
    <View style={[styles.row, { borderBottomColor: c.line }]}>
      {!live && (
        <View style={styles.time}>
          <Text style={[styles.timeText, { color: c.text }]}>{timeOf(item.start)}</Text>
          {late && <Text style={[styles.small, { color: c.sub }]}>開始待ち</Text>}
        </View>
      )}
      {linked ? (
        <Link href={{ pathname: '/streamer/[id]', params: { id: streamer.id } }} asChild>
          <Pressable accessibilityRole="button" accessibilityLabel={`${streamer.name}の詳細`}>
            {face}
          </Pressable>
        </Link>
      ) : null}
      <View style={styles.body}>
        <Pressable onPress={() => openUrl(item.links[0].url)} accessibilityRole="link" style={({ pressed }) => pressed && styles.pressed}>
          {linked && (
            <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
              {streamer.name}
            </Text>
          )}
          <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
            {item.title}
          </Text>
          {(live || note !== '') && (
            <Text style={[styles.small, { color: c.sub }]} numberOfLines={1}>
              {live && <Text style={{ color: c.live, fontWeight: '700' }}>配信中 </Text>}
              {[live && elapsed(item.start, now), note].filter(Boolean).join(' / ')}
            </Text>
          )}
        </Pressable>
        <PlatformButtons links={item.links} />
      </View>
    </View>
  );
}

export function FavoriteSwitch() {
  const c = useTheme();
  const { onlyFavorites, setOnlyFavorites } = useStore();
  return (
    <View style={[styles.segment, { backgroundColor: c.sunken }]} accessibilityRole="tablist">
      {[false, true].map((v) => {
        const on = v === onlyFavorites;
        return (
          <Pressable
            key={String(v)}
            onPress={() => setOnlyFavorites(v)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.segmentItem, on && { backgroundColor: c.accent }]}
          >
            <Text style={[styles.segmentText, { color: on ? c.onAccent : c.text }]}>{v ? 'お気に入り' : 'すべて'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 取得の失敗や、まだ使えないサービスを知らせる */
export function Status() {
  const c = useTheme();
  const { schedule, error } = useStore();
  const names = (state: string) =>
    Object.entries(schedule?.sources ?? {})
      .filter(([, s]) => s.state === state)
      .map(([p]) => platformName[p])
      .join('、');
  const failed = names('error');
  const off = names('off');
  const lines = [
    error,
    failed && `${failed}の情報を更新できていません。前回の内容を表示しています。`,
  ].filter(Boolean);
  return (
    <View style={styles.status}>
      {lines.map((l) => (
        <Text key={String(l)} style={[styles.statusText, { color: c.text, backgroundColor: c.sunken }]}>
          {l}
        </Text>
      ))}
      {schedule && (
        <Text style={[styles.small, { color: c.sub }]}>
          {new Date(schedule.updatedAt).getMonth() + 1}/{new Date(schedule.updatedAt).getDate()} {timeOf(schedule.updatedAt)} 時点の情報
          {off ? `(${off}は未設定)` : ''}
        </Text>
      )}
    </View>
  );
}

export function Empty({ title, body }: { title: string; body: string }) {
  const c = useTheme();
  return (
    <View style={styles.empty}>
      <Text style={[styles.name, { color: c.text }]}>{title}</Text>
      <Text style={[styles.title, { color: c.sub }]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  pill: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 13, fontWeight: '600' },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  time: { width: 58 },
  timeText: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  body: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: '700' },
  title: { fontSize: 15, lineHeight: 21, marginTop: 2 },
  small: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  segment: { flexDirection: 'row', borderRadius: 10, padding: 3, marginHorizontal: 16, marginVertical: 8 },
  segmentItem: { flex: 1, minHeight: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 15, fontWeight: '600' },
  status: { paddingHorizontal: 16, paddingVertical: 6, gap: 6 },
  statusText: { fontSize: 14, lineHeight: 20, padding: 12, borderRadius: 10, overflow: 'hidden' },
  empty: { paddingHorizontal: 16, paddingVertical: 16, gap: 4 },
});
