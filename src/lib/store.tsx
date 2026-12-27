import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform as OS } from 'react-native';

import bundled from '../../data/streamers.json';
import config from '../config.json';
import { mergeItems } from './schedule';
import type { Broadcast, Schedule, Streamer } from './types';

const CACHE = 'schedule.v1';
const FAVORITES = 'favorites.v1';
const ONLY = 'onlyFavorites.v1';
const REFRESH_EVERY = 5 * 60_000;

type Store = {
  now: Date;
  schedule: Schedule | null;
  streamers: Streamer[];
  byId: Map<string, Streamer>;
  live: Broadcast[];
  upcoming: Broadcast[];
  favorites: Set<string>;
  onlyFavorites: boolean;
  ready: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  toggleFavorite: (id: string) => void;
  setOnlyFavorites: (v: boolean) => void;
};

const Context = createContext<Store | null>(null);

const isSchedule = (v: unknown): v is Schedule => {
  const s = v as Schedule | null;
  return s?.version === 1 && Array.isArray(s.items) && Array.isArray(s.streamers);
};

const save = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});

export function StoreProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(() => new Date());
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [onlyFavorites, setOnly] = useState(false);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    if (!config.dataUrl) {
      setError('配信予定の取得先がまだ設定されていません。');
      return;
    }
    busy.current = true;
    setRefreshing(true);
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 15_000);
    try {
      const res = await fetch(`${config.dataUrl}?t=${Math.floor(Date.now() / 60_000)}`, { signal: stop.signal });
      if (!res.ok) throw new Error(String(res.status));
      const next: unknown = await res.json();
      if (!isSchedule(next)) throw new Error('format');
      setSchedule(next);
      setError(null);
      save(CACHE, next);
    } catch {
      setError('最新の予定を取得できませんでした。電波の良い場所で、画面を下に引っ張ってください。');
    } finally {
      clearTimeout(timer);
      busy.current = false;
      setRefreshing(false);
      setNow(new Date());
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [cache, fav, only] = await Promise.all([CACHE, FAVORITES, ONLY].map((k) => AsyncStorage.getItem(k)));
        if (!alive) return;
        const old: unknown = cache ? JSON.parse(cache) : null;
        if (isSchedule(old)) setSchedule((s) => s ?? old);
        if (fav) setFavorites(new Set(JSON.parse(fav)));
        if (only) setOnly(JSON.parse(only) === true);
      } catch {
        // 保存内容が読めないときは初期状態から始める
      }
      if (!alive) return;
      setReady(true);
      refresh();
    })();
    const tick = setInterval(() => setNow(new Date()), 60_000);
    const poll = setInterval(() => AppState.currentState === 'active' && refresh(), REFRESH_EVERY);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      alive = false;
      clearInterval(tick);
      clearInterval(poll);
      sub.remove();
    };
  }, [refresh]);

  const toggleFavorite = useCallback((id: string) => {
    if (OS.OS === 'ios') Haptics.selectionAsync().catch(() => {});
    setFavorites((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      save(FAVORITES, [...next]);
      return next;
    });
  }, []);

  const setOnlyFavorites = useCallback((v: boolean) => {
    setOnly(v);
    save(ONLY, v);
  }, []);

  const data = useMemo(() => {
    // 参加者一覧はアプリにも入っているので、取得前でも配信者を表示できる
    const streamers = schedule?.streamers.length ? schedule.streamers : (bundled as Streamer[]);
    const byId = new Map(streamers.map((s) => [s.id, s]));
    const all = mergeItems((schedule?.items ?? []).filter((i) => byId.has(i.streamerId)));
    return {
      streamers,
      byId,
      live: all.filter((b) => b.status === 'live').sort((a, b) => b.start.localeCompare(a.start)),
      upcoming: all.filter((b) => b.status === 'upcoming'),
    };
  }, [schedule]);

  const value = { now, schedule, favorites, onlyFavorites, ready, refreshing, error, refresh, toggleFavorite, setOnlyFavorites, ...data };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useStore(): Store {
  const s = useContext(Context);
  if (!s) throw new Error('StoreProvider がありません');
  return s;
}
