import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, BroadcastRow, Empty, openUrl, Star } from '../../components/ui';
import { channelUrl, dayLabel, platformName } from '../../lib/schedule';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

export default function StreamerScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { byId, live, upcoming, now } = useStore();
  const s = byId.get(id);
  if (!s) return <Empty title="配信者が見つかりません" body="一覧から外れた可能性があります。" />;

  const on = live.filter((b) => b.streamerId === id);
  const plans = upcoming.filter((b) => b.streamerId === id);
  const total = (p: string) => s.channels.filter((x) => x.platform === p).length;
  const channels = s.channels.map((x) => ({
    url: channelUrl(x.platform, x.id),
    // 同じサービスに2つあるときは見分けられるよう番号を付ける
    label: platformName[x.platform] + (total(x.platform) > 1 ? ` ${s.channels.filter((y) => y.platform === x.platform).indexOf(x) + 1}` : ''),
  }));
  const others = (s.links ?? []).map((l) => ({ url: l.url, label: `${platformName[l.platform] ?? l.platform}: ${decodeURIComponent(l.url.split('/').pop() ?? '')}` }));

  const linkRow = (l: { url: string; label: string }) => (
    <Pressable
      key={l.url}
      onPress={() => openUrl(l.url)}
      accessibilityRole="link"
      style={({ pressed }) => [styles.link, { borderBottomColor: c.line, opacity: pressed ? 0.5 : 1 }]}
    >
      <Text style={[styles.linkText, { color: c.text }]} numberOfLines={1}>
        {l.label}
      </Text>
      <Ionicons name="open-outline" size={18} color={c.sub} />
    </Pressable>
  );
  const heading = (t: string) => (
    <Text accessibilityRole="header" style={[styles.heading, { color: c.text }]}>
      {t}
    </Text>
  );

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <Stack.Screen options={{ headerRight: () => <Star id={s.id} name={s.name} /> }} />
      <View style={styles.top}>
        <Avatar streamer={s} size={72} />
        <View style={styles.body}>
          <Text style={[styles.name, { color: c.text }]}>{s.name}</Text>
          <Text style={[styles.org, { color: c.sub }]}>{s.org}</Text>
        </View>
      </View>
      {on.map((b) => (
        <BroadcastRow key={b.id} item={b} streamer={s} linked={false} />
      ))}
      {heading('配信予定')}
      {plans.length === 0 && <Empty title="予定の登録はありません" body="YouTubeなどに登録されていない予定は表示できません。配信が始まると「配信中」に出ます。" />}
      {plans.map((b) => (
        <View key={b.id}>
          <Text style={[styles.day, { color: c.sub }]}>{dayLabel(b.start, now)}</Text>
          <BroadcastRow item={b} streamer={s} linked={false} />
        </View>
      ))}
      {heading('配信先')}
      {channels.map(linkRow)}
      {others.length > 0 && heading('プロフィールにあるほかのリンク')}
      {others.map(linkRow)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  body: { flex: 1, minWidth: 0 },
  name: { fontSize: 24, fontWeight: '700' },
  org: { fontSize: 15, marginTop: 2 },
  heading: { fontSize: 17, fontWeight: '700', paddingHorizontal: 16, paddingTop: 24, paddingBottom: 4 },
  day: { fontSize: 14, paddingHorizontal: 16, paddingTop: 12 },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  linkText: { flex: 1, fontSize: 16 },
});
