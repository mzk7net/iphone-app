import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayLabel, elapsed, groupByDay, mergeItems, searchKey } from '../src/lib/schedule.ts';

const at = (h, m = 0) => new Date(2026, 11, 27, h, m).toISOString();
const item = (id, streamerId, platform, start, x = {}) => ({ id, streamerId, platform, status: 'upcoming', title: id, start, url: id, ...x });

test('同じ人の同時配信だけをまとめる', () => {
  const r = mergeItems([
    item('1', 'a', 'youtube', at(20)),
    item('2', 'a', 'twitch', at(20, 15)),
    item('3', 'a', 'twitch', at(23)),
    item('4', 'b', 'twitch', at(20)),
    item('5', 'a', 'youtube', at(23), { premiere: true }),
  ]);
  assert.deepEqual(r.map((b) => b.links.length), [2, 1, 1, 1]);
});

test('配信中は開始時刻が離れていてもまとめる', () => {
  assert.equal(mergeItems([item('1', 'a', 'youtube', at(12), { status: 'live' }), item('2', 'a', 'twitch', at(15), { status: 'live' })]).length, 1);
});

test('日付の見出し', () => {
  const now = new Date(2026, 11, 31, 22);
  assert.equal(dayLabel(new Date(2026, 11, 31, 23).toISOString(), now), '今日 12月31日(木)');
  assert.equal(dayLabel(new Date(2027, 0, 1, 0, 5).toISOString(), now), '明日 1月1日(金)');
  assert.equal(groupByDay(mergeItems([item('1', 'a', 'twitch', at(1)), item('2', 'b', 'twitch', at(5))]), now).length, 1);
  assert.equal(elapsed(at(10), new Date(2026, 11, 27, 11, 5)), '1時間5分経過');
});

test('カタカナでもひらがなでも検索できる', () => {
  assert.equal(searchKey('エクス・アルビオ'), searchKey('えくすあるびお'));
});
