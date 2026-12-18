// The stats (Sprint 10, 2/12/2026), worked out from the matches as they were saved: nothing new goes
// to the sheet. Plain TypeScript, so `npm test` loads it in Node.
//
// What counts (Ángela, 26/11, 1/12 and 2/12):
// - only matches with a result, within the filters;
// - the three kinds, and of a tournament only our side, which is all it notes;
// - whoever is in a match played it, starter or on the bench: the bench stays as it was left when
//   looking at the line-ups, so it says nothing about who played;
// - in goal, only a fixed keeper, who gets the other side's goals. When a side rotated, nobody knows
//   who let each one in, so it counts for nobody (older matches kept a count per player: not read);
// - a team's numbers come from the side it played, guests included, never from people's teams.
import type { BalanceLabel, Match, MatchKind, MatchOrigin, MatchPlayer, MatchSide } from '../types/index.ts';
import { calculateTeamPower } from '../services/teamGenerator.ts';
import { analyzeDraft, localDay, otherSide, sortMatches, type TeamsLookup } from './matches.ts';

// ---------------------------------------------------------------------------
// Which matches
// ---------------------------------------------------------------------------

export type KindFilter = 'all' | MatchKind;
export type DateRange = 'all' | 'month' | 'year' | 'between';
/** Like the player list's: every group, the matches with none, or one group by its id. */
export type GroupFilter = 'all' | 'none' | `id:${string}`;

export interface StatsFilters {
  group: GroupFilter;
  range: DateRange;
  /** yyyy-MM-dd or empty, for 'between'. Either end can be left open. */
  from: string;
  to: string;
  kind: KindFilter;
}

export const NO_FILTERS: StatsFilters = { group: 'all', range: 'all', from: '', to: '', kind: 'all' };

/** A ranking by a rate needs this many matches; who has fewer waits apart, under it (2/12). */
export const MIN_MATCHES = 3;
/** A match ended even with a draw or a gap of up to this many goals (2/12). */
export const EVEN_GAP = 2;

export type Result = 'won' | 'drawn' | 'lost';

function hasResult(match: Match): boolean {
  return match.team1Goals !== null && match.team2Goals !== null;
}

function inRange(day: string, filters: StatsFilters, today: string): boolean {
  switch (filters.range) {
    case 'month':
      return day.slice(0, 7) === today.slice(0, 7);
    case 'year':
      return day.slice(0, 4) === today.slice(0, 4);
    case 'between': {
      // Dates typed the other way round still mean the days between them.
      const swapped = filters.from !== '' && filters.to !== '' && filters.from > filters.to;
      const [from, to] = swapped ? [filters.to, filters.from] : [filters.from, filters.to];
      return (from === '' || day >= from) && (to === '' || day <= to);
    }
    default:
      return true;
  }
}

/**
 * The matches the stats count: with a result and within the filters, newest first. «This month»
 * and «this year» go by this device's day (`localDay`): after 21:00 in Buenos Aires, UTC is already
 * tomorrow, and on the last day of a month, already the next month.
 */
export function countedMatches(matches: readonly Match[], filters: StatsFilters, today: string = localDay()): Match[] {
  const groupId = filters.group.startsWith('id:') ? filters.group.slice(3) : null;
  return sortMatches(
    matches.filter(
      (match) =>
        hasResult(match) &&
        (filters.kind === 'all' || match.kind === filters.kind) &&
        (filters.group === 'all' || (filters.group === 'none' ? !match.groupId : match.groupId === groupId)) &&
        inRange(match.date, filters, today),
    ),
  );
}

/** The sides a match notes: a tournament only ours (1). */
function notedSides(match: Match): MatchSide[] {
  return match.kind === 'tournament' ? [1] : [1, 2];
}

function goalsOf(match: Match, side: MatchSide): number {
  return (side === 1 ? match.team1Goals : match.team2Goals) ?? 0;
}

function resultFor(match: Match, side: MatchSide): Result {
  const own = goalsOf(match, side);
  const other = goalsOf(match, otherSide(side));
  return own > other ? 'won' : own < other ? 'lost' : 'drawn';
}

function keeperOf(match: Match, side: MatchSide): string {
  return side === 1 ? match.team1KeeperId : match.team2KeeperId;
}

function teamOf(match: Match, side: MatchSide): string {
  return side === 1 ? match.team1TeamId : match.team2TeamId;
}

function sidePlayers(match: Match, side: MatchSide): MatchPlayer[] {
  return match.players.filter((player) => player.team === side);
}

/** How many matches and how many different players the filters take in. */
export function spanOf(matches: readonly Match[]): { matches: number; players: number } {
  const ids = new Set<string>();
  for (const match of matches) {
    for (const side of notedSides(match)) for (const player of sidePlayers(match, side)) ids.add(player.playerId);
  }
  return { matches: matches.length, players: ids.size };
}

// ---------------------------------------------------------------------------
// Players
// ---------------------------------------------------------------------------

export interface Tally {
  played: number;
  won: number;
  drawn: number;
  lost: number;
}

function addResult(tally: Tally, result: Result): void {
  tally.played += 1;
  tally[result] += 1;
}

export interface PlayerMatch {
  match: Match;
  side: MatchSide;
  result: Result;
  goals: number;
  /** Against their own side (18/12): never among the goals. */
  ownGoals: number;
  positives: number;
  negatives: number;
  /** They kept goal for their side, fixed, that day. */
  inGoal: boolean;
}

export interface PlayerStats extends Tally {
  playerId: string;
  /** Their nickname in the newest of these matches, so someone deleted still shows. */
  nickname: string;
  goals: number;
  /**
   * Goals against their own side (18/12). Apart from the goals, and out of the aporte: a negative
   * may already note the same goal.
   */
  ownGoals: number;
  positives: number;
  negatives: number;
  /** Goals plus positives minus negatives: each one weighs one (Ángela, 30/11). */
  aporte: number;
  /** As a fixed keeper: the matches, the goals let in, and how many with none. */
  keeper: { played: number; conceded: number; cleanSheets: number };
  /** Newest first. */
  matches: PlayerMatch[];
  /** The same result from the newest match back, two or more times in a row. */
  streak: { result: Result; count: number } | null;
  /**
   * Who they won the most with (2/12): in mixes only, since in a friendly everyone plays with
   * their own team, and with at least 3 matches together. More than one when tied exactly.
   */
  partners: { playerIds: string[]; won: number; together: number } | null;
}

interface Pair {
  together: number;
  won: number;
}

function streakOf(matches: readonly PlayerMatch[]): PlayerStats['streak'] {
  const first = matches[0]?.result;
  if (!first) return null;
  let count = 0;
  for (const match of matches) {
    if (match.result !== first) break;
    count += 1;
  }
  return count >= 2 ? { result: first, count } : null;
}

function bestPartners(pairs: Map<string, Pair> | undefined): PlayerStats['partners'] {
  const candidates = [...(pairs ?? new Map<string, Pair>()).entries()].filter(([, pair]) => pair.together >= MIN_MATCHES);
  candidates.sort(
    ([idA, a], [idB, b]) =>
      b.won / b.together - a.won / a.together || b.won - a.won || b.together - a.together || idA.localeCompare(idB),
  );
  const top = candidates[0]?.[1];
  if (!top || top.won === 0) return null;
  return {
    playerIds: candidates.filter(([, pair]) => pair.won === top.won && pair.together === top.together).map(([id]) => id),
    won: top.won,
    together: top.together,
  };
}

/** Each player's numbers over these matches (only the ones with a result count). */
export function playerStats(matches: readonly Match[]): PlayerStats[] {
  const byId = new Map<string, PlayerStats>();
  const pairs = new Map<string, Map<string, Pair>>();

  for (const match of sortMatches(matches)) {
    if (!hasResult(match)) continue;
    for (const side of notedSides(match)) {
      const result = resultFor(match, side);
      const keeperId = keeperOf(match, side);
      const letIn = goalsOf(match, otherSide(side));
      const players = sidePlayers(match, side);

      for (const player of players) {
        let line = byId.get(player.playerId);
        if (!line) {
          line = {
            playerId: player.playerId,
            nickname: player.nickname,
            played: 0,
            won: 0,
            drawn: 0,
            lost: 0,
            goals: 0,
            ownGoals: 0,
            positives: 0,
            negatives: 0,
            aporte: 0,
            keeper: { played: 0, conceded: 0, cleanSheets: 0 },
            matches: [],
            streak: null,
            partners: null,
          };
          byId.set(player.playerId, line);
        }
        addResult(line, result);
        line.goals += player.goals;
        line.ownGoals += player.ownGoals;
        line.positives += player.positives;
        line.negatives += player.errors;
        const inGoal = keeperId !== '' && keeperId === player.playerId;
        if (inGoal) {
          line.keeper.played += 1;
          line.keeper.conceded += letIn;
          if (letIn === 0) line.keeper.cleanSheets += 1;
        }
        line.matches.push({ match, side, result, goals: player.goals, ownGoals: player.ownGoals, positives: player.positives, negatives: player.errors, inGoal });
      }

      if (match.kind === 'mix') {
        for (const one of players) {
          for (const other of players) {
            if (one.playerId === other.playerId) continue;
            let mine = pairs.get(one.playerId);
            if (!mine) {
              mine = new Map();
              pairs.set(one.playerId, mine);
            }
            const pair = mine.get(other.playerId) ?? { together: 0, won: 0 };
            pair.together += 1;
            if (result === 'won') pair.won += 1;
            mine.set(other.playerId, pair);
          }
        }
      }
    }
  }

  for (const line of byId.values()) {
    line.aporte = line.goals + line.positives - line.negatives;
    line.streak = streakOf(line.matches);
    line.partners = bestPartners(pairs.get(line.playerId));
  }
  return [...byId.values()];
}

export type PlayerSort = 'won' | 'played' | 'goals' | 'aporte' | 'keeper';

/** A ranking, and who waits apart under it because they have fewer matches than it needs. */
export interface Ranking {
  ranked: PlayerStats[];
  fewer: PlayerStats[];
}

const rate = (part: number, whole: number) => (whole > 0 ? part / whole : 0);
const byNickname = (a: PlayerStats, b: PlayerStats) =>
  a.nickname.localeCompare(b.nickname) || a.playerId.localeCompare(b.playerId);

/**
 * The list in each order. «Won» goes by the share of matches won, among those with 3 or more;
 * «In goal», by the goals let in per match, among the fixed keepers with 3 or more. Ties break on
 * what shows, never on what privacy mode hides.
 */
export function rankPlayers(lines: readonly PlayerStats[], sort: PlayerSort): Ranking {
  switch (sort) {
    case 'won':
      return {
        ranked: lines
          .filter((line) => line.played >= MIN_MATCHES)
          .sort((a, b) => rate(b.won, b.played) - rate(a.won, a.played) || b.won - a.won || b.played - a.played || byNickname(a, b)),
        fewer: lines
          .filter((line) => line.played < MIN_MATCHES)
          .sort((a, b) => b.played - a.played || b.won - a.won || byNickname(a, b)),
      };
    case 'played':
      return { ranked: [...lines].sort((a, b) => b.played - a.played || b.won - a.won || byNickname(a, b)), fewer: [] };
    case 'goals':
      return { ranked: [...lines].sort((a, b) => b.goals - a.goals || a.played - b.played || byNickname(a, b)), fewer: [] };
    case 'aporte':
      return { ranked: [...lines].sort((a, b) => b.aporte - a.aporte || a.played - b.played || byNickname(a, b)), fewer: [] };
    case 'keeper': {
      const keepers = lines.filter((line) => line.keeper.played > 0);
      return {
        ranked: keepers
          .filter((line) => line.keeper.played >= MIN_MATCHES)
          .sort(
            (a, b) =>
              rate(a.keeper.conceded, a.keeper.played) - rate(b.keeper.conceded, b.keeper.played) ||
              b.keeper.cleanSheets - a.keeper.cleanSheets ||
              b.keeper.played - a.keeper.played ||
              byNickname(a, b),
          ),
        fewer: keepers
          .filter((line) => line.keeper.played < MIN_MATCHES)
          .sort((a, b) => b.keeper.played - a.keeper.played || byNickname(a, b)),
      };
    }
  }
}

/**
 * Who leads, for the sentences over the list: more than one when tied exactly. Nothing until
 * someone has 3 matches within the filters; in goal, until a fixed keeper has 3.
 */
export interface Leaders {
  won: PlayerStats[] | null;
  goals: PlayerStats[] | null;
  aporte: PlayerStats[] | null;
  keeper: PlayerStats[] | null;
}

export function leadersOf(lines: readonly PlayerStats[]): Leaders | null {
  if (!lines.some((line) => line.played >= MIN_MATCHES)) return null;

  const won = rankPlayers(lines, 'won').ranked;
  const topWon = won[0];
  const keepers = rankPlayers(lines, 'keeper').ranked;
  const topKeeper = keepers[0];
  const most = (value: (line: PlayerStats) => number) => {
    const max = Math.max(...lines.map(value));
    return max > 0 ? lines.filter((line) => value(line) === max).sort(byNickname) : null;
  };

  return {
    won: topWon && topWon.won > 0 ? won.filter((line) => line.won === topWon.won && line.played === topWon.played) : null,
    goals: most((line) => line.goals),
    aporte: most((line) => line.aporte),
    keeper: topKeeper
      ? keepers.filter(
          (line) => line.keeper.conceded === topKeeper.keeper.conceded && line.keeper.played === topKeeper.keeper.played,
        )
      : null,
  };
}

// ---------------------------------------------------------------------------
// Teams (2/12: every team that played, not only one chosen as hers)
// ---------------------------------------------------------------------------

export interface Goals {
  goalsFor: number;
  goalsAgainst: number;
}

export interface TeamMatch extends Goals {
  match: Match;
  side: MatchSide;
  result: Result;
}

/** One rival: another team of the Teams tab (a friendly) or a name typed in a tournament. */
export interface TeamVersus extends Tally, Goals {
  key: string;
  /** The other team's id in a friendly; empty for a tournament's rival. */
  teamId: string;
  /** A tournament's rival as written in its newest match. */
  name: string;
}

export interface TeamCup extends Tally, Goals {
  key: string;
  /** As written in its newest match; empty when the tournament had no name. */
  name: string;
}

export interface TeamPlayer extends Tally {
  playerId: string;
  nickname: string;
  goals: number;
  positives: number;
  negatives: number;
  aporte: number;
}

export interface TeamStats extends Tally, Goals {
  teamId: string;
  /** Most played first. */
  versus: TeamVersus[];
  /** Its tournaments, most played first. */
  cups: TeamCup[];
  /** Who played for it, guests included: most matches first, then most goals. */
  players: TeamPlayer[];
  /** Newest first. */
  matches: TeamMatch[];
}

/** A name without case, accents or extra spaces, so «La Copa» and «la  copa» are one. */
export function sameName(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function addGoals(goals: Goals, goalsFor: number, goalsAgainst: number): void {
  goals.goalsFor += goalsFor;
  goals.goalsAgainst += goalsAgainst;
}

const byPlayed = <T extends Tally & { key: string }>(a: T, b: T) => b.played - a.played || b.won - a.won || a.key.localeCompare(b.key);

/** Each team of the Teams tab that played a friendly or a tournament in these matches. */
export function teamStats(matches: readonly Match[]): TeamStats[] {
  const byId = new Map<string, TeamStats>();

  for (const match of sortMatches(matches)) {
    if (!hasResult(match) || match.kind === 'mix') continue;
    for (const side of notedSides(match)) {
      const teamId = teamOf(match, side);
      if (!teamId) continue;
      let team = byId.get(teamId);
      if (!team) {
        team = { teamId, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, versus: [], cups: [], players: [], matches: [] };
        byId.set(teamId, team);
      }
      const result = resultFor(match, side);
      const goalsFor = goalsOf(match, side);
      const goalsAgainst = goalsOf(match, otherSide(side));
      addResult(team, result);
      addGoals(team, goalsFor, goalsAgainst);
      team.matches.push({ match, side, result, goalsFor, goalsAgainst });

      const otherTeamId = match.kind === 'friendly' ? teamOf(match, otherSide(side)) : '';
      const versusKey = match.kind === 'friendly' ? `team:${otherTeamId}` : `rival:${sameName(match.rival)}`;
      let versus = team.versus.find((entry) => entry.key === versusKey);
      if (!versus) {
        versus = { key: versusKey, teamId: otherTeamId, name: match.kind === 'friendly' ? '' : match.rival.trim(), played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
        team.versus.push(versus);
      }
      addResult(versus, result);
      addGoals(versus, goalsFor, goalsAgainst);

      if (match.kind === 'tournament') {
        const cupKey = sameName(match.tournament);
        let cup = team.cups.find((entry) => entry.key === cupKey);
        if (!cup) {
          cup = { key: cupKey, name: match.tournament.trim(), played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
          team.cups.push(cup);
        }
        addResult(cup, result);
        addGoals(cup, goalsFor, goalsAgainst);
      }

      for (const player of sidePlayers(match, side)) {
        let line = team.players.find((entry) => entry.playerId === player.playerId);
        if (!line) {
          line = { playerId: player.playerId, nickname: player.nickname, played: 0, won: 0, drawn: 0, lost: 0, goals: 0, positives: 0, negatives: 0, aporte: 0 };
          team.players.push(line);
        }
        addResult(line, result);
        line.goals += player.goals;
        line.positives += player.positives;
        line.negatives += player.errors;
        line.aporte = line.goals + line.positives - line.negatives;
      }
    }
  }

  const teams = [...byId.values()];
  for (const team of teams) {
    team.versus.sort(byPlayed);
    team.cups.sort(byPlayed);
    team.players.sort((a, b) => b.played - a.played || b.goals - a.goals || a.nickname.localeCompare(b.nickname) || a.playerId.localeCompare(b.playerId));
  }
  return teams.sort((a, b) => b.played - a.played || b.won - a.won || a.teamId.localeCompare(b.teamId));
}

// ---------------------------------------------------------------------------
// «Is the app right?»: what each match measured, against how it ended (2/12)
// ---------------------------------------------------------------------------

/**
 * How the app's measure did in one match. right: it said even (or playable) and it ended even, or
 * it said uneven and the stronger side won by more than two. uneven: it said even and it did not end
 * even. even: it said uneven and it ended even, the stronger side not losing. upset: it said uneven
 * and the weaker side won.
 */
export type Verdict = 'right' | 'uneven' | 'even' | 'upset';

/** Who made the teams of a mix; a friendly goes apart, since nobody tried to make it even. */
export type AppGroup = MatchOrigin | 'friendly';

export interface AppCheck {
  match: Match;
  /** How even the app says it was, measured again from that day's snapshots. */
  level: BalanceLabel;
  group: AppGroup;
  /** A draw, or a gap of up to two goals. */
  even: boolean;
  /**
   * The stronger side that day: more Power, rating and attributes added up, the same measure the
   * owner bias uses (Ángela, 2/12: «más fuerte» means one thing in the whole app). Null when even.
   */
  stronger: MatchSide | null;
  verdict: Verdict;
}

/** The levels that say the teams are even enough: there, either side winning is no mistake. */
const EVEN_LEVELS: readonly BalanceLabel[] = ['highlyBalanced', 'balanced', 'playable'];

function verdictOf(match: Match, level: BalanceLabel, even: boolean, stronger: MatchSide | null): Verdict {
  if (EVEN_LEVELS.includes(level)) return even ? 'right' : 'uneven';
  if (stronger !== null && resultFor(match, stronger) === 'lost') return 'upset';
  return even ? 'even' : 'right';
}

export interface AppReview {
  /** Newest first. */
  checks: AppCheck[];
  /** Mixes and friendlies with a result whose starters were not 5 against 5: left out. */
  unmeasured: number;
}

/**
 * The mixes and friendlies the measure can be checked against (2/12): their starters, 5 against 5
 * (the bench does not count: Ángela leaves as starters the five that played the most), with a
 * result. Each one is measured again by today's generator, with the players as they were that
 * day and, since Sprint 11, the teams they play in today (a match does not keep them). A
 * tournament is not measured: of the rival there are no players.
 */
export function appReview(matches: readonly Match[], teamsOf?: TeamsLookup): AppReview {
  let unmeasured = 0;
  const checks = sortMatches(matches).flatMap((match): AppCheck[] => {
    if (match.kind === 'tournament' || !hasResult(match)) return [];
    const analysis = analyzeDraft(match.players, match.kind, teamsOf);
    if (!analysis) {
      unmeasured += 1;
      return [];
    }
    const power1 = calculateTeamPower(analysis.team1.players);
    const power2 = calculateTeamPower(analysis.team2.players);
    const level = analysis.report.balanceLabel;
    const even = Math.abs(goalsOf(match, 1) - goalsOf(match, 2)) <= EVEN_GAP;
    const stronger: MatchSide | null = power1 === power2 ? null : power1 > power2 ? 1 : 2;
    return [{ match, level, group: match.kind === 'friendly' ? 'friendly' : match.origin, even, stronger, verdict: verdictOf(match, level, even, stronger) }];
  });
  return { checks, unmeasured };
}

/** How the stronger side did, from that side. */
export function strongerResult(check: AppCheck): Result | null {
  return check.stronger === null ? null : resultFor(check.match, check.stronger);
}

const GROUPS: readonly AppGroup[] = ['app', 'edited', 'manual', 'friendly'];
const LEVELS: readonly BalanceLabel[] = ['highlyBalanced', 'balanced', 'playable', 'imbalanced', 'veryImbalanced'];

export interface VerdictCount {
  count: number;
  right: number;
  uneven: number;
  even: number;
  upset: number;
}

export interface AppSummary {
  total: VerdictCount;
  /** By who made the teams, only those with matches: the app's, the app's changed by hand, by hand, friendlies. */
  byGroup: Array<VerdictCount & { group: AppGroup }>;
  /** By the level the app gave, from the most even, only those with matches. */
  byLevel: Array<VerdictCount & { level: BalanceLabel }>;
  /** How the stronger side did; `same` when both had the same Power. */
  stronger: Tally & { same: number };
}

function countVerdicts(checks: readonly AppCheck[]): VerdictCount {
  const count: VerdictCount = { count: checks.length, right: 0, uneven: 0, even: 0, upset: 0 };
  for (const check of checks) count[check.verdict] += 1;
  return count;
}

export function appSummary(checks: readonly AppCheck[]): AppSummary {
  const stronger = { played: 0, won: 0, drawn: 0, lost: 0, same: 0 };
  for (const check of checks) {
    const result = strongerResult(check);
    if (result) addResult(stronger, result);
    else stronger.same += 1;
  }
  return {
    total: countVerdicts(checks),
    byGroup: GROUPS.map((group) => ({ group, ...countVerdicts(checks.filter((check) => check.group === group)) })).filter((entry) => entry.count > 0),
    byLevel: LEVELS.map((level) => ({ level, ...countVerdicts(checks.filter((check) => check.level === level)) })).filter((entry) => entry.count > 0),
    stronger,
  };
}
