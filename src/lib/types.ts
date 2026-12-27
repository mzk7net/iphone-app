export type Platform = 'youtube' | 'twitch' | 'twitcasting';

export type Streamer = {
  id: string;
  name: string;
  org: string;
  channels: { platform: Platform; id: string }[];
  avatar?: string;
  links?: { platform: string; url: string }[];
};

export type Item = {
  id: string;
  streamerId: string;
  platform: Platform;
  status: 'live' | 'upcoming';
  title: string;
  start: string;
  url: string;
  category?: string;
  premiere?: boolean;
};

export type Source = { state: 'ok' | 'error' | 'off'; message?: string; updatedAt?: string };

export type Schedule = {
  version: 1;
  updatedAt: string;
  sources: Record<Platform, Source>;
  streamers: Streamer[];
  items: Item[];
};

/** 同じ配信を複数のサービスで流している場合に1つにまとめたもの */
export type Broadcast = {
  id: string;
  streamerId: string;
  status: 'live' | 'upcoming';
  title: string;
  start: string;
  category?: string;
  premiere?: boolean;
  links: { platform: Platform; url: string }[];
};
