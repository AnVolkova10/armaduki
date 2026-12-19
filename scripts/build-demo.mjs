// Builds the demo's invented data (Ángela, 18/12): src/demo/data.ts.
//
// Nobody in it is a real person. From her roster it takes only its shape, counted once on 18/12
// without a single name: 70 active players, how many of each position, how the ratings spread,
// who has a second position and who keeps goal. Nicknames, names, faces, teams, groups and the 20
// matches are invented here. Her real data never goes into the repo, which is public.
//
// The matches are built with the app's own code (the generator, buildMatch, serializeMatch), so
// they are what the app would have saved. It is seeded: running it again writes the same file.
//
// Usage: node scripts/build-demo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (file) => import(pathToFileURL(path.join(root, file)).href);
const { generateTeams, calculateTeamPower } = await load('src/services/teamGenerator.ts');
const M = await load('src/utils/matches.ts');
const { HAIR_COLORS, EYES } = await load('src/demo/faces.ts');

// ---------------------------------------------------------------------------
// A seeded random
// ---------------------------------------------------------------------------
let seed = 20261218;
function rand() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (list) => list[Math.floor(rand() * list.length)];
const weighted = (entries) => {
  const total = entries.reduce((sum, [, weight]) => sum + Math.max(0, weight), 0);
  let left = rand() * total;
  for (const [value, weight] of entries) {
    left -= Math.max(0, weight);
    if (left <= 0) return value;
  }
  return entries[entries.length - 1][0];
};
const shuffle = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};
const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

// ---------------------------------------------------------------------------
// The shape of her roster (counts only, 18/12)
// ---------------------------------------------------------------------------
const ROLE_COUNTS = { ATT: 18, MID: 23, GK: 5, DEF: 13, FLEX: 11 };
const RATING_COUNTS = { 2: 2, 3: 4, 4: 5, 5: 13, 6: 17, 7: 15, 8: 14 };
const SECOND_POSITIONS = {
  'MID>DEF': 2, 'ATT>MID': 1, 'FLEX>GK': 3, 'MID>ATT': 9, 'FLEX>ATT': 2, 'FLEX>DEF': 2,
  'DEF>MID': 2, 'DEF>GK': 1, 'GK>MID': 1, 'GK>ATT': 1, 'FLEX>MID': 1,
};
// Of the 70: 20 keep goal well, 35 can if needed, 15 never. Every GK (main or second) keeps goal well.
const KEEPS_GOAL = { good: 20, low: 35, no: 15 };

// ---------------------------------------------------------------------------
// Invented people
// ---------------------------------------------------------------------------
const NAMES = [
  ['Sofía', 'Sofi'], ['Martina', 'Tini'], ['Inés', 'Ine'], ['Laila', 'Lai'], ['Mora', 'Mora'], ['Micaela', 'Mica'],
  ['Rocío', 'Ro'], ['Belén', 'Belu'], ['Julieta', 'Juli'], ['Carolina', 'Caro'], ['Daniela', 'Dani'], ['Gabriela', 'Gabi'],
  ['Paula', 'Pau'], ['Victoria', 'Tori'], ['Antonella', 'Anto'], ['Agustina', 'Tina'], ['Milagros', 'Mili'], ['Abril', 'Abri'],
  ['Candela', 'Cande'], ['Nina', 'Nina'], ['Catalina', 'Cata'], ['Lorena', 'Lore'], ['Natalia', 'Nati'], ['Romina', 'Romi'],
  ['Brenda', 'Bren'], ['Paz', 'Paz'], ['Ailén', 'Ailu'], ['Pilar', 'Pili'], ['Ruth', 'Ruthi'], ['Bianca', 'Bianca'],
  ['Lina', 'Lina'], ['Luciana', 'Luchi'], ['Eugenia', 'Euge'], ['Ludmila', 'Ludmi'], ['Morena', 'More'], ['Tamara', 'Tami'],
  ['Celeste', 'Cele'], ['Mariana', 'Mariana'], ['Ximena', 'Xime'], ['Rosario', 'Rochi'], ['Úrsula', 'Ursu'], ['Zoe', 'Zoe'],
  ['Wanda', 'Wan'], ['Renata', 'Reni'], ['Olivia', 'Oli'], ['Juana', 'Juani'], ['Malena', 'Male'], ['Zaira', 'Zai'],
  ['Sabrina', 'Sabri'], ['Fernanda', 'Fer'], ['Bárbara', 'Barbi'], ['Irene', 'Ire'], ['Karen', 'Kari'], ['Gisela', 'Gise'],
  ['Vanesa', 'Vane'], ['Cecilia', 'Ceci'], ['Lourdes', 'Lulu'], ['Iara', 'Iara'], ['Selene', 'Sele'], ['Alma', 'Alma'],
  ['Nerea', 'Nere'], ['Uma', 'Uma'], ['Kiara', 'Kiki'], ['Tatiana', 'Tati'], ['Regina', 'Regi'], ['Elena', 'Ele'],
  ['Alejandra', 'Alex'], ['Alexandra', 'Sasha'], ['Carla', 'Charly'], ['Antonia', 'Toni'], ['Frida', 'Fri'], ['Greta', 'Gre'],
];
// Spares, in case an invented nickname turns out to be one of hers (checked without printing names):
// swap them in by hand, then run this again.
export const SPARE_NAMES = [['Dalia', 'Dali'], ['Fabiana', 'Fabi'], ['Gimena', 'Gime'], ['Helena', 'Heli'], ['Yael', 'Yae'], ['Olga', 'Olgui']];
const SURNAMES = [
  'González', 'Rodríguez', 'Gómez', 'Fernández', 'López', 'Díaz', 'Martínez', 'Pérez', 'García', 'Sánchez', 'Romero', 'Sosa',
  'Álvarez', 'Torres', 'Ruiz', 'Ramírez', 'Flores', 'Acosta', 'Benítez', 'Medina', 'Herrera', 'Suárez', 'Aguirre', 'Giménez',
  'Gutiérrez', 'Pereyra', 'Rojas', 'Molina', 'Castro', 'Ortiz', 'Silva', 'Núñez', 'Luna', 'Juárez', 'Cabrera', 'Ríos',
  'Ferreyra', 'Godoy', 'Morales', 'Domínguez', 'Moreno', 'Peralta', 'Vega', 'Carrizo', 'Quiroga', 'Castillo', 'Ledesma', 'Muñoz',
  'Ojeda', 'Ponce', 'Vera', 'Vázquez', 'Villalba', 'Cardozo', 'Navarro', 'Ramos', 'Arias', 'Coronel', 'Figueroa', 'Correa',
  'Cáceres', 'Vargas', 'Maldonado', 'Mansilla', 'Farías', 'Rivero', 'Miranda', 'Roldán', 'Méndez', 'Lucero', 'Bustos', 'Paredes',
];
const TEAMS = [
  { teamId: 'celestes', name: 'Celestes', color1: '#38bdf8', color2: '#0c4a6e', crest: '' },
  { teamId: 'violetas', name: 'Las Violetas', color1: '#7c3aed', color2: '#f5f3ff', crest: '' },
  { teamId: 'naranjas', name: 'Naranjas FC', color1: '#f97316', color2: '#1c1917', crest: '' },
  { teamId: 'verdes', name: 'Verdes del Sur', color1: '#16a34a', color2: '#f0fdf4', crest: '' },
  { teamId: 'amarillas', name: 'Amarillas', color1: '#eab308', color2: '#1c1917', crest: '' },
];
const FIRST_TEAM_SIZES = { celestes: 8, violetas: 8, naranjas: 8, verdes: 7, amarillas: 6 };
const GROUPS = [
  { groupId: 'martes', name: 'Martes 21 h · Club del Barrio', place: 'Club del Barrio', notes: '', size: 40 },
  { groupId: 'jueves', name: 'Jueves 20 h · Cancha Norte', place: 'Cancha Norte', notes: '', size: 22 },
  { groupId: 'domingo', name: 'Domingo 10 h · Parque Central', place: 'Parque Central', notes: 'Al aire libre', size: 14 },
];
// A shirt for whoever plays in no team.
const LOOSE_SHIRTS = [['#e4e4e7', '#18181b'], ['#27272a', '#e4e4e7'], ['#1e3a8a', '#e0e7ff'], ['#78716c', '#f5f5f4']];
const NOTES = ['Llega siempre temprano.', 'Pide la 10.', 'Zurda.', 'Viene en bici.', 'Le gusta jugar de cinco.', 'Si falta quien ataje, ataja.'];
const ATTRIBUTE_KEYS = ['shooting', 'control', 'passing', 'defense', 'pace', 'vision', 'grit', 'stamina'];
const ROLE_LEANS = {
  DEF: { defense: 0.3, grit: 0.15 },
  ATT: { shooting: 0.3, pace: 0.15 },
  MID: { passing: 0.2, vision: 0.2 },
  GK: { grit: 0.2 },
  FLEX: { stamina: 0.15 },
};

const expand = (counts) => Object.entries(counts).flatMap(([value, count]) => Array(count).fill(value));
const ACTIVE = 70;
const roles = shuffle(expand(ROLE_COUNTS));
const ratings = shuffle(expand(RATING_COUNTS)).map(Number);
const names = NAMES.slice(0, ACTIVE + 2);
const surnames = shuffle(SURNAMES);

function attributesFor(rating, role) {
  const attributes = {};
  for (const key of ATTRIBUTE_KEYS) {
    const lean = ROLE_LEANS[role]?.[key] ?? 0;
    const high = Math.min(0.9, 0.12 + 0.065 * (rating - 2) + lean);
    const low = Math.max(0.03, 0.5 - 0.06 * (rating - 2) - lean);
    const roll = rand();
    attributes[key] = roll < high ? 'high' : roll < high + low ? 'low' : 'mid';
  }
  return attributes;
}

// 70 active players, then two who no longer play (to show the filter).
const players = names.map(([first, nickname], index) => {
  const active = index < ACTIVE;
  const role = active ? roles[index] : pick(['MID', 'ATT']);
  const rating = active ? ratings[index] : pick([5, 6]);
  return {
    id: 1001 + index,
    name: index % 12 === 5 ? '' : `${first} ${surnames[index % surnames.length]}`,
    nickname,
    role,
    rating,
    gkWillingness: 'no',
    wantsWith: [],
    avoidsWith: [],
    attributes: attributesFor(rating, role),
    shirtNumber: '',
    primaryTeam: '',
    teams: [],
    groups: [],
    availability: [],
    birthDate: '',
    secondaryRole: '',
    active,
    notes: '',
  };
});
const active = players.filter((player) => player.active);

// Second positions, as many of each kind as hers.
for (const [pair, count] of Object.entries(SECOND_POSITIONS)) {
  const [main, second] = pair.split('>');
  const free = shuffle(active.filter((player) => player.role === main && !player.secondaryRole));
  for (const player of free.slice(0, count)) player.secondaryRole = second;
}

// Who keeps goal: every GK well; the rest as hers spread.
const keepers = active.filter((player) => player.role === 'GK' || player.secondaryRole === 'GK');
for (const player of keepers) player.gkWillingness = 'good';
const rest = shuffle(active.filter((player) => !keepers.includes(player)));
const willing = shuffle([
  ...Array(KEEPS_GOAL.good - keepers.length).fill('good'),
  ...Array(KEEPS_GOAL.low).fill('low'),
  ...Array(KEEPS_GOAL.no).fill('no'),
]);
rest.forEach((player, index) => (player.gkWillingness = willing[index] ?? 'no'));

// Teams: 37 play in one, 5 of them in two.
const inTeams = shuffle(active).slice(0, 37);
let at = 0;
for (const [teamId, size] of Object.entries(FIRST_TEAM_SIZES)) {
  for (const player of inTeams.slice(at, at + size)) player.teams = [teamId];
  at += size;
}
for (const player of shuffle(inTeams).slice(0, 5)) {
  player.teams.push(pick(TEAMS.map((team) => team.teamId).filter((id) => id !== player.teams[0])));
}
for (const player of players) player.primaryTeam = player.teams[0] ?? '';

// Groups, each with its own crowd; some play in two, some in none.
for (const group of GROUPS) {
  for (const player of shuffle(active).slice(0, group.size)) player.groups.push(group.groupId);
}

// Shirts, birthdays and a few notes.
const NUMBERS = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 77]);
shuffle(active).slice(0, NUMBERS.length).forEach((player, index) => (player.shirtNumber = String(NUMBERS[index])));
for (const player of shuffle(active).slice(0, 25)) {
  player.birthDate = `${int(1979, 2006)}-${String(int(1, 12)).padStart(2, '0')}-${String(int(1, 28)).padStart(2, '0')}`;
}
shuffle(active).slice(0, NOTES.length).forEach((player, index) => (player.notes = NOTES[index]));

// Wants and avoids among the Tuesday crowd, so they come up when building those teams.
const tuesday = shuffle(active.filter((player) => player.groups.includes('martes') && player.role !== 'GK'));
const linked = new Set();
const link = (from, to, kind) => {
  const key = [from.id, to.id].sort().join('-');
  if (from === to || linked.has(key)) return false;
  linked.add(key);
  from[kind].push(String(to.id));
  return true;
};
let cursor = 0;
const next = () => tuesday[cursor++ % tuesday.length];
for (let i = 0; i < 3; i++) { const a = next(); const b = next(); link(a, b, 'wantsWith'); b.wantsWith.push(String(a.id)); }
for (let i = 0; i < 6; i++) link(next(), next(), 'wantsWith');
for (let i = 0; i < 3; i++) link(next(), next(), 'avoidsWith');
{ const a = next(); const b = next(); if (link(a, b, 'avoidsWith')) b.avoidsWith.push(String(a.id)); }

// The history the form orders its lists by: today's links, and some older ones.
const history = [];
for (const player of active) {
  for (const id of player.wantsWith) history.push({ sourceId: player.id, targetId: Number(id), wantsCount: int(1, 4), avoidsCount: 0 });
  for (const id of player.avoidsWith) history.push({ sourceId: player.id, targetId: Number(id), wantsCount: 0, avoidsCount: int(1, 3) });
}
for (let i = 0; i < 12; i++) {
  const [a, b] = shuffle(active).slice(0, 2);
  history.push({ sourceId: a.id, targetId: b.id, wantsCount: int(1, 2), avoidsCount: rand() < 0.2 ? 1 : 0 });
}

// Faces: one each, never the same twice.
const seen = new Set();
for (const player of players) {
  const team = TEAMS.find((candidate) => candidate.teamId === player.primaryTeam);
  const shirt = team ? [team.color1, team.color2] : pick(LOOSE_SHIRTS);
  let face;
  do {
    face = {
      skin: int(0, 5),
      hair: weighted([['short', 16], ['buzz', 6], ['bob', 14], ['long', 18], ['ponytail', 18], ['bun', 12], ['curly', 10], ['braids', 6]]),
      hairColor: weighted([['black', 30], ['darkBrown', 30], ['brown', 18], ['blond', 12], ['red', 5], ['dyed', 5]]),
      eyes: pick(EYES),
      mouth: weighted([['smile', 45], ['grin', 25], ['flat', 15], ['o', 15]]),
      extra: weighted([['none', 60], ['glasses', 15], ['cap', 10], ['headband', 15]]),
      shirt,
    };
  } while (seen.has(JSON.stringify(face)));
  seen.add(JSON.stringify(face));
  player.face = face;
}
if (!Object.keys(HAIR_COLORS).includes('dyed')) throw new Error('faces.ts changed: check the hair colours');

// ---------------------------------------------------------------------------
// Twenty invented matches, built with the app's own code
// ---------------------------------------------------------------------------
const people = players.map((player) => ({ ...player, id: String(player.id) }));
const personOf = (player) => people.find((person) => person.id === String(player.id));
const teamsOf = M.teamsLookupOf(people);
const NOW = new Date('2026-12-18T15:00:00.000Z');
const WEEKDAY = { martes: 2, jueves: 4, domingo: 0 };
const SPECS = [
  { kind: 'mix', group: 'martes', weeksAgo: 0, origin: 'app' },
  { kind: 'mix', group: 'jueves', weeksAgo: 0, origin: 'app' },
  { kind: 'friendly', teams: ['celestes', 'violetas'], weeksAgo: 1, weekday: 6 },
  { kind: 'mix', group: 'martes', weeksAgo: 1, origin: 'app', ownGoal: true },
  { kind: 'mix', group: 'martes', weeksAgo: 2, origin: 'edited' },
  { kind: 'mix', group: 'jueves', weeksAgo: 2, origin: 'manual' },
  { kind: 'mix', group: 'martes', weeksAgo: 3, origin: 'app' },
  { kind: 'mix', group: 'domingo', weeksAgo: 3, origin: 'app' },
  { kind: 'friendly', teams: ['naranjas', 'verdes'], weeksAgo: 4, weekday: 6 },
  { kind: 'mix', group: 'jueves', weeksAgo: 4, origin: 'app' },
  { kind: 'mix', group: 'martes', weeksAgo: 5, origin: 'manual' },
  { kind: 'friendly', teams: ['celestes', 'amarillas'], weeksAgo: 6, weekday: 6, ownGoal: true },
  { kind: 'mix', group: 'martes', weeksAgo: 6, origin: 'app' },
  { kind: 'mix', group: 'jueves', weeksAgo: 7, origin: 'edited' },
  { kind: 'mix', group: 'martes', weeksAgo: 8, origin: 'app' },
  { kind: 'tournament', team: 'celestes', rival: 'Las Tremendas', tournament: 'Copa de Primavera', weeksAgo: 9, weekday: 0 },
  { kind: 'mix', group: 'martes', weeksAgo: 9, origin: 'app' },
  { kind: 'friendly', teams: ['violetas', 'naranjas'], weeksAgo: 10, weekday: 6 },
  { kind: 'tournament', team: 'celestes', rival: 'Atlético Fulbito', tournament: 'Copa de Primavera', weeksAgo: 12, weekday: 0 },
  { kind: 'friendly', teams: ['verdes', 'celestes'], weeksAgo: 13, weekday: 6 },
];

const SCORING = { ATT: 4, MID: 2.5, FLEX: 2.5, DEF: 1.2, GK: 0.15 };
const scoringWeight = (player, bench) =>
  SCORING[player.role] * (player.attributes.shooting === 'high' ? 1.6 : player.attributes.shooting === 'low' ? 0.6 : 1) * (bench ? 0.5 : 1);

/** A squad of a team for a friendly or a tournament: up to 7, never someone already on the other side. */
function squadOf(teamId, taken) {
  const members = shuffle(active.filter((player) => player.teams.includes(teamId) && !taken.has(player.id)));
  // A keeper first among the starters, when the team has one.
  members.sort((a, b) => Number(b.role === 'GK') - Number(a.role === 'GK'));
  return members.slice(0, Math.min(7, members.length));
}

const matches = SPECS.map((spec, index) => {
  const matchId = `demo-${String(index + 1).padStart(2, '0')}`;
  const weekday = spec.weekday ?? WEEKDAY[spec.group];
  let side1 = [];
  let side2 = [];
  let stage = null;
  if (spec.kind === 'mix') {
    const ten = shuffle(active.filter((player) => player.groups.includes(spec.group))).slice(0, 10).map(personOf);
    if (spec.origin === 'manual') {
      side1 = ten.slice(0, 5);
      side2 = ten.slice(5);
    } else {
      const result = generateTeams(ten);
      side1 = result.primary.team1.players;
      side2 = result.primary.team2.players;
      stage = result.primary.stage;
    }
  } else if (spec.kind === 'friendly') {
    const first = squadOf(spec.teams[0], new Set());
    const second = squadOf(spec.teams[1], new Set(first.map((player) => player.id)));
    side1 = first.map(personOf);
    side2 = second.map(personOf);
  } else {
    side1 = squadOf(spec.team, new Set()).map(personOf);
  }

  let draft = stage
    ? M.newDraft({ matchId, createdAt: NOW.toISOString(), date: '2026-12-18', fromApp: { team1: side1, team2: side2, stage } })
    : M.addPlayers(M.addPlayers(M.newDraft({ matchId, createdAt: NOW.toISOString(), date: '2026-12-18' }), side1, 1), side2, 2);
  if (spec.origin === 'edited') {
    // Ángela moved one from each side after the app built them.
    const a = side1.find((player) => player.role !== 'GK');
    const b = side2.find((player) => player.role !== 'GK');
    draft = M.movePlayer(M.movePlayer(draft, a.id), b.id);
    side1 = [...side1.filter((player) => player.id !== a.id), b];
    side2 = [...side2.filter((player) => player.id !== b.id), a];
  }

  // Five starters a side; the rest of a squad on the bench.
  const starters1 = side1.slice(0, 5);
  const starters2 = side2.slice(0, 5);
  for (const player of [...side1.slice(5), ...side2.slice(5)]) draft = M.setBench(draft, player.id, true);

  // The result: the stronger side wins more often, never always.
  let goals1;
  let goals2;
  if (spec.kind === 'tournament') {
    goals1 = int(1, 7);
    goals2 = int(0, 6);
  } else {
    const gap = calculateTeamPower(starters1) - calculateTeamPower(starters2);
    goals1 = Math.max(0, Math.min(14, Math.round(4.2 + 0.45 * gap + 2.2 * gauss())));
    goals2 = Math.max(0, Math.min(14, Math.round(4.2 - 0.45 * gap + 2.2 * gauss())));
  }

  // Who scored: mostly forwards, some goals with no name, and now and then one in their own goal.
  const counts = new Map();
  const add = (id, field, amount = 1) => {
    const entry = counts.get(id) ?? { goals: 0, positives: 0, errors: 0, ownGoals: 0 };
    entry[field] += amount;
    counts.set(id, entry);
  };
  const scorers = (side, starters, goals) => {
    let left = goals;
    if (spec.ownGoal && side === 1 && left > 0 && side2.length > 0) {
      add(pick(starters2.filter((player) => player.role !== 'GK')).id, 'ownGoals');
      left--;
    }
    const pool = (side === 1 ? side1 : side2).map((player) => [player, scoringWeight(player, !starters.includes(player))]);
    for (let goal = 0; goal < left; goal++) {
      if (rand() < 0.08) continue;
      add(weighted(pool).id, 'goals');
    }
  };
  scorers(1, starters1, goals1);
  if (spec.kind !== 'tournament') scorers(2, starters2, goals2);
  for (const player of [...side1, ...side2]) {
    const lift = player.rating - 5;
    const positives = weighted([[0, 5], [1, 3 + 0.5 * lift], [2, 1.2 + 0.3 * lift], [3, 0.3]]);
    const negatives = weighted([[0, 6], [1, 2.2 - 0.3 * lift], [2, 0.5]]);
    if (positives) add(player.id, 'positives', positives);
    if (negatives) add(player.id, 'errors', negatives);
  }
  for (const [id, entry] of counts) {
    for (const field of ['goals', 'positives', 'errors']) if (entry[field]) draft = M.setCounter(draft, id, field, entry[field]);
    if (entry.ownGoals) draft = M.setOwnGoals(draft, id, entry.ownGoals);
  }

  // A side with a GK among its starters has a fixed keeper; the others rotate.
  const keeper = (starters) => {
    const gk = starters.find((player) => player.role === 'GK');
    return gk ? { kind: 'player', playerId: gk.id } : { kind: 'rotate' };
  };
  draft = {
    ...draft,
    kind: spec.kind,
    groupId: spec.group ?? '',
    team1TeamId: spec.kind === 'mix' ? '' : (spec.teams?.[0] ?? spec.team),
    team2TeamId: spec.kind === 'friendly' ? spec.teams[1] : '',
    rival: spec.rival ?? '',
    tournament: spec.tournament ?? '',
    team1Goals: String(goals1),
    team2Goals: String(goals2),
    keepers: { 1: keeper(starters1), 2: keeper(starters2) },
  };
  const match = M.serializeMatch(M.buildMatch(draft, NOW, teamsOf));
  return { when: { weeksAgo: spec.weeksAgo, weekday }, match };
});

// ---------------------------------------------------------------------------
// The file
// ---------------------------------------------------------------------------
const rows = players.map((player) => ({
  id: player.id,
  name: player.name,
  nickname: player.nickname,
  role: player.role,
  rating: player.rating,
  gkWillingness: player.gkWillingness,
  wantsWith: player.wantsWith.join('|'),
  avoidsWith: player.avoidsWith.join('|'),
  attributes: JSON.stringify(player.attributes),
  shirtNumber: player.shirtNumber,
  primaryTeam: player.primaryTeam,
  teams: player.teams.join('|'),
  groups: player.groups.join('|'),
  availability: '',
  birthDate: player.birthDate,
  secondaryRole: player.secondaryRole,
  active: player.active,
  notes: player.notes,
  face: player.face,
}));
const list = (items) => `[\n${items.map((item) => `    ${JSON.stringify(item)}`).join(',\n')},\n  ]`;
const file = `// Generated by scripts/build-demo.mjs: change the script and run it again, never this file.
// Invented from start to end (Ángela, 18/12): nobody here is a real person, and from her roster it
// only takes the shape, counted without names. The repo is public.
import type { DemoData } from './types.ts';

export const DEMO_DATA: DemoData = {
  players: ${list(rows)},
  teams: ${list(TEAMS)},
  groups: ${list(GROUPS.map(({ size: _size, ...group }) => group))},
  history: ${list(history)},
  matches: ${list(matches)},
};
`;
fs.writeFileSync(path.join(root, 'src/demo/data.ts'), file);
const goals = matches.reduce((sum, { match }) => sum + match.team1Goals + match.team2Goals, 0);
console.log(`players ${rows.length} (active ${active.length}), teams ${TEAMS.length}, groups ${GROUPS.length}, links ${history.length}, matches ${matches.length}, goals ${goals}, faces ${seen.size}, ${(file.length / 1024).toFixed(0)} KB`);
