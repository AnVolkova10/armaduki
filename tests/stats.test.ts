// The stats of Sprint 10 (2/12/2026) without the UI. Every expected number here was worked out by
// hand from the invented matches below, never with the module under test.
process.env.TZ = 'America/Argentina/Buenos_Aires';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Match, MatchPlayer, MatchSide, Role } from '../src/types/index.ts';
import { analyzeDraft } from '../src/utils/matches.ts';
import { DEFAULT_ATTRIBUTES } from '../src/utils/playerFields.ts';
import {
  NO_FILTERS,
  appReview,
  appSummary,
  countedMatches,
  leadersOf,
  playerStats,
  rankPlayers,
  sameName,
  spanOf,
  strongerResult,
  teamStats,
  type PlayerStats,
  type StatsFilters,
} from '../src/utils/stats.ts';

const NICK: Record<string, string> = {
  '1': 'Ana', '2': 'Bea', '3': 'Caro', '4': 'Dani', '5': 'Eli', '6': 'Fio', '7': 'Gabi',
  '8': 'Hebe', '9': 'Isa', '10': 'Juli', '11': 'Kari', '12': 'Lola', '13': 'Mica',
};

function p(id: string, team: MatchSide, extra: Partial<MatchPlayer> = {}, rating = 5, role: Role = 'MID'): MatchPlayer {
  return {
    playerId: id,
    nickname: NICK[id] ?? id,
    team,
    goals: 0,
    conceded: 0,
    errors: 0,
    positives: 0,
    ownGoals: 0,
    bench: false,
    snapshot: { role, rating, attributes: { ...DEFAULT_ATTRIBUTES }, gkWillingness: role === 'GK' ? 'good' : 'no', wantsWith: [], avoidsWith: [] },
    ...extra,
  };
}

function m(matchId: string, date: string, goals: [number | null, number | null], players: MatchPlayer[], extra: Partial<Match> = {}): Match {
  return {
    matchId,
    createdAt: `${date}T22:00:00.000Z`,
    updatedAt: `${date}T22:00:00.000Z`,
    date,
    groupId: 'martes',
    place: '',
    kind: 'mix',
    team1TeamId: '',
    team2TeamId: '',
    rival: '',
    tournament: '',
    team1Goals: goals[0],
    team2Goals: goals[1],
    team1KeeperId: '',
    team2KeeperId: '',
    origin: 'manual',
    stage: '',
    score: null,
    socialSatisfactionPct: null,
    players,
    ...extra,
  };
}

// A season, invented: four mixes on Tuesdays, a friendly on a Thursday between two teams, two
// tournaments with no group (one of them last year, with the rival and the cup written another
// way), and a match with no result yet.
const A = m('A', '2026-11-03', [3, 1], [
  p('1', 1), p('2', 1, { goals: 2, positives: 1 }), p('3', 1, { goals: 1 }), p('4', 1), p('5', 1),
  // Side 2 rotated in goal: its per-player counts from before 30/11 must not count for anyone.
  p('6', 2, { goals: 1, errors: 1, conceded: 2 }), p('7', 2, { conceded: 1 }), p('8', 2), p('9', 2), p('10', 2),
], { team1KeeperId: '1' });
const B = m('B', '2026-11-10', [2, 2], [
  p('1', 1), p('2', 1, { goals: 1 }), p('3', 1), p('6', 1), p('7', 1, { goals: 1 }),
  p('4', 2, { goals: 1 }), p('5', 2, { goals: 1 }), p('8', 2), p('9', 2), p('10', 2),
], { team1KeeperId: '1', team2KeeperId: '8', origin: 'app' });
const C = m('C', '2026-11-17', [0, 0], [
  p('1', 1), p('2', 1), p('3', 1), p('4', 1), p('7', 1),
  p('5', 2), p('6', 2), p('8', 2), p('9', 2), p('10', 2),
], { team1KeeperId: '1', team2KeeperId: '8', origin: 'edited' });
// Six against five, one on the bench: the bench still played.
const D = m('D', '2026-11-24', [1, 4], [
  p('1', 1), p('2', 1, { goals: 1 }), p('3', 1), p('4', 1), p('5', 1), p('7', 1, { bench: true }),
  p('6', 2, { goals: 2, positives: 2 }), p('8', 2), p('9', 2, { goals: 1 }), p('10', 2, { goals: 1 }), p('12', 2),
], { team1KeeperId: '1', team2KeeperId: '8' });
// Kari is a guest of the first team: she counts for it all the same.
const E = m('E', '2026-12-01', [5, 3], [
  p('1', 1), p('2', 1, { goals: 3 }), p('3', 1), p('11', 1, { goals: 1 }), p('12', 1, { goals: 1 }),
  p('4', 2), p('5', 2, { goals: 2 }), p('6', 2, { goals: 1, errors: 2 }), p('8', 2), p('9', 2),
], { kind: 'friendly', team1TeamId: 'norte', team2TeamId: 'sur', team2KeeperId: '8', groupId: 'jueves' });
// A stray row on the rival's side: a tournament notes only ours, so it is not read.
const F = m('F', '2026-12-02', [2, 1], [
  p('1', 1), p('2', 1, { goals: 1 }), p('3', 1, { goals: 1 }), p('10', 1), p('11', 1),
  p('9', 2, { goals: 5 }),
], { kind: 'tournament', team1TeamId: 'norte', rival: 'Los Pumas', tournament: 'Copa Única', team1KeeperId: '1', groupId: '' });
const G = m('G', '2025-10-05', [0, 2], [
  p('1', 1, { nickname: 'Anita' }), p('2', 1), p('3', 1), p('13', 1), p('11', 1),
], { kind: 'tournament', team1TeamId: 'norte', rival: 'los  pumas ', tournament: 'copa unica', team1KeeperId: '1', groupId: '' });
const H = m('H', '2026-12-02', [null, null], [p('1', 1), p('2', 1), p('3', 2), p('4', 2)]);

const SEASON = [H, G, A, D, F, B, E, C];
const TODAY = '2026-12-02';
const ids = (matches: readonly Match[]) => matches.map((match) => match.matchId);
const filters = (change: Partial<StatsFilters>): StatsFilters => ({ ...NO_FILTERS, ...change });
const byId = (lines: readonly PlayerStats[]) => new Map(lines.map((line) => [line.playerId, line]));
const nicks = (lines: readonly PlayerStats[]) => lines.map((line) => line.nickname);

test('only matches with a result count, newest first, within the filters', () => {
  assert.deepEqual(ids(countedMatches(SEASON, NO_FILTERS, TODAY)), ['F', 'E', 'D', 'C', 'B', 'A', 'G']);
  assert.deepEqual(ids(countedMatches(SEASON, filters({ kind: 'tournament' }), TODAY)), ['F', 'G']);
  assert.deepEqual(ids(countedMatches(SEASON, filters({ kind: 'mix' }), TODAY)), ['D', 'C', 'B', 'A']);
  assert.deepEqual(ids(countedMatches(SEASON, filters({ group: 'id:martes' }), TODAY)), ['D', 'C', 'B', 'A']);
  assert.deepEqual(ids(countedMatches(SEASON, filters({ group: 'id:jueves' }), TODAY)), ['E']);
  assert.deepEqual(ids(countedMatches(SEASON, filters({ group: 'none' }), TODAY)), ['F', 'G']);
  assert.deepEqual(ids(countedMatches(SEASON, filters({ range: 'month' }), TODAY)), ['F', 'E']);
  assert.deepEqual(ids(countedMatches(SEASON, filters({ range: 'month' }), '2026-11-30')), ['D', 'C', 'B', 'A']);
  assert.deepEqual(ids(countedMatches(SEASON, filters({ range: 'year' }), TODAY)), ['F', 'E', 'D', 'C', 'B', 'A']);
  const between = filters({ range: 'between', from: '2026-11-10', to: '2026-11-24' });
  assert.deepEqual(ids(countedMatches(SEASON, between, TODAY)), ['D', 'C', 'B']);
  assert.deepEqual(ids(countedMatches(SEASON, { ...between, from: between.to, to: between.from }, TODAY)), ['D', 'C', 'B'], 'typed the other way round');
  assert.deepEqual(ids(countedMatches(SEASON, filters({ range: 'between', from: '2026-11-20' }), TODAY)), ['F', 'E', 'D'], 'open end');
  assert.deepEqual(ids(countedMatches(SEASON, filters({ range: 'between', to: '2025-12-31' }), TODAY)), ['G'], 'open start');
  assert.deepEqual(spanOf(countedMatches(SEASON, NO_FILTERS, TODAY)), { matches: 7, players: 13 });
  assert.deepEqual(spanOf(countedMatches(SEASON, filters({ kind: 'tournament' }), TODAY)), { matches: 2, players: 6 }, 'not the stray row');
});

test('each player: played, won, drawn, lost, goals and the aporte, across the three kinds', () => {
  const lines = byId(playerStats(countedMatches(SEASON, NO_FILTERS, TODAY)));
  const row = (id: string) => {
    const line = lines.get(id)!;
    return [line.played, line.won, line.drawn, line.lost, line.goals, line.positives, line.negatives, line.aporte];
  };
  assert.deepEqual(row('1'), [7, 3, 2, 2, 0, 0, 0, 0]);
  assert.deepEqual(row('2'), [7, 3, 2, 2, 8, 1, 0, 9]);
  assert.deepEqual(row('6'), [5, 1, 2, 2, 4, 2, 3, 3], 'goals plus positives minus negatives');
  assert.deepEqual(row('7'), [4, 0, 2, 2, 1, 0, 0, 1], 'on the bench in D, and D counts');
  assert.deepEqual(row('9'), [5, 1, 2, 2, 1, 0, 0, 1], 'the stray row on the rival side is not read');
  assert.deepEqual(row('10'), [5, 2, 2, 1, 1, 0, 0, 1]);
  assert.deepEqual(row('11'), [3, 2, 0, 1, 1, 0, 0, 1], 'a guest of a team');
  assert.deepEqual(row('12'), [2, 2, 0, 0, 1, 0, 0, 1]);
  assert.equal(lines.get('13')!.nickname, 'Mica', 'someone no longer in the list, with the nickname of that day');
  assert.equal(lines.get('1')!.nickname, 'Ana', 'the nickname of the newest match');
  assert.equal(lines.size, 13);
  assert.deepEqual(ids(lines.get('1')!.matches.map((entry) => entry.match)), ['F', 'E', 'D', 'C', 'B', 'A', 'G']);
});

test('own goals (18/12) are counted apart: never among the goals, nor in the aporte', () => {
  // Invented: two mixes. In the first, Caro (NEGRO) put one in her own goal; in the second, two.
  const first = m('O1', '2026-12-01', [2, 1], [p('2', 1, { goals: 1 }), p('3', 2, { goals: 1, ownGoals: 1 })]);
  const second = m('O2', '2026-12-08', [3, 0], [p('2', 1, { goals: 1 }), p('3', 2, { ownGoals: 2, positives: 1 })]);
  const lines = byId(playerStats(countedMatches([first, second], NO_FILTERS, TODAY)));
  const caro = lines.get('3')!;

  assert.deepEqual([caro.goals, caro.ownGoals, caro.positives, caro.aporte], [1, 3, 1, 2], 'aporte: 1 goal + 1 positive');
  assert.deepEqual(caro.matches.map((entry) => [entry.match.matchId, entry.goals, entry.ownGoals]), [['O2', 0, 2], ['O1', 1, 1]]);
  assert.equal(lines.get('2')!.ownGoals, 0);
});

test('in goal: only a fixed keeper, with the goals of the other side', () => {
  const lines = byId(playerStats(countedMatches(SEASON, NO_FILTERS, TODAY)));
  assert.deepEqual(lines.get('1')!.keeper, { played: 6, conceded: 10, cleanSheets: 1 }, 'not in E, where her side rotated');
  assert.deepEqual(lines.get('8')!.keeper, { played: 4, conceded: 8, cleanSheets: 1 }, 'not in A, where her side rotated');
  assert.deepEqual(lines.get('6')!.keeper, { played: 0, conceded: 0, cleanSheets: 0 }, 'the old per-player count of A is not read');
  assert.deepEqual(lines.get('7')!.keeper, { played: 0, conceded: 0, cleanSheets: 0 });
  assert.deepEqual(
    lines.get('1')!.matches.map((entry) => entry.inGoal),
    [true, false, true, true, true, true, true],
  );
});

test('the orders: won by share with 3 or more, the rest apart; goals; in goal by goals let in per match', () => {
  const lines = playerStats(countedMatches(SEASON, NO_FILTERS, TODAY));
  const won = rankPlayers(lines, 'won');
  assert.deepEqual(nicks(won.ranked), ['Kari', 'Ana', 'Bea', 'Caro', 'Juli', 'Dani', 'Eli', 'Fio', 'Hebe', 'Isa', 'Gabi']);
  assert.deepEqual(nicks(won.fewer), ['Lola', 'Mica'], 'exactly 2 waits apart; exactly 3 is ranked');
  assert.deepEqual(nicks(rankPlayers(lines, 'goals').ranked), ['Bea', 'Fio', 'Eli', 'Caro', 'Lola', 'Kari', 'Gabi', 'Dani', 'Isa', 'Juli', 'Mica', 'Hebe', 'Ana']);
  assert.deepEqual(nicks(rankPlayers(lines, 'played').ranked).slice(0, 3), ['Ana', 'Bea', 'Caro']);
  assert.deepEqual(nicks(rankPlayers(lines, 'aporte').ranked).slice(0, 4), ['Bea', 'Eli', 'Fio', 'Caro']);
  const keeper = rankPlayers(lines, 'keeper');
  assert.deepEqual(nicks(keeper.ranked), ['Ana', 'Hebe'], '10 in 6 is fewer per match than 8 in 4');
  assert.deepEqual(keeper.fewer, []);
});

test('who leads: nothing until someone has 3 matches, and everyone tied exactly', () => {
  const season = leadersOf(playerStats(countedMatches(SEASON, NO_FILTERS, TODAY)))!;
  assert.deepEqual(nicks(season.won!), ['Kari']);
  assert.deepEqual(nicks(season.goals!), ['Bea']);
  assert.deepEqual(nicks(season.aporte!), ['Bea']);
  assert.deepEqual(nicks(season.keeper!), ['Ana']);

  const one = m('T1', '2026-11-03', [1, 0], [p('1', 1, { goals: 1 }), p('2', 1), p('3', 2)]);
  const two = m('T2', '2026-11-10', [0, 1], [p('1', 1), p('2', 1), p('3', 2, { goals: 1 })]);
  const three = m('T3', '2026-11-17', [2, 0], [p('1', 1, { goals: 1 }), p('2', 1, { goals: 1 }), p('3', 2)]);
  assert.equal(leadersOf(playerStats([one, two])), null, 'nobody has 3 yet');
  const tied = leadersOf(playerStats([one, two, three]))!;
  assert.deepEqual(nicks(tied.won!), ['Ana', 'Bea'], 'both won 2 of 3');
  assert.deepEqual(nicks(tied.goals!), ['Ana']);
  assert.equal(tied.keeper, null, 'no fixed keeper');
  const fourth = m('T4', '2026-11-24', [1, 0], [p('1', 1), p('2', 1, { goals: 1 }), p('3', 2)]);
  assert.deepEqual(nicks(leadersOf(playerStats([one, two, three, fourth]))!.goals!), ['Ana', 'Bea'], '2 goals each');
});

test('the streak, and who they won the most with: mixes only, 3 together or more', () => {
  const lines = byId(playerStats(countedMatches(SEASON, NO_FILTERS, TODAY)));
  assert.deepEqual(lines.get('1')!.streak, { result: 'won', count: 2 });
  assert.deepEqual(lines.get('4')!.streak, { result: 'lost', count: 2 });
  assert.equal(lines.get('6')!.streak, null);
  assert.deepEqual(lines.get('10')!.streak, { result: 'won', count: 2 });
  assert.deepEqual(lines.get('1')!.partners, { playerIds: ['4'], won: 1, together: 3 });
  assert.deepEqual(lines.get('2')!.partners, { playerIds: ['4'], won: 1, together: 3 }, 'Kari won 2 of 3 with her, but in a friendly and tournaments');
  assert.deepEqual(lines.get('8')!.partners, { playerIds: ['6'], won: 1, together: 3 });
  assert.equal(lines.get('7')!.partners, null, 'never won with anyone');
  assert.equal(lines.get('11')!.partners, null, 'no mixes');
});

test('teams: from the side each one played, guests included, rivals and cups written any way', () => {
  const teams = teamStats(countedMatches(SEASON, NO_FILTERS, TODAY));
  assert.deepEqual(teams.map((team) => team.teamId), ['norte', 'sur']);
  const [norte, sur] = teams;
  assert.deepEqual([norte.played, norte.won, norte.drawn, norte.lost, norte.goalsFor, norte.goalsAgainst], [3, 2, 0, 1, 7, 6]);
  assert.deepEqual(
    norte.versus.map((v) => [v.key, v.teamId, v.name, v.played, v.won, v.lost, v.goalsFor, v.goalsAgainst]),
    [
      ['rival:los pumas', '', 'Los Pumas', 2, 1, 1, 2, 3],
      ['team:sur', 'sur', '', 1, 1, 0, 5, 3],
    ],
  );
  assert.deepEqual(norte.cups.map((cup) => [cup.key, cup.name, cup.played, cup.won, cup.lost]), [['copa unica', 'Copa Única', 2, 1, 1]]);
  assert.deepEqual(
    norte.players.map((player) => [player.nickname, player.played, player.goals]),
    [['Bea', 3, 4], ['Caro', 3, 1], ['Kari', 3, 1], ['Ana', 3, 0], ['Lola', 1, 1], ['Juli', 1, 0], ['Mica', 1, 0]],
  );
  assert.deepEqual(ids(norte.matches.map((entry) => entry.match)), ['F', 'E', 'G']);
  assert.deepEqual([sur.played, sur.won, sur.lost, sur.goalsFor, sur.goalsAgainst], [1, 0, 1, 3, 5]);
  assert.deepEqual(sur.versus.map((v) => v.key), ['team:norte']);
  assert.deepEqual(sur.cups, []);
  assert.deepEqual(sur.players.map((player) => player.nickname), ['Eli', 'Fio', 'Dani', 'Hebe', 'Isa']);
  assert.deepEqual(teamStats(countedMatches(SEASON, filters({ kind: 'mix' }), TODAY)), [], 'a mix has no teams');
  assert.equal(sameName('  Copa  ÚNICA '), 'copa unica');
});

// ---------------------------------------------------------------------------

const FIVE: Role[] = ['GK', 'DEF', 'MID', 'MID', 'ATT'];
const side = (team: MatchSide, firstId: number, rating: number, extra: Partial<MatchPlayer> = {}) =>
  FIVE.map((role, index) => p(String(firstId + index), team, extra, rating, role));
const EVEN_LEVELS = ['highlyBalanced', 'balanced', 'playable'];

test('is the app right: the starters of mixes and friendlies, and a verdict for each one', () => {
  const even = m('X1', '2026-11-03', [3, 2], [...side(1, 1, 5), ...side(2, 6, 5)], { origin: 'app' });
  const upset = m('X2', '2026-11-10', [1, 6], [...side(1, 1, 9), ...side(2, 6, 2)]);
  const goalless = m('X3', '2026-11-17', [0, 0], [...side(1, 1, 5), ...side(2, 6, 5)], { origin: 'edited' });
  const closer = m('X4', '2026-11-24', [4, 2], [...side(1, 1, 6), ...side(2, 6, 5)]);
  // The bench does not count: its starters are 5 against 5 (2/12).
  const bench = m('X5', '2026-11-25', [2, 2], [...side(1, 1, 5), ...side(2, 6, 5), p('20', 1, { bench: true })]);
  const friendly = m('X6', '2026-11-26', [2, 2], [...side(1, 1, 5), ...side(2, 6, 5)], { kind: 'friendly', team1TeamId: 'norte', team2TeamId: 'sur' });
  const open = m('X7', '2026-11-27', [null, null], [...side(1, 1, 5), ...side(2, 6, 5)]);
  const short = m('X8', '2026-11-28', [1, 0], [...side(1, 1, 5).slice(1), ...side(2, 6, 5)]);
  const rightOne = m('X9', '2026-11-29', [6, 1], [...side(1, 1, 9), ...side(2, 6, 2)]);
  const narrow = m('X10', '2026-11-30', [3, 2], [...side(1, 1, 9), ...side(2, 6, 2)]);
  const cup = m('X11', '2026-11-30', [2, 1], side(1, 1, 5), { kind: 'tournament', team1TeamId: 'norte', rival: 'Pumas' });
  const six = m('X12', '2026-12-01', [2, 2], [...side(1, 1, 5), p('21', 1), ...side(2, 6, 5)]);

  const { checks, unmeasured } = appReview([even, upset, goalless, closer, bench, friendly, open, short, rightOne, narrow, cup, six]);
  assert.deepEqual(ids(checks.map((check) => check.match)), ['X10', 'X9', 'X6', 'X5', 'X4', 'X3', 'X2', 'X1']);
  assert.equal(unmeasured, 2, 'four starters against five, and six against five; no result or a tournament is not even that');
  const byMatch = new Map(checks.map((check) => [check.match.matchId, check]));
  const get = (id: string) => byMatch.get(id)!;
  assert.deepEqual(['X1', 'X2', 'X3', 'X5', 'X6', 'X9', 'X10'].map((id) => get(id).level), [
    'highlyBalanced', 'veryImbalanced', 'highlyBalanced', 'highlyBalanced', 'highlyBalanced', 'veryImbalanced', 'veryImbalanced',
  ], 'the same five on each side; 45 of rating against 10');
  assert.deepEqual(['X1', 'X2', 'X3', 'X5', 'X6', 'X9', 'X10'].map((id) => get(id).verdict), ['right', 'upset', 'right', 'right', 'right', 'right', 'even'],
    'even and ended even; very uneven and the other side won; very uneven and won by 5; very uneven and won by 1');
  assert.deepEqual(['X1', 'X2', 'X4', 'X9'].map((id) => get(id).stronger), [null, 1, 1, 1]);
  assert.deepEqual(['X2', 'X4'].map((id) => strongerResult(get(id))), ['lost', 'won']);
  assert.equal(get('X6').group, 'friendly');
  assert.equal(get('X5').group, 'manual');
  const closerLevel = analyzeDraft(closer.players)!.report.balanceLabel;
  assert.equal(get('X4').level, closerLevel);
  assert.equal(get('X4').verdict, EVEN_LEVELS.includes(closerLevel) ? 'right' : 'even', 'won by 2: even, so right only if the app said even');

  const summary = appSummary(checks.filter((check) => check.match.matchId !== 'X4'));
  assert.deepEqual(summary.total, { count: 7, right: 5, uneven: 0, even: 1, upset: 1 });
  assert.deepEqual(summary.byGroup, [
    { group: 'app', count: 1, right: 1, uneven: 0, even: 0, upset: 0 },
    { group: 'edited', count: 1, right: 1, uneven: 0, even: 0, upset: 0 },
    { group: 'manual', count: 4, right: 2, uneven: 0, even: 1, upset: 1 },
    { group: 'friendly', count: 1, right: 1, uneven: 0, even: 0, upset: 0 },
  ]);
  assert.deepEqual(summary.byLevel, [
    { level: 'highlyBalanced', count: 4, right: 4, uneven: 0, even: 0, upset: 0 },
    { level: 'veryImbalanced', count: 3, right: 1, uneven: 0, even: 1, upset: 1 },
  ]);
  assert.deepEqual(appSummary(checks).stronger, { played: 4, won: 3, drawn: 0, lost: 1, same: 4 });

  const uneven = m('X13', '2026-12-02', [6, 0], [...side(1, 1, 5), ...side(2, 6, 5)]);
  assert.equal(appReview([uneven]).checks[0].verdict, 'uneven', 'the same five on each side, and it ended 6 to 0');

  // The stronger side is the one with more Power, rating and attributes added up, as for the owner
  // bias (2/12): more rating on one side, every attribute high on the other.
  const HIGH = { shooting: 'high', control: 'high', passing: 'high', defense: 'high', pace: 'high', vision: 'high', grit: 'high', stamina: 'high' } as const;
  const gifted = side(2, 6, 5).map((player) => ({ ...player, snapshot: { ...player.snapshot, attributes: { ...HIGH } } }));
  const [crossed] = appReview([m('X14', '2026-12-02', [3, 1], [...side(1, 1, 6), ...gifted])]).checks;
  // Power 30 against 5 × 5 × 1.24 = 31; styles: a gap of 5 in every attribute, by importance 12, so
  // 60, which costs 100. 100 − 10 − 100 = −10: uneven, and the stronger side lost.
  assert.deepEqual([crossed.level, crossed.stronger, crossed.verdict], ['imbalanced', 2, 'upset'],
    '30 of rating against 25, but every attribute high on the other side makes it the stronger one, and it lost 3 to 1');
});

// Sprint 11: «Is the app right?» counts who knows whom, with the teams they play in today.
test('the stronger side counts who knows whom from a team, with today\'s teams', () => {
  const players = [...['1', '2', '3', '4', '5'].map((id) => p(id, 1)), ...['6', '7', '8', '9', '11'].map((id) => p(id, 2))];
  // P6 sees a little more (vision high, 5.1), so NEGRO is 25.1 against 25.
  players[5] = { ...players[5], snapshot: { ...players[5].snapshot, attributes: { ...DEFAULT_ATTRIBUTES, vision: 'high' } } };
  const match = m('mates', '2026-12-10', [3, 2], players);

  assert.equal(appReview([match]).checks[0].stronger, 2);
  // P1 and P2 play in the same team: ROJO is 25.2 now.
  const teamsOf = (id: string) => (id === '1' || id === '2' ? ['celestes'] : []);
  assert.equal(appReview([match], teamsOf).checks[0].stronger, 1);
});
