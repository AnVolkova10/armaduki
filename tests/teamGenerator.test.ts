// Run with `npm test` (Node's built-in test runner, no extra dependencies).
// VITE_OWNER_ID is not available here, so the owner id is the default `10`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSplit,
  calculateTeamPower,
  compareSplitsByBalance,
  COVER_PENALTY,
  generateTeams,
  ONE_WAY_WANT_PENALTY,
  OWNER_MARGIN,
  OWNER_MARGIN_POINTS,
  POWER_GAP_POINTS,
  ROLE_GAP_POINTS,
  TEAMMATE_PAIR_POWER,
  type RankableSplit,
} from '../src/services/teamGenerator.ts';
import type { Attributes, GeneratedTeamOption, Person } from '../src/types/index.ts';

function player(id: number, overrides: Partial<Person> = {}): Person {
  return {
    id: String(id),
    name: '',
    nickname: `P${id}`,
    role: 'MID',
    rating: 5,
    gkWillingness: 'low',
    wantsWith: [],
    avoidsWith: [],
    attributes: {
      shooting: 'mid',
      control: 'mid',
      passing: 'mid',
      defense: 'mid',
      pace: 'mid',
      vision: 'mid',
      grit: 'mid',
      stamina: 'mid',
    },
    teams: [],
    groups: [],
    availability: [],
    ...overrides,
  };
}

/** Ten players: P1 and P6 are GK, ratings 3..8, ids 1..9 and 11 (no owner). */
function basePool(): Person[] {
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map((id, index) =>
    player(id, { role: id === 1 || id === 6 ? 'GK' : 'MID', rating: 3 + (index % 6) }),
  );
}

function teamOf(option: GeneratedTeamOption, id: string): 1 | 2 {
  return option.team1.players.some((p) => p.id === id) ? 1 : 2;
}

function count(players: Person[], role: Person['role']): number {
  return players.filter((p) => p.role === role).length;
}

function byId(pool: Person[], id: number): Person {
  const found = pool.find((p) => p.id === String(id));
  if (!found) throw new Error(`missing player ${id}`);
  return found;
}

test('needs exactly 10 players with unique ids', () => {
  assert.equal(generateTeams(basePool().slice(0, 9)), null);
  const duplicated = basePool();
  duplicated[9] = { ...duplicated[9], id: duplicated[0].id };
  assert.equal(generateTeams(duplicated), null);
});

test('strict split: 5v5, one GK per team, two DEF split 1/1', () => {
  const pool = basePool();
  byId(pool, 2).role = 'DEF';
  byId(pool, 3).role = 'DEF';
  const result = generateTeams(pool);
  assert.ok(result);
  const { team1, team2 } = result.primary;
  assert.equal(result.primary.stage, 'STRICT');
  assert.equal(team1.players.length, 5);
  assert.equal(team2.players.length, 5);
  assert.equal(count(team1.players, 'GK'), 1);
  assert.equal(count(team2.players, 'GK'), 1);
  assert.equal(count(team1.players, 'DEF'), 1);
  assert.equal(count(team2.players, 'DEF'), 1);
});

test('strict split keeps avoids apart and mutual wants together', () => {
  const pool = basePool();
  byId(pool, 2).avoidsWith = ['3'];
  byId(pool, 4).wantsWith = ['5'];
  byId(pool, 5).wantsWith = ['4'];
  const result = generateTeams(pool);
  assert.ok(result);
  assert.equal(result.primary.stage, 'STRICT');
  assert.notEqual(teamOf(result.primary, '2'), teamOf(result.primary, '3'));
  assert.equal(teamOf(result.primary, '4'), teamOf(result.primary, '5'));
});

test('a one-way want stays together when it costs little', () => {
  const pool = basePool();
  byId(pool, 4).wantsWith = ['5'];
  const result = generateTeams(pool);
  assert.ok(result);
  assert.equal(result.primary.stage, 'STRICT');
  assert.equal(teamOf(result.primary, '4'), teamOf(result.primary, '5'));
  assert.match(result.primary.explanation ?? '', /One-way wants \(preference, -40 each if broken\): kept 1\/1\./);
});

test('a one-way want gives way when keeping it makes the teams much more uneven', () => {
  // P2 and P3 are the two strongest: together they would make one team 10 rating points stronger.
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map((id) =>
    player(id, { role: id === 1 || id === 6 ? 'GK' : 'MID', rating: id === 2 || id === 3 ? 10 : 5 }),
  );
  byId(pool, 2).wantsWith = ['3'];
  const result = generateTeams(pool);
  assert.ok(result);
  assert.equal(result.primary.stage, 'STRICT');
  assert.notEqual(teamOf(result.primary, '2'), teamOf(result.primary, '3'));
  assert.equal(result.primary.score, 100 - ONE_WAY_WANT_PENALTY);
  assert.match(result.primary.explanation ?? '', /highly balanced; 1 broken one-way want -40/);
  assert.match(result.primary.explanation ?? '', /Broken one-way wants: P2 -> P3/);
  // The score the app shows is how even the teams are; the want only ranks the splits (2/12).
  assert.equal(result.primary.report.formula.level, 100);
  assert.equal(result.primary.report.formula.total, 100 - ONE_WAY_WANT_PENALTY);
  // Together, P2 and P3 make one side 10 points stronger: 100 points of ranking for a want of 40.
  assert.deepEqual(result.primary.oneWayCosts, [{ from: 'P2', to: 'P3', cost: 100, label: 'playable' }]);
});

test('keeping a one-way want can cost more than its level gap: the split with them together breaks another', () => {
  // P2 wants both keepers, who always go apart, so one of the two wants breaks. With P6 the teams
  // are level (25 a side); with P1, 24 against 26 (very even, 80). P2 -> P1 breaks: together it is
  // only 20 points less even, but it breaks the other want too, so it ranks 60 points lower.
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map((id) =>
    player(id, { role: id === 1 || id === 6 ? 'GK' : 'MID', rating: id === 6 ? 6 : id === 2 ? 4 : 5 }),
  );
  byId(pool, 2).wantsWith = ['1', '6'];
  const result = generateTeams(pool)!;

  assert.equal(teamOf(result.primary, '2'), teamOf(result.primary, '6'));
  assert.equal(result.primary.report.formula.level, 100);
  assert.equal(result.primary.score, 100 - ONE_WAY_WANT_PENALTY);
  assert.deepEqual(result.primary.oneWayCosts, [{ from: 'P2', to: 'P1', cost: 60, label: 'highlyBalanced' }]);
  assert.ok(result.primary.oneWayCosts![0].cost! >= ONE_WAY_WANT_PENALTY, 'never less than the want: it would have won');
});

test('a want that no split can keep says so, and a split measured by hand carries no costs', () => {
  // Two keepers never play together: P1 -> P6 cannot be kept.
  const pool = basePool();
  byId(pool, 1).wantsWith = ['6'];
  const result = generateTeams(pool)!;

  assert.equal(result.primary.stage, 'STRICT');
  assert.deepEqual(result.primary.oneWayCosts, [{ from: 'P1', to: 'P6', cost: null, label: null }]);
  const measured = analyzeSplit(result.primary.team1.players, result.primary.team2.players)!;
  assert.equal('oneWayCosts' in measured, false);
  assert.deepEqual(measured.report, result.primary.report, 'the report is the same: the costs hang on the option');
});

test('a second option more even than the first says what it gives up', () => {
  // Keeping P4 -> P3 leaves the teams at 60 (even); splitting them, 100. Both rank at 60, and the
  // first keeps the want, so it wins on social: the second is more even but splits the want.
  const ratings: Record<number, number> = { 1: 1, 2: 7, 3: 1, 4: 4, 5: 8, 6: 2, 7: 6, 8: 8, 9: 6, 11: 7 };
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map((id) => player(id, { role: id === 1 || id === 6 ? 'GK' : 'MID', rating: ratings[id] }));
  byId(pool, 4).wantsWith = ['3'];
  const result = generateTeams(pool)!;

  assert.equal(teamOf(result.primary, '4'), teamOf(result.primary, '3'));
  assert.deepEqual([result.primary.report.formula.level, result.primary.score], [60, 60]);
  assert.deepEqual([result.secondary!.report.formula.level, result.secondary!.score], [100, 60]);
  // Nobody has a second position here, so defense and attack (17/12) never come into it.
  assert.deepEqual(result.comparison?.givesUp, { wants: 1, cover: 0, roles: false, owner: false });
  assert.equal(result.comparison?.scoreDelta, 0, 'the order is by the total, never the level');

  // Less even second options give up nothing worth saying.
  assert.equal(generateTeams(basePool())!.comparison?.givesUp, null);
});

test('a split want that ties with the split that keeps it costs exactly the want', () => {
  // Everyone rated 5: P2 with either keeper leaves the teams level, so one of the two wants breaks
  // on a tie, which the order decides. The analysis says it was a tie, not «40 for a want of 40».
  const pool = evenPool();
  byId(pool, 2).wantsWith = ['1', '6'];
  const { primary } = generateTeams(pool)!;

  assert.equal(primary.oneWayCosts?.length, 1);
  assert.equal(primary.oneWayCosts![0].cost, ONE_WAY_WANT_PENALTY);
  assert.equal(primary.oneWayCosts![0].label, 'highlyBalanced');
});

test('without broken one-way wants there are no costs, and the level is the score', () => {
  const pool = basePool();
  byId(pool, 4).wantsWith = ['5'];
  const { primary } = generateTeams(pool)!;

  assert.equal(primary.oneWayCosts, undefined);
  assert.equal(primary.report.formula.level, primary.score);
});

test('a one-way wants chain of 6 no longer forces a fallback', () => {
  const pool = basePool();
  for (const [from, to] of [[2, 3], [3, 4], [4, 5], [5, 7], [7, 8]]) {
    byId(pool, from).wantsWith = [String(to)];
  }
  const result = generateTeams(pool);
  assert.ok(result);
  assert.equal(result.primary.stage, 'STRICT');
});

test('ties: higher social satisfaction first, then smaller rating gap', () => {
  const split = (overrides: Partial<RankableSplit>): RankableSplit => ({
    score: 80,
    socialPct: 100,
    ratingDiff: 1,
    displayKey: 'a',
    ...overrides,
  });
  const ranked = [
    split({ displayKey: 'tie-on-everything-b' }),
    split({ socialPct: 50, displayKey: 'lower-social' }),
    split({ ratingDiff: 3, displayKey: 'bigger-gap' }),
    split({ score: 90, socialPct: 0, ratingDiff: 9, displayKey: 'best-score' }),
    split({ displayKey: 'tie-on-everything-a' }),
  ].sort(compareSplitsByBalance);
  assert.deepEqual(
    ranked.map((s) => s.displayKey),
    ['best-score', 'tie-on-everything-a', 'tie-on-everything-b', 'bigger-gap', 'lower-social'],
  );
});

test('owner (id 10) lands on the lower or equal Power team', () => {
  const pool = basePool();
  pool[9] = player(10, { rating: 9 });
  const result = generateTeams(pool);
  assert.ok(result);
  const ownerTeam = teamOf(result.primary, '10') === 1 ? result.primary.team1 : result.primary.team2;
  const otherTeam = ownerTeam === result.primary.team1 ? result.primary.team2 : result.primary.team1;
  assert.ok(calculateTeamPower(ownerTeam.players) <= calculateTeamPower(otherTeam.players));
});

test('second option is a different, lower-or-equal scored split', () => {
  const result = generateTeams(basePool());
  assert.ok(result?.secondary);
  const key = (option: GeneratedTeamOption) =>
    option.team1.players.map((p) => p.id).sort().join(',');
  assert.notEqual(key(result.secondary), key(result.primary));
  assert.ok(result.secondary.score <= result.primary.score);
});

test('result does not depend on input order', () => {
  const pool = basePool();
  byId(pool, 2).avoidsWith = ['7'];
  const forward = generateTeams(pool);
  const reversed = generateTeams([...pool].reverse());
  assert.ok(forward && reversed);
  assert.deepEqual(
    forward.primary.team1.players.map((p) => p.id).sort(),
    reversed.primary.team1.players.map((p) => p.id).sort(),
  );
});

test('fallback keeps avoids when only the mutual wants are impossible', () => {
  const pool = basePool();
  // Mutual wants chain six players together: impossible with 5 spots per team.
  for (const [a, b] of [[2, 3], [3, 4], [4, 5], [5, 7], [7, 8]]) {
    byId(pool, a).wantsWith.push(String(b));
    byId(pool, b).wantsWith.push(String(a));
  }
  byId(pool, 9).avoidsWith = ['11'];
  byId(pool, 11).avoidsWith = ['9'];
  const result = generateTeams(pool);
  assert.ok(result);
  assert.equal(result.primary.stage, 'FALLBACK');
  assert.notEqual(teamOf(result.primary, '9'), teamOf(result.primary, '11'));
  assert.match(result.primary.explanation ?? '', /Why: Wants chain 6 players together/);
  assert.match(result.primary.explanation ?? '', /- Avoids: kept\./);
});

test('fallback with 3 GK splits them 2/1 instead of 3/0', () => {
  const pool = basePool();
  byId(pool, 2).role = 'GK';
  const result = generateTeams(pool);
  assert.ok(result);
  assert.equal(result.primary.stage, 'FALLBACK');
  const split = [count(result.primary.team1.players, 'GK'), count(result.primary.team2.players, 'GK')].sort();
  assert.deepEqual(split, [1, 2]);
  assert.match(result.primary.explanation ?? '', /Why: 3 GK selected/);
});

test('fallback explains a mutual want/avoid contradiction', () => {
  const pool = basePool();
  byId(pool, 2).wantsWith = ['3'];
  byId(pool, 3).wantsWith = ['2'];
  byId(pool, 4).wantsWith = ['3'];
  byId(pool, 3).avoidsWith = ['4'];
  // 2 and 3 want each other (rule); 4 wants 3 one way (preference) but 3 avoids 4.
  byId(pool, 5).wantsWith = ['6'];
  byId(pool, 6).wantsWith = ['5'];
  byId(pool, 6).avoidsWith = ['5'];
  const result = generateTeams(pool);
  assert.ok(result);
  assert.equal(result.primary.stage, 'FALLBACK');
  assert.match(result.primary.explanation ?? '', /P6 avoids P5, but wants links chain them into the same team/);
  assert.doesNotMatch(result.primary.explanation ?? '', /P3 avoids P4, but wants links/);
  // Avoids outrank wants, so the two end up apart.
  assert.notEqual(teamOf(result.primary, '5'), teamOf(result.primary, '6'));
});

test('a one-way want against an avoid is just a broken preference, not a fallback', () => {
  const pool = basePool();
  byId(pool, 2).wantsWith = ['3'];
  byId(pool, 3).avoidsWith = ['2'];
  const result = generateTeams(pool);
  assert.ok(result);
  assert.equal(result.primary.stage, 'STRICT');
  assert.notEqual(teamOf(result.primary, '2'), teamOf(result.primary, '3'));
  assert.match(result.primary.explanation ?? '', /Broken one-way wants: P2 -> P3/);
});

// ---------------------------------------------------------------------------
// The analysis as data (Sprint 5): what the app shows and translates.
// ---------------------------------------------------------------------------

test('a strict result reports its numbers and no fallback', () => {
  const pool = basePool();
  byId(pool, 2).wantsWith = ['3'];
  byId(pool, 3).wantsWith = ['2'];
  const result = generateTeams(pool);
  assert.ok(result);
  const { report, team1, team2 } = result.primary;
  assert.equal(report.fallback, null);
  assert.equal(report.rating.team1, team1.totalRating);
  assert.equal(report.rating.team2, team2.totalRating);
  assert.equal(report.rating.diff, Math.abs(team1.totalRating - team2.totalRating));
  assert.deepEqual(
    report.attributes.map((attribute) => attribute.key),
    ['shooting', 'control', 'passing', 'defense', 'pace', 'vision', 'grit', 'stamina'],
  );
  assert.equal(report.formula.total, result.primary.score);
  assert.equal(report.social.pct, result.primary.socialSatisfactionPct);
  assert.deepEqual(report.social.metWants, [{ from: 'P2', to: 'P3', mutual: true }]);
  assert.equal(report.social.oneWay, null);
  assert.ok(result.secondary?.report);
});

test('fallback with 3 GK reports the cause, the broken rule and the kept ones', () => {
  const pool = basePool();
  byId(pool, 2).role = 'GK';
  const result = generateTeams(pool);
  assert.ok(result);
  const fallback = result.primary.report.fallback;
  assert.ok(fallback);
  assert.deepEqual(fallback.causes, [{ kind: 'tooManyGK', count: 3, maxPerTeam: 1 }]);
  // No owner (id 10) among the selected, so owner bias is not a rule here. The rules come in the
  // order the fallback keeps them (2/12).
  assert.deepEqual(
    fallback.rules.map((status) => [status.rule, status.kept]),
    [['roleSpread', true], ['roleLimits', false], ['avoids', true], ['wants', true]],
  );
  const crowded = count(result.primary.team1.players, 'GK') === 2 ? 'T1' : 'T2';
  assert.deepEqual(fallback.rules.find((status) => status.rule === 'roleLimits')?.issues, [{ kind: 'tooManyGK', team: crowded, count: 2, max: 1 }]);
});

test('fallback with a wants chain names the players and the pair it split', () => {
  const pool = basePool();
  for (const [a, b] of [[2, 3], [3, 4], [4, 5], [5, 7], [7, 8]]) {
    byId(pool, a).wantsWith.push(String(b));
    byId(pool, b).wantsWith.push(String(a));
  }
  const result = generateTeams(pool);
  assert.ok(result);
  const fallback = result.primary.report.fallback;
  assert.ok(fallback);
  assert.deepEqual(fallback.causes, [
    { kind: 'wantsChain', nicknames: ['P2', 'P3', 'P4', 'P5', 'P7', 'P8'], teamSize: 5 },
  ]);
  const wants = fallback.rules.find((status) => status.rule === 'wants');
  assert.ok(wants && !wants.kept);
  assert.equal(wants.issues.length, 1);
  const [issue] = wants.issues;
  assert.ok(issue.kind === 'wantSplit' && issue.link.mutual);
  assert.notEqual(
    teamOf(result.primary, issue.link.from.slice(1)),
    teamOf(result.primary, issue.link.to.slice(1)),
  );
});

test('fallback without a single cause still says what broke and what was kept', () => {
  const pool = basePool();
  // The two GK want each other: together they break the GK limit, apart they break the want.
  byId(pool, 1).wantsWith = ['6'];
  byId(pool, 6).wantsWith = ['1'];
  const result = generateTeams(pool);
  assert.ok(result);
  assert.equal(result.primary.stage, 'FALLBACK');
  const fallback = result.primary.report.fallback;
  assert.ok(fallback);
  assert.deepEqual(fallback.causes, []);
  assert.match(result.primary.explanation ?? '', /Why: no single cause/);
  // Since 2/12 (Ángela's order) the GK limit is kept before the mutual wants: the pair is split.
  assert.notEqual(teamOf(result.primary, '1'), teamOf(result.primary, '6'));
  const broken = fallback.rules.filter((status) => !status.kept);
  assert.deepEqual(broken.map((status) => status.rule), ['wants']);
  assert.equal(broken[0].issues[0].kind, 'wantSplit');
  assert.ok(fallback.rules.find((status) => status.rule === 'roleLimits')?.kept);
  assert.match(result.primary.explanation ?? '', /Kept first: owner bias > att\/def spread > gk\/def limits > avoids > mutual wants \(the last gives way first\)\./);
});

test('a fallback keeps the owner bias and the spread first: an avoid gives way before them (2/12)', () => {
  // The owner (P10, 9) avoids the weakest ATT (P4, 3), and there are 4 ATT. With P4 on the other
  // side, her team is the stronger one whenever the ATT go 2 and 2. Before 2/12 the avoid and the
  // owner bias held and the four ATT went to one side; in Ángela's order, the avoid gives way.
  const ratings: Record<number, number> = { 1: 5, 2: 6, 3: 8, 4: 3, 5: 6, 6: 6, 7: 4, 8: 5, 9: 5, 10: 9 };
  const roles: Record<number, Person['role']> = { 1: 'GK', 2: 'ATT', 3: 'ATT', 4: 'ATT', 5: 'ATT', 9: 'DEF' };
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((id) => player(id, { role: roles[id] ?? 'MID', rating: ratings[id] }));
  byId(pool, 10).avoidsWith = ['4'];
  const result = generateTeams(pool)!;
  const fallback = result.primary.report.fallback!;

  assert.equal(result.primary.stage, 'FALLBACK');
  assert.deepEqual(fallback.rules.filter((status) => !status.kept).map((status) => status.rule), ['avoids']);
  assert.equal(teamOf(result.primary, '10'), teamOf(result.primary, '4'));
  assert.deepEqual([count(result.primary.team1.players, 'ATT'), count(result.primary.team2.players, 'ATT')], [2, 2]);
  const own = teamOf(result.primary, '10') === 1 ? result.primary.team1 : result.primary.team2;
  const other = own === result.primary.team1 ? result.primary.team2 : result.primary.team1;
  assert.ok(calculateTeamPower(own.players) <= calculateTeamPower(other.players), 'the owner stays on the weaker side');
});

test('owner bias shows up among the rules only when the owner is selected', () => {
  const pool = basePool();
  pool[9] = player(10, { rating: 8 });
  byId(pool, 2).role = 'GK';
  const result = generateTeams(pool);
  assert.ok(result);
  const fallback = result.primary.report.fallback;
  assert.ok(fallback);
  assert.deepEqual(
    fallback.rules.map((status) => status.rule),
    ['ownerBias', 'roleSpread', 'roleLimits', 'avoids', 'wants'],
  );
});

test('a broken one-way want is reported as a preference, with the pair', () => {
  const pool = basePool();
  byId(pool, 2).wantsWith = ['3'];
  byId(pool, 3).avoidsWith = ['2'];
  const result = generateTeams(pool);
  assert.ok(result);
  const { report } = result.primary;
  assert.equal(report.fallback, null);
  assert.deepEqual(report.social.oneWay, {
    total: 1,
    broken: 1,
    penaltyEach: ONE_WAY_WANT_PENALTY,
    adjustment: -ONE_WAY_WANT_PENALTY,
    brokenLinks: [{ from: 'P2', to: 'P3', mutual: false }],
  });
  assert.equal(report.formula.wantsPref, -ONE_WAY_WANT_PENALTY);
});

// ---------------------------------------------------------------------------
// Sprint 6: second positions. The rules look at the main position only; the score prefers that a
// team left without a DEF or an ATT gets someone who plays it as second position.
// ---------------------------------------------------------------------------

/** Two GK (one per team by rule) and eight MID, every rating 5: every split is equally even. */
function evenPool(overrides: Record<number, Partial<Person>> = {}): Person[] {
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map((id) =>
    player(id, { role: id === 1 || id === 6 ? 'GK' : 'MID', rating: 5, ...overrides[id] }),
  );
}

test('the hybrid: with one DEF, a MID who also plays DEF goes to the other team', () => {
  const pool = evenPool({ 2: { role: 'DEF' }, 3: { secondaryRole: 'DEF' } });
  const result = generateTeams(pool)!;
  const { report } = result.primary;

  assert.notEqual(teamOf(result.primary, '2'), teamOf(result.primary, '3'));
  assert.equal(report.formula.coverPref, 0);
  assert.equal(result.primary.score, 100);
  assert.deepEqual(report.cover?.roles.map((cover) => cover.role), ['DEF']);
  const [def] = report.cover!.roles;
  const sides = [def.team1, def.team2];
  assert.ok(sides.some((side) => side.main === 1 && side.second.length === 0));
  assert.ok(sides.some((side) => side.main === 0 && side.second[0] === 'P3'));
});

test('the same works for ATT', () => {
  const pool = evenPool({ 4: { role: 'ATT' }, 5: { secondaryRole: 'ATT' } });
  const result = generateTeams(pool)!;

  assert.notEqual(teamOf(result.primary, '4'), teamOf(result.primary, '5'));
  assert.deepEqual(result.primary.report.cover?.roles.map((cover) => cover.role), ['ATT']);
});

test('the cover gives way when it would make the teams much more uneven, and the label ignores it', () => {
  // Together, the strong DEF and the weak MID make two even teams; apart, one team is much stronger.
  const pool = evenPool({ 2: { role: 'DEF', rating: 9 }, 3: { rating: 1, secondaryRole: 'DEF' } });
  const result = generateTeams(pool)!;
  const { report } = result.primary;

  assert.equal(teamOf(result.primary, '2'), teamOf(result.primary, '3'));
  assert.equal(report.formula.coverPref, -COVER_PENALTY);
  // Since 17/12 that side also defends more, 1.5 to 0: one point past the free half, −20. Apart,
  // the teams would be 8 points of Power apart (−80), so they still go together.
  assert.equal(report.formula.rolesPref, -ROLE_GAP_POINTS);
  assert.equal(result.primary.score, 100 - COVER_PENALTY - ROLE_GAP_POINTS);
  assert.equal(report.cover?.roles[0].avoidable, 1);
  assert.equal(report.balanceLabel, 'highlyBalanced', 'the teams are even; the cover is not about that');
  assert.match(result.primary.explanation ?? '', /coverPref\(-15\)/);
});

test('a team that nobody could cover costs nothing', () => {
  // A single player who can defend: one team goes without a DEF whatever the split.
  const result = generateTeams(evenPool({ 3: { secondaryRole: 'DEF' } }))!;

  assert.equal(result.primary.report.formula.coverPref, 0);
  assert.equal(result.primary.report.cover?.roles[0].avoidable, 0);
  assert.equal(result.primary.score, 100);
});

test('a keeper whose second position is DEF does not cover: they are in goal', () => {
  const result = generateTeams(evenPool({ 1: { secondaryRole: 'DEF' }, 2: { role: 'DEF' } }))!;

  assert.equal(result.primary.report.cover, null);
  assert.equal(result.primary.report.formula.coverPref, null);
});

test('a second position equal to the main one, or FLEX, is ignored (rows edited by hand)', () => {
  const result = generateTeams(evenPool({ 2: { role: 'DEF', secondaryRole: 'DEF' }, 3: { secondaryRole: 'FLEX' } }))!;

  assert.equal(result.primary.report.cover, null);
  assert.equal(result.primary.report.formula.coverPref, null);
});

test('without second positions there is no cover preference at all', () => {
  const result = generateTeams(basePool())!;

  assert.equal(result.primary.report.cover, null);
  assert.equal(result.primary.report.formula.coverPref, null);
  assert.doesNotMatch(result.primary.explanation ?? '', /coverPref|cover \(second positions/);
});

// ---------------------------------------------------------------------------
// Second positions count, at ½ (Ángela, 17/12): defense and attack by side, a preference.
// ---------------------------------------------------------------------------

test('her case: a DEF and two who also defend on one side, nobody on the other, costs 30 on top of the cover', () => {
  // Everyone rated 5: the split is level whatever it is. ROJO defends 1 + ½ + ½ = 2, NEGRO 0: a gap
  // of 2, 1.5 past the free half, × 20 = 30. NEGRO is also left without anyone who defends: −15.
  const pool = evenPool({ 2: { role: 'DEF' }, 3: { secondaryRole: 'DEF' }, 4: { secondaryRole: 'DEF' } });
  const red = [1, 2, 3, 4, 5].map((id) => byId(pool, id));
  const black = [6, 7, 8, 9, 11].map((id) => byId(pool, id));
  const { report, score } = analyzeSplit(red, black)!;

  assert.deepEqual(report.roles, {
    penaltyEach: ROLE_GAP_POINTS,
    free: 0.5,
    adjustment: -30,
    roles: [{ role: 'DEF', team1: 2, team2: 0, excess: 1.5, adjustment: -30 }],
  });
  assert.equal(report.formula.rolesPref, -30);
  assert.equal(report.formula.coverPref, -COVER_PENALTY);
  // A preference: how even the teams are does not change, only the ranking.
  assert.equal(report.formula.level, 100);
  assert.equal(report.balanceLabel, 'highlyBalanced');
  assert.equal(score, 100 - COVER_PENALTY - 30);

  // The generator does not pick it: the DEF on one side, the two who also defend on the other (1 to 1).
  const { primary } = generateTeams(pool)!;
  assert.equal(teamOf(primary, '3'), teamOf(primary, '4'));
  assert.notEqual(teamOf(primary, '2'), teamOf(primary, '3'));
  assert.equal(primary.report.formula.rolesPref, 0);
  assert.equal(primary.score, 100);
  assert.match(primary.explanation ?? '', /\+ rolesPref\(0\)/);
  assert.match(primary.explanation ?? '', /DEF by side \(main 1, second position 0\.5; preference, -20 per point of gap beyond 0\.5\): T1 1 vs T2 1, adjustment 0\./);
});

test('the same split without second positions has the same level, and nothing to charge', () => {
  const plain = evenPool({ 2: { role: 'DEF' } });
  const seconds = evenPool({ 2: { role: 'DEF' }, 3: { secondaryRole: 'DEF' }, 4: { secondaryRole: 'DEF' } });
  const sides = (pool: Person[]) => [[1, 2, 3, 4, 5], [6, 7, 8, 9, 11]].map((ids) => ids.map((id) => byId(pool, id)));
  const [a1, a2] = sides(plain);
  const [b1, b2] = sides(seconds);

  assert.equal(analyzeSplit(a1, a2)!.report.formula.level, analyzeSplit(b1, b2)!.report.formula.level);
  assert.equal(analyzeSplit(a1, a2)!.report.roles, null);
  assert.equal(analyzeSplit(a1, a2)!.report.formula.rolesPref, null);
});

test('half a point of gap is free, and each half beyond costs 10', () => {
  // ATT: one ATT and one who also attacks. Apart, 1 to ½: free. Together, 1.5 to 0: −20.
  const pool = evenPool({ 4: { role: 'ATT' }, 5: { secondaryRole: 'ATT' } });
  const apart = analyzeSplit([1, 2, 3, 4, 7].map((id) => byId(pool, id)), [6, 5, 8, 9, 11].map((id) => byId(pool, id)))!;
  const together = analyzeSplit([1, 2, 3, 4, 5].map((id) => byId(pool, id)), [6, 7, 8, 9, 11].map((id) => byId(pool, id)))!;

  assert.deepEqual(apart.report.roles?.roles, [{ role: 'ATT', team1: 1, team2: 0.5, excess: 0, adjustment: 0 }]);
  assert.equal(apart.report.formula.rolesPref, 0);
  assert.deepEqual(together.report.roles?.roles, [{ role: 'ATT', team1: 1.5, team2: 0, excess: 1, adjustment: -20 }]);
});

test('a keeper whose second position is DEF counts nothing: they are in goal', () => {
  // P1 keeps goal and also plays DEF; P3 also defends. P1 and the DEF on one side, P3 on the other:
  // 1 to ½, free. If P1 counted ½, it would be 1.5 to ½ and cost 10.
  const pool = evenPool({ 1: { secondaryRole: 'DEF' }, 2: { role: 'DEF' }, 3: { secondaryRole: 'DEF' } });
  const { report } = analyzeSplit([1, 2, 4, 5, 7].map((id) => byId(pool, id)), [6, 3, 8, 9, 11].map((id) => byId(pool, id)))!;

  assert.deepEqual(report.roles?.roles, [{ role: 'DEF', team1: 1, team2: 0.5, excess: 0, adjustment: 0 }]);
  // Only the keeper with a second DEF: the preference is off, like the cover.
  const onlyKeeper = generateTeams(evenPool({ 1: { secondaryRole: 'DEF' }, 2: { role: 'DEF' } }))!;
  assert.equal(onlyKeeper.primary.report.roles, null);
  assert.equal(onlyKeeper.primary.report.formula.rolesPref, null);
});

test('with main positions alone, an odd number of DEF or ATT costs nothing', () => {
  // Three DEF and three ATT: one side always has one more of each, and the rules already spread them.
  const pool = evenPool({ 2: { role: 'DEF' }, 3: { role: 'DEF' }, 4: { role: 'DEF' }, 5: { role: 'ATT' }, 7: { role: 'ATT' }, 8: { role: 'ATT' } });
  const { primary } = generateTeams(pool)!;

  assert.equal(primary.report.roles, null);
  assert.equal(primary.report.formula.rolesPref, null);
  assert.doesNotMatch(primary.explanation ?? '', /rolesPref|by side \(main 1/);
});

test('a second option that leaves defense or attack more uneven says so', () => {
  // P1, P5 and P7 want each other, and so do P6, P8 and P9: only P2 (DEF), P3 and P4 (who also
  // defend) and P11 move. Everyone is rated 5; four attributes make the splits differ a little.
  // P3 and P4 against P2 and P11 defend 1 to 1 and are 86.7 even. P4 and P11 against P2 and P3 are
  // more even (93.7) but defend ½ to 1.5: −10, so 83.7, and they come second.
  const attrs = (moved: Partial<Attributes>): Attributes => ({ ...(player(0).attributes as Attributes), ...moved });
  const pool = evenPool({
    1: { wantsWith: ['5'] },
    5: { wantsWith: ['1', '7'] },
    7: { wantsWith: ['5'], attributes: attrs({ stamina: 'high' }) },
    6: { wantsWith: ['8'] },
    8: { wantsWith: ['6', '9'] },
    9: { wantsWith: ['8'] },
    2: { role: 'DEF', attributes: attrs({ control: 'high' }) },
    3: { secondaryRole: 'DEF' },
    4: { secondaryRole: 'DEF', attributes: attrs({ passing: 'low' }) },
    11: { attributes: attrs({ control: 'high' }) },
  });
  const result = generateTeams(pool)!;

  assert.equal(teamOf(result.primary, '3'), teamOf(result.primary, '4'));
  assert.equal(result.primary.report.formula.rolesPref, 0);
  assert.equal(result.secondary!.report.formula.rolesPref, -10);
  assert.ok(Math.floor(result.secondary!.report.formula.level) > Math.floor(result.primary.report.formula.level));
  assert.deepEqual(result.comparison?.givesUp, { wants: 0, cover: 0, roles: true, owner: false });
});

// ---------------------------------------------------------------------------
// Sprint 9: how even two teams built by hand are (analyzeSplit).
// ---------------------------------------------------------------------------

test('a split built by hand is measured only 5 against 5, with each player once', () => {
  const pool = basePool();
  assert.equal(analyzeSplit(pool.slice(0, 4), pool.slice(4)), null);
  assert.equal(analyzeSplit(pool.slice(0, 6), pool.slice(6)), null);
  assert.equal(analyzeSplit(pool.slice(0, 5), [...pool.slice(5, 9), pool[0]]), null);
  assert.ok(analyzeSplit(pool.slice(0, 5), pool.slice(5)));
});

test('the generated split, measured as it came out, gives the same numbers as the generator', () => {
  const pool = basePool();
  const primary = generateTeams(pool)!.primary;

  const analysis = analyzeSplit(primary.team1.players, primary.team2.players)!;

  assert.equal(analysis.score, primary.score);
  assert.equal(analysis.socialSatisfactionPct, primary.socialSatisfactionPct);
  assert.deepEqual(analysis.report, primary.report);
  assert.ok(analysis.rules.every((status) => status.kept), 'a strict split keeps every rule');
  assert.equal(analysis.report.fallback, null);
});

test('the sides stay as they were built: swapping them swaps who is favoured, never the score', () => {
  const pool = basePool();
  // The four strongest on one side: 6, 7, 8 and 8 against 3, 4, 5 and 3.
  const strong = [1, 3, 4, 5, 11].map((id) => byId(pool, id));
  const weak = [2, 6, 7, 8, 9].map((id) => byId(pool, id));

  const asBuilt = analyzeSplit(strong, weak)!;
  const swapped = analyzeSplit(weak, strong)!;

  assert.deepEqual(asBuilt.team1.players.map((p) => p.id), strong.map((p) => p.id), 'ROJO stays ROJO');
  assert.equal(asBuilt.report.rating.favors, 'T1');
  assert.equal(swapped.report.rating.favors, 'T2');
  assert.deepEqual([asBuilt.report.rating.team1, asBuilt.report.rating.team2], [swapped.report.rating.team2, swapped.report.rating.team1]);
  assert.equal(asBuilt.score, swapped.score);
  assert.deepEqual(
    asBuilt.report.attributes.map((attribute) => attribute.favors),
    swapped.report.attributes.map((attribute) => (attribute.favors === 'T1' ? 'T2' : attribute.favors === 'T2' ? 'T1' : 'Even')),
  );
});

test('a split built by hand says which rules it breaks, on the side where they break', () => {
  const pool = basePool();
  // Both GK (P1 and P6) on ROJO.
  const bothKeepers = [1, 6, 2, 3, 4].map((id) => byId(pool, id));
  const rest = [5, 7, 8, 9, 11].map((id) => byId(pool, id));

  const rules = (team1: Person[], team2: Person[]) => analyzeSplit(team1, team2)!.rules;
  const limits = (team1: Person[], team2: Person[]) => rules(team1, team2).find((status) => status.rule === 'roleLimits')!;

  assert.equal(limits(bothKeepers, rest).kept, false);
  assert.deepEqual(limits(bothKeepers, rest).issues, [{ kind: 'tooManyGK', team: 'T1', count: 2, max: 1 }]);
  assert.deepEqual(limits(rest, bothKeepers).issues, [{ kind: 'tooManyGK', team: 'T2', count: 2, max: 1 }]);
  assert.deepEqual(
    rules(bothKeepers, rest).filter((status) => status.kept).map((status) => status.rule),
    ['roleSpread', 'avoids', 'wants'],
    'every other rule that applies is listed as kept',
  );
});

test('a split built by hand reports avoids together and the owner on the stronger team', () => {
  const pool = basePool().map((p) => (p.id === '11' ? { ...p, id: '10', rating: 9 } : p));
  const avoider = { ...byId(pool, 4), avoidsWith: ['3'] };
  const withOwner = pool.map((p) => (p.id === '4' ? avoider : p));
  // 3 + 9 + 7 + 6 + 5 = 30 against 8 + 4 + 3 + 4 + 5 = 24, and the owner (10) on the 30.
  const strongWithOwner = [1, 10, 5, 4, 3].map((id) => byId(withOwner, id));
  const other = [6, 2, 7, 8, 9].map((id) => byId(withOwner, id));

  const analysis = analyzeSplit(strongWithOwner, other)!;
  const statuses = Object.fromEntries(analysis.rules.map((status) => [status.rule, status]));

  assert.equal(statuses.avoids.kept, false);
  assert.deepEqual(statuses.avoids.issues, [{ kind: 'avoidTogether', link: { from: 'P4', to: 'P3', mutual: false } }]);
  assert.equal(statuses.ownerBias.kept, false);
  assert.deepEqual(statuses.ownerBias.issues, [{ kind: 'ownerOnStronger', nickname: 'P11' }]);
  // On the stronger side the rule is what breaks; the margin (2/12) takes off its whole weight, no more.
  assert.deepEqual(analysis.report.owner, { margin: -6, wanted: OWNER_MARGIN, shortfall: OWNER_MARGIN, penaltyEach: OWNER_MARGIN_POINTS });
  assert.equal(analysis.report.formula.ownerPref, -OWNER_MARGIN * OWNER_MARGIN_POINTS);
  assert.equal(analysis.score, analysis.report.formula.level - OWNER_MARGIN * OWNER_MARGIN_POINTS);
});

// 1/12: five levels, with «very uneven» below -100, so -10 and -240 no longer read the same.
test('the balance has five levels: a split far apart is very uneven, a bit apart is uneven', () => {
  const strong = (id: number) =>
    player(id, {
      rating: 9,
      attributes: { shooting: 'high', control: 'high', passing: 'high', defense: 'high', pace: 'high', vision: 'high', grit: 'high', stamina: 'high' },
    });
  const weak = (id: number) =>
    player(id, {
      rating: 2,
      attributes: { shooting: 'low', control: 'low', passing: 'low', defense: 'low', pace: 'low', vision: 'low', grit: 'low', stamina: 'low' },
    });
  const farApart = analyzeSplit([1, 2, 3, 4, 5].map(strong), [6, 7, 8, 9, 11].map(weak))!;
  assert.ok(farApart.report.score < -100, `score ${farApart.report.score}`);
  assert.equal(farApart.report.balanceLabel, 'veryImbalanced');

  // Rating 7 against 4 on every player: 15 points apart, 100 - 150 = -50: uneven, not very uneven.
  const aBitApart = analyzeSplit([1, 2, 3, 4, 5].map((id) => player(id, { rating: 7 })), [6, 7, 8, 9, 11].map((id) => player(id, { rating: 4 })))!;
  assert.ok(aBitApart.report.score < 0 && aBitApart.report.score >= -100, `score ${aBitApart.report.score}`);
  assert.equal(aBitApart.report.balanceLabel, 'imbalanced');
});

// ---------------------------------------------------------------------------
// The score of 2/12: each one's rating moved by the attributes, and the styles counted once.
// Every number below was worked out by hand.
// ---------------------------------------------------------------------------

const MID_ALL = { shooting: 'mid', control: 'mid', passing: 'mid', defense: 'mid', pace: 'mid', vision: 'mid', grit: 'mid', stamina: 'mid' } as const;
const withAttributes = (id: number, rating: number, changes: Partial<Person['attributes']>, extra: Partial<Person> = {}) =>
  player(id, { rating, attributes: { ...MID_ALL, ...changes }, ...extra });

test('Power is the rating of each one, moved by the attributes by their importance', () => {
  // A high in pace (importance 2) adds 4% of the rating; in passing (1.5), 3%; in vision (1), 2%.
  assert.equal(calculateTeamPower([withAttributes(1, 8, { pace: 'high' })]), 8.32);
  assert.equal(calculateTeamPower([withAttributes(2, 8, { passing: 'high' })]), 8.24);
  assert.equal(calculateTeamPower([withAttributes(3, 8, { vision: 'high' })]), 8.16);
  // A low takes as much: stamina low on a 5 is 5 × 0.96.
  assert.equal(calculateTeamPower([withAttributes(4, 5, { stamina: 'low' })]), 4.8);
  // Grit low (−2%) and defense high (+3%) on a 6: 6 × 1.01.
  assert.equal(calculateTeamPower([withAttributes(5, 6, { grit: 'low', defense: 'high' })]), 6.06);
  assert.equal(calculateTeamPower([1, 2, 3, 4].map((id) => player(id, { rating: 6 }))), 24, 'all in the middle: just the ratings');
  assert.equal(
    calculateTeamPower([
      withAttributes(1, 8, { pace: 'high' }),
      withAttributes(2, 8, { passing: 'high' }),
      withAttributes(3, 8, { vision: 'high' }),
      withAttributes(4, 5, { stamina: 'low' }),
      withAttributes(5, 6, { grit: 'low', defense: 'high' }),
    ]),
    35.58,
  );
});

test('the styles count once: all the speed on one side, the technique on the other, the ratings level', () => {
  // The same ratings (6 each). One side has every high in pace and stamina; the other, in control,
  // passing, vision and grit. Before, pace and stamina counted three times: −305, very uneven.
  const fast = [1, 2, 3, 4, 5].map((id) => withAttributes(id, 6, { pace: 'high', stamina: 'high' }));
  const skilled = [6, 7, 8, 9, 11].map((id) => withAttributes(id, 6, { control: 'high', passing: 'high', vision: 'high', grit: 'high' }));
  const { report } = analyzeSplit(fast, skilled)!;
  // Power: 5 × 6 × 1.08 = 32.4 against 5 × 6 × 1.10 = 33; 0.6 apart costs 6.
  assert.deepEqual(report.power, { team1: 32.4, team2: 33, diff: 0.6, favors: 'T2' });
  assert.equal(report.formula.powerPenalty, 6);
  // Styles: a gap of 5 in six attributes, by importance 2 + 2 + 1.5 + 1.5 + 1 + 1 = 9, so 45;
  // each point costs 2.5 ÷ 1.5, so 75.
  assert.equal(report.formula.styleGap, 45);
  assert.equal(report.formula.stylePenalty, 75);
  assert.equal(report.score, 19, '100 − 6 − 75');
  assert.equal(report.balanceLabel, 'playable');
  assert.deepEqual(report.rating, { team1: 30, team2: 30, diff: 0, favors: 'Even' });
});

test('the owner goes to the weaker side by Power, attributes included', () => {
  // The owner (10) and four more, rated 29 together but all fast: 5 × 1.08 + 4 × 6 × 1.08 = 31.32.
  // The other side, 30 in the middle. By rating the owner's side is weaker; by Power, stronger.
  const owners = [withAttributes(10, 5, { pace: 'high', stamina: 'high' }), ...[1, 2, 3, 4].map((id) => withAttributes(id, 6, { pace: 'high', stamina: 'high' }))];
  const others = [5, 6, 7, 8, 9].map((id) => player(id, { rating: 6 }));
  const analysis = analyzeSplit(owners, others)!;
  assert.equal(analysis.report.power.team1, 31.32);
  assert.equal(analysis.report.rating.favors, 'T2');
  assert.equal(analysis.report.power.favors, 'T1');
  const ownerBias = analysis.rules.find((status) => status.rule === 'ownerBias')!;
  assert.equal(ownerBias.kept, false);
  assert.deepEqual(ownerBias.issues, [{ kind: 'ownerOnStronger', nickname: 'P10' }]);
});

test('the same ten in any order: the same split, and exactly the same score', () => {
  const levels = ['high', 'mid', 'low'] as const;
  const pool = basePool().map((person, index) =>
    ({ ...person, attributes: { ...MID_ALL, pace: levels[index % 3], passing: levels[(index + 1) % 3], vision: levels[(index + 2) % 3] } }),
  );
  const orders = [pool, [...pool].reverse(), [...pool.slice(5), ...pool.slice(0, 5)], [...pool].sort((a, b) => a.nickname.localeCompare(b.nickname) * -1)];
  const results = orders.map((order) => generateTeams(order)!);
  const team1 = (result: ReturnType<typeof generateTeams>) => result!.primary.team1.players.map((p) => p.id).sort().join(',');
  for (const result of results) {
    assert.equal(team1(result), team1(results[0]));
    assert.equal(result.primary.score, results[0].primary.score);
    assert.equal(calculateTeamPower(result.primary.team1.players), calculateTeamPower(results[0].primary.team1.players));
  }
});

// ---------------------------------------------------------------------------
// 2/12: the owner's margin, a preference on top of the owner bias (which stays a rule).
// ---------------------------------------------------------------------------

test('the owner margin weighs more per point than the Power gap, or a weaker side would never pay', () => {
  // With her side m points weaker, the two cost 10 × m and 20 × (1 − m): least at m = 1. At 10 or
  // less, a smaller margin would always win and the preference would do nothing.
  assert.ok(OWNER_MARGIN_POINTS > POWER_GAP_POINTS);
  assert.equal(OWNER_MARGIN, 1);
});

test('the owner ends about 1 point of Power weaker when that costs little', () => {
  // Power: P1 7, P2 4.12 (shooting), P3 7.28 (stamina), P4 7.14 (vision), P5 7, P6 4, P7 4, P8 5,
  // P9 5, and the owner, P10, 5. The most even split with her on the weaker side leaves her only
  // 0.46 weaker (87.9), and the margin takes 10.8 off it: 77.1. With her 1.02 weaker the teams
  // are 82.3, with nothing taken off, so that one wins.
  const ratings: Record<number, number> = { 1: 7, 2: 4, 3: 7, 4: 7, 5: 7, 6: 4, 7: 4, 8: 5, 9: 5, 10: 5 };
  const highs: Record<number, Partial<Person['attributes']>> = { 2: { shooting: 'high' }, 3: { stamina: 'high' }, 4: { vision: 'high' } };
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((id) =>
    withAttributes(id, ratings[id], highs[id] ?? {}, { role: id === 1 || id === 6 ? 'GK' : 'MID' }),
  );
  const result = generateTeams(pool)!;
  const { primary } = result;
  const ids = (players: Person[]) => players.map((p) => p.id).sort((a, b) => Number(a) - Number(b));

  assert.deepEqual([ids(primary.team1.players), ids(primary.team2.players)], [['1', '2', '4', '7', '10'], ['3', '5', '6', '8', '9']]);
  assert.deepEqual(primary.report.owner, { margin: 1.02, wanted: 1, shortfall: 0, penaltyEach: OWNER_MARGIN_POINTS });
  assert.equal(primary.report.formula.ownerPref, 0);
  assert.equal(primary.report.formula.level, 82.3);
  assert.match(primary.explanation ?? '', /\+ ownerPref\(0\) = 82\.3\./);

  const closer = analyzeSplit([1, 5, 7, 8, 9].map((id) => byId(pool, id)), [2, 3, 4, 6, 10].map((id) => byId(pool, id)))!;
  assert.ok(closer.rules.every((status) => status.kept), 'it keeps every rule, the owner bias too');
  assert.equal(closer.report.owner?.margin, 0.46);
  assert.equal(closer.report.formula.level, 87.9);
  assert.equal(closer.report.formula.ownerPref, -10.8);
  assert.equal(closer.score, 77.1);
  assert.equal(closer.report.balanceLabel, 'highlyBalanced', 'the level is about how even: it leaves the margin out');

  // The second option is 82.7 with her 0.98 weaker: not more even in whole points, so nothing to explain.
  assert.equal(result.secondary?.report.formula.level, 82.7);
  assert.equal(result.comparison?.givesUp, null);
});

test('without the owner among the ten there is no margin at all', () => {
  const { primary } = generateTeams(basePool())!;
  assert.equal(primary.report.owner, null);
  assert.equal(primary.report.formula.ownerPref, null);
  assert.doesNotMatch(primary.explanation ?? '', /ownerPref|Owner margin/);
});

// ---------------------------------------------------------------------------
// Sprint 11 (17/12, Ángela's idea): who knows whom from a team makes their side a little stronger.
// ---------------------------------------------------------------------------

test('teammates on the same side add 0.2 Power a pair; sharing two teams is still one pair', () => {
  assert.equal(TEAMMATE_PAIR_POWER, 0.2);
  // Three rated 5 who play in the same team: 15, and 3 pairs, +0.6.
  assert.equal(calculateTeamPower([1, 2, 3].map((id) => player(id, { teams: ['celestes'] }))), 15.6);
  // Two who share two teams, one of them as the main one: one pair, +0.2.
  assert.equal(calculateTeamPower([player(1, { teams: ['celestes', 'violetas'] }), player(2, { teams: ['violetas'], primaryTeam: 'celestes' })]), 10.2);
  // Each one in a different team, or nobody in any: nothing.
  assert.equal(calculateTeamPower([player(1, { teams: ['celestes'] }), player(2, { teams: ['violetas'] })]), 10);
  assert.equal(calculateTeamPower([player(1), player(2)]), 10);
});

test('the generator balances who knows whom: three teammates do not all go to one side', () => {
  // Everyone rated 5. P2, P3 and P4 together: their side 0.6 stronger (94). Two and one: 1 pair
  // against none (98), the best there is.
  const pool = basePool().map((p) => ({ ...p, rating: 5 }));
  for (const id of [2, 3, 4]) byId(pool, id).teams = ['celestes'];
  const { primary } = generateTeams(pool)!;

  assert.equal(new Set([2, 3, 4].map((id) => teamOf(primary, String(id)))).size, 2, 'two on one side, one on the other');
  assert.equal(primary.report.formula.level, 98);
  assert.equal(primary.report.power.diff, 0.2);
  const pairSide = teamOf(primary, '2') === teamOf(primary, '3') ? teamOf(primary, '2') : teamOf(primary, '4');
  const mates = primary.report.teammates!;
  assert.equal(mates.plusEach, TEAMMATE_PAIR_POWER);
  assert.deepEqual(pairSide === 1 ? [mates.team1.pairs, mates.team2.pairs] : [mates.team2.pairs, mates.team1.pairs], [1, 0]);
  assert.deepEqual((pairSide === 1 ? mates.team1 : mates.team2).groups.map((group) => group.teamId), ['celestes']);
  assert.match(primary.explanation ?? '', /Teammates \(pairs who share a team, \+0\.2 Power each, inside Power\): T1 [01] vs T2 [01]/);
});

test('without anyone sharing a team on a side, there is no teammates block and nothing changes', () => {
  const pool = basePool();
  byId(pool, 2).teams = ['celestes'];
  byId(pool, 3).teams = ['violetas'];
  const withTeams = generateTeams(pool)!;
  const without = generateTeams(basePool())!;

  assert.equal(withTeams.primary.report.teammates, null);
  assert.equal(withTeams.primary.score, without.primary.score);
  assert.doesNotMatch(withTeams.primary.explanation ?? '', /Teammates/);
});

test('the owner bias counts who knows whom: with a teammate, her side is the stronger one', () => {
  // Everyone rated 5, and the owner (P10) plays in a team with P2: together, their side is 0.2
  // stronger, so the owner bias keeps them apart.
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((id) => player(id, { role: id === 1 || id === 6 ? 'GK' : 'MID' }));
  byId(pool, 10).teams = ['celestes'];
  byId(pool, 2).teams = ['celestes'];
  const { primary } = generateTeams(pool)!;

  assert.notEqual(teamOf(primary, '10'), teamOf(primary, '2'));
  assert.equal(primary.report.teammates, null);
  const together = analyzeSplit([10, 2, 1, 3, 4].map((id) => byId(pool, id)), [5, 6, 7, 8, 9].map((id) => byId(pool, id)))!;
  assert.equal(together.report.power.diff, 0.2);
  assert.equal(together.report.power.favors, 'T1');
  assert.equal(together.rules.find((status) => status.rule === 'ownerBias')?.kept, false);
  assert.deepEqual(together.report.teammates?.team1, { pairs: 1, groups: [{ teamId: 'celestes', nicknames: ['P10', 'P2'] }] });
});
