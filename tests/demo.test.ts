// The demo (Ángela, 18/12): a device without the code opens it, with invented data, and nothing
// goes to the sheet. The real store, loaded through Vite like the app does, on a device with
// nothing saved; its fetch only answers the penal's check of a code.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import type useAppStore from '../src/store/useAppStore.ts';
import type { Person } from '../src/types/index.ts';
import { DEMO_DATA } from '../src/demo/data.ts';
import { HAIR_COLORS, pixelFace, SKINS } from '../src/demo/faces.ts';
import { addPlayer, buildMatch, newDraft } from '../src/utils/matches.ts';

const TEST_ORIGIN = 'https://script.test';
const CODE = 'pelota-de-trapo';
const KEY_STORAGE = 'armaduki-access-key';
const COPY_STORAGE = 'armaduki-last-read-v1';

const storage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (name: string) => storage.get(name) ?? null,
    setItem: (name: string, value: string) => void storage.set(name, String(value)),
    removeItem: (name: string) => void storage.delete(name),
  },
});
const session = new Map<string, string>();
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (name: string) => session.get(name) ?? null,
    setItem: (name: string, value: string) => void session.set(name, String(value)),
    removeItem: (name: string) => void session.delete(name),
  },
});
(globalThis as Record<string, unknown>).window = globalThis;
// A browser in English (since 18/12 a device that never chose starts in its browser's language;
// Node reports the machine's), so the store's messages below read in English.
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'en-US', languages: ['en-US'] } });

/** Every request the app made, as `action` (or `POST`). The demo makes none but the penal's. */
const requests: string[] = [];
globalThis.fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.origin !== TEST_ORIGIN) throw new Error(`test fetch refuses ${url.origin}`);
  if (init.method && init.method !== 'GET') {
    requests.push('POST');
    return new Response('Error: unauthorized');
  }
  const action = url.searchParams.get('action') ?? '';
  requests.push(action);
  if (url.searchParams.get('key') !== CODE) return new Response(JSON.stringify({ error: 'unauthorized' }));
  return new Response(JSON.stringify(action === 'readTeams' ? [] : { players: [] }));
}) as typeof fetch;

let server: ViteDevServer;
let store: typeof useAppStore;
const S = () => store.getState();
const settle = async () => {
  while (S().pendingSyncCount > 0) await new Promise((resolve) => setTimeout(resolve, 10));
};

before(async () => {
  const envDir = fs.mkdtempSync(path.join(os.tmpdir(), 'armaduki-demo-env-'));
  process.env.VITE_APPS_SCRIPT_URL = `${TEST_ORIGIN}/exec`;
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    envDir,
    mode: 'test',
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  // A copy of her data left on this device without the code: the demo must never show it.
  storage.set(COPY_STORAGE, JSON.stringify({ players: [{ id: 1, nickname: 'Hers', role: 'MID', rating: 5 }], teams: [] }));
  store = (await server.ssrLoadModule('/src/store/useAppStore.ts')).default as typeof useAppStore;
});

after(async () => {
  await server?.close();
});

// ---------------------------------------------------------------------------
// The invented data
// ---------------------------------------------------------------------------
const players = DEMO_DATA.players;
const ids = new Set(players.map((player) => String(player.id)));
const split = (value: string) => value.split('|').filter(Boolean);

test('seventy active invented players, and two who no longer play, every nickname and face once', () => {
  assert.equal(players.length, 72);
  assert.equal(players.filter((player) => player.active).length, 70);
  assert.equal(new Set(players.map((player) => player.nickname.toLowerCase())).size, 72);
  assert.equal(new Set(players.map((player) => JSON.stringify(player.face))).size, 72, 'no two faces alike');
  assert.ok(players.every((player) => player.id > 1000), 'above any id of hers, so no invented player is the owner');
});

test('the shape of her roster: positions, ratings, second positions and who keeps goal', () => {
  const active = players.filter((player) => player.active);
  const count = (pick: (player: (typeof players)[number]) => string) =>
    active.reduce<Record<string, number>>((acc, player) => ({ ...acc, [pick(player)]: (acc[pick(player)] ?? 0) + 1 }), {});
  assert.deepEqual(count((player) => player.role), { ATT: 18, MID: 23, GK: 5, DEF: 13, FLEX: 11 });
  assert.deepEqual(count((player) => String(player.rating)), { 2: 2, 3: 4, 4: 5, 5: 13, 6: 17, 7: 15, 8: 14 });
  assert.equal(active.filter((player) => player.secondaryRole).length, 25);
  assert.deepEqual(count((player) => player.gkWillingness), { good: 20, low: 35, no: 15 });
});

test('every id the data names exists: links, history, teams, groups, match players and keepers', () => {
  const teams = new Set(DEMO_DATA.teams.map((team) => team.teamId));
  const groups = new Set(DEMO_DATA.groups.map((group) => group.groupId));
  for (const player of players) {
    for (const id of [...split(player.wantsWith), ...split(player.avoidsWith)]) assert.ok(ids.has(id), `link ${player.id} → ${id}`);
    for (const team of split(player.teams)) assert.ok(teams.has(team), team);
    for (const group of split(player.groups)) assert.ok(groups.has(group), group);
    assert.ok(!player.primaryTeam || split(player.teams)[0] === player.primaryTeam);
  }
  for (const entry of DEMO_DATA.history) assert.ok(ids.has(String(entry.sourceId)) && ids.has(String(entry.targetId)));
  assert.equal(DEMO_DATA.matches.length, 20);
  for (const { match } of DEMO_DATA.matches) {
    const inMatch = new Set((match.players as { playerId: string }[]).map((player) => player.playerId));
    for (const id of inMatch) assert.ok(ids.has(id), `${String(match.matchId)}: ${id}`);
    for (const keeper of [match.team1KeeperId, match.team2KeeperId]) assert.ok(!keeper || inMatch.has(String(keeper)));
    if (match.groupId) assert.ok(groups.has(String(match.groupId)));
    for (const team of [match.team1TeamId, match.team2TeamId]) assert.ok(!team || teams.has(String(team)));
  }
});

test('the matches: thirteen mixes, five friendlies and two tournaments, with an own goal or two', () => {
  const kinds = DEMO_DATA.matches.reduce<Record<string, number>>((acc, { match }) => ({ ...acc, [String(match.kind)]: (acc[String(match.kind)] ?? 0) + 1 }), {});
  assert.deepEqual(kinds, { mix: 13, friendly: 5, tournament: 2 });
  const ownGoals = DEMO_DATA.matches.flatMap(({ match }) => match.players as { ownGoals: number }[]).reduce((sum, player) => sum + player.ownGoals, 0);
  assert.ok(ownGoals >= 1 && ownGoals <= 3, `own goals: ${ownGoals}`);
});

test('a face is a 16 by 16 SVG, in one of its skins and hair colours', () => {
  const svg = pixelFace(players[0].face);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 16 16"/);
  assert.ok(svg.length < 6000, `small enough: ${svg.length}`);
  assert.ok(players.every((player) => SKINS[player.face.skin] && HAIR_COLORS[player.face.hairColor]));
});

// ---------------------------------------------------------------------------
// The demo in the app
// ---------------------------------------------------------------------------
test('a device without the code is the demo: invented data, no request, and her copy gone', async () => {
  assert.equal(S().demo, true);
  assert.equal(storage.has(COPY_STORAGE), false, 'a copy of hers never shows without the code');
  assert.deepEqual(S().people, [], 'nothing of the copy on screen either');

  await S().fetchPeople();
  assert.equal(S().people.length, 72);
  assert.ok(S().people.every((person) => person.avatar?.startsWith('data:image/svg+xml')));
  assert.equal(S().teamsCatalog.length, 5);
  assert.equal(S().groupsCatalog?.length, 3);
  assert.equal(S().dataWarning, null, 'every row read');
  assert.equal(S().isFresh, true, 'editing does not wait');
  assert.ok((S().linkHistory?.length ?? 0) > 0);
  assert.equal(S().matchesSupported && S().matchPositives && S().matchKinds && S().matchOwnGoals, true);
  assert.equal(S().matchLog?.length, 20);
  assert.equal(S().privacyMode, false);

  await S().fetchMatches();
  assert.equal(S().matches?.length, 20);
  assert.deepEqual(requests, [], 'nothing asked of the sheet');
  assert.equal(storage.has(COPY_STORAGE), false, 'and nothing of the demo kept as her copy');
});

test('the matches are dated in the weeks before today, each on the day of its group', async () => {
  const today = new Date();
  const todayText = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  for (const match of S().matches ?? []) {
    assert.ok(match.date < todayText, `${match.matchId} ${match.date}`);
    const days = (Date.parse(todayText) - Date.parse(match.date)) / 86_400_000;
    assert.ok(days <= 7 * 14 + 7, `${match.matchId} is ${days} days old`);
    const weekday = new Date(`${match.date}T12:00:00`).getDay();
    if (match.groupId === 'martes') assert.equal(weekday, 2);
    if (match.groupId === 'jueves') assert.equal(weekday, 4);
  }
});

test('everything works and nothing leaves the page: add, edit, delete, log a match', async () => {
  const before = S().people.length;
  const person: Person = { ...S().people[0], id: '', nickname: 'Nueva', wantsWith: [], avoidsWith: [], avatar: undefined };
  await S().addPerson(person);
  await settle();
  const added = S().people.find((candidate) => candidate.nickname === 'Nueva');
  assert.ok(added);
  assert.equal(added.id, '1073', 'above every id of the demo');

  await S().updatePerson({ ...added, rating: 9 });
  await S().deletePerson(S().people[1].id);
  const match = buildMatch(addPlayer(newDraft({ matchId: 'm-demo-new', createdAt: new Date().toISOString(), date: '2026-12-10' }), added, 1), new Date());
  await S().saveMatch(match);
  await settle();
  assert.equal(S().syncErrors.length, 0);

  // A read again answers with what was done here.
  await S().fetchPeople();
  assert.equal(S().people.length, before);
  assert.equal(S().people.find((candidate) => candidate.nickname === 'Nueva')?.rating, 9);
  await S().fetchMatches();
  assert.ok(S().matches?.some((saved) => saved.matchId === 'm-demo-new'));
  assert.deepEqual(requests, []);
  assert.equal(storage.has(COPY_STORAGE), false);
});

test('the demo cannot be closed: there is nothing to close', () => {
  assert.equal(S().closeApp(), false);
});

test('the penal from the demo: a wrong code changes nothing; the right one is kept for the reload', async () => {
  const people = S().people.length;
  assert.equal(await S().unlock('not-the-code'), 'wrong');
  assert.equal(storage.has(KEY_STORAGE), false);
  assert.equal(S().people.length, people, 'the demo stays as it was');

  assert.equal(await S().unlock(CODE), 'open');
  assert.equal(storage.get(KEY_STORAGE), CODE);
  assert.deepEqual(requests, ['readTeams', 'readTeams'], 'one light check per code, nothing else');
  assert.equal(S().people.length, people, 'still the demo until the page starts again');
});

test('a reload of the demo starts again from the invented data', async () => {
  const { resetDemo, demoGet } = (await server.ssrLoadModule('/src/demo/backend.ts')) as typeof import('../src/demo/backend.ts');
  resetDemo();
  const all = (await demoGet('readAll')) as { players: { nickname: string }[] };
  assert.equal(all.players.length, 72);
  assert.ok(!all.players.some((player) => player.nickname === 'Nueva'));
});
