import { useMemo } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text } from 'react-native';

import { BroadcastRow, Empty, FavoriteSwitch, Status } from '../../components/ui';
import { groupByDay } from '../../lib/schedule';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

export default function ScheduleScreen() {
  const c = useTheme();
  const { upcoming, byId, favorites, onlyFavorites, now, ready, refreshing, refresh } = useStore();
  const sections = useMemo(
    () => groupByDay(upcoming.filter((b) => !onlyFavorites || favorites.has(b.streamerId)), now),
    [upcoming, favorites, onlyFavorites, now],
  );
  return (
    <>
      <FavoriteSwitch />
      <SectionList
        sections={sections}
        keyExtractor={(b) => b.id}
        renderItem={({ item }) => <BroadcastRow item={item} streamer={byId.get(item.streamerId)!} />}
        renderSectionHeader={({ section }) => (
          <Text accessibilityRole="header" style={[styles.day, { color: c.text, backgroundColor: c.bg }]}>
            {section.title}
          </Text>
        )}
        stickySectionHeadersEnabled
        ListHeaderComponent={<Status />}
        ListEmptyComponent={
          ready && !refreshing ? (
            onlyFavorites && favorites.size === 0 ? (
              <Empty title="お気に入りがまだありません" body="「配信者」で星を押すと、その人の予定だけをここで見られます。" />
            ) : (
              <Empty title="登録されている予定はありません" body="配信者が予定を登録すると、ここに表示されます。" />
            )
          ) : undefined
        }
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.sub} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  day: { fontSize: 17, fontWeight: '700', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
});
