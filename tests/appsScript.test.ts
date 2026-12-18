// apps-script/Code.gs in Node, against in-memory sheets (see helpers/appsScriptHarness.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSheet,
  get,
  LEGACY_PLAYER_HEADERS as HEADERS,
  loadAppsScript,
  post,
  storeCell,
  TEAM_HEADERS,
  type MemorySheet,
  type Row,
} from './helpers/appsScriptHarness.ts';

type Rows = Record<string, unknown>[];

const ana: Row = [1, 'Ana P', 'Ana', 'GK', 7, '', 'good', '2', '', '{}'];
const bea: Row = [2, '', 'Bea', 'MID', 5, '', 'no', '', '', ''];
const column = (sheet: MemorySheet, header: string) => sheet.data()[0].indexOf(header);

test('read renames the legacy db sheet, adds the missing columns and returns the rows', () => {
  const db = createSheet('db', [HEADERS, ana, bea]);
  const env = loadAppsScript([db]);
  const rows = get(env, 'read') as Rows;

  assert.equal(db.getName(), 'Players');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].nickname, 'Ana');
  assert.equal(rows[0].wantswith, '2');
  assert.ok('shirtnumber' in rows[0], 'newer columns are appended');
  assert.ok(env.sheet('Teams') && env.sheet('MatchHistory'), 'missing tabs are created');
});

test('a second read skips the schema check thanks to the cache', () => {
  const players = createSheet('Players', [HEADERS, ana]);
  const env = loadAppsScript([players]);
  get(env, 'read');
  const teams = env.sheet('Teams')!;
  const before = players.calls + teams.calls;
  get(env, 'read');
  assert.ok(players.calls + teams.calls - before <= 1, 'a cached read makes one sheet call');
});

test('readAll returns players and teams in one request, the same as read and readTeams', () => {
  const teams = createSheet('Teams', [TEAM_HEADERS, ['armaduki', 'Armaduki', '#e9252a', '', '']]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea]), teams]);

  const all = get(env, 'readAll') as { players: Rows; teams: Rows; teamsError?: string };

  assert.deepEqual(all.players, get(env, 'read'));
  assert.deepEqual(all.teams, get(env, 'readTeams'));
  assert.equal(all.teams[0].color2, '#e9252a');
  assert.equal(all.teamsError, undefined);
});

test('readAll still returns the players when the Teams tab fails', () => {
  const teams = createSheet('Teams', [TEAM_HEADERS]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), teams]);
  get(env, 'read'); // schema ready, so the next read goes straight to the data
  teams.getDataRange = () => {
    throw new Error('Teams is broken');
  };

  const all = get(env, 'readAll') as { players: Rows; teams: Rows; teamsError?: string };

  assert.equal(all.players.length, 1);
  assert.deepEqual(all.teams, []);
  assert.match(all.teamsError ?? '', /Teams is broken/);
});

test('an unknown GET action answers an error object (the app falls back on it)', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS])]);
  assert.deepEqual(get(env, 'nope'), { error: 'Action unknown' });
});

test('migrateSchema returns ok and always runs', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS])]);
  const result = get(env, 'migrateSchema') as { ok: boolean; action: string; sheets: { players: string } };
  assert.equal(result.ok, true);
  assert.equal(result.action, 'migrateSchema');
  assert.equal(result.sheets.players, 'Players');
});

test('add appends a row aligned with the headers and answers Added', () => {
  const players = createSheet('Players', [HEADERS, ana]);
  const env = loadAppsScript([players]);
  const answer = post(env, {
    action: 'add',
    id: '5',
    nickname: 'Caro',
    role: 'ATT',
    rating: 8,
    wantsWith: '1',
    attributes: '{"pace":"high"}',
    shirtNumber: '9',
  });

  assert.equal(answer, 'Added');
  const row = players.data().at(-1)!;
  assert.equal(row[column(players, 'id')], '5');
  assert.equal(row[column(players, 'nickname')], 'Caro');
  assert.equal(row[column(players, 'shirtNumber')], '9');
  assert.equal(row[column(players, 'name')], '');
});

test('add refuses an id that already exists, or no id', () => {
  const players = createSheet('Players', [HEADERS, [5, '', 'Ana', 'GK', 7, '', 'good', '', '', '']]);
  const env = loadAppsScript([players]);
  assert.match(post(env, { action: 'add', id: '5', nickname: 'Dup' }), /^Error: id 5 already exists/);
  assert.match(post(env, { action: 'add', nickname: 'NoId' }), /^Error: missing id/);
  assert.equal(players.data().length, 2);
});

test('update only touches the columns it receives', () => {
  const players = createSheet('Players', [
    HEADERS,
    [3, 'Full Name', 'Ana', 'GK', 7, 'data:img', 'good', '1|2', '4', '{"pace":"high"}'],
  ]);
  const env = loadAppsScript([players]);

  assert.equal(post(env, { action: 'update', id: '3', wantsWith: '' }), 'Updated');
  const row = players.data()[1];
  assert.equal(row[column(players, 'wantsWith')], '');
  assert.equal(row[column(players, 'avoidsWith')], '4');
  assert.equal(row[column(players, 'avatar')], 'data:img');
  assert.equal(row[column(players, 'name')], 'Full Name');
});

test('update finds ids stored as numbers or with spaces, with the id column anywhere', () => {
  const players = createSheet('Players', [
    ['nickname', 'role', 'id', 'rating'],
    ['Ana', 'GK', ' 12 ', 5],
    ['Bea', 'MID', 13, 6],
  ]);
  const env = loadAppsScript([players]);

  assert.equal(post(env, { action: 'update', id: '13', rating: 9 }), 'Updated');
  assert.equal(post(env, { action: 'update', id: '12', rating: 2 }), 'Updated');
  assert.equal(players.data()[2][3], 9);
  assert.equal(players.data()[1][3], 2);
});

test('update of an unknown id says so', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  assert.equal(post(env, { action: 'update', id: '99', rating: 1 }), 'ID not found for update');
});

test('delete removes the row; deleting it again answers ID not found', () => {
  const players = createSheet('Players', [HEADERS, ana, bea]);
  const env = loadAppsScript([players]);

  assert.equal(post(env, { action: 'delete', id: '1' }), 'Deleted');
  assert.equal(players.data().length, 2);
  assert.equal(players.data()[1][2], 'Bea');
  assert.equal(post(env, { action: 'delete', id: '1' }), 'ID not found');
});

test('writes take and release the script lock', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS])]);
  post(env, { action: 'add', id: '1', nickname: 'Ana' });
  const locks = env.lockEvents.filter((event) => event === 'lock').length;
  const unlocks = env.lockEvents.filter((event) => event === 'unlock').length;
  assert.ok(locks >= 1 && locks === unlocks, `lock/unlock mismatch ${locks}/${unlocks}`);
});

test('readTeams fills defaults and skips rows without teamId', () => {
  const teams = createSheet('Teams', [TEAM_HEADERS, ['armaduki', '', '#e9252a', '', ''], ['', 'Ghost', '', '', '']]);
  const env = loadAppsScript([createSheet('Players', [HEADERS]), teams]);
  assert.deepEqual(get(env, 'readTeams'), [
    { teamId: 'armaduki', name: 'armaduki', color1: '#e9252a', color2: '#e9252a', crest: '' },
  ]);
});

test('unknown POST action and a broken body are errors', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS])]);
  assert.equal(post(env, { action: 'nope', id: '1' }), 'Action unknown');
  assert.match(env.doPost({ postData: { contents: '{bad json' } }).content, /^Error: /);
});

test('the spreadsheet id comes from Script Properties and is opened once per request', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  assert.equal(post(env, { action: 'update', id: '1', rating: 8 }), 'Updated');
  assert.deepEqual(env.openedIds, ['test-sheet-id']);
});

test('without the SPREADSHEET_ID property, reads and writes fail loudly', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS])], { spreadsheetId: null });
  assert.match((get(env, 'read') as { error: string }).error, /Missing script property SPREADSHEET_ID/);
  assert.match((get(env, 'readAll') as { error: string }).error, /Missing script property SPREADSHEET_ID/);
  assert.match(post(env, { action: 'update', id: '1', rating: 8 }), /^Error: .*Missing script property SPREADSHEET_ID/);
});

// ---------------------------------------------------------------------------
// Access key (Sprint 4). The real key lives in Script Properties; tests use their own word.
// ---------------------------------------------------------------------------
const KEY = 'pelota-de-trapo';

test('with ACCESS_KEY set, every GET without the right key is refused before the sheet is opened', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])], { accessKey: KEY });

  for (const action of ['readAll', 'read', 'readTeams', 'migrateSchema', 'migratePlayersSheet', 'nope', undefined]) {
    assert.deepEqual(get(env, action), { error: 'unauthorized' }, `${action} without key`);
    assert.deepEqual(get(env, action, 'wrong'), { error: 'unauthorized' }, `${action} with a wrong key`);
  }
  assert.deepEqual(env.openedIds, [], 'the spreadsheet was never opened');
});

test('with ACCESS_KEY set, every POST without the right key is refused and writes nothing', () => {
  const players = createSheet('Players', [HEADERS, ana]);
  const env = loadAppsScript([players], { accessKey: KEY });

  for (const action of ['add', 'update', 'delete', 'addTeam', 'addGroup', 'migrateSchema', 'readTeams', 'nope']) {
    assert.equal(post(env, { action, id: '1', rating: 2 }), 'Error: unauthorized');
    assert.equal(post(env, { action, id: '1', rating: 2, key: 'wrong' }), 'Error: unauthorized');
  }
  assert.deepEqual(env.openedIds, []);
  assert.equal(players.data().length, 2);
  assert.equal(players.data()[1][4], 7);
});

test('the right key reads and saves, and is never written to the sheet', () => {
  const players = createSheet('Players', [HEADERS, ana]);
  const env = loadAppsScript([players], { accessKey: KEY });

  assert.equal((get(env, 'readAll', KEY) as { players: Rows }).players.length, 1);
  assert.equal(post(env, { action: 'update', id: '1', rating: 9, key: KEY }), 'Updated');
  assert.equal(post(env, { action: 'add', id: '2', nickname: 'Bea', key: ` ${KEY} ` }), 'Added', 'spaces around are fine');
  assert.equal(players.data()[1][4], 9);
  assert.ok(!JSON.stringify(players.data()).includes(KEY), 'the key is not stored in any cell');
});

test('spaces typed around the key in the property do not lock anyone out', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])], { accessKey: `  ${KEY} ` });
  assert.equal((get(env, 'read', KEY) as Rows).length, 1);
  assert.deepEqual(get(env, 'read', 'wrong'), { error: 'unauthorized' });

  const blank = loadAppsScript([createSheet('Players', [HEADERS, ana])], { accessKey: '   ' });
  assert.equal((get(blank, 'read') as Rows).length, 1, 'a property with only spaces is no key');
});

test('without ACCESS_KEY everything stays open, with or without a key in the request', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])], { accessKey: '' });
  assert.equal((get(env, 'read') as Rows).length, 1);
  assert.equal((get(env, 'read', 'anything') as Rows).length, 1);
  assert.equal(post(env, { action: 'update', id: '1', rating: 3, key: 'anything' }), 'Updated');
});

test('setting the key later locks requests that were open before', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  assert.equal((get(env, 'read') as Rows).length, 1);
  env.setAccessKey(KEY);
  assert.deepEqual(get(env, 'read'), { error: 'unauthorized' });
  assert.equal((get(env, 'read', KEY) as Rows).length, 1);
});

// ---------------------------------------------------------------------------
// Sprint 6: groups, birth dates, notes, and teams and groups made from the player form.
// ---------------------------------------------------------------------------

const GROUP_HEADERS = ['groupId', 'name', 'place', 'notes'];
type ReadAll = {
  players: Rows;
  teams: Rows;
  groups: Rows;
  relationshipHistory: Rows;
  teamsError?: string;
  groupsError?: string;
  relationshipHistoryError?: string;
  capabilities?: string[];
  highestPlayerId?: number;
};

test('the sheet stand-in turns date-like text into dates, like Sheets, unless it starts with an apostrophe', () => {
  assert.ok(storeCell('1994-03') instanceof Date);
  assert.ok(storeCell('20/11') instanceof Date);
  assert.equal(storeCell("'1994-03"), '1994-03');
  assert.equal(storeCell('1994'), '1994');
});

test('readAll always answers groups: the app reads the key as a backend that saves them', () => {
  const groups = createSheet('Groups', [
    GROUP_HEADERS,
    ['segurola', 'Segurola 20hs Jueves', '', ''],
    ['', 'no id', '', ''],
    ['amigas', '', 'Palermo', ''],
  ]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), groups]);

  const all = get(env, 'readAll') as ReadAll;

  assert.deepEqual(all.groups, [
    { groupId: 'segurola', name: 'Segurola 20hs Jueves', place: '' },
    { groupId: 'amigas', name: 'amigas', place: 'Palermo' },
  ]);
  assert.equal(all.groupsError, undefined);
  const fresh = get(loadAppsScript([createSheet('Players', [HEADERS, ana])]), 'readAll') as ReadAll;
  assert.deepEqual(fresh.groups, [], 'no Groups tab yet: an empty list');
});

test('readAll still returns the players when the Groups tab fails', () => {
  const groups = createSheet('Groups', [GROUP_HEADERS]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), groups]);
  get(env, 'read');
  groups.getDataRange = () => {
    throw new Error('Groups is broken');
  };

  const all = get(env, 'readAll') as ReadAll;

  assert.equal(all.players.length, 1);
  assert.deepEqual(all.groups, []);
  assert.match(all.groupsError ?? '', /Groups is broken/);
});

test('the first read after the release adds birthDate even with the old schema still cached', () => {
  const players = createSheet('Players', [HEADERS, ana]);
  const env = loadAppsScript([players], { cacheEntries: { 'armaduki-schema-v1': 'ok' } });

  const rows = get(env, 'read') as Rows;

  assert.ok(players.data()[0].includes('birthDate'));
  assert.equal(rows[0].birthdate, '');
});

test('a partial birth date comes back exactly as it was sent', () => {
  const players = createSheet('Players', [HEADERS, ana, bea]);
  const env = loadAppsScript([players]);

  assert.equal(post(env, { action: 'update', id: '1', birthDate: '1994-03' }), 'Updated');
  assert.equal(post(env, { action: 'update', id: '2', birthDate: '1994-03-12' }), 'Updated');
  assert.equal(post(env, { action: 'add', id: '3', nickname: 'Caro', birthDate: '1994' }), 'Added');

  const byId = new Map((get(env, 'read') as Rows).map((row) => [String(row.id), row.birthdate]));
  assert.equal(byId.get('1'), '1994-03', 'year and month stay text, not 1 March');
  assert.equal(byId.get('2'), '1994-03-12');
  assert.equal(byId.get('3'), '1994');
  assert.equal(players.data()[1][column(players, 'birthDate')], '1994-03', 'no apostrophe in the cell');

  assert.equal(post(env, { action: 'update', id: '1', birthDate: '' }), 'Updated');
  assert.equal((get(env, 'read') as Rows)[0].birthdate, '', 'clearing it leaves the cell empty');
});

test('a birth date typed by hand as a date reads as that day in the spreadsheet time zone', () => {
  // Midnight of 12 March 1994 in Madrid is still 11 March in UTC.
  const typed = new Date('1994-03-11T23:00:00Z');
  const withDate = [...HEADERS, 'birthDate'];
  const env = loadAppsScript([createSheet('Players', [withDate, [...ana, typed]])], { timeZone: 'Europe/Madrid' });

  assert.equal((get(env, 'read') as Rows)[0].birthdate, '1994-03-12');
});

test('notes stay as typed, even when they look like a date or a formula', () => {
  const players = createSheet('Players', [HEADERS, ana]);
  const env = loadAppsScript([players]);

  assert.equal(post(env, { action: 'update', id: '1', notes: '20/11' }), 'Updated');
  assert.equal((get(env, 'read') as Rows)[0].notes, '20/11');
  assert.equal(post(env, { action: 'update', id: '1', notes: '=1+1 y se lesionó' }), 'Updated');
  assert.equal(players.data()[1][column(players, 'notes')], '=1+1 y se lesionó');
});

test('addTeam appends the team with its colours; a retry adds nothing, another name with the same id is refused', () => {
  const teams = createSheet('Teams', [TEAM_HEADERS, ['armaduki', 'Armaduki', '#dc2626', '#000000', '']]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), teams]);
  const body = { action: 'addTeam', teamId: 'las-pibas', name: 'Las Pibas', color1: '#7c3aed', color2: '#facc15' };

  assert.equal(post(env, body), 'Added');
  assert.equal(post(env, body), 'Added', 'the same team again is a retry');
  assert.equal(teams.data().length, 3);
  assert.deepEqual(teams.records()[1], { teamId: 'las-pibas', name: 'Las Pibas', color1: '#7c3aed', color2: '#facc15', crest: '' });
  assert.match(post(env, { ...body, name: 'Otras' }), /^Error: teamId las-pibas already exists/);
  assert.equal(teams.data().length, 3);
  assert.deepEqual((get(env, 'readTeams') as Rows).map((team) => team.teamId), ['armaduki', 'las-pibas']);
});

test('addGroup appends the group as text, so a name like 20/11 stays a name', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);

  assert.equal(post(env, { action: 'addGroup', groupId: 'jueves-20hs', name: 'Jueves 20hs' }), 'Added');
  assert.equal(post(env, { action: 'addGroup', groupId: '20-11', name: '20/11' }), 'Added');
  assert.equal(post(env, { action: 'addGroup', groupId: '20-11', name: '20/11' }), 'Added', 'a retry');

  const groups = env.sheet('Groups')!;
  assert.equal(groups.data().length, 3, 'the tab is created on the way, with one row per group');
  assert.deepEqual((get(env, 'readAll') as ReadAll).groups, [
    { groupId: 'jueves-20hs', name: 'Jueves 20hs', place: '' },
    { groupId: '20-11', name: '20/11', place: '' },
  ]);
});

test('addTeam and addGroup need an id and a name', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  assert.match(post(env, { action: 'addTeam', teamId: 'x', name: ' ' }), /^Error: missing teamId or name/);
  assert.match(post(env, { action: 'addGroup', name: 'Sin id' }), /^Error: missing groupId or name/);
});

test('an update writes only the cells it receives, so the others keep their text', () => {
  const players = createSheet('Players', [HEADERS, ana]);
  const env = loadAppsScript([players]);
  assert.equal(post(env, { action: 'update', id: '1', birthDate: '1994-03', shirtNumber: '007' }), 'Updated');

  assert.equal(post(env, { action: 'update', id: '1', rating: 4 }), 'Updated');

  const row = (get(env, 'read') as Rows)[0];
  assert.equal(row.birthdate, '1994-03', 'still year and month, not 1 March');
  assert.equal(row.shirtnumber, '007', 'the leading zeros stay');
  assert.equal(row.rating, 4);
});

// ---------------------------------------------------------------------------
// The wants and avoids history (Sprint 8).
// ---------------------------------------------------------------------------

const HISTORY_HEADERS = ['sourceId', 'targetId', 'wantsCount', 'avoidsCount', 'updatedAt'];
const cami: Row = [3, '', 'Cami', 'DEF', 6, '', 'no', '', '', ''];
const historyOf = (env: ReturnType<typeof loadAppsScript>) => (get(env, 'readAll') as ReadAll).relationshipHistory;

test('a new want or avoid adds 1 to its pair; clearing takes nothing away, and marking it again adds 1 again', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea, cami])]);

  assert.equal(post(env, { action: 'update', id: '1', wantsWith: '2|3' }), 'Updated');
  assert.deepEqual(historyOf(env), [{ sourceId: '1', targetId: '3', wantsCount: 1, avoidsCount: 0 }], 'Bea was already a want');

  assert.equal(post(env, { action: 'update', id: '1', wantsWith: '' }), 'Updated');
  assert.deepEqual(historyOf(env), [{ sourceId: '1', targetId: '3', wantsCount: 1, avoidsCount: 0 }], 'clearing keeps the count');

  post(env, { action: 'update', id: '1', wantsWith: '3' });
  post(env, { action: 'update', id: '1', wantsWith: '3', avoidsWith: '2' });
  assert.deepEqual(historyOf(env), [
    { sourceId: '1', targetId: '3', wantsCount: 2, avoidsCount: 0 },
    { sourceId: '1', targetId: '2', wantsCount: 0, avoidsCount: 1 },
  ]);
});

test('a new player counts each of their wants and avoids once, never themselves', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea])]);

  assert.equal(post(env, { action: 'add', id: '9', nickname: 'Nueva', wantsWith: '1|1|9', avoidsWith: '2' }), 'Added');

  assert.deepEqual(historyOf(env), [
    { sourceId: '9', targetId: '1', wantsCount: 1, avoidsCount: 0 },
    { sourceId: '9', targetId: '2', wantsCount: 0, avoidsCount: 1 },
  ]);
});

test('a save without new links leaves the history alone', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea])]);

  post(env, { action: 'update', id: '1', rating: 4 });
  post(env, { action: 'update', id: '1', wantsWith: '2' });
  post(env, { action: 'delete', id: '2' });

  assert.deepEqual(historyOf(env), []);
});

test('the history keeps its ids and its time as text, so Sheets never turns them into dates', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea, cami])]);
  post(env, { action: 'update', id: '2', wantsWith: '3' });
  post(env, { action: 'update', id: '2', wantsWith: '' });
  post(env, { action: 'update', id: '2', wantsWith: '3' });

  const [record] = env.sheet('RelationshipHistory')!.records();
  assert.equal(record.sourceId, '2');
  assert.equal(record.targetId, '3');
  assert.equal(record.wantsCount, 2);
  assert.equal(typeof record.updatedAt, 'string', 'a timestamp left as plain text would become a date');
  assert.match(String(record.updatedAt), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
});

test('rows typed by hand count, and rows without both ids or with nothing counted are left out', () => {
  const history = createSheet('RelationshipHistory', [
    HISTORY_HEADERS,
    [1, 2, 3, '', ''],
    ['', '2', 1, 0, ''],
    ['3', '3', 1, 0, ''],
    ['4', '5', 0, 0, ''],
    ['5', '6', '2', 'x', ''],
  ]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea]), history]);

  assert.deepEqual(historyOf(env), [
    { sourceId: '1', targetId: '2', wantsCount: 3, avoidsCount: 0 },
    { sourceId: '5', targetId: '6', wantsCount: 2, avoidsCount: 0 },
  ]);

  // Counting goes on from the typed row.
  post(env, { action: 'update', id: '1', wantsWith: '' });
  post(env, { action: 'update', id: '1', wantsWith: '2' });
  assert.equal(historyOf(env)[0].wantsCount, 4);
});

test('a broken history never undoes a save, and readAll still returns the players', () => {
  const history = createSheet('RelationshipHistory', [HISTORY_HEADERS]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea, cami]), history]);
  get(env, 'read'); // schema ready
  history.getDataRange = () => {
    throw new Error('RelationshipHistory is broken');
  };

  assert.equal(post(env, { action: 'update', id: '1', wantsWith: '2|3' }), 'Updated');
  assert.equal((get(env, 'read') as Rows)[0].wantswith, '2|3', 'the player row is saved');

  const all = get(env, 'readAll') as ReadAll;
  assert.equal(all.players.length, 3);
  assert.deepEqual(all.relationshipHistory, []);
  assert.match(all.relationshipHistoryError ?? '', /RelationshipHistory is broken/);
});

test('readAll always answers the history: the app reads the key as a backend that counts links', () => {
  const fresh = get(loadAppsScript([createSheet('Players', [HEADERS, ana])]), 'readAll') as ReadAll;
  assert.deepEqual(fresh.relationshipHistory, [], 'no tab yet: an empty list');
});

// ---------------------------------------------------------------------------
// Sprint 9: matches as they were played (MatchHistory) and their players (MatchPlayers).
// ---------------------------------------------------------------------------

const V1_MATCH_HEADERS = ['matchId', 'createdAt', 'selectedIds', 'team1Ids', 'team2Ids', 'score', 'stage', 'socialSatisfactionPct', 'isTest'];
const SPRINT_9_MATCH_HEADERS = ['date', 'groupId', 'place', 'team1Goals', 'team2Goals', 'team1KeeperId', 'team2KeeperId', 'origin', 'updatedAt'];
// 1/12: the kind of match, the team of each side, and a tournament's rival and name.
const KIND_MATCH_HEADERS = ['kind', 'team1TeamId', 'team2TeamId', 'rival', 'tournament'];
const SPRINT_9_PLAYER_HEADERS = ['matchId', 'playerId', 'nickname', 'team', 'goals', 'conceded', 'errors', 'role', 'secondaryRole', 'rating', 'attributes', 'gkWillingness', 'wantsWith', 'avoidsWith'];
// Positive points (30/11), added at the end. `errors` holds the negative ones.
// Own goals (18/12), last.
const MATCH_PLAYER_HEADERS = [...SPRINT_9_PLAYER_HEADERS, 'positives', 'bench', 'ownGoals'];
type MatchAnswer = { matches: (Record<string, unknown> & { players: Rows })[] };

const matchPlayer = (playerId: string, nickname: string, team: 1 | 2, extra: Record<string, unknown> = {}) => ({
  playerId,
  nickname,
  team,
  goals: 0,
  conceded: 0,
  errors: 0,
  positives: 0,
  role: 'MID',
  secondaryRole: '',
  rating: 5,
  attributes: { pace: 'high' },
  gkWillingness: 'no',
  wantsWith: '',
  avoidsWith: '',
  ...extra,
});
// Every text that Sheets would turn into a date if it went without the apostrophe.
const sample = {
  matchId: 'm20261013-ab12',
  createdAt: '2026-10-13T23:10:00.000Z',
  updatedAt: '2026-10-13T23:10:00.000Z',
  date: '2026-10-13',
  groupId: '2026-11',
  place: '5/11',
  team1Goals: 5,
  team2Goals: 3,
  team1KeeperId: '1',
  team2KeeperId: '',
  origin: 'manual',
  stage: '',
  score: 52.5,
  socialSatisfactionPct: 80,
  players: [
    matchPlayer('1', 'Ana', 1, { role: 'GK', conceded: 3, gkWillingness: 'good' }),
    matchPlayer('2', 'Bea', 1, { goals: 2, positives: 1, wantsWith: '3|9' }),
    matchPlayer('3', 'Cami', 2, { goals: 1, conceded: 2, errors: 1, positives: 2 }),
    matchPlayer('4', 'Dani', 2, { conceded: 1 }),
  ],
};
const matchesOf = (env: ReturnType<typeof loadAppsScript>) => (get(env, 'readMatches') as MatchAnswer).matches;
const saveMatch = (env: ReturnType<typeof loadAppsScript>, match: unknown) => post(env, { action: 'saveMatch', match });

test('the first read after the release adds the match columns after the v1 ones and the MatchPlayers tab', () => {
  const history = createSheet('MatchHistory', [V1_MATCH_HEADERS]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), history], {
    cacheEntries: { 'armaduki-schema-v2': 'ok' },
  });

  get(env, 'readAll');

  assert.deepEqual(history.data()[0], [...V1_MATCH_HEADERS, ...SPRINT_9_MATCH_HEADERS, ...KIND_MATCH_HEADERS]);
  assert.deepEqual(env.sheet('MatchPlayers')?.data()[0], MATCH_PLAYER_HEADERS);
});

test('saveMatch writes one row for the match and one per player, with every text kept as text', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea])]);

  assert.equal(saveMatch(env, sample), 'Saved');

  const [row, ...others] = env.sheet('MatchHistory')!.records();
  assert.equal(others.length, 0);
  assert.deepEqual(
    [row.matchId, row.createdAt, row.updatedAt, row.date, row.groupId, row.place],
    ['m20261013-ab12', '2026-10-13T23:10:00.000Z', '2026-10-13T23:10:00.000Z', '2026-10-13', '2026-11', '5/11'],
  );
  assert.deepEqual([row.selectedIds, row.team1Ids, row.team2Ids], ['1|2|3|4', '1|2', '3|4'], 'the sides come from the players');
  assert.deepEqual([row.team1Goals, row.team2Goals, row.team1KeeperId, row.team2KeeperId], [5, 3, '1', '']);
  assert.deepEqual([row.score, row.stage, row.socialSatisfactionPct, row.isTest, row.origin], [52.5, '', 80, false, 'manual']);

  const players = env.sheet('MatchPlayers')!.records();
  assert.deepEqual(
    players.map((player) => [player.matchId, player.playerId, player.nickname, player.team, player.goals, player.conceded, player.errors, player.positives]),
    [
      ['m20261013-ab12', '1', 'Ana', 1, 0, 3, 0, 0],
      ['m20261013-ab12', '2', 'Bea', 1, 2, 0, 0, 1],
      ['m20261013-ab12', '3', 'Cami', 2, 1, 2, 1, 2],
      ['m20261013-ab12', '4', 'Dani', 2, 0, 1, 0, 0],
    ],
  );
  assert.deepEqual([players[0].role, players[0].gkWillingness, players[0].rating], ['GK', 'good', 5]);
  assert.equal(players[1].wantsWith, '3|9');
  assert.equal(players[0].attributes, '{"pace":"high"}');
  const cells = [...env.sheet('MatchHistory')!.data().flat(), ...env.sheet('MatchPlayers')!.data().flat()];
  assert.ok(cells.every((cell) => !(cell instanceof Date)), 'no cell turned into a date');
});

test('readMatches nests the players; no result reads as null and a 0 stays 0', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  saveMatch(env, sample);
  saveMatch(env, { ...sample, matchId: 'goalless', team1Goals: 0, team2Goals: 0 });
  saveMatch(env, { ...sample, matchId: 'not-played-yet', team1Goals: null, team2Goals: '', score: null });

  const matches = Object.fromEntries(matchesOf(env).map((match) => [String(match.matchId), match]));

  assert.deepEqual([matches.goalless.team1Goals, matches.goalless.team2Goals], [0, 0]);
  assert.deepEqual([matches['not-played-yet'].team1Goals, matches['not-played-yet'].team2Goals], [null, null]);
  assert.equal(matches['not-played-yet'].score, null);
  const first = matches['m20261013-ab12'];
  assert.deepEqual(
    [first.date, first.groupId, first.place, first.team1KeeperId, first.team2KeeperId, first.origin, first.score, first.socialSatisfactionPct],
    ['2026-10-13', '2026-11', '5/11', '1', '', 'manual', 52.5, 80],
  );
  assert.deepEqual(first.players[2], {
    playerId: '3',
    nickname: 'Cami',
    team: 2,
    goals: 1,
    conceded: 2,
    errors: 1,
    positives: 2,
    ownGoals: 0,
    bench: false,
    role: 'MID',
    secondaryRole: '',
    rating: 5,
    attributes: '{"pace":"high"}',
    gkWillingness: 'no',
    wantsWith: '',
    avoidsWith: '',
  });
});

test('saving a match again replaces it: one row, its players replaced, the other matches untouched', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  const other = { ...sample, matchId: 'other', date: '2026-10-06' };
  saveMatch(env, sample);
  saveMatch(env, other);
  assert.equal(saveMatch(env, sample), 'Saved', 'a retry');
  assert.equal(env.sheet('MatchHistory')!.records().length, 2);
  assert.equal(env.sheet('MatchPlayers')!.records().length, 8, 'a retry duplicates nothing');

  // One of them was not there after all, and ROJO scored one more.
  saveMatch(env, { ...sample, team1Goals: 6, updatedAt: '2026-10-14T10:00:00.000Z', players: sample.players.slice(0, 3) });

  const matches = Object.fromEntries(matchesOf(env).map((match) => [String(match.matchId), match]));
  assert.equal(env.sheet('MatchHistory')!.records().length, 2);
  assert.equal(matches[sample.matchId].team1Goals, 6);
  assert.equal(matches[sample.matchId].updatedAt, '2026-10-14T10:00:00.000Z');
  assert.deepEqual(matches[sample.matchId].players.map((player) => player.nickname), ['Ana', 'Bea', 'Cami']);
  assert.deepEqual(matches.other.players.map((player) => player.nickname), ['Ana', 'Bea', 'Cami', 'Dani']);
  assert.equal(env.sheet('MatchHistory')!.records().find((row) => row.matchId === sample.matchId)?.team2Ids, '3');
});

test('an edit keeps a column added by hand to MatchHistory exactly as it was', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  saveMatch(env, sample);
  const history = env.sheet('MatchHistory')!;
  history.getRange(1, history.getLastColumn() + 1, 2, 1).setValues([['notes'], ["'1/2"]]);

  saveMatch(env, { ...sample, team1Goals: 6 });

  const [row] = history.records();
  assert.equal(row.notes, '1/2');
  assert.equal(row.team1Goals, 6);
});

test('deleteMatch takes out the match and its players; deleting it again answers Match not found', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  saveMatch(env, sample);
  saveMatch(env, { ...sample, matchId: 'other' });

  assert.equal(post(env, { action: 'deleteMatch', matchId: sample.matchId }), 'Deleted');

  assert.deepEqual(matchesOf(env).map((match) => match.matchId), ['other']);
  assert.ok(env.sheet('MatchPlayers')!.records().every((row) => row.matchId === 'other'));
  assert.equal(post(env, { action: 'deleteMatch', matchId: sample.matchId }), 'Match not found');
});

test('saveMatch and deleteMatch need a match and its id, and run under the script lock', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  assert.equal(post(env, { action: 'saveMatch' }), 'Error: missing match');
  assert.equal(saveMatch(env, { ...sample, matchId: ' ' }), 'Error: missing matchId');
  assert.equal(post(env, { action: 'deleteMatch' }), 'Error: missing matchId');
  assert.deepEqual(env.lockEvents, ['lock', 'unlock', 'lock', 'unlock', 'lock', 'unlock']);
});

test('readMatches skips rows without ids and the players of a match that is not there', () => {
  const history = createSheet('MatchHistory', [
    [...V1_MATCH_HEADERS, ...SPRINT_9_MATCH_HEADERS],
    ['typed', '', '', '', '', '', '', '', '', new Date(Date.UTC(2026, 9, 13, 3)), '', 'Club', 3, '', '', '', 'manual', ''],
    ['', '', '', '', '', '', '', '', '', "'2026-11-20", '', '', '', '', '', '', '', ''],
  ]);
  const players = createSheet('MatchPlayers', [
    MATCH_PLAYER_HEADERS,
    ['typed', '7', 'Gabi', '2', 1, '', '', 'ATT', '', 7, '', '', '', ''],
    ['typed', '', 'Nobody', 1, 0, 0, 0, '', '', '', '', '', '', ''],
    ['ghost', '8', 'Hana', 1, 0, 0, 0, '', '', '', '', '', '', ''],
  ]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), history, players]);

  const matches = matchesOf(env);

  assert.equal(matches.length, 1);
  assert.equal(matches[0].date, '2026-10-13', 'a date typed by hand reads as that day in the sheet time zone');
  assert.deepEqual([matches[0].team1Goals, matches[0].team2Goals], [3, null]);
  assert.deepEqual(matches[0].players, [
    {
      playerId: '7',
      nickname: 'Gabi',
      team: 2,
      goals: 1,
      conceded: 0,
      errors: 0,
      positives: 0,
      ownGoals: 0,
      bench: false,
      role: 'ATT',
      secondaryRole: '',
      rating: 7,
      attributes: '',
      gkWillingness: '',
      wantsWith: '',
      avoidsWith: '',
    },
  ]);
});

test('readAll says this backend saves matches, and gives the highest player id ever used', () => {
  const history = createSheet('RelationshipHistory', [HISTORY_HEADERS, ['20', '2', 1, 0, '']]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea])]);
  let all = get(env, 'readAll') as ReadAll;
  assert.deepEqual(all.capabilities, ['matches', 'positives', 'matchLog', 'matchKinds', 'ownGoals']);
  assert.equal(all.highestPlayerId, 2, 'Ana (1) and Bea (2), and Ana wants 2');

  assert.equal(post(env, { action: 'add', id: '9', nickname: 'Isa' }), 'Added');
  assert.equal(post(env, { action: 'delete', id: '9' }), 'Deleted');
  assert.equal(post(env, { action: 'delete', id: '1' }), 'Deleted');
  all = get(env, 'readAll') as ReadAll;
  assert.equal(all.highestPlayerId, 9, 'a deleted id is never handed out again');
  assert.equal(env.property('HIGHEST_PLAYER_ID'), '9', 'a lower id deleted later does not lower it');

  const withHistory = loadAppsScript([createSheet('Players', [HEADERS, ana]), history], {
    scriptProperties: { HIGHEST_PLAYER_ID: '12' },
  });
  assert.equal((get(withHistory, 'readAll') as ReadAll).highestPlayerId, 20, 'ids in the link history count too');
  const fresh = loadAppsScript([createSheet('Players', [HEADERS])]);
  assert.equal((get(fresh, 'readAll') as ReadAll).highestPlayerId, -1, 'no ids at all');
});

test('the first read after the 30/11 release adds positives at the end of MatchPlayers; older rows read 0', () => {
  const history = createSheet('MatchHistory', [
    [...V1_MATCH_HEADERS, ...SPRINT_9_MATCH_HEADERS],
    ['old', '', '1', '1', '', '', '', '', false, "'2026-10-06", '', '', 2, 1, '', '', 'manual', ''],
  ]);
  const players = createSheet('MatchPlayers', [SPRINT_9_PLAYER_HEADERS, ['old', '1', 'Ana', 1, 2, 0, 1, 'MID', '', 6, '', 'no', '', '']]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), history, players], {
    cacheEntries: { 'armaduki-schema-v3': 'ok' },
  });

  const [match] = matchesOf(env);

  assert.deepEqual(players.data()[0], MATCH_PLAYER_HEADERS, 'the new column goes after the others');
  const [old] = match.players;
  assert.deepEqual([old.goals, old.errors, old.positives], [2, 1, 0], 'the errors noted before stay, now as negative points');
});

test('positives are saved and read back; a save that leaves them out keeps the ones each row had', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  saveMatch(env, sample);
  // An app loaded before 30/11 (an installed one can stay open for days) sends no positives.
  const withoutPositives = (players: Record<string, unknown>[]) =>
    players.map((player) => {
      const copy = { ...player };
      delete copy.positives;
      return copy;
    });
  saveMatch(env, { ...sample, players: withoutPositives([...sample.players.map((player) => (player.playerId === '2' ? { ...player, goals: 3 } : player)), matchPlayer('5', 'Eli', 2)]) });

  let players = Object.fromEntries(matchesOf(env)[0].players.map((player) => [String(player.playerId), player]));
  assert.deepEqual([players['2'].goals, players['2'].positives], [3, 1], 'the goal changed, the positive stayed');
  assert.equal(players['3'].positives, 2);
  assert.equal(players['5'].positives, 0, 'someone new in such a save starts at 0');

  saveMatch(env, { ...sample, players: sample.players.map((player) => (player.playerId === '3' ? { ...player, positives: 0 } : player)) });
  players = Object.fromEntries(matchesOf(env)[0].players.map((player) => [String(player.playerId), player]));
  assert.equal(players['3'].positives, 0, 'a 0 sent on purpose is a 0');
  assert.equal(env.sheet('MatchPlayers')!.records().length, 4, 'and the rows are replaced, never added up');
});

test('a player who played a match keeps their id taken, even if their row is deleted by hand', () => {
  const players = createSheet('Players', [HEADERS, ana, bea]);
  const env = loadAppsScript([players]);
  saveMatch(env, { ...sample, players: [matchPlayer('1', 'Ana', 1), matchPlayer('30', 'Gone', 2)] });
  assert.equal(env.property('HIGHEST_PLAYER_ID'), '30');
  assert.equal((get(env, 'readAll') as ReadAll).highestPlayerId, 30, 'nobody has 30 in Players');
  saveMatch(env, { ...sample, matchId: 'later', players: [matchPlayer('2', 'Bea', 1)] });
  assert.equal(env.property('HIGHEST_PLAYER_ID'), '30', 'a lower id never lowers it');
});

// 1/12: readAll says who played each match, on which day and with which group, so the list can
// open with whoever plays most first. Only that: the whole matches wait for «Matches».
type MatchLogEntry = { matchId: string; date: string; groupId: string; playerIds: string[] };

test('readAll brings the log of who played each match, and nothing else of them', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana, bea])]);
  assert.deepEqual((get(env, 'readAll') as ReadAll & { matchLog?: MatchLogEntry[] }).matchLog, [], 'no matches yet: an empty log');

  saveMatch(env, sample);
  saveMatch(env, { ...sample, matchId: 'later', date: '2026-10-20', groupId: '', players: [matchPlayer('2', 'Bea', 1), matchPlayer('7', 'Gabi', 2)] });
  const all = get(env, 'readAll') as ReadAll & { matchLog?: MatchLogEntry[]; matches?: unknown };

  assert.deepEqual(all.matchLog, [
    { matchId: 'm20261013-ab12', date: '2026-10-13', groupId: '2026-11', playerIds: ['1', '2', '3', '4'] },
    { matchId: 'later', date: '2026-10-20', groupId: '', playerIds: ['2', '7'] },
  ]);
  assert.equal(all.matches, undefined, 'the matches themselves are still read on their own');
});

test('the log reads a day typed by hand as that day, gives an older match its saved day, and skips empty rows', () => {
  const history = createSheet('MatchHistory', [
    [...V1_MATCH_HEADERS, ...SPRINT_9_MATCH_HEADERS],
    ['typed', '', '1|2', '1', '2', '', '', '', false, new Date(Date.UTC(2026, 9, 13, 3)), 'martes', '', 3, 1, '', '', 'manual', ''],
    ['v1', '2026-09-01T22:00:00.000Z', '3|4', '3', '4', '', 'STRICT', '', false, '', '', '', '', '', '', '', '', ''],
    ['', '', '5|6', '', '', '', '', '', false, "'2026-11-20", '', '', '', '', '', '', '', ''],
    ['nobody', '', '', '', '', '', '', '', false, "'2026-11-21", '', '', '', '', '', '', '', ''],
  ]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), history]);

  const { matchLog } = get(env, 'readAll') as ReadAll & { matchLog?: MatchLogEntry[] };

  assert.deepEqual(matchLog, [
    { matchId: 'typed', date: '2026-10-13', groupId: 'martes', playerIds: ['1', '2'] },
    { matchId: 'v1', date: '2026-09-01', groupId: '', playerIds: ['3', '4'] },
  ]);
});

// 1/12: a match is a mix (as before), a friendly between two teams of the Teams tab, or a tournament
// against a rival that is only a name; and each player is a starter or on the bench.
test('a friendly and a tournament are saved and read back, with their teams, rival, tournament and bench', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  saveMatch(env, {
    ...sample,
    matchId: 'friendly',
    kind: 'friendly',
    team1TeamId: 'halcones',
    team2TeamId: '2026-11',
    players: [matchPlayer('1', 'Ana', 1), matchPlayer('2', 'Bea', 1, { bench: true }), matchPlayer('3', 'Cami', 2)],
  });
  saveMatch(env, { ...sample, matchId: 'cup', kind: 'tournament', team1TeamId: 'halcones', rival: 'Las del Fondo', tournament: '5/11 Copa', players: [matchPlayer('1', 'Ana', 1)] });

  const matches = Object.fromEntries(matchesOf(env).map((match) => [String(match.matchId), match]));
  const friendly = matches.friendly;
  assert.deepEqual([friendly.kind, friendly.team1TeamId, friendly.team2TeamId, friendly.rival, friendly.tournament], ['friendly', 'halcones', '2026-11', '', '']);
  assert.deepEqual(friendly.players.map((player) => player.bench), [false, true, false]);
  const cup = matches.cup;
  assert.deepEqual([cup.kind, cup.team1TeamId, cup.team2TeamId, cup.rival, cup.tournament], ['tournament', 'halcones', '', 'Las del Fondo', '5/11 Copa'], 'a name like 5/11 stays text');
  assert.equal(matchesOf(env).length, 2);
  const cells = [...env.sheet('MatchHistory')!.data().flat(), ...env.sheet('MatchPlayers')!.data().flat()];
  assert.ok(cells.every((cell) => !(cell instanceof Date)), 'no cell turned into a date');
});

test('a save from an app that knows nothing of kinds or the bench keeps them as they were', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  const friendly = { ...sample, kind: 'friendly', team1TeamId: 'halcones', team2TeamId: 'pumas', players: [matchPlayer('1', 'Ana', 1, { bench: true }), matchPlayer('3', 'Cami', 2)] };
  saveMatch(env, friendly);
  const without = (object: Record<string, unknown>, keys: string[]) => Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key)));
  // An app from before 1/12, open for days: Ana scored one more.
  saveMatch(env, {
    ...without(friendly, ['kind', 'team1TeamId', 'team2TeamId', 'rival', 'tournament']),
    players: friendly.players.map((player) => without({ ...player, goals: player.playerId === '1' ? 1 : 0 }, ['bench'])),
  });

  let [match] = matchesOf(env);
  assert.deepEqual([match.kind, match.team1TeamId, match.team2TeamId], ['friendly', 'halcones', 'pumas'], 'still a friendly, with its teams');
  assert.deepEqual(match.players.map((player) => [player.goals, player.bench]), [[1, true], [0, false]], 'the goal counted, Ana still on the bench');

  saveMatch(env, { ...friendly, players: friendly.players.map((player) => ({ ...player, bench: false })) });
  [match] = matchesOf(env);
  assert.deepEqual(match.players.map((player) => player.bench), [false, false], 'false sent on purpose puts her back as a starter');
});

test('the first read after the 1/12 release adds the new columns; older matches read as mixes, with nobody on the bench', () => {
  const history = createSheet('MatchHistory', [
    [...V1_MATCH_HEADERS, ...SPRINT_9_MATCH_HEADERS],
    ['old', '', '1', '1', '', '', '', '', false, "'2026-10-06", '', '', 2, 1, '', '', 'manual', ''],
  ]);
  const players = createSheet('MatchPlayers', [[...SPRINT_9_PLAYER_HEADERS, 'positives'], ['old', '1', 'Ana', 1, 2, 0, 1, 'MID', '', 6, '', 'no', '', '', 1]]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), history, players], { cacheEntries: { 'armaduki-schema-v4': 'ok' } });

  const [match] = matchesOf(env);

  assert.deepEqual(history.data()[0], [...V1_MATCH_HEADERS, ...SPRINT_9_MATCH_HEADERS, ...KIND_MATCH_HEADERS]);
  assert.deepEqual(players.data()[0], MATCH_PLAYER_HEADERS);
  assert.deepEqual([match.kind, match.team1TeamId, match.rival], ['', '', '']);
  assert.deepEqual([match.players[0].positives, match.players[0].bench], [1, false]);
});

// Own goals (18/12): the goals a player scored against their own side, which count for the other.
test('the first read after the 18/12 release adds ownGoals at the end of MatchPlayers; older rows read 0', () => {
  const players = createSheet('MatchPlayers', [
    [...SPRINT_9_PLAYER_HEADERS, 'positives', 'bench'],
    ['old', '1', 'Ana', 1, 2, 0, 1, 'MID', '', 6, '', 'no', '', '', 1, true],
  ]);
  const history = createSheet('MatchHistory', [
    [...V1_MATCH_HEADERS, ...SPRINT_9_MATCH_HEADERS, ...KIND_MATCH_HEADERS],
    ['old', '', '1', '1', '', '', '', '', false, "'2026-10-06", '', '', 2, 1, '', '', 'manual', '', 'mix', '', '', '', ''],
  ]);
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana]), history, players], { cacheEntries: { 'armaduki-schema-v5': 'ok' } });

  const [match] = matchesOf(env);

  assert.deepEqual(players.data()[0], MATCH_PLAYER_HEADERS, 'the new column goes after the others');
  assert.deepEqual([match.players[0].goals, match.players[0].positives, match.players[0].bench, match.players[0].ownGoals], [2, 1, true, 0]);
});

test('own goals are saved and read back; a save that leaves them out keeps the ones each row had', () => {
  const env = loadAppsScript([createSheet('Players', [HEADERS, ana])]);
  // Cami (NEGRO) put one in her own goal: it is one of ROJO's.
  const withOwnGoal = { ...sample, players: sample.players.map((player) => (player.playerId === '3' ? { ...player, ownGoals: 1 } : player)) };
  saveMatch(env, withOwnGoal);

  let players = Object.fromEntries(matchesOf(env)[0].players.map((player) => [String(player.playerId), player]));
  assert.deepEqual([players['3'].goals, players['3'].ownGoals], [1, 1], 'a goal for her side and one against it');
  assert.equal(players['2'].ownGoals, 0);

  // An app loaded before 18/12 sends no own goals: the row keeps hers.
  saveMatch(env, {
    ...withOwnGoal,
    players: withOwnGoal.players.map((player) => {
      const copy: Record<string, unknown> = { ...player, goals: player.playerId === '2' ? 3 : player.goals };
      delete copy.ownGoals;
      return copy;
    }),
  });
  players = Object.fromEntries(matchesOf(env)[0].players.map((player) => [String(player.playerId), player]));
  assert.deepEqual([players['2'].goals, players['3'].ownGoals], [3, 1], 'the goal changed, the own goal stayed');

  saveMatch(env, { ...withOwnGoal, players: withOwnGoal.players.map((player) => ({ ...player, ownGoals: 0 })) });
  players = Object.fromEntries(matchesOf(env)[0].players.map((player) => [String(player.playerId), player]));
  assert.equal(players['3'].ownGoals, 0, 'a 0 sent on purpose is a 0');
});
