// The matches of Sprint 9 without the UI: days, keepers, the goals each side let in, where the
// teams came from, and the way to and from the sheet. Ángela's clock is Buenos Aires: after 21:00
// the UTC day is already tomorrow, so the days are tested there.
process.env.TZ = 'America/Argentina/Buenos_Aires';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Match, Person } from '../src/types/index.ts';
import {
  addPlayer,
  addPlayers,
  analyzeDraft,
  buildMatch,
  cleanGoalsInput,
  draftOf,
  formatDay,
  keeperIdOf,
  localDay,
  missingOf,
  movePlayer,
  newDraft,
  newMatchId,
  outcomeOf,
  parseDay,
  parseMatches,
  playersOn,
  removePlayer,
  resultOf,
  scorerGap,
  serializeMatch,
  setBench,
  setCounter,
  setOwnGoals,
  snapshotOf,
  sortMatches,
  squadOf,
  startersOn,
  teamsLookupOf,
  type MatchDraft,
} from '../src/utils/matches.ts';
import { analyzeSplit } from '../src/services/teamGenerator.ts';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const NOW = new Date(2026, 10, 26, 18, 0);

function person(id: number, nickname: string, overrides: Partial<Person> = {}): Person {
  return {
    id: String(id),
    name: '',
    nickname,
    role: 'MID',
    rating: 5,
    gkWillingness: 'low',
    wantsWith: [],
    avoidsWith: [],
    attributes: { shooting: 'mid', control: 'mid', passing: 'mid', defense: 'mid', pace: 'mid', vision: 'mid', grit: 'mid', stamina: 'mid' },
    teams: [],
    groups: [],
    availability: [],
    ...overrides,
  };
}

// ROJO: Ana (GK), Bea, Caro, Dani, Eli. NEGRO: Fio, Gabi, Hana, Isa, Juli, with no GK.
const rojo = [
  person(1, 'Ana', { role: 'GK', gkWillingness: 'good' }),
  person(2, 'Bea', { wantsWith: ['3', '40'] }),
  person(3, 'Caro', { avoidsWith: ['6'] }),
  person(4, 'Dani', { role: 'DEF' }),
  person(5, 'Eli', { role: 'ATT', rating: 7 }),
];
const negro = [
  person(6, 'Fio', { gkWillingness: 'good' }),
  person(7, 'Gabi', { role: 'DEF' }),
  person(8, 'Hana'),
  person(9, 'Isa', { role: 'ATT' }),
  person(10, 'Juli', { rating: 4 }),
];
const fromApp = () =>
  newDraft({ matchId: 'm1', createdAt: '2026-10-13T22:00:00.000Z', date: '2026-10-13', fromApp: { team1: rojo, team2: negro, stage: 'STRICT' } });
const byNick = (draft: MatchDraft, nickname: string) => draft.players.find((player) => player.nickname === nickname)!;
const withResult = (draft: MatchDraft, team1Goals: string, team2Goals: string): MatchDraft => ({ ...draft, team1Goals, team2Goals });

test('the day is this device\'s day: 22:30 in Buenos Aires is still the 13th, though UTC is on the 14th', () => {
  const lateEvening = new Date(Date.UTC(2026, 9, 14, 1, 30));
  assert.equal(lateEvening.toISOString().slice(0, 10), '2026-10-14');
  assert.equal(localDay(lateEvening), '2026-10-13');
  assert.equal(formatDay('2026-10-13', WEEKDAYS, NOW), 'Tue 13/10', 'and the 13th is a Tuesday here');
  assert.equal(new Date('2026-10-13').getDay(), 1, 'the trap: parsed as UTC, it is Monday evening here');
});

test('days: real ones only; the year shows when it is not this one', () => {
  assert.equal(parseDay('2026-02-30'), null);
  assert.equal(parseDay('24/11/2026'), null);
  assert.equal(parseDay(''), null);
  assert.equal(parseDay('2026-11-03')?.getDate(), 3);
  assert.equal(formatDay('2025-11-24', WEEKDAYS, NOW), 'Mon 24/11/2025');
  assert.equal(formatDay('2026-11-03', WEEKDAYS, NOW), 'Tue 3/11');
  assert.equal(formatDay('soon', WEEKDAYS, NOW), 'soon', 'anything else shows as it is');
});

test('a new match id carries the day and reads well in the sheet', () => {
  let call = 0;
  const id = newMatchId('2026-10-13', () => [0, 0.5, 0.99, 0.25][call++]);
  assert.match(id, /^m20261013-[a-z2-9]{4}$/);
  assert.equal(id, 'm20261013-as9i');
});

test('keepers follow the rule until one is picked: one GK keeps goal; none, or two, they rotate', () => {
  const draft = fromApp();
  assert.equal(keeperIdOf(draft.keepers[1], playersOn(draft.players, 1)), '1', 'ROJO has its GK');
  assert.equal(keeperIdOf(draft.keepers[2], playersOn(draft.players, 2)), '', 'NEGRO has no GK: they rotate');

  const twoKeepers = addPlayer(removePlayer(draft, '2'), person(11, 'Kari', { role: 'GK' }), 1);
  assert.equal(keeperIdOf(twoKeepers.keepers[1], playersOn(twoKeepers.players, 1)), '', 'two GK: nobody is guessed');

  assert.equal(keeperIdOf({ kind: 'player', playerId: '6' }, playersOn(draft.players, 2)), '6', 'picked by hand');
  assert.equal(keeperIdOf({ kind: 'rotate' }, playersOn(draft.players, 1)), '', 'rotating, by hand, even with a GK');
  const moved = movePlayer(draft, '6');
  assert.equal(keeperIdOf({ kind: 'player', playerId: '6' }, playersOn(moved.players, 2)), '', 'the pick moved away: back to the rule');
});

test('the goals a side let in: a fixed keeper gets the other side\'s goals, the rest of that side 0', () => {
  let draft = withResult(fromApp(), '5', '3');
  draft = setCounter(draft, '2', 'conceded', 3); // a stray count on ROJO, which has a fixed keeper
  draft = setCounter(draft, '6', 'conceded', 5);
  draft = setCounter(draft, '7', 'conceded', 2);

  const match = buildMatch(draft, NOW);

  assert.deepEqual(
    match.players.map((player) => [player.nickname, player.conceded]),
    [['Ana', 3], ['Bea', 0], ['Caro', 0], ['Dani', 0], ['Eli', 0], ['Fio', 5], ['Gabi', 2], ['Hana', 0], ['Isa', 0], ['Juli', 0]],
    'NEGRO rotated: each keeps their own count',
  );
  assert.deepEqual([match.team1KeeperId, match.team2KeeperId], ['1', '']);
  assert.deepEqual([match.team1Goals, match.team2Goals], [5, 3]);
});

test('switching a side from fixed to rotating and back recomputes the goals let in each time', () => {
  let draft = withResult(fromApp(), '5', '3');
  draft = { ...draft, keepers: { ...draft.keepers, 1: { kind: 'rotate' } } };
  draft = setCounter(setCounter(draft, '1', 'conceded', 1), '2', 'conceded', 3);
  assert.deepEqual(playersOn(buildMatch(draft, NOW).players, 1).map((player) => player.conceded), [1, 3, 0, 0, 0]);

  draft = { ...draft, keepers: { ...draft.keepers, 1: { kind: 'player', playerId: '3' } } };
  const fixedAgain = buildMatch(draft, NOW);
  assert.deepEqual(playersOn(fixedAgain.players, 1).map((player) => player.conceded), [0, 0, 3, 0, 0], 'Caro kept goal');
  assert.equal(fixedAgain.team1KeeperId, '3');

  const noResult = buildMatch(withResult(draft, '', ''), NOW);
  assert.deepEqual(playersOn(noResult.players, 1).map((player) => player.conceded), [0, 0, 0, 0, 0]);
  assert.deepEqual([noResult.team1Goals, noResult.team2Goals], [null, null]);
});

test('the result: nothing typed is no result, one box typed makes the other 0, and a 0-0 stays', () => {
  assert.deepEqual(resultOf({ team1Goals: '', team2Goals: '' }), { 1: null, 2: null });
  assert.deepEqual(resultOf({ team1Goals: '3', team2Goals: '' }), { 1: 3, 2: 0 });
  assert.deepEqual(resultOf({ team1Goals: '0', team2Goals: '0' }), { 1: 0, 2: 0 });
  assert.equal(cleanGoalsInput('7a'), '7');
  assert.equal(cleanGoalsInput('05'), '5');
  assert.equal(cleanGoalsInput('123'), '12');
  assert.equal(cleanGoalsInput(''), '');
});

test('where the teams came from: the app\'s split, changed, back as it was, or built by hand', () => {
  const draft = fromApp();
  assert.deepEqual([buildMatch(draft, NOW).origin, buildMatch(draft, NOW).stage], ['app', 'STRICT']);

  const changed = movePlayer(draft, '5');
  assert.deepEqual([buildMatch(changed, NOW).origin, buildMatch(changed, NOW).stage], ['edited', '']);
  assert.equal(buildMatch(movePlayer(changed, '5'), NOW).origin, 'app', 'moved back: the app\'s split again');

  const manual = newDraft({ matchId: 'm2', createdAt: '', date: '2026-10-13' });
  assert.equal(buildMatch(addPlayer(manual, rojo[0], 1), NOW).origin, 'manual');

  const savedApp = buildMatch(draft, NOW);
  assert.equal(buildMatch(draftOf(savedApp), NOW).origin, 'app', 'a saved app match opened and saved again');
  const savedEdited = buildMatch(changed, NOW);
  assert.equal(buildMatch(movePlayer(draftOf(savedEdited), '5'), NOW).origin, 'edited', 'once edited, always edited');
});

test('a saved match keeps each player as they were, with only the links inside the match', () => {
  const match = buildMatch(withResult(fromApp(), '2', '2'), NOW);

  assert.deepEqual(match.players.find((player) => player.playerId === '2')!.snapshot.wantsWith, ['3'], '40 did not play');
  assert.deepEqual(match.players.find((player) => player.playerId === '3')!.snapshot.avoidsWith, ['6']);
  assert.equal(match.updatedAt, NOW.toISOString());
  assert.equal(match.createdAt, '2026-10-13T22:00:00.000Z');
  assert.equal(typeof match.score, 'number', '5 against 5 is measured');
  assert.equal(buildMatch(removePlayer(fromApp(), '10'), NOW).score, null, '5 against 4 is not');
});

test('editing: adding twice adds once, moving keeps the counters, counters stay between 0 and 99', () => {
  let draft = setCounter(fromApp(), '5', 'goals', 3);
  draft = addPlayer(draft, rojo[0], 2);
  assert.equal(draft.players.length, 10);
  draft = movePlayer(draft, '5');
  assert.deepEqual([byNick(draft, 'Eli').team, byNick(draft, 'Eli').goals], [2, 3]);
  assert.equal(byNick(setCounter(draft, '5', 'goals', -2), 'Eli').goals, 0);
  assert.equal(byNick(setCounter(draft, '5', 'errors', 150), 'Eli').errors, 99);
  assert.equal(byNick(setCounter(draft, '5', 'positives', 2), 'Eli').positives, 2, 'positive points (30/11)');
  assert.equal(byNick(addPlayer(draft, person(20, 'Zoe'), 1), 'Zoe').positives, 0, 'someone new starts at 0');
  assert.deepEqual(scorerGap(withResult(draft, '1', '4'), 2), { named: 3, total: 4 });
  assert.equal(scorerGap(draft, 2), null, 'no result, no hint');
});

// Own goals (18/12): they name goals of the other side's result, never the player's own goals.
test('an own goal names a goal of the other side, and moves, goes or stays with its player', () => {
  // 2 to 1: Ana scored one of ROJO's, and Fio (NEGRO) put the other in her own goal.
  let draft = withResult(setCounter(fromApp(), '1', 'goals', 1), '2', '1');
  assert.deepEqual(scorerGap(draft, 1), { named: 1, total: 2 }, 'one goal of ROJO has no name');

  draft = setOwnGoals(draft, '6', 1);
  assert.deepEqual(scorerGap(draft, 1), { named: 2, total: 2 }, 'Fio’s own goal names it');
  assert.deepEqual(scorerGap(draft, 2), { named: 0, total: 1 }, 'it is never one of NEGRO’s');
  assert.equal(byNick(draft, 'Fio').goals, 0, 'nor one of her goals');

  // Lowering the result after naming it: more names than goals, as with any goal.
  assert.deepEqual(scorerGap(withResult(draft, '1', '1'), 1), { named: 2, total: 1 });

  // On the bench, it still counts: she played.
  assert.deepEqual(scorerGap(setBench(draft, '6', true), 1), { named: 2, total: 2 });

  // Moved to ROJO, she takes it with her: now it is one of NEGRO's, against her new side.
  const moved = movePlayer(draft, '6');
  assert.deepEqual([scorerGap(moved, 1), scorerGap(moved, 2)], [{ named: 1, total: 2 }, { named: 1, total: 1 }]);

  // Removed, it goes with her.
  assert.deepEqual(scorerGap(removePlayer(draft, '6'), 1), { named: 1, total: 2 });

  // Between 0 and 99, like the counters; the same value changes nothing.
  assert.equal(byNick(setOwnGoals(draft, '6', -3), 'Fio').ownGoals, 0);
  assert.equal(byNick(setOwnGoals(draft, '6', 150), 'Fio').ownGoals, 99);
  assert.equal(setOwnGoals(draft, '6', 1), draft);
  assert.equal(byNick(addPlayer(draft, person(20, 'Zoe'), 1), 'Zoe').ownGoals, 0, 'someone new starts at 0');
});

test('in a tournament, only our side counts: the rival’s hidden players name nothing', () => {
  // Our side is ROJO; NEGRO stays hidden, with an own goal from before the kind changed.
  const draft = { ...withResult(setOwnGoals(fromApp(), '6', 1), '1', '0'), kind: 'tournament' as const };
  assert.deepEqual(scorerGap(draft, 1), { named: 0, total: 1 });
});

test('own goals go to the sheet and come back; a backend from before 18/12 reads 0', () => {
  const match = buildMatch(setOwnGoals(withResult(fromApp(), '2', '1'), '6', 1), NOW);
  const back = parseMatches({ matches: [serializeMatch(match)] });
  assert.deepEqual(back, [match]);
  assert.equal(back[0].players.find((player) => player.playerId === '6')!.ownGoals, 1);
  const sent = serializeMatch(match).players as Record<string, unknown>[];
  assert.ok(sent.every((player) => typeof player.ownGoals === 'number'), 'every player always carries them, so a save never leaves them out');

  const old = parseMatches({ matches: [{ matchId: 'old', date: '2026-10-13', players: [{ playerId: '1', nickname: 'Ana', team: 1, goals: 2 }] }] });
  assert.equal(old[0].players[0].ownGoals, 0);
});

test('a picture of the player never changes with them', () => {
  const ana = person(1, 'Ana', { wantsWith: ['2'] });
  const snapshot = snapshotOf(ana);
  ana.wantsWith.push('3');
  ana.attributes!.pace = 'high';
  assert.deepEqual(snapshot.wantsWith, ['2']);
  assert.equal(snapshot.attributes.pace, 'mid');
});

test('a match goes to the sheet and comes back the same', () => {
  const match = buildMatch(setCounter(setCounter(withResult(fromApp(), '5', '3'), '5', 'goals', 3), '5', 'positives', 2), NOW);
  const back = parseMatches({ matches: [serializeMatch(match)] });
  assert.deepEqual(back, [match]);
  const sent = serializeMatch(match).players as Record<string, unknown>[];
  assert.ok(sent.every((player) => typeof player.positives === 'number'), 'every player always carries positives, so a save never leaves them out');
  assert.deepEqual(draftOf(back[0]).keepers, { 1: { kind: 'player', playerId: '1' }, 2: { kind: 'rotate' } });
});

test('reading matches: junk and repeats are skipped, the picture is checked like a player row', () => {
  const matches = parseMatches({
    matches: [
      null,
      { matchId: '' },
      {
        matchId: 'a',
        date: '2026-11-17',
        createdAt: 'x',
        team1Goals: 3,
        team2Goals: null,
        origin: 'robot',
        stage: 'STRICT',
        players: [
          { playerId: '1', nickname: 'Ana', team: '2', goals: '2', role: 'keeper', secondaryRole: 'GK', rating: 'n', attributes: '{"pace":"high"}', wantsWith: '1|2|2' },
          { playerId: '1', nickname: 'Again' },
          { nickname: 'No id' },
        ],
      },
      { matchId: 'a', date: 'repeated' },
      { matchId: 'b', date: '2026-10-13', team1Goals: '', team2Goals: '', origin: 'app', stage: 'FALLBACK', players: 'nope' },
    ],
  });

  assert.deepEqual(matches.map((match) => match.matchId), ['a', 'b']);
  const [a, b] = matches;
  assert.deepEqual([a.team1Goals, a.team2Goals, a.origin, a.stage], [3, 0, 'manual', ''], 'half a result is a 0; an unknown origin is manual');
  assert.deepEqual([b.team1Goals, b.team2Goals, b.origin, b.stage, b.players], [null, null, 'app', 'FALLBACK', []]);
  assert.deepEqual(a.players.map((player) => player.nickname), ['Ana']);
  assert.deepEqual(a.players[0].snapshot, {
    role: 'FLEX',
    secondaryRole: 'GK',
    rating: 5,
    attributes: { shooting: 'mid', control: 'mid', passing: 'mid', defense: 'mid', pace: 'high', vision: 'mid', grit: 'mid', stamina: 'mid' },
    gkWillingness: 'good',
    wantsWith: ['2'],
    avoidsWith: [],
  });
  assert.deepEqual([a.players[0].team, a.players[0].goals], [2, 2]);
  assert.equal(a.players[0].positives, 0, 'no positives from a backend before 30/11: 0');
  assert.throws(() => parseMatches({ error: 'Action unknown' }), /Action unknown/);
});

test('the list: newest day first, then the last saved; the outcome in three cases', () => {
  const base = { team1Goals: null, team2Goals: null } as const;
  const list = sortMatches([
    { ...base, matchId: 'old', date: '2026-09-29', createdAt: '2026-09-29T22:00:00Z' },
    { ...base, matchId: 'later', date: '2026-10-13', createdAt: '2026-10-14T10:00:00Z' },
    { ...base, matchId: 'first', date: '2026-10-13', createdAt: '2026-10-13T22:00:00Z' },
  ] as Match[]);
  assert.deepEqual(list.map((match) => match.matchId), ['later', 'first', 'old']);

  assert.deepEqual(outcomeOf({ team1Goals: 5, team2Goals: 3 }), { kind: 'won', side: 1, winner: 5, loser: 3 });
  assert.deepEqual(outcomeOf({ team1Goals: 2, team2Goals: 5 }), { kind: 'won', side: 2, winner: 5, loser: 2 });
  assert.deepEqual(outcomeOf({ team1Goals: 0, team2Goals: 0 }), { kind: 'draw', goals: 0 });
  assert.deepEqual(outcomeOf({ team1Goals: null, team2Goals: null }), { kind: 'none' });
});

// ---------------------------------------------------------------------------
// Kinds of match and the bench (1/12). Made-up teams: «Club A» (tA), «Club B» (tB), «Club C» (tC).
// ---------------------------------------------------------------------------

const clubA = [...rojo.map((p) => ({ ...p, teams: ['tA'] })), person(11, 'Kari', { teams: ['tA', 'tC'], primaryTeam: 'tA' })];
const clubB = negro.map((p) => ({ ...p, teams: ['tB'] }));
const away = person(12, 'Lu', { teams: ['tA'], active: false });
const squadPeople = [...clubA, ...clubB, away, person(13, 'Mora', { teams: ['tC'], primaryTeam: 'tC' })];
const friendly = (): MatchDraft => {
  const empty = newDraft({ matchId: 'm-f', createdAt: '2026-12-01T21:00:00.000Z', date: '2026-12-01' });
  const draft: MatchDraft = { ...empty, kind: 'friendly', team1TeamId: 'tA', team2TeamId: 'tB' };
  return addPlayers(addPlayers(draft, squadOf(squadPeople, 'tA'), 1), squadOf(squadPeople, 'tB'), 2);
};

test("a team's squad: whoever has it among their teams, active; added as starters, each once", () => {
  assert.deepEqual(squadOf(squadPeople, 'tA').map((p) => p.nickname), ['Ana', 'Bea', 'Caro', 'Dani', 'Eli', 'Kari'], 'Lu is inactive');
  assert.deepEqual(squadOf(squadPeople, 'tC').map((p) => p.nickname), ['Kari', 'Mora']);
  assert.deepEqual(squadOf(squadPeople, ''), [], 'no team, no squad');

  const draft = friendly();
  assert.deepEqual([playersOn(draft.players, 1).length, playersOn(draft.players, 2).length], [6, 5]);
  assert.ok(draft.players.every((player) => !player.bench), 'everyone comes in as a starter');
  assert.equal(addPlayers(draft, squadOf(squadPeople, 'tA'), 2), draft, 'all in already: nothing changes');
  const withMora = addPlayers(friendly(), squadOf(squadPeople, 'tC'), 2);
  assert.deepEqual(
    playersOn(withMora.players, 2).map((p) => p.nickname),
    ['Fio', 'Gabi', 'Hana', 'Isa', 'Juli', 'Mora'],
    'Kari stays on her side',
  );
});

test('only the starters are measured: 6 against 5 is not, one to the bench and it is', () => {
  let draft = friendly();
  assert.equal(analyzeDraft(draft.players, draft.kind), null, '6 against 5');
  assert.deepEqual([startersOn(draft.players, 1), startersOn(draft.players, 2)], [6, 5]);

  draft = setBench(draft, '11', true);
  const measured = analyzeDraft(draft.players, draft.kind);
  assert.ok(measured, 'Kari on the bench: 5 against 5');
  assert.ok(!measured.team1.players.some((p) => p.id === '11'), 'and she is not in it');
  assert.equal(startersOn(draft.players, 1), 5);

  const swapped = setBench(setBench(draft, '11', false), '5', true);
  assert.equal(typeof analyzeDraft(swapped.players, swapped.kind)?.score, 'number', 'another line-up, measured too');
  assert.equal(setBench(draft, '11', true), draft, 'already there: nothing changes');
  assert.equal(byNick(setBench(draft, '11', false), 'Kari').bench, false);
});

test('a friendly saves its two teams and who was on the bench, measured on its starters', () => {
  const draft = setCounter(setBench(withResult(friendly(), '3', '2'), '11', true), '11', 'goals', 1);
  const match = buildMatch({ ...draft, rival: 'left over', tournament: 'left over' }, NOW);
  assert.deepEqual([match.kind, match.team1TeamId, match.team2TeamId, match.rival, match.tournament], ['friendly', 'tA', 'tB', '', '']);
  assert.equal(match.players.length, 11);
  const kari = match.players.find((p) => p.playerId === '11')!;
  assert.deepEqual([kari.bench, kari.goals], [true, 1], 'on the bench, and a substitute scores too');
  assert.equal(typeof match.score, 'number', 'the starters, 5 against 5');

  const asMix = buildMatch({ ...draft, kind: 'mix' }, NOW);
  assert.deepEqual([asMix.kind, asMix.team1TeamId, asMix.team2TeamId], ['mix', '', ''], 'back to a mix: no teams');
});

test("a tournament notes only our side: the rival's goals go to our keeper, and it is not measured", () => {
  const mix = withResult(setCounter(fromApp(), '8', 'goals', 2), '2', '3');
  const draft: MatchDraft = { ...mix, kind: 'tournament', team1TeamId: 'tA', team2TeamId: 'tB', rival: '  Rivals FC ', tournament: ' Spring Cup ' };
  const match = buildMatch(draft, NOW);
  assert.deepEqual(match.players.map((p) => p.nickname), ['Ana', 'Bea', 'Caro', 'Dani', 'Eli'], 'the other side stays out');
  assert.deepEqual(
    [match.kind, match.team1TeamId, match.team2TeamId, match.rival, match.tournament],
    ['tournament', 'tA', '', 'Rivals FC', 'Spring Cup'],
  );
  assert.deepEqual([match.team1Goals, match.team2Goals, match.team1KeeperId, match.team2KeeperId], [2, 3, '1', '']);
  assert.equal(match.players.find((p) => p.playerId === '1')!.conceded, 3, "our keeper let in the rival's goals");
  assert.deepEqual([match.score, match.socialSatisfactionPct], [null, null]);
  assert.equal(analyzeDraft(draft.players, draft.kind), null);

  assert.equal(draft.players.length, 10, 'the draft keeps them, hidden: back to a mix, they are there');
  const comeOver = addPlayer(draft, negro[2], 1);
  assert.deepEqual(
    [byNick(comeOver, 'Hana').team, byNick(comeOver, 'Hana').goals, comeOver.players.length],
    [1, 2, 10],
    'found again: to our side, with her goals',
  );
  assert.equal(addPlayer(draft, rojo[0], 1), draft, 'already on our side: nothing changes');
  assert.equal(playersOn(addPlayers(draft, negro, 1).players, 1).length, 10, 'a squad brings over whoever was hidden on the other side');
});

test('what a match still needs, in the order of the form', () => {
  const empty = newDraft({ matchId: 'm-n', createdAt: '', date: '2026-12-01' });
  assert.equal(missingOf(empty), 'players');
  assert.equal(missingOf(addPlayer(empty, rojo[0], 1)), 'players', 'one side is not a match');
  assert.equal(missingOf(fromApp()), null);
  assert.equal(missingOf({ ...fromApp(), date: '' }), 'date');

  const f = friendly();
  assert.equal(missingOf({ ...f, team2TeamId: '' }), 'teams');
  assert.equal(missingOf({ ...f, team2TeamId: 'tA' }), 'sameTeam');
  assert.equal(missingOf(f), null);

  const tour: MatchDraft = { ...empty, kind: 'tournament' };
  assert.equal(missingOf(tour), 'ourTeam');
  assert.equal(missingOf({ ...tour, team1TeamId: 'tA' }), 'rival');
  assert.equal(missingOf({ ...tour, team1TeamId: 'tA', rival: '   ' }), 'rival', 'spaces are no name');
  assert.equal(missingOf({ ...tour, team1TeamId: 'tA', rival: 'X' }), 'ourPlayers');
  assert.equal(
    missingOf(addPlayer({ ...tour, team1TeamId: 'tA', rival: 'X' }, rojo[0], 1)),
    null,
    "nobody on the rival's side, and no tournament name: fine",
  );
});

test('kinds and the bench go to the sheet and come back; an older row is a mix of starters', () => {
  const friendlyMatch = buildMatch(setBench(withResult(friendly(), '1', '1'), '11', true), NOW);
  const tournament = buildMatch({ ...fromApp(), kind: 'tournament', team1TeamId: 'tA', rival: 'Rivals FC', tournament: '' }, NOW);
  assert.deepEqual(parseMatches({ matches: [serializeMatch(friendlyMatch), serializeMatch(tournament)] }), [friendlyMatch, tournament]);
  const sent = serializeMatch(friendlyMatch).players as Record<string, unknown>[];
  assert.ok(sent.every((player) => typeof player.bench === 'boolean'), 'every player always carries bench, so a save never leaves it out');

  const [old, odd] = parseMatches({
    matches: [
      { matchId: 'old', date: '2026-11-17', players: [{ playerId: '1', nickname: 'Ana', team: 1 }] },
      { matchId: 'odd', kind: 'robot', players: [{ playerId: '1', bench: 'TRUE' }, { playerId: '2', bench: '' }, { playerId: '3', bench: true }] },
    ],
  });
  assert.deepEqual([old.kind, old.team1TeamId, old.team2TeamId, old.rival, old.tournament, old.players[0].bench], ['mix', '', '', '', '', false]);
  assert.equal(odd.kind, 'mix', 'an unknown kind is a mix');
  assert.deepEqual(odd.players.map((player) => player.bench), [true, false, true]);
  assert.equal(draftOf(friendlyMatch).kind, 'friendly');
  assert.deepEqual([draftOf(tournament).team1TeamId, draftOf(tournament).rival], ['tA', 'Rivals FC']);
});

// Sprint 11: a match does not keep anyone's teams, so it is measured with today's.
test('today\'s teams by id: their teams and their main one; someone not in the list has none', () => {
  const teamsOf = teamsLookupOf([person(1, 'Ana', { teams: ['celestes'], primaryTeam: 'violetas' }), person(2, 'Bea', { primaryTeam: 'celestes' })]);
  assert.deepEqual(teamsOf('1'), ['celestes', 'violetas']);
  assert.deepEqual(teamsOf('2'), ['celestes']);
  assert.deepEqual(teamsOf('99'), []);
});

test('a match measured with today\'s teams counts who knows whom like the app\'s result, and saves that', () => {
  // Bea and Caro (ROJO) play in Celestes, and so does Fio (NEGRO): one pair on ROJO, none on NEGRO.
  const withTeams = (p: Person): Person => (['2', '3', '6'].includes(p.id) ? { ...p, teams: ['celestes'] } : p);
  const teamsOf = teamsLookupOf([...rojo, ...negro].map(withTeams));
  const draft = fromApp();
  const measured = analyzeDraft(draft.players, 'mix', teamsOf)!;
  const asResult = analyzeSplit(rojo.map(withTeams), negro.map(withTeams))!;

  assert.equal(measured.report.teammates?.team1.pairs, 1);
  assert.deepEqual(measured.report.teammates, asResult.report.teammates);
  assert.deepEqual(measured.report.power, asResult.report.power);
  assert.equal(measured.score, asResult.score);
  // Without the list a match knows no teams, so nobody knows anybody.
  assert.equal(analyzeDraft(draft.players, 'mix')!.report.teammates, null);
  assert.equal(buildMatch(withResult(draft, '3', '2'), NOW, teamsOf).score, measured.score);
});
