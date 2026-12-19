// The demo's backend (Ángela, 18/12): the same answers as the Apps Script, from invented data kept
// in memory. Anyone can try everything: add, edit, delete, log matches. Nothing leaves the page,
// and a reload starts again from the invented data. The store calls it instead of the network
// when the device has no code (see useAppStore).
import { localDay } from '../utils/matches.ts';
import { DEMO_DATA } from './data.ts';
import { faceDataUri } from './faces.ts';
import type { DemoWhen } from './types.ts';

type Row = Record<string, unknown>;

interface DemoState {
  players: Row[];
  teams: Row[];
  groups: Row[];
  history: Row[];
  matches: Row[];
  /** The highest player id ever used here, deleted ones included. */
  highestId: number;
}

const CAPABILITIES = ['matches', 'positives', 'matchLog', 'matchKinds', 'ownGoals'];
// A little wait, as with a real answer, so the app behaves as it always does.
const READ_MS = 140;
const WRITE_MS = 60;

let state: DemoState | null = null;

/** The day a match was played: that weekday, the last one before today, so many weeks earlier. */
export function demoDay(when: DemoWhen, today: Date = new Date()): string {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1, 12);
  while (day.getDay() !== when.weekday) day.setDate(day.getDate() - 1);
  day.setDate(day.getDate() - 7 * when.weeksAgo);
  return localDay(day);
}

function ids(value: unknown): string[] {
  return String(value ?? '').split('|').map((id) => id.trim()).filter(Boolean);
}

function numericId(value: unknown): number {
  const text = String(value ?? '').trim();
  return /^\d+$/.test(text) ? Number(text) : -1;
}

function start(today: Date = new Date()): DemoState {
  const players = DEMO_DATA.players.map(({ face, ...row }) => ({ ...row, avatar: faceDataUri(face) }) as Row);
  const matches = DEMO_DATA.matches.map(({ when, match }) => {
    const date = demoDay(when, today);
    // About half past eight in the evening in Buenos Aires.
    const at = `${date}T23:30:00.000Z`;
    return { ...match, date, createdAt: at, updatedAt: at } as Row;
  });
  return {
    players,
    teams: DEMO_DATA.teams.map((team) => ({ ...team })),
    groups: DEMO_DATA.groups.map((group) => ({ ...group })),
    history: DEMO_DATA.history.map((entry) => ({ ...entry })),
    matches,
    highestId: Math.max(...players.map((row) => numericId(row.id))),
  };
}

function current(): DemoState {
  state ??= start();
  return state;
}

/** Back to the invented data, as a reload does. For the tests. */
export function resetDemo(today?: Date): void {
  state = start(today);
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Who played each match, as readAll sends it for the order «Matches». */
function matchLog(matches: Row[]): Row[] {
  return matches.map((match) => ({
    matchId: match.matchId,
    date: match.date,
    groupId: match.groupId ?? '',
    playerIds: [...new Set((Array.isArray(match.players) ? match.players : []).map((player) => String((player as Row).playerId)))],
  }));
}

function highestPlayerId(data: DemoState): number {
  const linked = data.players.flatMap((row) => [...ids(row.wantsWith), ...ids(row.avoidsWith)].map(numericId));
  return Math.max(data.highestId, ...data.players.map((row) => numericId(row.id)), ...linked);
}

export async function demoGet(action: string): Promise<unknown> {
  await wait(READ_MS);
  const data = current();
  switch (action) {
    case 'readAll':
      return copy({
        players: data.players,
        teams: data.teams,
        groups: data.groups,
        relationshipHistory: data.history,
        capabilities: CAPABILITIES,
        highestPlayerId: highestPlayerId(data),
        matchLog: matchLog(data.matches),
      });
    case 'read':
      return copy(data.players);
    case 'readTeams':
      return copy(data.teams);
    case 'readMatches':
      return copy({ matches: data.matches });
    default:
      return { error: 'Action unknown' };
  }
}

/** Counts the wants and avoids a save marks for the first time, as the sheet does (Sprint 8). */
function countNewLinks(data: DemoState, sourceId: string, before: Row | undefined, after: Row): void {
  for (const [field, count] of [['wantsWith', 'wantsCount'], ['avoidsWith', 'avoidsCount']] as const) {
    if (!(field in after)) continue;
    const had = new Set(before ? ids(before[field]) : []);
    for (const targetId of ids(after[field])) {
      if (had.has(targetId) || targetId === sourceId) continue;
      const entry = data.history.find((row) => String(row.sourceId) === sourceId && String(row.targetId) === targetId);
      if (entry) entry[count] = Number(entry[count] ?? 0) + 1;
      else data.history.push({ sourceId: Number(sourceId), targetId: Number(targetId), wantsCount: 0, avoidsCount: 0, [count]: 1 });
    }
  }
}

export async function demoPost(payload: Row): Promise<string> {
  await wait(WRITE_MS);
  const data = current();
  const { action, ...fields } = copy(payload);
  const id = String(fields.id ?? '');
  const at = data.players.findIndex((row) => String(row.id) === id);

  switch (action) {
    case 'add': {
      countNewLinks(data, id, undefined, fields);
      if (at === -1) data.players.push(fields);
      else data.players[at] = { ...data.players[at], ...fields };
      data.highestId = Math.max(data.highestId, numericId(id));
      return 'Added';
    }
    case 'update': {
      if (at === -1) return 'ID not found';
      countNewLinks(data, id, data.players[at], fields);
      data.players[at] = { ...data.players[at], ...fields };
      return 'Updated';
    }
    case 'delete': {
      if (at === -1) return 'ID not found';
      data.highestId = Math.max(data.highestId, numericId(id));
      data.players.splice(at, 1);
      return 'Deleted';
    }
    case 'addTeam': {
      if (!data.teams.some((team) => team.teamId === fields.teamId)) {
        data.teams.push({ teamId: fields.teamId, name: fields.name, color1: fields.color1 ?? '', color2: fields.color2 ?? '', crest: '' });
      }
      return 'Added';
    }
    case 'addGroup': {
      if (!data.groups.some((group) => group.groupId === fields.groupId)) {
        data.groups.push({ groupId: fields.groupId, name: fields.name, place: '', notes: '' });
      }
      return 'Added';
    }
    case 'saveMatch': {
      const match = fields.match as Row | undefined;
      if (!match || !match.matchId) return 'Error: missing match';
      const index = data.matches.findIndex((row) => row.matchId === match.matchId);
      if (index === -1) data.matches.push(match);
      else data.matches[index] = match;
      for (const player of Array.isArray(match.players) ? match.players : []) {
        data.highestId = Math.max(data.highestId, numericId((player as Row).playerId));
      }
      return 'Saved';
    }
    case 'deleteMatch': {
      const index = data.matches.findIndex((row) => row.matchId === fields.matchId);
      if (index === -1) return 'Match not found';
      data.matches.splice(index, 1);
      return 'Deleted';
    }
    default:
      return 'Error: Action unknown';
  }
}
