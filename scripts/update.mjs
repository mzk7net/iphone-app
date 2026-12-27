// 配信予定と配信中の情報を集めて schedule.json を作る。GitHub Actionsから定期的に実行される。
// 使い方: node scripts/update.mjs <出力フォルダ>  (前回の state.json / schedule.json があれば引き継ぐ)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const FULL_INTERVAL = 55 * MIN; // YouTubeの1日の上限(10,000)に収めるため、全チャンネルの確認は約1時間ごと
const PROFILE_INTERVAL = 23 * HOUR;
const FREE_CHAT = /フリーチャット|ふりーちゃっと|free\s*chat|フリチャ|スケジュール置き場/i;

// 休みの告知だけの予定。「冬休み雑談」のような普通の配信は残す
const DAY_OFF = /^\P{L}*(配信)?(は)?(お休み|休み|おやすみ|休配信日?|off)\P{L}*$/iu;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

async function pool(list, size, fn) {
  const queue = [...list];
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      while (queue.length) await fn(queue.shift());
    }),
  );
}

// 404は「登録なし」の意味で使われるので null を返す。URLにはキーが含まれるためエラー文に入れない。
async function getJson(label, url, headers = {}) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
    } catch {
      if (attempt < 2) {
        await sleep(1000 * (attempt + 1));
        continue;
      }
      throw new Error(`${label}: 通信できませんでした`);
    }
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      await sleep(res.status === 429 ? 15_000 : 1000 * (attempt + 1));
      continue;
    }
    const body = await res.json().catch(() => null);
    const reason = body?.error?.errors?.[0]?.reason ?? body?.message ?? '';
    throw new Error(`${label}: HTTP ${res.status} ${reason}`.trim());
  }
}

const channelsOf = (streamers, platform) =>
  streamers.flatMap((s) => s.channels.filter((c) => c.platform === platform).map((c) => ({ streamerId: s.id, id: c.id })));

// ---- YouTube ----
async function youtube({ streamers, key, state, now, full, profile }) {
  const channels = channelsOf(streamers, 'youtube');
  const owner = new Map(channels.map((c) => [c.id, c.streamerId]));
  const api = (path, params) =>
    getJson('YouTube', `https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key })}`);
  const y = (state.youtube ??= { done: [], active: [] });
  let ids = new Set(y.active);
  let seen = null;

  if (full) {
    const done = new Set(y.done);
    seen = new Set();
    await pool(channels, 8, async (c) => {
      const res = await api('playlistItems', {
        part: 'contentDetails',
        playlistId: `UU${c.id.slice(2)}`,
        maxResults: '15',
      });
      for (const v of res?.items ?? []) {
        const id = v.contentDetails.videoId;
        seen.add(id);
        if (!done.has(id)) ids.add(id);
      }
    });
  }

  const items = [];
  const active = [];
  const finished = [];
  for (const part of chunk([...ids], 50)) {
    const res = await api('videos', { part: 'snippet,liveStreamingDetails,contentDetails', id: part.join(','), maxResults: '50' });
    for (const v of res?.items ?? []) {
      const streamerId = owner.get(v.snippet.channelId);
      const live = v.snippet.liveBroadcastContent;
      const t = v.liveStreamingDetails ?? {};
      if (!streamerId || (live !== 'live' && live !== 'upcoming')) {
        finished.push(v.id);
        continue;
      }
      active.push(v.id);
      const start = live === 'live' ? (t.actualStartTime ?? t.scheduledStartTime) : t.scheduledStartTime;
      if (!start) continue;
      const wait = Date.parse(start) - now;
      if (live === 'upcoming' && (FREE_CHAT.test(v.snippet.title.normalize('NFKC')) || wait > 60 * DAY || wait < -6 * HOUR)) continue;
      items.push({
        id: `youtube:${v.id}`,
        streamerId,
        platform: 'youtube',
        status: live,
        title: v.snippet.title,
        start: new Date(start).toISOString(),
        url: `https://www.youtube.com/watch?v=${v.id}`,
        premiere: !['P0D', undefined].includes(v.contentDetails?.duration) || undefined,
      });
    }
  }
  y.active = active;
  // 次回も一覧に現れるものだけ覚えておけば、終わった動画を何度も調べずに済む
  y.done = seen ? [...new Set([...y.done.filter((id) => seen.has(id)), ...finished])] : [...new Set([...y.done, ...finished])];

  if (profile) {
    for (const part of chunk(channels, 50)) {
      const res = await api('channels', { part: 'snippet', id: part.map((c) => c.id).join(','), maxResults: '50' });
      for (const c of res?.items ?? []) {
        const p = (state.profiles[owner.get(c.id)] ??= {});
        p.youtubeAvatar ??= null;
        p.youtubeAvatar = c.snippet.thumbnails?.medium?.url ?? c.snippet.thumbnails?.default?.url ?? p.youtubeAvatar;
        (p.texts ??= {})[`youtube:${c.id}`] = findLinks(c.snippet.description);
      }
    }
  }
  return items;
}

// ---- Twitch ----
async function twitch({ streamers, clientId, clientSecret, state, now, full, profile }) {
  const channels = channelsOf(streamers, 'twitch').map((c) => ({ ...c, login: c.id.toLowerCase() }));
  const tokenRes = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: 'client_credentials' }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!tokenRes.ok) throw new Error(`Twitch: ログイン情報が正しくありません (HTTP ${tokenRes.status})`);
  const { access_token: token } = await tokenRes.json();
  const headers = { Authorization: `Bearer ${token}`, 'Client-Id': clientId };
  const api = (path, pairs) => getJson('Twitch', `https://api.twitch.tv/helix/${path}?${new URLSearchParams(pairs)}`, headers);
  const t = (state.twitch ??= { users: {}, planned: [] });

  if (profile || channels.some((c) => !(c.login in t.users))) {
    for (const part of chunk(channels, 100)) {
      const res = await api('users', part.map((c) => ['login', c.login]));
      const found = new Map((res?.data ?? []).map((u) => [u.login, u]));
      for (const c of part) {
        const u = found.get(c.login);
        t.users[c.login] = u?.id ?? null; // null = 名前の変更や停止で見つからない
        if (!u) continue;
        const p = (state.profiles[c.streamerId] ??= {});
        p.twitchAvatar = u.profile_image_url || null;
        (p.texts ??= {})[`twitch:${c.id}`] = findLinks(u.description);
      }
    }
  }
  const known = channels.filter((c) => t.users[c.login]);

  const live = [];
  for (const part of chunk(known, 100)) {
    const res = await api('streams', [['first', '100'], ...part.map((c) => ['user_id', t.users[c.login]])]);
    for (const s of res?.data ?? []) {
      const c = part.find((x) => t.users[x.login] === s.user_id);
      if (!c || s.type !== 'live') continue;
      live.push({
        id: `twitch:live:${c.login}`,
        streamerId: c.streamerId,
        platform: 'twitch',
        status: 'live',
        title: s.title || '(タイトルなし)',
        start: new Date(s.started_at).toISOString(),
        url: `https://www.twitch.tv/${c.id}`,
        category: s.game_name || undefined,
      });
    }
  }

  if (full) {
    const planned = [];
    await pool(known, 8, async (c) => {
      const res = await api('schedule', { broadcaster_id: t.users[c.login], first: '25' });
      const vac = res?.data?.vacation;
      for (const s of res?.data?.segments ?? []) {
        const at = Date.parse(s.start_time);
        if (s.canceled_until || at > now + 14 * DAY || DAY_OFF.test((s.title ?? '').normalize('NFKC'))) continue;
        if (vac && at >= Date.parse(vac.start_time) && at < Date.parse(vac.end_time)) continue;
        planned.push({
          id: `twitch:${s.id}`,
          streamerId: c.streamerId,
          platform: 'twitch',
          status: 'upcoming',
          title: s.title || s.category?.name || '配信予定',
          start: new Date(at).toISOString(),
          url: `https://www.twitch.tv/${c.id}`,
          category: s.category?.name || undefined,
        });
      }
    });
    t.planned = planned;
  }
  return [...live, ...t.planned];
}

// ---- ツイキャス ----
async function twitcasting({ streamers, clientId, clientSecret, state, full, delay = 1050 }) {
  const channels = channelsOf(streamers, 'twitcasting');
  const headers = {
    Accept: 'application/json',
    'X-Api-Version': '2.0',
    Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
  };
  const api = async (path) => {
    await sleep(delay); // 1分あたり60回までの制限を守る
    return getJson('ツイキャス', `https://apiv2.twitcasting.tv/users/${path}`, headers);
  };
  const c0 = (state.twitcasting ??= { planned: [] });
  const live = [];
  const planned = [];
  for (const c of channels) {
    const url = `https://twitcasting.tv/${c.id}`;
    const base = { streamerId: c.streamerId, platform: 'twitcasting' };
    const cur = await api(`${encodeURIComponent(c.id)}/current_live`);
    if (cur?.movie?.is_live) {
      live.push({
        ...base,
        id: `twitcasting:${cur.movie.id}`,
        status: 'live',
        title: cur.movie.title || '(タイトルなし)',
        start: new Date(cur.movie.created * 1000).toISOString(),
        url: cur.movie.link || url,
      });
    }
    if (full) {
      const res = await api(`${encodeURIComponent(c.id)}/upcoming_live_schedules?in_days=30`);
      for (const s of res?.live_schedules ?? []) {
        planned.push({
          ...base,
          id: `twitcasting:plan:${s.id}`,
          status: 'upcoming',
          title: s.title || '配信予定',
          start: new Date(s.start_at * 1000).toISOString(),
          url,
        });
      }
    }
  }
  if (full) c0.planned = planned;
  return [...live, ...c0.planned];
}

// プロフィール文から、ほかの配信サイトへのリンクを拾う
const LINK_PATTERNS = [
  ['twitch', /twitch\.tv\/([A-Za-z0-9_]{3,25})/gi, (m) => `https://www.twitch.tv/${m}`],
  ['twitcasting', /twitcasting\.tv\/((?:[cgf]:)?[A-Za-z0-9_]+)/gi, (m) => `https://twitcasting.tv/${m}`],
  ['niconico', /nicovideo\.jp\/(user\/\d+|watch\/(?:co|ch)\d+)/gi, (m) => (m.startsWith('user') ? `https://www.nicovideo.jp/${m}` : `https://live.nicovideo.jp/${m}`)],
  ['kick', /\bkick\.com\/([A-Za-z0-9_-]+)/gi, (m) => `https://kick.com/${m}`],
  ['openrec', /openrec\.tv\/user\/([A-Za-z0-9_-]+)/gi, (m) => `https://www.openrec.tv/user/${m}`],
  ['tiktok', /tiktok\.com\/(@[A-Za-z0-9_.]+)/gi, (m) => `https://www.tiktok.com/${m}`],
];
export function findLinks(text = '') {
  return LINK_PATTERNS.flatMap(([platform, re, make]) => [...text.matchAll(re)].map((m) => ({ platform, url: make(m[1]) })));
}

function tidy(items, now) {
  const live = items.filter((i) => i.status === 'live');
  return items
    .filter((i) => {
      if (i.status === 'live') return true;
      const at = Date.parse(i.start);
      if (at < now - 2 * HOUR) return false; // 時間を大きく過ぎても始まらなかった予定
      return !live.some((l) => l.streamerId === i.streamerId && l.platform === i.platform && at < now + 10 * MIN);
    })
    .sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}

export async function run({ streamers, state = {}, previous = null, env, now = Date.now(), delay }) {
  state.profiles ??= {};
  state.at ??= {};
  const ids = new Set(streamers.map((s) => s.id));
  const jobs = {
    youtube: { fn: youtube, on: env.YOUTUBE_API_KEY, opt: { key: env.YOUTUBE_API_KEY } },
    twitch: {
      fn: twitch,
      on: env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET,
      opt: { clientId: env.TWITCH_CLIENT_ID, clientSecret: env.TWITCH_CLIENT_SECRET },
    },
    twitcasting: {
      fn: twitcasting,
      on: env.TWITCASTING_CLIENT_ID && env.TWITCASTING_CLIENT_SECRET,
      opt: { clientId: env.TWITCASTING_CLIENT_ID, clientSecret: env.TWITCASTING_CLIENT_SECRET, delay },
    },
  };
  const sources = {};
  const items = [];
  for (const [name, job] of Object.entries(jobs)) {
    if (!job.on) {
      sources[name] = { state: 'off' };
      continue;
    }
    const at = (state.at[name] ??= {});
    const full = now - (at.full ?? 0) >= FULL_INTERVAL;
    const profile = full && now - (at.profile ?? 0) >= PROFILE_INTERVAL;
    try {
      items.push(...(await job.fn({ streamers, state, now, full, profile, ...job.opt })));
      at.ok = now;
      if (full) at.full = now;
      if (profile) at.profile = now;
      sources[name] = { state: 'ok', updatedAt: new Date(now).toISOString() };
    } catch (e) {
      // 失敗したサービスは前回の内容を残す。配信中の表示だけは1時間で消す。
      const fresh = now - (at.ok ?? 0) < HOUR;
      items.push(...(previous?.items ?? []).filter((i) => i.platform === name && ids.has(i.streamerId) && (fresh || i.status !== 'live')));
      sources[name] = { state: 'error', message: e.message, updatedAt: at.ok ? new Date(at.ok).toISOString() : undefined };
    }
  }
  const urlOf = { youtube: 'https://www.youtube.com/channel/', twitch: 'https://www.twitch.tv/', twitcasting: 'https://twitcasting.tv/' };
  const schedule = {
    version: 1,
    updatedAt: new Date(now).toISOString(),
    sources,
    streamers: streamers.map((s) => {
      const p = state.profiles[s.id] ?? {};
      const own = new Set(s.channels.map((c) => (urlOf[c.platform] + c.id).toLowerCase()));
      const links = new Map();
      for (const l of Object.values(p.texts ?? {}).flat()) if (!own.has(l.url.toLowerCase())) links.set(l.url.toLowerCase(), l);
      return { ...s, avatar: p.twitchAvatar ?? p.youtubeAvatar ?? undefined, links: [...links.values()] };
    }),
    items: tidy(items, now),
  };
  return { schedule, state };
}

async function main() {
  const out = process.argv[2] ?? 'out';
  await mkdir(out, { recursive: true });
  const load = (f) => readFile(f, 'utf8').then(JSON.parse).catch(() => null);
  const streamers = JSON.parse(await readFile(new URL('../data/streamers.json', import.meta.url), 'utf8'));
  const { schedule, state } = await run({
    streamers,
    state: (await load(join(out, 'state.json'))) ?? {},
    previous: await load(join(out, 'schedule.json')),
    env: process.env,
  });
  await writeFile(join(out, 'schedule.json'), JSON.stringify(schedule));
  await writeFile(join(out, 'state.json'), JSON.stringify(state));
  const src = Object.entries(schedule.sources);
  const live = schedule.items.filter((i) => i.status === 'live').length;
  console.log(`配信中 ${live}件 / 予定 ${schedule.items.length - live}件`);
  for (const [n, s] of src) {
    if (s.state === 'error') console.log(`::warning::${s.message}`);
    else console.log(`${n}: ${s.state === 'off' ? 'キー未登録のため対象外' : '取得済み'}`);
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
