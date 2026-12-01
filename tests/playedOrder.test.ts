import { test } from 'node:test';
import assert from 'node:assert/strict';
import { logWithMatch, logWithoutMatch, parseMatchLog, playedWeights } from '../src/utils/playedOrder.ts';

// The order «Matches» (Ángela, 1/12): every match counts, and a match weighs half for each month
// that passes. With a group, only that group's matches.

const near = (actual: number | undefined, expected: number) => assert.ok(Math.abs((actual ?? 0) - expected) < 0.01, `${actual} ≈ ${expected}`);

test('a match weighs one today, half a month later and a quarter two months later', () => {
  const log = [
    { date: '2026-12-01', groupId: 'martes', playerIds: ['1'] },
    { date: '2026-10-31', groupId: 'martes', playerIds: ['2'] },
    { date: '2026-09-30', groupId: 'martes', playerIds: ['3'] },
  ];
  const weights = playedWeights(log, null, '2026-12-01');
  near(weights.get('1'), 1);
  near(weights.get('2'), 0.5);
  near(weights.get('3'), 0.25);
  assert.equal(weights.get('4'), undefined, 'never played: no weight');
});

test('whoever comes often lately goes above whoever played a lot long ago, and above a newcomer', () => {
  const weekly = (from: string, weeks: number, ids: string[]) =>
    Array.from({ length: weeks }, (_, index) => {
      const day = new Date(`${from}T12:00:00Z`);
      day.setUTCDate(day.getUTCDate() - 7 * index);
      return { date: day.toISOString().slice(0, 10), groupId: '', playerIds: ids };
    });
  const log = [
    ...weekly('2026-12-01', 8, ['regular']), // every week for two months
    ...weekly('2026-08-01', 30, ['before']), // 30 matches, but four months ago and more
    ...weekly('2026-12-01', 2, ['new']), // only the last two
  ];
  const weights = playedWeights(log, null, '2026-12-01');
  const order = ['before', 'new', 'regular'].sort((a, b) => (weights.get(b) ?? 0) - (weights.get(a) ?? 0));
  assert.deepEqual(order, ['regular', 'new', 'before']);
});

test('with a group, only its matches count; a day still to come weighs as today; a broken day does not count', () => {
  const log = [
    { date: '2026-12-01', groupId: 'martes', playerIds: ['1', '2'] },
    { date: '2026-12-01', groupId: 'jueves', playerIds: ['2', '3'] },
    { date: '2026-12-08', groupId: 'martes', playerIds: ['3'] },
    { date: '2026-13-01', groupId: 'martes', playerIds: ['4'] },
  ];
  const martes = playedWeights(log, 'martes', '2026-12-01');
  assert.deepEqual([...martes.keys()].sort(), ['1', '2', '3']);
  near(martes.get('2'), 1);
  near(martes.get('3'), 1);
  near(playedWeights(log, null, '2026-12-01').get('2'), 2);
  assert.equal(playedWeights(log, null, 'not a day').size, 0);
});

test('the log as readAll sends it: entries without a day or players are left out, ids once each', () => {
  assert.equal(parseMatchLog(undefined), null, 'a backend that does not send it');
  assert.deepEqual(parseMatchLog([]), []);
  assert.deepEqual(
    parseMatchLog([
      { date: '2026-12-01', groupId: 'martes', playerIds: ['1', ' 2', '2', ''] },
      { date: '2026-12-01', playerIds: [] },
      { groupId: 'martes', playerIds: ['3'] },
      null,
      { date: '2026-11-24', playerIds: [5] },
    ]),
    [
      { date: '2026-12-01', groupId: 'martes', playerIds: ['1', '2'] },
      { date: '2026-11-24', groupId: '', playerIds: ['5'] },
    ],
  );
});

// The copy on the device follows a match saved or deleted here, so the next opening is already in order.
test('the saved log follows a match saved or deleted here: replaced where it was, added at the end, or taken out', () => {
  const log = [
    { matchId: 'a', date: '2026-11-10', groupId: 'martes', playerIds: ['1', '2'] },
    { matchId: 'b', date: '2026-11-17', groupId: 'martes', playerIds: ['3'] },
  ];
  const edited = logWithMatch(log, { matchId: 'a', date: '2026-11-10', groupId: 'jueves', players: [{ playerId: '1' }, { playerId: '4' }] });
  assert.deepEqual(edited, [
    { matchId: 'a', date: '2026-11-10', groupId: 'jueves', playerIds: ['1', '4'] },
    { matchId: 'b', date: '2026-11-17', groupId: 'martes', playerIds: ['3'] },
  ]);
  const added = logWithMatch(log, { matchId: 'c', date: '2026-11-24', groupId: '', players: [{ playerId: '5' }] });
  assert.deepEqual(added.map((entry) => (entry as { matchId: string }).matchId), ['a', 'b', 'c']);
  assert.deepEqual(logWithoutMatch(log, 'a'), [log[1]]);
  assert.deepEqual(parseMatchLog(added)?.[2], { matchId: 'c', date: '2026-11-24', groupId: '', playerIds: ['5'] }, 'the id goes through the parse');
});
