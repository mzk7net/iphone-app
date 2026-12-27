import type { Broadcast, Item, Platform } from './types.ts';

const SAME_STREAM = 45 * 60_000;

export const platformName: Record<string, string> = {
  youtube: 'YouTube',
  twitch: 'Twitch',
  twitcasting: 'ツイキャス',
  niconico: 'ニコニコ',
  kick: 'Kick',
  openrec: 'OPENREC',
  tiktok: 'TikTok',
};

/** 同じ人の同時配信(YouTubeとTwitchなど)を1件にまとめる */
export function mergeItems(items: Item[]): Broadcast[] {
  const out: Broadcast[] = [];
  for (const i of [...items].sort((a, b) => a.start.localeCompare(b.start))) {
    const twin = out.find(
      (b) =>
        b.streamerId === i.streamerId &&
        b.status === i.status &&
        !b.premiere &&
        !i.premiere &&
        !b.links.some((l) => l.platform === i.platform) &&
        (i.status === 'live' || Math.abs(Date.parse(b.start) - Date.parse(i.start)) <= SAME_STREAM),
    );
    const link = { platform: i.platform, url: i.url };
    if (twin) {
      twin.links.push(link);
      twin.category ??= i.category;
      continue;
    }
    out.push({
      id: i.id,
      streamerId: i.streamerId,
      status: i.status,
      title: i.title,
      start: i.start,
      category: i.category,
      premiere: i.premiere,
      links: [link],
    });
  }
  return out;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const timeOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${pad(d.getMinutes())}`;
};

const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function dayLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  const text = `${d.getMonth() + 1}月${d.getDate()}日(${'日月火水木金土'[d.getDay()]})`;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (dayKey(d) === dayKey(now)) return `今日 ${text}`;
  if (dayKey(d) === dayKey(tomorrow)) return `明日 ${text}`;
  return text;
}

export function groupByDay(list: Broadcast[], now: Date): { title: string; data: Broadcast[] }[] {
  const days = new Map<string, Broadcast[]>();
  for (const b of list) {
    const label = dayLabel(b.start, now);
    days.set(label, [...(days.get(label) ?? []), b]);
  }
  return [...days].map(([title, data]) => ({ title, data }));
}

export function elapsed(iso: string, now: Date): string {
  const min = Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / 60_000));
  return min < 60 ? `${min}分経過` : `${Math.floor(min / 60)}時間${min % 60}分経過`;
}

export const channelUrl = (platform: Platform, id: string) =>
  ({
    youtube: `https://www.youtube.com/channel/${id}`,
    twitch: `https://www.twitch.tv/${id}`,
    twitcasting: `https://twitcasting.tv/${id}`,
  })[platform];

/** 検索用に、カタカナをひらがなへ、全角を半角へそろえる */
export const searchKey = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s・.]/g, '');
