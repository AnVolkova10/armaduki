// Matches as they were played (Sprint 9): building one by hand or from the app's teams, the
// keepers, the result and its counters, and what goes to the sheet and comes back. Since 1/12 a
// match is a mix, a friendly or a tournament, and its players are starters or on the bench. Plain
// TypeScript, so `npm test` loads it in Node.
import { analyzeSplit } from '../services/teamGenerator.ts';
import type {
  GenerationStage,
  Match,
  MatchKind,
  MatchOrigin,
  MatchPlayer,
  MatchSide,
  MatchSnapshot,
  Person,
  SplitAnalysis,
} from '../types/index.ts';
import {
  DEFAULT_ATTRIBUTES,
  parseAttributes,
  validateGKWillingness,
  validateRating,
  validateRole,
  validateSecondaryRole,
} from './playerFields.ts';

export const SIDES: readonly MatchSide[] = [1, 2];
export const KINDS: readonly MatchKind[] = ['mix', 'friendly', 'tournament'];
const MAX_GOALS = 99;

export function otherSide(side: MatchSide): MatchSide {
  return side === 1 ? 2 : 1;
}

// ---------------------------------------------------------------------------
// Days. Always this device's own day: after 21:00 in Buenos Aires, UTC is already tomorrow, and
// `new Date('2026-10-13')` is the evening before there.
// ---------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, '0');

/** Today (or `now`) as yyyy-MM-dd on this device's clock. */
export function localDay(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A yyyy-MM-dd day as this device's midnight, or null when it is not a real day. */
export function parseDay(day: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
  if (!match) return null;
  const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const parsed = new Date(year, month - 1, date);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === date ? parsed : null;
}

/** "Tue 24/11", with the year when it is not this one: "Mon 24/11/2025". */
export function formatDay(day: string, weekdays: readonly string[], now: Date = new Date()): string {
  const date = parseDay(day);
  if (!date) return day;
  const year = date.getFullYear() === now.getFullYear() ? '' : `/${date.getFullYear()}`;
  return `${weekdays[date.getDay()]} ${date.getDate()}/${date.getMonth() + 1}${year}`;
}

/** A new match id: the day and four characters ("m20261124-k3f9"), so it reads in the sheet. */
export function newMatchId(day: string, random: () => number = Math.random): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let suffix = '';
  for (let index = 0; index < 4; index++) suffix += chars[Math.floor(random() * chars.length)];
  return `m${day.replace(/-/g, '')}-${suffix}`;
}

// ---------------------------------------------------------------------------
// Players in a match
// ---------------------------------------------------------------------------

/** How a player is now, kept with the match. The links are trimmed to the match when it is saved. */
export function snapshotOf(person: Person): MatchSnapshot {
  return {
    role: person.role,
    secondaryRole: person.secondaryRole,
    rating: person.rating,
    attributes: { ...(person.attributes ?? DEFAULT_ATTRIBUTES) },
    gkWillingness: person.gkWillingness,
    wantsWith: [...person.wantsWith],
    avoidsWith: [...person.avoidsWith],
  };
}

/** A player comes into a match as a starter. */
export function matchPlayerOf(person: Person, team: MatchSide): MatchPlayer {
  return {
    playerId: person.id,
    nickname: person.nickname,
    team,
    goals: 0,
    conceded: 0,
    errors: 0,
    positives: 0,
    ownGoals: 0,
    bench: false,
    snapshot: snapshotOf(person),
  };
}

/**
 * The teams each player plays in today, by id (Sprint 11): a match's snapshot does not keep them,
 * so the analysis takes them from the list. Someone no longer in the list has none.
 */
export type TeamsLookup = (playerId: string) => readonly string[];

/** Today's teams of everyone in the list: their teams and their main one. */
export function teamsLookupOf(people: readonly Person[]): TeamsLookup {
  const byId = new Map(
    people.map((person) => [person.id, [...new Set([...(person.teams ?? []), ...(person.primaryTeam ? [person.primaryTeam] : [])])]]),
  );
  return (playerId) => byId.get(playerId) ?? [];
}

/**
 * A player of a match as the analysis needs them: as they were that day, with today's teams
 * (Sprint 11) when the list is given.
 */
export function personOf(player: MatchPlayer, teamsOf?: TeamsLookup): Person {
  return {
    id: player.playerId,
    name: '',
    nickname: player.nickname,
    role: player.snapshot.role,
    secondaryRole: player.snapshot.secondaryRole,
    rating: player.snapshot.rating,
    attributes: player.snapshot.attributes,
    gkWillingness: player.snapshot.gkWillingness,
    wantsWith: player.snapshot.wantsWith,
    avoidsWith: player.snapshot.avoidsWith,
    teams: teamsOf ? [...teamsOf(player.playerId)] : [],
    groups: [],
    availability: [],
  };
}

export function playersOn(players: readonly MatchPlayer[], side: MatchSide): MatchPlayer[] {
  return players.filter((player) => player.team === side);
}

/** The sides a kind notes: a tournament only ours (1); the rival is only a name and its goals. */
export function sidesOf(kind: MatchKind): readonly MatchSide[] {
  return kind === 'tournament' ? [1] : SIDES;
}

/** The players a kind notes: in a tournament, whoever was put on the other side stays out. */
export function notedPlayers(draft: Pick<MatchDraft, 'kind' | 'players'>): MatchPlayer[] {
  return draft.kind === 'tournament' ? playersOn(draft.players, 1) : [...draft.players];
}

/**
 * The active players of a team of the Teams tab: whoever has it among their teams (the main
 * one is always among them). For «Add the squad» in a friendly or a tournament (1/12).
 */
export function squadOf(people: readonly Person[], teamId: string): Person[] {
  if (!teamId) return [];
  return people.filter((person) => person.active !== false && (person.teams.includes(teamId) || person.primaryTeam === teamId));
}

// ---------------------------------------------------------------------------
// The match being built or edited
// ---------------------------------------------------------------------------

/**
 * Who keeps goal on a side. `auto` follows Ángela's rule (26/11): keepers are fixed, and when a
 * side has no GK, they rotate. A pick by hand (a player, or rotating) wins over the rule.
 */
export type KeeperChoice = { kind: 'auto' } | { kind: 'player'; playerId: string } | { kind: 'rotate' };

/** The app's split a match started from, to tell later whether it was changed. */
export interface AppSplit {
  team1Ids: string[];
  team2Ids: string[];
  stage: GenerationStage;
}

export interface MatchDraft {
  matchId: string;
  createdAt: string;
  date: string;
  groupId: string;
  place: string;
  /** As typed: '' is no result yet. */
  team1Goals: string;
  team2Goals: string;
  keepers: Record<MatchSide, KeeperChoice>;
  players: MatchPlayer[];
  /** Built by hand, or the app's split (then `appSplit` says which one). */
  origin: MatchOrigin;
  appSplit: AppSplit | null;
  /**
   * What kind of match (1/12). Switching keeps everything: the teams, the rival and, in a
   * tournament, the players of the other side, only hidden; the save leaves out what the kind
   * does not note.
   */
  kind: MatchKind;
  team1TeamId: string;
  team2TeamId: string;
  rival: string;
  tournament: string;
}

/** A new match: empty, or with the app's two teams (from the result). */
export function newDraft({
  matchId,
  createdAt,
  date,
  fromApp,
}: {
  matchId: string;
  createdAt: string;
  date: string;
  fromApp?: { team1: readonly Person[]; team2: readonly Person[]; stage: GenerationStage };
}): MatchDraft {
  return {
    matchId,
    createdAt,
    date,
    groupId: '',
    place: '',
    team1Goals: '',
    team2Goals: '',
    keepers: { 1: { kind: 'auto' }, 2: { kind: 'auto' } },
    players: fromApp
      ? [...fromApp.team1.map((person) => matchPlayerOf(person, 1)), ...fromApp.team2.map((person) => matchPlayerOf(person, 2))]
      : [],
    origin: fromApp ? 'app' : 'manual',
    appSplit: fromApp
      ? { team1Ids: fromApp.team1.map((person) => person.id), team2Ids: fromApp.team2.map((person) => person.id), stage: fromApp.stage }
      : null,
    kind: 'mix',
    team1TeamId: '',
    team2TeamId: '',
    rival: '',
    tournament: '',
  };
}

/** A saved match, to edit it. Its keepers stay as they were saved. */
export function draftOf(match: Match): MatchDraft {
  const keeper = (keeperId: string): KeeperChoice => (keeperId ? { kind: 'player', playerId: keeperId } : { kind: 'rotate' });
  return {
    matchId: match.matchId,
    createdAt: match.createdAt,
    date: match.date,
    groupId: match.groupId,
    place: match.place,
    team1Goals: match.team1Goals === null ? '' : String(match.team1Goals),
    team2Goals: match.team2Goals === null ? '' : String(match.team2Goals),
    keepers: { 1: keeper(match.team1KeeperId), 2: keeper(match.team2KeeperId) },
    players: match.players.map((player) => ({ ...player, snapshot: { ...player.snapshot } })),
    origin: match.origin,
    appSplit:
      match.origin === 'app' && (match.stage === 'STRICT' || match.stage === 'FALLBACK')
        ? {
            team1Ids: playersOn(match.players, 1).map((player) => player.playerId),
            team2Ids: playersOn(match.players, 2).map((player) => player.playerId),
            stage: match.stage,
          }
        : null,
    kind: match.kind,
    team1TeamId: match.team1TeamId,
    team2TeamId: match.team2TeamId,
    rival: match.rival,
    tournament: match.tournament,
  };
}

/** The one GK (main position) of a side, or '' when it has none or more than one. */
export function ruleKeeperId(sidePlayers: readonly MatchPlayer[]): string {
  const keepers = sidePlayers.filter((player) => player.snapshot.role === 'GK');
  return keepers.length === 1 ? keepers[0].playerId : '';
}

/** The fixed keeper a choice means for this side: '' when they rotate. */
export function keeperIdOf(choice: KeeperChoice, sidePlayers: readonly MatchPlayer[]): string {
  if (choice.kind === 'rotate') return '';
  if (choice.kind === 'player' && sidePlayers.some((player) => player.playerId === choice.playerId)) return choice.playerId;
  return ruleKeeperId(sidePlayers);
}

export function addPlayer(draft: MatchDraft, person: Person, side: MatchSide): MatchDraft {
  return addPlayers(draft, [person], side);
}

/** One tap: to the other side, with their counters. */
export function movePlayer(draft: MatchDraft, playerId: string): MatchDraft {
  return {
    ...draft,
    players: draft.players.map((player) => (player.playerId === playerId ? { ...player, team: otherSide(player.team) } : player)),
  };
}

export function removePlayer(draft: MatchDraft, playerId: string): MatchDraft {
  return { ...draft, players: draft.players.filter((player) => player.playerId !== playerId) };
}

/**
 * One or several at once (a team's squad), as starters on that side; whoever is already in stays as
 * is. In a tournament, someone left hidden on the other side comes over, with their counts.
 */
export function addPlayers(draft: MatchDraft, people: readonly Person[], side: MatchSide): MatchDraft {
  const noted = new Set(notedPlayers(draft).map((player) => player.playerId));
  const hidden = new Set(draft.players.map((player) => player.playerId).filter((id) => !noted.has(id)));
  const added: MatchPlayer[] = [];
  const comeOver = new Set<string>();
  for (const person of people) {
    if (noted.has(person.id)) continue;
    noted.add(person.id);
    if (hidden.has(person.id)) comeOver.add(person.id);
    else added.push(matchPlayerOf(person, side));
  }
  if (added.length === 0 && comeOver.size === 0) return draft;
  return {
    ...draft,
    players: [
      ...draft.players.map((player) => (comeOver.has(player.playerId) ? { ...player, team: side, bench: false } : player)),
      ...added,
    ],
  };
}

/** To the bench or back among the starters, in the same place: only the starters are measured. */
export function setBench(draft: MatchDraft, playerId: string, bench: boolean): MatchDraft {
  if (!draft.players.some((player) => player.playerId === playerId && player.bench !== bench)) return draft;
  return {
    ...draft,
    players: draft.players.map((player) => (player.playerId === playerId ? { ...player, bench } : player)),
  };
}

export type Counter = 'goals' | 'conceded' | 'errors' | 'positives';

export function setCounter(draft: MatchDraft, playerId: string, counter: Counter, value: number): MatchDraft {
  const next = Math.max(0, Math.min(MAX_GOALS, Math.trunc(value)));
  return {
    ...draft,
    players: draft.players.map((player) => (player.playerId === playerId ? { ...player, [counter]: next } : player)),
  };
}

/** What was typed in a result box: digits only, up to 99; '' stays ''. */
export function cleanGoalsInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 2);
  return digits === '' ? '' : String(Math.min(MAX_GOALS, Number(digits)));
}

/** The result: both null while nothing is typed; a box left empty next to a typed one is 0. */
export function resultOf(draft: Pick<MatchDraft, 'team1Goals' | 'team2Goals'>): Record<MatchSide, number | null> {
  if (draft.team1Goals.trim() === '' && draft.team2Goals.trim() === '') return { 1: null, 2: null };
  const goals = (text: string) => Math.min(MAX_GOALS, Number(text.trim() || '0') || 0);
  return { 1: goals(draft.team1Goals), 2: goals(draft.team2Goals) };
}

export function hasResult(draft: Pick<MatchDraft, 'team1Goals' | 'team2Goals'>): boolean {
  return resultOf(draft)[1] !== null;
}

/**
 * How even the starters of the two sides are, each one as they were that day: only with 5 against
 * 5 (null otherwise). Whoever is on the bench does not count, so moving players up and down shows
 * how even each line-up was. A tournament is not measured: of the rival, only the name is noted.
 * With the list's teams (Sprint 11), who knows whom counts as it does in the app's result.
 */
export function analyzeDraft(players: readonly MatchPlayer[], kind: MatchKind = 'mix', teamsOf?: TeamsLookup): SplitAnalysis | null {
  if (kind === 'tournament') return null;
  const starters = players.filter((player) => !player.bench);
  const person = (player: MatchPlayer) => personOf(player, teamsOf);
  return analyzeSplit(playersOn(starters, 1).map(person), playersOn(starters, 2).map(person));
}

/** The starters of a side, for the note under «How even it is» when it is not 5 against 5. */
export function startersOn(players: readonly MatchPlayer[], side: MatchSide): number {
  return players.filter((player) => player.team === side && !player.bench).length;
}

/** What a match still needs before it can be saved: the first one, in the order of the form. */
export type MissingPart = 'teams' | 'sameTeam' | 'ourTeam' | 'rival' | 'players' | 'ourPlayers' | 'date';

export function missingOf(draft: MatchDraft): MissingPart | null {
  const count = (side: MatchSide) => playersOn(draft.players, side).length;
  if (draft.kind === 'friendly') {
    if (!draft.team1TeamId || !draft.team2TeamId) return 'teams';
    if (draft.team1TeamId === draft.team2TeamId) return 'sameTeam';
  }
  if (draft.kind === 'tournament') {
    if (!draft.team1TeamId) return 'ourTeam';
    if (!draft.rival.trim()) return 'rival';
    if (count(1) === 0) return 'ourPlayers';
  } else if (count(1) === 0 || count(2) === 0) {
    return 'players';
  }
  return parseDay(draft.date) ? null : 'date';
}

function sameIds(players: readonly MatchPlayer[], ids: readonly string[]): boolean {
  const set = new Set(ids);
  return players.length === set.size && players.every((player) => set.has(player.playerId));
}

/** Where the teams came from: the app's split as it was, changed, or built by hand. */
export function originOf(draft: Pick<MatchDraft, 'players' | 'origin' | 'appSplit'>): { origin: MatchOrigin; stage: GenerationStage | '' } {
  const { appSplit } = draft;
  if (appSplit && sameIds(playersOn(draft.players, 1), appSplit.team1Ids) && sameIds(playersOn(draft.players, 2), appSplit.team2Ids)) {
    return { origin: 'app', stage: appSplit.stage };
  }
  return { origin: appSplit || draft.origin !== 'manual' ? 'edited' : 'manual', stage: '' };
}

/**
 * The match to save. The goals a side let in are worked out again every time: with a fixed keeper
 * the keeper gets the other side's goals and the rest of the side 0; when a side rotates, each
 * one keeps their own count. Links are trimmed to the players of the match. The score it notes
 * counts who knows whom with the list's teams (Sprint 11), as the editor shows it.
 */
export function buildMatch(draft: MatchDraft, now: Date = new Date(), teamsOf?: TeamsLookup): Match {
  const { kind } = draft;
  const result = resultOf(draft);
  // A tournament notes only our side; the rival's goals still go to our keeper's count.
  const noted = notedPlayers(draft);
  const keeperIds = {
    1: keeperIdOf(draft.keepers[1], playersOn(noted, 1)),
    2: keeperIdOf(draft.keepers[2], playersOn(noted, 2)),
  } as Record<MatchSide, string>;
  const inMatch = new Set(noted.map((player) => player.playerId));
  const players = noted.map((player): MatchPlayer => {
    const keeperId = keeperIds[player.team];
    const conceded = keeperId ? (player.playerId === keeperId ? (result[otherSide(player.team)] ?? 0) : 0) : player.conceded;
    return {
      ...player,
      conceded,
      snapshot: {
        ...player.snapshot,
        wantsWith: player.snapshot.wantsWith.filter((id) => id !== player.playerId && inMatch.has(id)),
        avoidsWith: player.snapshot.avoidsWith.filter((id) => id !== player.playerId && inMatch.has(id)),
      },
    };
  });
  const analysis = analyzeDraft(players, kind, teamsOf);
  const { origin, stage } = originOf({ ...draft, players });
  return {
    matchId: draft.matchId,
    createdAt: draft.createdAt,
    updatedAt: now.toISOString(),
    date: draft.date,
    groupId: draft.groupId,
    place: draft.place.trim(),
    // Only what the kind notes: a mix has no teams, and only a tournament has a rival.
    kind,
    team1TeamId: kind === 'mix' ? '' : draft.team1TeamId,
    team2TeamId: kind === 'friendly' ? draft.team2TeamId : '',
    rival: kind === 'tournament' ? draft.rival.trim() : '',
    tournament: kind === 'tournament' ? draft.tournament.trim() : '',
    team1Goals: result[1],
    team2Goals: result[2],
    team1KeeperId: keeperIds[1],
    team2KeeperId: keeperIds[2],
    origin,
    stage,
    score: analysis ? analysis.score : null,
    socialSatisfactionPct: analysis ? analysis.socialSatisfactionPct : null,
    players,
  };
}

/**
 * Goals with a name on one side, against the side's result (the hint under each team): the side's
 * scorers, and since 18/12 the own goals of the other side's players, which count for this one.
 * Only those noted: a tournament keeps the rival's side hidden.
 */
export function scorerGap(draft: MatchDraft, side: MatchSide): { named: number; total: number } | null {
  const total = resultOf(draft)[side];
  if (total === null) return null;
  const noted = notedPlayers(draft);
  const goals = playersOn(noted, side).reduce((sum, player) => sum + player.goals, 0);
  const ownGoals = playersOn(noted, otherSide(side)).reduce((sum, player) => sum + player.ownGoals, 0);
  return { named: goals + ownGoals, total };
}

/** A player's own goals (18/12), from 0 to 99, like the counters. */
export function setOwnGoals(draft: MatchDraft, playerId: string, value: number): MatchDraft {
  const next = Math.max(0, Math.min(MAX_GOALS, Math.trunc(value)));
  if (!draft.players.some((player) => player.playerId === playerId && player.ownGoals !== next)) return draft;
  return {
    ...draft,
    players: draft.players.map((player) => (player.playerId === playerId ? { ...player, ownGoals: next } : player)),
  };
}

// ---------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------

/** Newest first: by the day played, then by when it was saved. */
export function sortMatches(matches: readonly Match[]): Match[] {
  return [...matches].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.matchId.localeCompare(b.matchId),
  );
}

export type Outcome =
  | { kind: 'none' }
  | { kind: 'draw'; goals: number }
  | { kind: 'won'; side: MatchSide; winner: number; loser: number };

export function outcomeOf(match: Pick<Match, 'team1Goals' | 'team2Goals'>): Outcome {
  const { team1Goals, team2Goals } = match;
  if (team1Goals === null || team2Goals === null) return { kind: 'none' };
  if (team1Goals === team2Goals) return { kind: 'draw', goals: team1Goals };
  return team1Goals > team2Goals
    ? { kind: 'won', side: 1, winner: team1Goals, loser: team2Goals }
    : { kind: 'won', side: 2, winner: team2Goals, loser: team1Goals };
}

// ---------------------------------------------------------------------------
// To and from the backend (see apps-script/README.md, MatchHistory and MatchPlayers)
// ---------------------------------------------------------------------------

/** The body of `saveMatch`: the match with each player's picture of the day spelled out. */
export function serializeMatch(match: Match): Record<string, unknown> {
  const { players, ...fields } = match;
  return {
    ...fields,
    players: players.map(({ snapshot, ...player }) => ({
      ...player,
      role: snapshot.role,
      secondaryRole: snapshot.secondaryRole ?? '',
      rating: snapshot.rating,
      attributes: JSON.stringify(snapshot.attributes),
      gkWillingness: snapshot.gkWillingness,
      wantsWith: snapshot.wantsWith.join('|'),
      avoidsWith: snapshot.avoidsWith.join('|'),
    })),
  };
}

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value).trim();
}

function count(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.min(MAX_GOALS, Math.floor(number)) : 0;
}

function goalsOrNull(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.min(MAX_GOALS, Math.floor(number)) : null;
}

function numberOrNull(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function idList(value: unknown): string[] {
  return [...new Set(text(value).split('|').map((id) => id.trim()).filter(Boolean))];
}

function parseMatchPlayer(raw: unknown): MatchPlayer | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const playerId = text(row.playerId);
  if (!playerId) return null;
  const role = validateRole(row.role);
  const secondaryRole = validateSecondaryRole(row.secondaryRole, role);
  return {
    playerId,
    nickname: text(row.nickname) || playerId,
    team: Number(row.team) === 2 ? 2 : 1,
    goals: count(row.goals),
    conceded: count(row.conceded),
    errors: count(row.errors),
    // Missing with a backend from before 30/11: 0.
    positives: count(row.positives),
    // Missing with a backend from before 18/12: 0.
    ownGoals: count(row.ownGoals),
    // TRUE in the sheet; missing with a backend from before 1/12: a starter.
    bench: row.bench === true || text(row.bench).toUpperCase() === 'TRUE',
    snapshot: {
      role,
      secondaryRole,
      rating: validateRating(row.rating),
      attributes: parseAttributes(row.attributes),
      gkWillingness: secondaryRole === 'GK' ? 'good' : validateGKWillingness(row.gkWillingness),
      wantsWith: idList(row.wantsWith).filter((id) => id !== playerId),
      avoidsWith: idList(row.avoidsWith).filter((id) => id !== playerId),
    },
  };
}

const ORIGINS: readonly MatchOrigin[] = ['app', 'edited', 'manual'];

function parseMatch(raw: unknown): Match | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const matchId = text(row.matchId);
  if (!matchId) return null;
  const seen = new Set<string>();
  const players = (Array.isArray(row.players) ? row.players : [])
    .map(parseMatchPlayer)
    .filter((player): player is MatchPlayer => {
      if (!player || seen.has(player.playerId)) return false;
      seen.add(player.playerId);
      return true;
    });
  const origin = ORIGINS.find((value) => value === text(row.origin)) ?? 'manual';
  const stage = text(row.stage);
  // Half a result typed by hand in the sheet: the empty side is 0, as in the app.
  const typed1 = goalsOrNull(row.team1Goals);
  const typed2 = goalsOrNull(row.team2Goals);
  const noResult = typed1 === null && typed2 === null;
  const team1Goals = noResult ? null : (typed1 ?? 0);
  const team2Goals = noResult ? null : (typed2 ?? 0);
  return {
    matchId,
    createdAt: text(row.createdAt),
    updatedAt: text(row.updatedAt),
    date: text(row.date),
    groupId: text(row.groupId),
    place: text(row.place),
    // Empty, or missing with a backend from before 1/12: a mix.
    kind: KINDS.find((value) => value === text(row.kind)) ?? 'mix',
    team1TeamId: text(row.team1TeamId),
    team2TeamId: text(row.team2TeamId),
    rival: text(row.rival),
    tournament: text(row.tournament),
    team1Goals,
    team2Goals,
    team1KeeperId: text(row.team1KeeperId),
    team2KeeperId: text(row.team2KeeperId),
    origin,
    stage: origin === 'app' && (stage === 'STRICT' || stage === 'FALLBACK') ? stage : '',
    score: numberOrNull(row.score),
    socialSatisfactionPct: numberOrNull(row.socialSatisfactionPct),
    players,
  };
}

/** The answer of `readMatches`. Throws when it is not one; rows that make no sense are skipped. */
export function parseMatches(raw: unknown): Match[] {
  const list = raw && typeof raw === 'object' ? (raw as { matches?: unknown }).matches : undefined;
  if (!Array.isArray(list)) {
    const error = raw && typeof raw === 'object' && 'error' in raw ? String((raw as { error: unknown }).error) : 'no matches';
    throw new Error(`Incorrect matches format: ${error}`);
  }
  const seen = new Set<string>();
  return list.map(parseMatch).filter((match): match is Match => {
    if (!match || seen.has(match.matchId)) return false;
    seen.add(match.matchId);
    return true;
  });
}
