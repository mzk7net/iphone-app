import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findLinks, run } from './update.mjs';

const now = Date.parse('2026-12-27T09:00:00Z');
const iso = (min) => new Date(now + min * 60000).toISOString();
const streamers = [
  { id: 'a', name: 'A', org: 'X', channels: [{ platform: 'twitch', id: 'Alpha' }, { platform: 'youtube', id: 'UCaaa' }] },
  { id: 'b', name: 'B', org: 'X', channels: [{ platform: 'twitch', id: 'beta' }, { platform: 'twitcasting', id: 'c:beta' }] },
];
const env = { YOUTUBE_API_KEY: 'k', TWITCH_CLIENT_ID: 'i', TWITCH_CLIENT_SECRET: 's', TWITCASTING_CLIENT_ID: 'i', TWITCASTING_CLIENT_SECRET: 's' };
const vid = (id, live, title, t, duration = 'P0D') => ({ id, snippet: { channelId: 'UCaaa', liveBroadcastContent: live, title }, liveStreamingDetails: t, contentDetails: { duration } });
const videos = {
  v1: vid('v1', 'upcoming', '予定', { scheduledStartTime: iso(120) }),
  v2: vid('v2', 'upcoming', '【𝔽𝕣𝕖𝕖 ℂ𝕙𝕒𝕥】', { scheduledStartTime: iso(600) }),
  v3: vid('v3', 'live', '生', { actualStartTime: iso(-30) }),
  v4: vid('v4', 'none', '動画', undefined, 'PT5M'),
  v5: vid('v5', 'upcoming', 'プレミア', { scheduledStartTime: iso(60) }, 'PT3M'),
};
let calls;
function mock(over = {}) {
  calls = [];
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    const path = u.hostname + u.pathname;
    calls.push(path + u.search);
    for (const [k, f] of Object.entries(over)) if (path.includes(k)) return f(u);
    const j = (b, status = 200) => new Response(JSON.stringify(b), { status });
    if (path.endsWith('/playlistItems')) return j({ items: Object.keys(videos).map((videoId) => ({ contentDetails: { videoId } })) });
    if (path.endsWith('/videos')) return j({ items: u.searchParams.get('id').split(',').map((i) => videos[i]) });
    if (path.endsWith('/channels')) return j({ items: [{ id: 'UCaaa', snippet: { description: 'https://www.twitch.tv/alpha https://kick.com/alpha', thumbnails: { medium: { url: 'yt.png' } } } }] });
    if (path.endsWith('/token')) return j({ access_token: 't' });
    if (path.endsWith('/users')) return j({ data: [{ id: '1', login: 'alpha', profile_image_url: 'a.png', description: '' }, { id: '2', login: 'beta', profile_image_url: '', description: '' }] });
    if (path.endsWith('/streams')) return j({ data: [{ user_id: '1', type: 'live', title: 'Twitch生', started_at: iso(-10), game_name: 'GTA' }] });
    if (path.endsWith('/schedule')) {
      if (u.searchParams.get('broadcaster_id') === '2') return j({ message: 'none' }, 404);
      const s = (id, min, x = {}) => ({ id, start_time: iso(min), title: id, category: null, canceled_until: null, ...x });
      return j({ data: { segments: [s('soon', 5), s('ok', 300), s('cancel', 400, { canceled_until: iso(500) }), s('off', 310, { title: '配信お休み💤' }), s('holiday', 320, { title: '冬休み雑談' }), s('far', 60 * 24 * 20), s('vac', 60 * 24 * 3)], vacation: { start_time: iso(60 * 24 * 2), end_time: iso(60 * 24 * 4) } } });
    }
    if (path.endsWith('/current_live')) return j({ error: {} }, 404);
    if (path.endsWith('/upcoming_live_schedules')) return j({ live_schedules: [{ id: 'p', start_at: (now + 3600e3) / 1000, title: 'キャス' }] });
    throw new Error(`unexpected ${path}`);
  };
}
const go = (o = {}) => run({ streamers, env, now, delay: 0, ...o });

test('予定と配信中をまとめ、不要なものを除く', async () => {
  mock();
  const { schedule } = await go();
  assert.deepEqual(schedule.items.map((i) => i.id), ['youtube:v3', 'twitch:live:alpha', 'twitcasting:plan:p', 'youtube:v5', 'youtube:v1', 'twitch:ok', 'twitch:holiday']);
  assert.equal(schedule.items.find((i) => i.id === 'youtube:v5').premiere, true);
  assert.equal(schedule.items.find((i) => i.id === 'youtube:v1').premiere, undefined);
  assert.equal(schedule.streamers[0].avatar, 'a.png');
  assert.deepEqual(schedule.streamers[0].links, [{ platform: 'kick', url: 'https://kick.com/alpha' }]);
  assert.ok(calls.some((c) => c.includes('users/c%3Abeta/current_live')));
});

test('1時間以内の2回目は、終わった動画と全チャンネルの確認を省く', async () => {
  mock();
  const first = await go();
  calls = [];
  const second = await go({ state: JSON.parse(JSON.stringify(first.state)), previous: first.schedule, now: now + 20 * 60000 });
  assert.ok(!calls.some((c) => /playlistItems|helix\/schedule|helix\/users|upcoming_live/.test(c)));
  assert.ok(!calls.find((c) => c.includes('/videos')).includes('v4'));
  assert.equal(second.schedule.items.filter((i) => i.status === 'upcoming').length, 5);
  calls = [];
  await go({ state: second.state, previous: second.schedule, now: now + 60 * 60000 });
  assert.ok(calls.some((c) => c.includes('playlistItems')));
  assert.ok(!calls.find((c) => c.includes('/videos')).includes('v4'));
});

test('片方が失敗しても前回の予定を残し、キーを漏らさない', async () => {
  mock();
  const first = await go();
  mock({ googleapis: () => new Response(JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }] } }), { status: 403 }) });
  const later = await go({ state: first.state, previous: first.schedule, now: now + 61 * 60000 });
  assert.equal(later.schedule.sources.youtube.state, 'error');
  assert.equal(later.schedule.sources.youtube.message, 'YouTube: HTTP 403 quotaExceeded');
  assert.deepEqual(later.schedule.items.filter((i) => i.platform === 'youtube').map((i) => i.id), ['youtube:v5', 'youtube:v1']);
  assert.equal(later.schedule.sources.twitch.state, 'ok');
});

test('キーが無いサービスは対象外になる', async () => {
  mock();
  const { schedule } = await go({ env: {} });
  assert.deepEqual(schedule.items, []);
  assert.equal(schedule.sources.twitch.state, 'off');
  assert.equal(schedule.streamers.length, 2);
  assert.equal(calls.length, 0);
});

test('プロフィールから配信サイトのリンクを拾う', () => {
  assert.deepEqual(findLinks('https://live.nicovideo.jp/watch/co12 tiktok.com/@a.b').map((l) => l.platform), ['niconico', 'tiktok']);
});
