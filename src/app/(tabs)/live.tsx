import { FlatList, RefreshControl } from 'react-native';

import { BroadcastRow, Empty, FavoriteSwitch, Status } from '../../components/ui';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

export default function LiveScreen() {
  const c = useTheme();
  const { live, byId, favorites, onlyFavorites, ready, refreshing, refresh } = useStore();
  return (
    <>
      <FavoriteSwitch />
      <FlatList
        data={live.filter((b) => !onlyFavorites || favorites.has(b.streamerId))}
        keyExtractor={(b) => b.id}
        renderItem={({ item }) => <BroadcastRow item={item} streamer={byId.get(item.streamerId)!} />}
        ListHeaderComponent={<Status />}
        ListEmptyComponent={
          ready && !refreshing ? (
            <Empty title="配信中の人はいません" body={onlyFavorites ? '「すべて」に切り替えると、ほかの人の配信も見られます。' : '配信が始まると、ここに表示されます。'} />
          ) : undefined
        }
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.sub} />}
      />
    </>
  );
}
