import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Avatar, Empty, Star } from '../../components/ui';
import { platformName, searchKey } from '../../lib/schedule';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

const ALL = 'すべて';
const FAV = 'お気に入り';

export default function StreamersScreen() {
  const c = useTheme();
  const { streamers, favorites, live } = useStore();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState(ALL);
  const groups = useMemo(() => [ALL, FAV, ...new Set(streamers.map((s) => s.org))], [streamers]);
  const liveIds = useMemo(() => new Set(live.map((b) => b.streamerId)), [live]);
  const key = searchKey(query);
  const list = streamers.filter(
    (s) =>
      (group === ALL || (group === FAV ? favorites.has(s.id) : s.org === group)) &&
      (!key || searchKey(s.name + s.org + s.channels.map((x) => (x.platform === 'youtube' ? '' : x.id)).join(' ')).includes(key)),
  );
  return (
    <>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="名前や所属で探す"
        placeholderTextColor={c.sub}
        accessibilityLabel="配信者を探す"
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
        style={[styles.search, { backgroundColor: c.sunken, color: c.text }]}
      />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.groups} keyboardShouldPersistTaps="handled">
          {groups.map((g) => {
            const on = g === group;
            return (
              <Pressable
                key={g}
                onPress={() => setGroup(g)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.group, { backgroundColor: on ? c.accent : c.sunken }]}
              >
                <Text style={[styles.groupText, { color: on ? c.onAccent : c.text }]}>{g}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        data={list}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={<Text style={[styles.count, { color: c.sub }]}>{list.length}人</Text>}
        ListEmptyComponent={<Empty title="見つかりませんでした" body="別の名前や所属でお試しください。" />}
        renderItem={({ item: s }) => (
          <View style={[styles.row, { borderBottomColor: c.line }]}>
            <Link href={{ pathname: '/streamer/[id]', params: { id: s.id } }} asChild>
              <Pressable accessibilityRole="button" style={styles.person}>
                <Avatar streamer={s} />
                <View style={styles.body}>
                  <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text style={[styles.sub, { color: c.sub }]} numberOfLines={1}>
                    {liveIds.has(s.id) && <Text style={{ color: c.live, fontWeight: '700' }}>配信中 </Text>}
                    {[...new Set(s.channels.map((x) => platformName[x.platform]))].join('、')}
                  </Text>
                </View>
              </Pressable>
            </Link>
            <Star id={s.id} name={s.name} />
          </View>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  search: { minHeight: 44, borderRadius: 10, paddingHorizontal: 14, fontSize: 16, marginHorizontal: 16, marginTop: 8 },
  groups: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  group: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10 },
  groupText: { fontSize: 14, fontWeight: '600' },
  count: { fontSize: 13, paddingHorizontal: 16, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  person: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  body: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: '700' },
  sub: { fontSize: 13, marginTop: 2 },
});
