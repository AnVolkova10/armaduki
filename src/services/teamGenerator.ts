import type {
  Person,
  GeneratedTeams,
  AnalysisReport,
  AttributeLevel,
  Attributes,
  BalanceLabel,
  CoverReport,
  CoverRole,
  FallbackCause,
  FallbackReport,
  Favors,
  GeneratedTeamOption,
  GenerationStage,
  HardRule,
  LinkRef,
  OneWayCost,
  Role,
  RuleIssue,
  RuleStatus,
  SplitAnalysis,
  TeamKeeperReport,
  TeamOptionComparison,
} from '../types';

// Points configuration
const POINTS = {
  RATING_BALANCE_BASE: 100,
};

const TEAM_SIZE = 5;
const MATCH_SIZE = TEAM_SIZE * 2;

// Hard Constraints
const MAX_GK = 1;
const MAX_DEF = 2;
const REQUIRED_GK_CAPABLE_WHEN_NO_GK = 2; // Capable = good + low when there is no dedicated GK

const GOOD_GK_EMERGENCY_BONUS = 4;
const MISSING_GK_CAPABLE_PENALTY = 12;
const ATT_IMBALANCE_WEIGHT = 6;
const ATT_OVERLOAD_WITH_DEF_REWARD = 6;
const ATT_OVERLOAD_WITHOUT_DEF_PENALTY = 8;

// Mutual wants are a hard rule. A one-way want (A wants B, B does not want A) is a
// preference: each one left across teams costs this many score points. 10 score points = 1 point
// of Power between the teams. 15 until 2/12; with the score of that day there are more splits
// almost as even, and on her roster 15 kept about 8 wants in 10: at 40 they keep 9 or more.
export const ONE_WAY_WANT_PENALTY = 40;

// Ángela's hybrid (Sprint 6): the rules keep looking at the main position only, and the score
// prefers that a team left without a DEF (or an ATT) gets someone who plays it as a second
// position. Each team left uncovered when another split covers it costs this much (what a broken
// one-way want cost until 2/12). It only counts when someone among the ten has that second
// position, so a selection without second positions ranks exactly as before.
export const COVER_PENALTY = 15;
const COVER_ROLES: CoverRole[] = ['DEF', 'ATT'];

// Ángela, 17/12: second positions count, but less than the main one. Each side's defense and
// attack: a DEF (or an ATT) counts 1, someone who plays it as second position SECOND_POSITION_WEIGHT,
// and a GK in goal nothing. A preference, like the wants: when one side has more than
// ROLE_GAP_FREE of a role over the other, each point beyond costs ROLE_GAP_POINTS in the ranking.
// Her case: one side with a DEF and two who also defend (2) and the other with none (0) loses 30,
// on top of the cover. Only for the roles someone among the ten plays as second position: with
// main positions alone, the rules of spread and limits already decide.
export const SECOND_POSITION_WEIGHT = 0.5;
export const ROLE_GAP_FREE = 0.5;
export const ROLE_GAP_POINTS = 20;
// In halves of a point, so everything stays whole: a main position 2, a second one 1.
const ROLE_GAP_FREE_HALVES = ROLE_GAP_FREE * 2;
const ROLE_GAP_POINTS_PER_HALF = ROLE_GAP_POINTS / 2;
const SECOND_POSITION_HALVES = SECOND_POSITION_WEIGHT * 2;

// The owner bias is a hard rule: the owner never lands on the side with more Power. On top of it,
// a preference (Ángela, 2/12): her side about OWNER_MARGIN points of Power weaker. Each point
// short of the margin costs OWNER_MARGIN_POINTS. It has to be more than the 10 a point of Power gap
// costs (POWER_GAP_POINTS), or making her side weaker would never pay. On her roster her margin
// goes from half a point to one in the median, and the teams stay even or better.
export const OWNER_MARGIN = 1;
export const OWNER_MARGIN_POINTS = 20;

// Sprint 11, Ángela's idea (17/12): those who play together in a real team know each other, and on
// the same side there are more passes and more understanding, so that side is a little stronger.
// Each pair of players on a side who share a team adds this much Power to it (in rating points):
// three teammates together are 3 pairs, +0.6; four, 6 pairs, +1.2; five, 10 pairs, +2. Knowing
// someone on the other side helps both sides, so it does not count. It is strength, not a wish to
// keep them together: the generator does not join or split them on purpose, it balances them.
export const TEAMMATE_PAIR_POWER = 0.2;
const TEAMMATE_PAIR_UNITS = Math.round(TEAMMATE_PAIR_POWER * 100);

// Not "lower score": the runner-up can tie on score and lose on social satisfaction or rating gap.
const SECONDARY_OPTION_REASON =
  'Next best split under the same rules. Ranking: score, then social satisfaction, then rating gap.';
const NO_SECONDARY_OPTION_REASON = 'No second option available under current constraints.';

function resolveOwnerId(value: unknown): string {
  if (typeof value === 'string' && value.trim() !== '') {
    return value.trim();
  }
  return '10';
}

// import.meta.env is injected by Vite; plain Node (npm test) has no env object.
const OWNER_ID = resolveOwnerId(import.meta.env?.VITE_OWNER_ID);

interface TeamStats {
  /** The ratings added up, as Ángela gave them. */
  rating: number;
  /**
   * The players' strength added up, in hundredths of a rating point (see strengthUnits), with the
   * plus of the teammates on the side (Sprint 11).
   */
  strength: number;
  /** Pairs of players on the side who share a team. */
  teammatePairs: number;
  /** Per attribute, the highs minus the lows. */
  attributes: Record<keyof Attributes, number>;
}

interface TeamGKProfile {
  gkRoleCount: number;
  goodCount: number;
  lowCount: number;
  noCount: number;
  capableCount: number;
}

interface TeamGKScoreBreakdown {
  needsEmergency: boolean;
  goodBonus: number;
  missingCapable: number;
  shortagePenalty: number;
  adjustment: number;
}

interface GKPreferenceBreakdown {
  applies: boolean;
  adjustment: number;
  team1: TeamGKScoreBreakdown;
  team2: TeamGKScoreBreakdown;
}

interface AttPreferenceBreakdown {
  adjustment: number;
  totalAtt: number;
  team1Att: number;
  team2Att: number;
  overloadedTeam: 'T1' | 'T2' | 'Even';
  overloadedDefCount: number | null;
}

interface WantsPreferenceBreakdown {
  /** True when at least one one-way want links two selected players. */
  applies: boolean;
  oneWayTotal: number;
  oneWayBroken: number;
  adjustment: number;
}

interface CoverRoleBreakdown {
  role: CoverRole;
  team1Covered: boolean;
  team2Covered: boolean;
  /** Teams left uncovered that another split could have covered. */
  avoidable: number;
  adjustment: number;
}

interface CoverPreferenceBreakdown {
  /** The roles someone among the ten plays as second position. Empty: the preference is off. */
  roles: CoverRoleBreakdown[];
  adjustment: number;
}

interface RoleWeightBreakdown {
  role: CoverRole;
  /** Each side's weight in this role, in halves (a main position 2, a second one 1). */
  team1Halves: number;
  team2Halves: number;
  /** Halves of gap beyond the free one. */
  excessHalves: number;
  adjustment: number;
}

interface RolesPreferenceBreakdown {
  /** The roles someone among the ten plays as second position. Empty: the preference is off. */
  roles: RoleWeightBreakdown[];
  adjustment: number;
}

interface OwnerPreferenceBreakdown {
  /** True when the owner is among the ten. */
  applies: boolean;
  /** The Power the other side has over the owner's, in hundredths (below 0: the owner is on the stronger side). */
  margin: number;
  /** What the margin lacks to reach OWNER_MARGIN, in hundredths: never below 0 nor above the margin. */
  shortfall: number;
  /** In sixtieths of a point, so the score stays exact. */
  adjustment60: number;
}

/** Per role, worked out once per selection: second positions, and everyone who can play it. */
type CoverContext = Record<CoverRole, { secondary: number; capable: number }>;

/** Want links between selected players, worked out once per selection. */
interface WantLinks {
  mutualPairs: [string, string][];
  oneWay: [string, string][];
}

/** Hard-rule violations of a split. A strict split has every count at 0. */
interface RuleViolations {
  /** Directed avoid links between players of the same team. */
  avoids: number;
  /** Mutual want pairs split across teams. One-way wants are a preference, not a rule. */
  wants: number;
  /** 1 when the owner ends up on the stronger (higher Power) team. */
  ownerBias: number;
  /** DEF 1/1 rule (only when exactly 2 DEF are selected) + ATT difference above 1. */
  roleSpread: number;
  /** GK above 1, DEF above 2 and missing emergency keepers, summed over both teams. */
  roleLimits: number;
}

/**
 * When no split satisfies every rule, the fallback picks the split that breaks the
 * fewest rules in this priority order, and only then looks at the balance score: the first is
 * kept first, and the last gives way first. Ángela's order since 2/12: the owner bias, the spread
 * of ATT and DEF, the GK/DEF limits, the avoids, and the mutual wants. Until then it was avoids,
 * mutual wants, owner bias, spread, limits, and a fallback with an avoid against the owner bias
 * could leave every ATT on one side.
 */
export const FALLBACK_RULE_ORDER: readonly (keyof RuleViolations & HardRule)[] = [
  'ownerBias',
  'roleSpread',
  'roleLimits',
  'avoids',
  'wants',
];
const FALLBACK_VIOLATION_PRIORITY = FALLBACK_RULE_ORDER;

interface SplitContext {
  owner: Person | undefined;
  totalDefCount: number;
  wantLinks: WantLinks;
  cover: CoverContext;
}

/** What the ranking looks at, in order: score, then social satisfaction, then rating gap. */
export interface RankableSplit {
  score: number;
  socialPct: number;
  ratingDiff: number;
  displayKey: string;
}

interface SplitEvaluation extends RankableSplit {
  /**
   * How even the teams are, before the preferences (one-way wants, cover, defense and attack by
   * side, the owner's margin): the level is read
   * from it and the app shows it as the score. Worked out here only, so nothing can leave a
   * preference in or out by mistake (2/12).
   */
  level: number;
  team1Players: Person[];
  team2Players: Person[];
  stats1: TeamStats;
  stats2: TeamStats;
  team1GKProfile: TeamGKProfile;
  team2GKProfile: TeamGKProfile;
  gkPreference: GKPreferenceBreakdown;
  attPreference: AttPreferenceBreakdown;
  wantsPreference: WantsPreferenceBreakdown;
  coverPreference: CoverPreferenceBreakdown;
  rolesPreference: RolesPreferenceBreakdown;
  ownerPreference: OwnerPreferenceBreakdown;
  social: SocialSatisfaction;
  violations: RuleViolations;
}

interface SocialSatisfaction {
  wantsMet: number;
  wantsTotal: number;
  dislikesMet: number;
  dislikesTotal: number;
  met: number;
  total: number;
  percentage: number;
}

const ROLE_PRIORITY: Record<Person['role'], number> = {
  GK: 0,
  FLEX: 1,
  DEF: 2,
  MID: 3,
  ATT: 4,
};

/**
 * How much each attribute matters (the importance the first version gave them, kept on 2/12):
 * pace and stamina 2, the technical ones 1.5, vision and grit 1.
 */
export const ATTRIBUTE_IMPORTANCE: Readonly<Record<keyof Attributes, number>> = {
  shooting: 1.5,
  control: 1.5,
  passing: 1.5,
  defense: 1.5,
  pace: 2,
  vision: 1,
  grit: 1,
  stamina: 2,
};
const ATTRIBUTE_KEYS = Object.keys(ATTRIBUTE_IMPORTANCE) as (keyof Attributes)[];

/** Each high adds this share of the rating per point of importance, each low takes as much (2/12). */
export const STRENGTH_PERCENT_PER_IMPORTANCE = 2;

/** A high counts +1 in its attribute, a low −1, the middle (or nothing marked) 0. */
function attributeUnit(level: AttributeLevel | undefined): number {
  if (level === 'high') return 1;
  if (level === 'low') return -1;
  return 0;
}

/**
 * A player's strength (2/12, Ángela's idea: the rating as a multiplier): the rating, moved a little
 * by the attributes. A high in pace adds 4% of the rating, in passing 3%, in vision 2%; a low takes
 * as much. In hundredths of a rating point and whole, so a team's sum never depends on the order.
 */
function strengthUnits(player: Person): number {
  const percent =
    100 +
    ATTRIBUTE_KEYS.reduce(
      (sum, key) => sum + STRENGTH_PERCENT_PER_IMPORTANCE * ATTRIBUTE_IMPORTANCE[key] * attributeUnit(player.attributes?.[key]),
      0,
    );
  return Math.round(player.rating * percent);
}

/** The teams someone plays in: their teams and their main one, like a team's squad in a match. */
function teamsOfPlayer(player: Person): ReadonlySet<string> {
  return new Set([...(player.teams ?? []), ...(player.primaryTeam ? [player.primaryTeam] : [])].filter(Boolean));
}

/**
 * Teammates on one side (Sprint 11): the pairs of its players who share a team, once even when
 * they share two, and per team with two or more of them there, who they are (in the side's order).
 */
export function teammatesOn(players: readonly Person[]): { pairs: number; groups: { teamId: string; ids: string[] }[] } {
  const teams = players.map(teamsOfPlayer);
  let pairs = 0;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      if ([...teams[i]].some((teamId) => teams[j].has(teamId))) pairs += 1;
    }
  }
  const byTeam = new Map<string, string[]>();
  players.forEach((player, index) => {
    for (const teamId of teams[index]) byTeam.set(teamId, [...(byTeam.get(teamId) ?? []), player.id]);
  });
  const groups = [...byTeam.entries()]
    .filter(([, ids]) => ids.length >= 2)
    .map(([teamId, ids]) => ({ teamId, ids }))
    .sort((a, b) => b.ids.length - a.ids.length || a.teamId.localeCompare(b.teamId));
  return { pairs, groups };
}

function calculateTeamStats(players: Person[]): TeamStats {
  const attributes = Object.fromEntries(
    ATTRIBUTE_KEYS.map((key) => [key, players.reduce((sum, player) => sum + attributeUnit(player.attributes?.[key]), 0)]),
  ) as Record<keyof Attributes, number>;
  const teammatePairs = teammatesOn(players).pairs;
  return {
    rating: players.reduce((sum, player) => sum + player.rating, 0),
    strength: players.reduce((sum, player) => sum + strengthUnits(player), 0) + TEAMMATE_PAIR_UNITS * teammatePairs,
    teammatePairs,
    attributes,
  };
}

function calculateTeamPowerFromStats(stats: TeamStats): number {
  return stats.strength / 100;
}

/**
 * A team's Power: the strength of its players added up (2/12), plus a little for each pair who
 * know each other from a team (Sprint 11). «Stronger» means this in the whole app: the owner bias,
 * the result's Power, and the side «Is the app right?» favours.
 */
export function calculateTeamPower(players: Person[]): number {
  return calculateTeamPowerFromStats(calculateTeamStats(players));
}

function countRole(players: Person[], role: Person['role']): number {
  return players.reduce((total, player) => total + (player.role === role ? 1 : 0), 0);
}

function getTeamGKProfile(players: Person[]): TeamGKProfile {
  let gkRoleCount = 0;
  let goodCount = 0;
  let lowCount = 0;
  let noCount = 0;

  for (const player of players) {
    if (player.role === 'GK') gkRoleCount++;

    if (player.gkWillingness === 'good') {
      goodCount++;
      continue;
    }

    if (player.gkWillingness === 'low') {
      lowCount++;
      continue;
    }

    noCount++;
  }

  return {
    gkRoleCount,
    goodCount,
    lowCount,
    noCount,
    capableCount: goodCount + lowCount,
  };
}

function getTeamGKScoreBreakdown(profile: TeamGKProfile): TeamGKScoreBreakdown {
  const needsEmergency = profile.gkRoleCount === 0;
  if (!needsEmergency) {
    return {
      needsEmergency: false,
      goodBonus: 0,
      missingCapable: 0,
      shortagePenalty: 0,
      adjustment: 0,
    };
  }

  const goodBonus = profile.goodCount * GOOD_GK_EMERGENCY_BONUS;
  const missingCapable = Math.max(0, REQUIRED_GK_CAPABLE_WHEN_NO_GK - profile.capableCount);
  const shortagePenalty = missingCapable * MISSING_GK_CAPABLE_PENALTY;

  return {
    needsEmergency: true,
    goodBonus,
    missingCapable,
    shortagePenalty,
    adjustment: goodBonus - shortagePenalty,
  };
}

function getGKPreferenceBreakdown(team1Profile: TeamGKProfile, team2Profile: TeamGKProfile): GKPreferenceBreakdown {
  const team1 = getTeamGKScoreBreakdown(team1Profile);
  const team2 = getTeamGKScoreBreakdown(team2Profile);

  return {
    applies: team1.needsEmergency || team2.needsEmergency,
    adjustment: team1.adjustment + team2.adjustment,
    team1,
    team2,
  };
}

function getAttPreferenceBreakdown(team1Players: Person[], team2Players: Person[]): AttPreferenceBreakdown {
  const team1Att = countRole(team1Players, 'ATT');
  const team2Att = countRole(team2Players, 'ATT');
  const team1Def = countRole(team1Players, 'DEF');
  const team2Def = countRole(team2Players, 'DEF');
  const totalAtt = team1Att + team2Att;

  let adjustment = -Math.abs(team1Att - team2Att) * ATT_IMBALANCE_WEIGHT;
  let overloadedTeam: AttPreferenceBreakdown['overloadedTeam'] = 'Even';
  let overloadedDefCount: number | null = null;

  if (totalAtt >= 5) {
    if (team1Att > team2Att) {
      overloadedTeam = 'T1';
      overloadedDefCount = team1Def;
    } else if (team2Att > team1Att) {
      overloadedTeam = 'T2';
      overloadedDefCount = team2Def;
    }

    if (overloadedTeam !== 'Even') {
      adjustment +=
        (overloadedDefCount ?? 0) > 0 ? ATT_OVERLOAD_WITH_DEF_REWARD : -ATT_OVERLOAD_WITHOUT_DEF_PENALTY;
    }
  }

  return {
    adjustment,
    totalAtt,
    team1Att,
    team2Att,
    overloadedTeam,
    overloadedDefCount,
  };
}

// ---------------------------------------------------------------------------
// Hard rules, expressed as violation counts so the fallback can rank splits.
// ---------------------------------------------------------------------------

function countAvoidViolations(players: Person[]): number {
  const ids = new Set(players.map((player) => player.id));
  let violations = 0;

  for (const player of players) {
    for (const avoidId of player.avoidsWith) {
      if (avoidId !== player.id && ids.has(avoidId)) violations++;
    }
  }

  return violations;
}

/** Splits the want links between selected players into mutual pairs and one-way links. */
function classifyWantLinks(players: Person[]): WantLinks {
  const byId = new Map(players.map((player) => [player.id, player]));
  const mutualPairs: [string, string][] = [];
  const oneWay: [string, string][] = [];
  const seenPairs = new Set<string>();

  for (const player of players) {
    for (const targetId of new Set(player.wantsWith)) {
      const target = byId.get(targetId);
      if (!target || target.id === player.id) continue;

      if (!target.wantsWith.includes(player.id)) {
        oneWay.push([player.id, targetId]);
        continue;
      }

      const pairKey = [player.id, targetId].sort().join('|');
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);
      mutualPairs.push([player.id, targetId]);
    }
  }

  return { mutualPairs, oneWay };
}

/** How many links end up with each player on a different team. */
function countSplitLinks(links: [string, string][], team1Ids: ReadonlySet<string>): number {
  return links.reduce((count, [a, b]) => count + (team1Ids.has(a) !== team1Ids.has(b) ? 1 : 0), 0);
}

function getWantsPreference(links: WantLinks, team1Ids: ReadonlySet<string>): WantsPreferenceBreakdown {
  const oneWayBroken = countSplitLinks(links.oneWay, team1Ids);

  return {
    applies: links.oneWay.length > 0,
    oneWayTotal: links.oneWay.length,
    oneWayBroken,
    adjustment: oneWayBroken === 0 ? 0 : -oneWayBroken * ONE_WAY_WANT_PENALTY,
  };
}

/** The second position the generator listens to: never FLEX and never the main one (hand-edited rows). */
export function getSecondPosition(player: Person): Role | undefined {
  const second = player.secondaryRole;
  return second && second !== 'FLEX' && second !== player.role ? second : undefined;
}

/** Plays this role on the team: as main position, or as second one unless they are in goal. */
function coversRole(player: Person, role: CoverRole): boolean {
  return player.role === role || (player.role !== 'GK' && getSecondPosition(player) === role);
}

function playsAsSecond(player: Person, role: CoverRole): boolean {
  return player.role !== role && coversRole(player, role);
}

function getCoverContext(players: Person[]): CoverContext {
  const context = {} as CoverContext;
  for (const role of COVER_ROLES) {
    const secondary = players.filter((player) => playsAsSecond(player, role)).length;
    context[role] = { secondary, capable: countRole(players, role) + secondary };
  }
  return context;
}

function getCoverPreference(team1: Person[], team2: Person[], context: CoverContext): CoverPreferenceBreakdown {
  const roles: CoverRoleBreakdown[] = [];

  for (const role of COVER_ROLES) {
    const { secondary, capable } = context[role];
    if (secondary === 0) continue;

    const team1Covered = team1.some((player) => coversRole(player, role));
    const team2Covered = team2.some((player) => coversRole(player, role));
    const uncovered = Number(!team1Covered) + Number(!team2Covered);
    // With fewer than two players who can play it, some team goes without whatever the split.
    const avoidable = Math.max(0, uncovered - Math.max(0, 2 - capable));
    roles.push({ role, team1Covered, team2Covered, avoidable, adjustment: avoidable === 0 ? 0 : -avoidable * COVER_PENALTY });
  }

  return { roles, adjustment: roles.reduce((sum, role) => sum + role.adjustment, 0) };
}

/** How much of a role a player brings, in halves: 2 as main position, 1 as second (never in goal). */
function roleHalves(player: Person, role: CoverRole): number {
  if (player.role === role) return 2;
  return playsAsSecond(player, role) ? SECOND_POSITION_HALVES : 0;
}

function sideRoleHalves(players: Person[], role: CoverRole): number {
  return players.reduce((sum, player) => sum + roleHalves(player, role), 0);
}

function roleGapExcess(team1Halves: number, team2Halves: number): number {
  return Math.max(0, Math.abs(team1Halves - team2Halves) - ROLE_GAP_FREE_HALVES);
}

/**
 * Only the roles someone among the ten plays as second position. With one of them, some split of the
 * ten always leaves at most half a point of gap, which is free (checked on every mix of main, second
 * and no positions). The rules can still rule those splits out (mutual wants that tie the defenders
 * together, say): then every allowed split pays, and the order does not change.
 */
function getRolesPreference(team1: Person[], team2: Person[], cover: CoverContext): RolesPreferenceBreakdown {
  const roles: RoleWeightBreakdown[] = [];

  for (const role of COVER_ROLES) {
    if (cover[role].secondary === 0) continue;

    const team1Halves = sideRoleHalves(team1, role);
    const team2Halves = sideRoleHalves(team2, role);
    const excessHalves = roleGapExcess(team1Halves, team2Halves);
    roles.push({
      role,
      team1Halves,
      team2Halves,
      excessHalves,
      adjustment: excessHalves === 0 ? 0 : -excessHalves * ROLE_GAP_POINTS_PER_HALF,
    });
  }

  return { roles, adjustment: roles.reduce((sum, role) => sum + role.adjustment, 0) };
}

function countRoleSpreadViolations(team1: Person[], team2: Person[], totalDefCount: number): number {
  let violations = 0;

  // With exactly 2 DEF selected, they must be split 1/1.
  if (totalDefCount === 2 && (countRole(team1, 'DEF') !== 1 || countRole(team2, 'DEF') !== 1)) {
    violations++;
  }

  // ATT must be spread evenly enough: abs(T1 ATT - T2 ATT) <= 1.
  violations += Math.max(0, Math.abs(countRole(team1, 'ATT') - countRole(team2, 'ATT')) - 1);

  return violations;
}

function countRoleLimitViolations(players: Person[], profile: TeamGKProfile): number {
  const missingKeepers =
    profile.gkRoleCount === 0 ? Math.max(0, REQUIRED_GK_CAPABLE_WHEN_NO_GK - profile.capableCount) : 0;

  return (
    Math.max(0, profile.gkRoleCount - MAX_GK) +
    Math.max(0, countRole(players, 'DEF') - MAX_DEF) +
    missingKeepers
  );
}

function isOwnerBiasValid(
  team1Players: Person[],
  team2Players: Person[],
  team1Power: number,
  team2Power: number,
  owner: Person | undefined,
): boolean {
  if (!owner) return true;

  const ownerInTeam1 = team1Players.some((player) => player.id === owner.id);
  const ownerInTeam2 = team2Players.some((player) => player.id === owner.id);
  if (!ownerInTeam1 && !ownerInTeam2) return true;

  return ownerInTeam1 ? team1Power <= team2Power : team2Power <= team1Power;
}

/**
 * The owner's margin (2/12): how much weaker her side is, and what it lacks to reach OWNER_MARGIN.
 * The shortfall stops at the margin itself: a side stronger than the other already breaks the
 * owner bias, a hard rule, and a split measured by hand should not lose more for it here.
 */
function getOwnerPreference(
  teamAPlayers: Person[],
  teamBPlayers: Person[],
  statsA: TeamStats,
  statsB: TeamStats,
  owner: Person | undefined,
): OwnerPreferenceBreakdown {
  const inA = Boolean(owner) && teamAPlayers.some((player) => player.id === owner?.id);
  const inB = Boolean(owner) && teamBPlayers.some((player) => player.id === owner?.id);
  if (!inA && !inB) return { applies: false, margin: 0, shortfall: 0, adjustment60: 0 };

  const margin = inA ? statsB.strength - statsA.strength : statsA.strength - statsB.strength;
  const wanted = OWNER_MARGIN * 100;
  const shortfall = Math.min(wanted, Math.max(0, wanted - margin));
  // Hundredths of Power times the points per Power point, in sixtieths: 20 × 60 / 100 = 12 each
  // (0, not −0, when nothing is short).
  return { applies: true, margin, shortfall, adjustment60: shortfall === 0 ? 0 : -(OWNER_MARGIN_POINTS * 60 * shortfall) / 100 };
}

function isStrictSplit(evaluation: SplitEvaluation): boolean {
  return FALLBACK_VIOLATION_PRIORITY.every((key) => evaluation.violations[key] === 0);
}

// ---------------------------------------------------------------------------
// Scoring and split evaluation
// ---------------------------------------------------------------------------

function getCombinations<T>(arr: T[], k: number): T[][] {
  const result: T[][] = [];

  function backtrack(start: number, current: T[]) {
    if (current.length === k) {
      result.push([...current]);
      return;
    }

    for (let i = start; i < arr.length; i++) {
      current.push(arr[i]);
      backtrack(i + 1, current);
      current.pop();
    }
  }

  backtrack(0, []);
  return result;
}

/** Points of score per point of Power gap between the teams. */
export const POWER_GAP_POINTS = 10;
/**
 * Points of score per high (or low) of gap in an attribute of importance 1.5; the others in
 * proportion: pace and stamina 3.3, vision and grit 1.7 (2/12).
 */
export const STYLE_GAP_POINTS = 2.5;

interface BalanceTerms {
  /** The Power gap, in rating points, and what it takes off. */
  powerDiff: number;
  powerPenalty: number;
  /** Each attribute's gap (highs minus lows) times its importance, added up, and what it takes off. */
  styleGap: number;
  stylePenalty: number;
  /** 100 minus both, in sixtieths of a point, so the score is exact. */
  balance60: number;
}

/**
 * How even two teams are before the keepers, ATT, wants and cover (2/12): the Power gap, and how
 * each attribute is shared, once each and by its importance. Before, pace, stamina and defense
 * were counted two or three times, so a split with all the speed on one side read «very uneven»
 * even with the ratings level.
 */
function balanceTerms(stats1: TeamStats, stats2: TeamStats): BalanceTerms {
  const powerGap = Math.abs(stats1.strength - stats2.strength); // hundredths
  // Importance × gap in halves (1.5 → 3), whole.
  const styleHalves = ATTRIBUTE_KEYS.reduce(
    (sum, key) => sum + 2 * ATTRIBUTE_IMPORTANCE[key] * Math.abs(stats1.attributes[key] - stats2.attributes[key]),
    0,
  );
  // In sixtieths: the Power gap costs POWER_GAP_POINTS per rating point (units are hundredths), and
  // a style half costs STYLE_GAP_POINTS / 1.5 / 2 = 5/6 of a point.
  const powerPenalty60 = (POWER_GAP_POINTS * 60 * powerGap) / 100;
  const stylePenalty60 = (STYLE_GAP_POINTS * 60 * styleHalves) / 3;
  return {
    powerDiff: powerGap / 100,
    powerPenalty: powerPenalty60 / 60,
    styleGap: styleHalves / 2,
    stylePenalty: stylePenalty60 / 60,
    balance60: POINTS.RATING_BALANCE_BASE * 60 - powerPenalty60 - stylePenalty60,
  };
}

function getSortedTeamKey(players: Person[]): string {
  return players
    .map((player) => player.id)
    .sort((a, b) => a.localeCompare(b))
    .join(',');
}

function canonicalizeTeams(
  teamAPlayers: Person[],
  teamBPlayers: Person[],
  statsA: TeamStats,
  statsB: TeamStats,
): {
  team1Players: Person[];
  team2Players: Person[];
  stats1: TeamStats;
  stats2: TeamStats;
  displayKey: string;
} {
  const teamAKey = getSortedTeamKey(teamAPlayers);
  const teamBKey = getSortedTeamKey(teamBPlayers);

  if (teamAKey <= teamBKey) {
    return {
      team1Players: teamAPlayers,
      team2Players: teamBPlayers,
      stats1: statsA,
      stats2: statsB,
      displayKey: `${teamAKey}|${teamBKey}`,
    };
  }

  return {
    team1Players: teamBPlayers,
    team2Players: teamAPlayers,
    stats1: statsB,
    stats2: statsA,
    displayKey: `${teamBKey}|${teamAKey}`,
  };
}

/**
 * Scores one split. The generator lets the order of the ids decide which team is Team 1, so the
 * same split always reads the same; a split someone built by hand keeps its sides (keepSides).
 */
function evaluateSplit(
  teamAPlayers: Person[],
  teamBPlayers: Person[],
  context: SplitContext,
  keepSides = false,
): SplitEvaluation {
  const statsA = calculateTeamStats(teamAPlayers);
  const statsB = calculateTeamStats(teamBPlayers);
  const ownerBiasValid = isOwnerBiasValid(
    teamAPlayers,
    teamBPlayers,
    calculateTeamPowerFromStats(statsA),
    calculateTeamPowerFromStats(statsB),
    context.owner,
  );

  const canonical = keepSides
    ? {
        team1Players: teamAPlayers,
        team2Players: teamBPlayers,
        stats1: statsA,
        stats2: statsB,
        displayKey: `${getSortedTeamKey(teamAPlayers)}|${getSortedTeamKey(teamBPlayers)}`,
      }
    : canonicalizeTeams(teamAPlayers, teamBPlayers, statsA, statsB);
  const team1Ids = new Set(canonical.team1Players.map((player) => player.id));
  const team1GKProfile = getTeamGKProfile(canonical.team1Players);
  const team2GKProfile = getTeamGKProfile(canonical.team2Players);
  const gkPreference = getGKPreferenceBreakdown(team1GKProfile, team2GKProfile);
  const attPreference = getAttPreferenceBreakdown(canonical.team1Players, canonical.team2Players);
  const wantsPreference = getWantsPreference(context.wantLinks, team1Ids);
  const coverPreference = getCoverPreference(canonical.team1Players, canonical.team2Players, context.cover);
  const rolesPreference = getRolesPreference(canonical.team1Players, canonical.team2Players, context.cover);
  const ownerPreference = getOwnerPreference(teamAPlayers, teamBPlayers, statsA, statsB, context.owner);
  // In whole sixtieths, so the same split always scores exactly the same. The keepers and the ATT
  // are part of how even the teams are; the one-way wants, the cover, defense and attack by side
  // and the owner's margin are preferences, which only the ranking counts.
  const level60 = balanceTerms(canonical.stats1, canonical.stats2).balance60 + 60 * (gkPreference.adjustment + attPreference.adjustment);
  const preferences60 =
    60 * (wantsPreference.adjustment + coverPreference.adjustment + rolesPreference.adjustment) + ownerPreference.adjustment60;
  const level = level60 / 60;
  const score = (level60 + preferences60) / 60;
  const social = calculateSocialSatisfaction(canonical.team1Players, canonical.team2Players);

  return {
    level,
    team1Players: canonical.team1Players,
    team2Players: canonical.team2Players,
    stats1: canonical.stats1,
    stats2: canonical.stats2,
    team1GKProfile,
    team2GKProfile,
    gkPreference,
    attPreference,
    wantsPreference,
    coverPreference,
    rolesPreference,
    ownerPreference,
    social,
    score,
    socialPct: social.percentage,
    ratingDiff: Math.abs(canonical.stats1.rating - canonical.stats2.rating),
    displayKey: canonical.displayKey,
    violations: {
      avoids: countAvoidViolations(canonical.team1Players) + countAvoidViolations(canonical.team2Players),
      wants: countSplitLinks(context.wantLinks.mutualPairs, team1Ids),
      ownerBias: ownerBiasValid ? 0 : 1,
      roleSpread: countRoleSpreadViolations(canonical.team1Players, canonical.team2Players, context.totalDefCount),
      roleLimits:
        countRoleLimitViolations(canonical.team1Players, team1GKProfile) +
        countRoleLimitViolations(canonical.team2Players, team2GKProfile),
    },
  };
}

/** What every split of these players is measured against. */
function buildSplitContext(players: Person[]): SplitContext {
  return {
    owner: players.find((player) => player.id === OWNER_ID),
    totalDefCount: countRole(players, 'DEF'),
    wantLinks: classifyWantLinks(players),
    cover: getCoverContext(players),
  };
}

/** Evaluates every 5v5 split once (126 splits for 10 players). */
function evaluateAllSplits(players: Person[]): SplitEvaluation[] {
  const [anchor, ...rest] = players;
  const context = buildSplitContext(players);

  return getCombinations(rest, TEAM_SIZE - 1).map((partners) => {
    const teamAIds = new Set([anchor.id, ...partners.map((player) => player.id)]);
    const teamAPlayers = players.filter((player) => teamAIds.has(player.id));
    const teamBPlayers = players.filter((player) => !teamAIds.has(player.id));
    return evaluateSplit(teamAPlayers, teamBPlayers, context);
  });
}

/**
 * Best split first: higher score, then higher social satisfaction (wants and avoids met),
 * then smaller rating gap, then a fixed order by ids so the result never depends on input order.
 */
export function compareSplitsByBalance(a: RankableSplit, b: RankableSplit): number {
  if (a.score !== b.score) {
    return b.score - a.score;
  }

  if (a.socialPct !== b.socialPct) {
    return b.socialPct - a.socialPct;
  }

  if (a.ratingDiff !== b.ratingDiff) {
    return a.ratingDiff - b.ratingDiff;
  }

  return a.displayKey.localeCompare(b.displayKey);
}

function compareByFewestViolations(a: SplitEvaluation, b: SplitEvaluation): number {
  for (const key of FALLBACK_VIOLATION_PRIORITY) {
    if (a.violations[key] !== b.violations[key]) {
      return a.violations[key] - b.violations[key];
    }
  }

  return compareSplitsByBalance(a, b);
}

// ---------------------------------------------------------------------------
// Social helpers
// ---------------------------------------------------------------------------

function calculateSocialSatisfaction(team1: Person[], team2: Person[]): SocialSatisfaction {
  const allPlayers = [...team1, ...team2];
  const allIds = new Set(allPlayers.map((p) => p.id));
  const team1Ids = new Set(team1.map((p) => p.id));
  const inSameTeam = (id1: string, id2: string) => team1Ids.has(id1) === team1Ids.has(id2);
  let totalWants = 0;
  let metWants = 0;
  let totalDislikes = 0;
  let metDislikes = 0;

  allPlayers.forEach((p) => {
    p.wantsWith.forEach((targetId) => {
      if (allIds.has(targetId)) {
        totalWants++;
        if (inSameTeam(p.id, targetId)) {
          metWants++;
        }
      }
    });

    p.avoidsWith.forEach((targetId) => {
      if (allIds.has(targetId)) {
        totalDislikes++;
        if (!inSameTeam(p.id, targetId)) {
          metDislikes++;
        }
      }
    });
  });

  const totalRelationships = totalWants + totalDislikes;
  const totalMet = metWants + metDislikes;

  return {
    wantsMet: metWants,
    wantsTotal: totalWants,
    dislikesMet: metDislikes,
    dislikesTotal: totalDislikes,
    met: totalMet,
    total: totalRelationships,
    percentage: totalRelationships === 0 ? 100 : Math.round((totalMet / totalRelationships) * 100),
  };
}

/**
 * Lists wants/avoids links between selected players, filtered by whether both ends
 * are in the same team. Mutual links are listed once.
 */
/** The links on the same team (or across), each once, with the ids of the two it joins. */
function listLinkPairs(
  team1: Person[],
  team2: Person[],
  linkKey: 'wantsWith' | 'avoidsWith',
  sameTeam: boolean,
  only?: 'mutual' | 'oneWay',
): { link: LinkRef; ids: [string, string] }[] {
  const allPlayers = [...team1, ...team2];
  const byId = new Map(allPlayers.map((player) => [player.id, player]));
  const team1Ids = new Set(team1.map((player) => player.id));
  const processed = new Set<string>();
  const links: { link: LinkRef; ids: [string, string] }[] = [];

  for (const source of allPlayers) {
    for (const targetId of source[linkKey]) {
      const target = byId.get(targetId);
      if (!target) continue;
      if ((team1Ids.has(source.id) === team1Ids.has(targetId)) !== sameTeam) continue;

      const isMutual = target[linkKey].includes(source.id);
      if ((only === 'mutual' && !isMutual) || (only === 'oneWay' && isMutual)) continue;
      const pairKey = isMutual ? [source.id, targetId].sort().join('|') : `${source.id}->${targetId}`;
      if (processed.has(pairKey)) continue;
      processed.add(pairKey);
      links.push({ link: { from: source.nickname, to: target.nickname, mutual: isMutual }, ids: [source.id, targetId] });
    }
  }

  return links;
}

function listLinks(
  team1: Person[],
  team2: Person[],
  linkKey: 'wantsWith' | 'avoidsWith',
  sameTeam: boolean,
  only?: 'mutual' | 'oneWay',
): LinkRef[] {
  return listLinkPairs(team1, team2, linkKey, sameTeam, only).map(({ link }) => link);
}

function formatLink(link: LinkRef, arrows: { oneWay: string; mutual: string }): string {
  return `${link.from} ${link.mutual ? arrows.mutual : arrows.oneWay} ${link.to}`;
}

/** The same links as text, with the mutual arrow for mutual ones. */
function describeLinks(
  team1: Person[],
  team2: Person[],
  linkKey: 'wantsWith' | 'avoidsWith',
  sameTeam: boolean,
  arrows: { oneWay: string; mutual: string },
  only?: 'mutual' | 'oneWay',
): string[] {
  return listLinks(team1, team2, linkKey, sameTeam, only).map((link) => formatLink(link, arrows));
}

const WANTS_ARROWS = { oneWay: '->', mutual: '<->' };
const AVOIDS_ARROWS = { oneWay: '!>', mutual: '<!>' };

function getMetRelationshipDetails(team1: Person[], team2: Person[]): string {
  const metLinks = describeLinks(team1, team2, 'wantsWith', true, WANTS_ARROWS);
  return metLinks.length > 0 ? metLinks.join(', ') : 'No met links';
}

function getMetDislikeDetails(team1: Person[], team2: Person[]): string {
  const metDislikes = describeLinks(team1, team2, 'avoidsWith', false, AVOIDS_ARROWS);
  return metDislikes.length > 0 ? metDislikes.join(', ') : 'No met dislikes';
}

/** Groups of selected players chained together by mutual wants, the only wants that are a rule. */
function getMutualWantGroups(players: Person[], mutualPairs: [string, string][]): Person[][] {
  const parent = new Map(players.map((player) => [player.id, player.id]));
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root) as string;
    return root;
  };

  for (const [a, b] of mutualPairs) {
    parent.set(find(a), find(b));
  }

  const groups = new Map<string, Person[]>();
  for (const player of players) {
    const root = find(player.id);
    groups.set(root, [...(groups.get(root) ?? []), player]);
  }

  return [...groups.values()].filter((group) => group.length > 1);
}

// ---------------------------------------------------------------------------
// Analysis text
// ---------------------------------------------------------------------------

function formatScoreAdjustment(value: number): string {
  if (value > 0) return `+${value}`;
  return `${value}`;
}

function formatLineup(players: Person[]): string {
  const sortedPlayers = [...players].sort((a, b) => {
    const roleDiff = ROLE_PRIORITY[a.role] - ROLE_PRIORITY[b.role];
    if (roleDiff !== 0) return roleDiff;
    return a.nickname.localeCompare(b.nickname);
  });

  return sortedPlayers.map((player) => `[${player.role}] ${player.nickname}`).join(' ');
}

function formatTeamGKEmergencyLine(
  label: 'T1' | 'T2',
  profile: TeamGKProfile,
  scoreBreakdown: TeamGKScoreBreakdown,
): string {
  if (!scoreBreakdown.needsEmergency) {
    return `- ${label} GK: real GK present (${profile.gkRoleCount}); emergency keepers not needed.`;
  }

  const status =
    scoreBreakdown.missingCapable === 0
      ? 'PASS'
      : `FAIL, missing ${scoreBreakdown.missingCapable} capable keeper${scoreBreakdown.missingCapable === 1 ? '' : 's'}`;

  return `- ${label} emergency GK: no GK role; capable ${profile.capableCount}/${REQUIRED_GK_CAPABLE_WHEN_NO_GK} (good=${profile.goodCount}, low=${profile.lowCount}, no=${profile.noCount}); ${status}; good bonus ${formatScoreAdjustment(scoreBreakdown.goodBonus)}, shortage penalty ${formatScoreAdjustment(-scoreBreakdown.shortagePenalty)}, adjustment ${formatScoreAdjustment(scoreBreakdown.adjustment)}.`;
}

function createGKEmergencyAnalysisBlock(
  team1Profile: TeamGKProfile,
  team2Profile: TeamGKProfile,
  gkPreference: GKPreferenceBreakdown,
): string {
  const emergencyPass = gkPreference.team1.missingCapable === 0 && gkPreference.team2.missingCapable === 0;
  const status = emergencyPass
    ? 'PASS (emergency GK condition satisfied).'
    : `FAIL (teams without GK role must have >= ${REQUIRED_GK_CAPABLE_WHEN_NO_GK} capable keepers).`;
  const scoreLine = gkPreference.applies
    ? `\n- GK score adjustment: ${formatScoreAdjustment(gkPreference.adjustment)}.`
    : '';

  return `- Rule when no GK role: each team needs >= ${REQUIRED_GK_CAPABLE_WHEN_NO_GK} capable keepers (good + low).
${formatTeamGKEmergencyLine('T1', team1Profile, gkPreference.team1)}
${formatTeamGKEmergencyLine('T2', team2Profile, gkPreference.team2)}
- Status: ${status}${scoreLine}`;
}

function createAnalysisExplanation(evaluation: SplitEvaluation, fallbackSection?: string): string {
  const {
    score,
    stats1,
    stats2,
    team1Players,
    team2Players,
    team1GKProfile,
    team2GKProfile,
    gkPreference,
    attPreference,
    wantsPreference,
    coverPreference,
    rolesPreference,
    ownerPreference,
    social: socialSat,
  } = evaluation;

  const getFavored = (team1Value: number, team2Value: number): 'T1' | 'T2' | 'Even' => {
    if (team1Value > team2Value) return 'T1';
    if (team2Value > team1Value) return 'T2';
    return 'Even';
  };

  const fmt = (value: number): string => {
    return Number.isInteger(value) ? value.toString() : value.toFixed(1);
  };

  const ratingDiff = Math.abs(stats1.rating - stats2.rating);
  const ratingFavored = getFavored(stats1.rating, stats2.rating);
  const power1 = calculateTeamPowerFromStats(stats1);
  const power2 = calculateTeamPowerFromStats(stats2);
  const balance = balanceTerms(stats1, stats2);
  const scoreRebuilt =
    POINTS.RATING_BALANCE_BASE -
    balance.powerPenalty -
    balance.stylePenalty +
    gkPreference.adjustment +
    attPreference.adjustment +
    wantsPreference.adjustment +
    coverPreference.adjustment +
    rolesPreference.adjustment +
    ownerPreference.adjustment60 / 60;
  const ownerLine = ownerPreference.applies
    ? `\n- Owner margin (preference, ${formatScoreAdjustment(-OWNER_MARGIN_POINTS)} per point of Power short of ${OWNER_MARGIN}): ${fmt(ownerPreference.margin / 100)}, adjustment ${formatScoreAdjustment(ownerPreference.adjustment60 / 60)}.`
    : '';
  const attributeLines = ATTRIBUTE_KEYS.map((key) => {
    const name = key.charAt(0).toUpperCase() + key.slice(1);
    const value1 = stats1.attributes[key];
    const value2 = stats2.attributes[key];
    return `- ${name} (importance ${ATTRIBUTE_IMPORTANCE[key]}): T1 (${value1}) vs T2 (${value2}) -> Diff: ${Math.abs(value1 - value2)} -> Favors: ${getFavored(value1, value2)}`;
  }).join('\n');

  // The label describes how even the teams are, so it leaves out the preferences.
  const balanceScore = evaluation.level;
  const scoreLabel =
    balanceScore >= 70
      ? 'highly balanced'
      : balanceScore >= 40
        ? 'balanced'
        : balanceScore >= 0
          ? 'playable but imbalanced'
          : 'imbalanced';
  const scoreStatus =
    wantsPreference.oneWayBroken > 0
      ? `${scoreLabel}; ${wantsPreference.oneWayBroken} broken one-way want${wantsPreference.oneWayBroken === 1 ? '' : 's'} ${formatScoreAdjustment(wantsPreference.adjustment)}`
      : scoreLabel;

  const oneWayLines = wantsPreference.applies
    ? [
        `\n- One-way wants (preference, ${formatScoreAdjustment(-ONE_WAY_WANT_PENALTY)} each if broken): kept ${wantsPreference.oneWayTotal - wantsPreference.oneWayBroken}/${wantsPreference.oneWayTotal}.`,
        wantsPreference.oneWayBroken > 0
          ? `\n- Broken one-way wants: ${describeLinks(team1Players, team2Players, 'wantsWith', false, WANTS_ARROWS, 'oneWay').join(', ')}`
          : '',
      ].join('')
    : '';

  const gkAnalysisBlock = createGKEmergencyAnalysisBlock(team1GKProfile, team2GKProfile, gkPreference);

  const attSpreadStatus = Math.abs(attPreference.team1Att - attPreference.team2Att) <= 1 ? 'passed' : 'broken';
  const attPreferenceLine =
    attPreference.totalAtt >= 5 && attPreference.overloadedTeam !== 'Even'
      ? `- ATT score preference: hard spread ${attSpreadStatus}, total ATT ${attPreference.totalAtt}, split T1 ${attPreference.team1Att} / T2 ${attPreference.team2Att}; overloaded side ${attPreference.overloadedTeam} has DEF=${attPreference.overloadedDefCount ?? 0}, adjustment ${formatScoreAdjustment(attPreference.adjustment)}.`
      : `- ATT score preference: hard spread ${attSpreadStatus}, total ATT ${attPreference.totalAtt}, split T1 ${attPreference.team1Att} / T2 ${attPreference.team2Att}, adjustment ${formatScoreAdjustment(attPreference.adjustment)}.`;

  const coverLines = coverPreference.roles
    .map(
      (cover) =>
        `\n- ${cover.role} cover (second positions, ${formatScoreAdjustment(-COVER_PENALTY)} per team left without one): T1 ${cover.team1Covered ? 'covered' : 'not covered'}, T2 ${cover.team2Covered ? 'covered' : 'not covered'}, adjustment ${formatScoreAdjustment(cover.adjustment)}.`,
    )
    .join('');
  const roleLines = rolesPreference.roles
    .map(
      (entry) =>
        `\n- ${entry.role} by side (main 1, second position ${SECOND_POSITION_WEIGHT}; preference, ${formatScoreAdjustment(-ROLE_GAP_POINTS)} per point of gap beyond ${ROLE_GAP_FREE}): T1 ${fmt(entry.team1Halves / 2)} vs T2 ${fmt(entry.team2Halves / 2)}, adjustment ${formatScoreAdjustment(entry.adjustment)}.`,
    )
    .join('');

  const fallbackBlock = fallbackSection ? `\n\n[Fallback]\n${fallbackSection}` : '';

  return `Analysis (Score: ${Math.round(score)})${fallbackBlock}

[Details]
- Score formula: ${POINTS.RATING_BALANCE_BASE} - power(${fmt(balance.powerDiff)}x${POWER_GAP_POINTS}=${fmt(balance.powerPenalty)}) - styles(${fmt(balance.styleGap)} by importance=${fmt(balance.stylePenalty)})${gkPreference.applies ? ` + gkPref(${formatScoreAdjustment(gkPreference.adjustment)})` : ''} + attPref(${formatScoreAdjustment(attPreference.adjustment)})${wantsPreference.applies ? ` + wantsPref(${formatScoreAdjustment(wantsPreference.adjustment)})` : ''}${coverPreference.roles.length > 0 ? ` + coverPref(${formatScoreAdjustment(coverPreference.adjustment)})` : ''}${rolesPreference.roles.length > 0 ? ` + rolesPref(${formatScoreAdjustment(rolesPreference.adjustment)})` : ''}${ownerPreference.applies ? ` + ownerPref(${formatScoreAdjustment(ownerPreference.adjustment60 / 60)})` : ''} = ${fmt(scoreRebuilt)}.
- Current score status: ${Math.round(score)} (${scoreStatus}).${ownerLine}
- Favors marker: each balance line shows Favors: T1, T2, or Even.

[Balance]
- Power (the ratings, each moved by its attributes): T1 (${fmt(power1)}) vs T2 (${fmt(power2)}) -> Diff: ${fmt(balance.powerDiff)} -> Favors: ${getFavored(power1, power2)}${stats1.teammatePairs + stats2.teammatePairs > 0 ? `\n- Teammates (pairs who share a team, +${TEAMMATE_PAIR_POWER} Power each, inside Power): T1 ${stats1.teammatePairs} vs T2 ${stats2.teammatePairs}` : ''}
- Rating: T1 (${stats1.rating}) vs T2 (${stats2.rating}) -> Diff: ${ratingDiff} -> Favors: ${ratingFavored}
${attributeLines}

[Emergency + ATT]
${gkAnalysisBlock}
${attPreferenceLine}${coverLines}${roleLines}

[Lineups]
- T1: ${formatLineup(team1Players)}
- T2: ${formatLineup(team2Players)}

[Social]
- Social Satisfaction: ${socialSat.percentage}% (Wants: ${socialSat.wantsMet}/${socialSat.wantsTotal}, Dislikes: ${socialSat.dislikesMet}/${socialSat.dislikesTotal})
- Met wants links: ${getMetRelationshipDetails(team1Players, team2Players)}${oneWayLines}
- Met dislikes links: ${getMetDislikeDetails(team1Players, team2Players)}`;
}

/** Why no split can satisfy every rule, from causes that can be checked up front. */
function diagnoseCauses(players: Person[]): FallbackCause[] {
  const causes: FallbackCause[] = [];
  const gkCount = countRole(players, 'GK');
  const defCount = countRole(players, 'DEF');

  if (gkCount > MAX_GK * 2) {
    causes.push({ kind: 'tooManyGK', count: gkCount, maxPerTeam: MAX_GK });
  }

  if (defCount > MAX_DEF * 2) {
    causes.push({ kind: 'tooManyDEF', count: defCount, maxPerTeam: MAX_DEF });
  }

  const teamsWithoutGK = Math.max(0, 2 - gkCount);
  const capableOutfield = players.filter((player) => player.role !== 'GK' && player.gkWillingness !== 'no').length;
  if (capableOutfield < teamsWithoutGK * REQUIRED_GK_CAPABLE_WHEN_NO_GK) {
    causes.push({
      kind: 'fewKeepers',
      gkCount,
      capable: capableOutfield,
      neededPerTeam: REQUIRED_GK_CAPABLE_WHEN_NO_GK,
    });
  }

  // Only mutual wants are a rule, so only they can make every split impossible.
  const wantsGroups = getMutualWantGroups(players, classifyWantLinks(players).mutualPairs);
  const groupIndexById = new Map<string, number>();
  wantsGroups.forEach((group, index) => {
    group.forEach((player) => groupIndexById.set(player.id, index));

    if (group.length > TEAM_SIZE) {
      causes.push({ kind: 'wantsChain', nicknames: group.map((player) => player.nickname), teamSize: TEAM_SIZE });
    }
  });

  const byId = new Map(players.map((player) => [player.id, player]));
  const reportedPairs = new Set<string>();
  for (const player of players) {
    for (const avoidId of player.avoidsWith) {
      const target = byId.get(avoidId);
      if (!target || target.id === player.id) continue;

      const group = groupIndexById.get(player.id);
      if (group === undefined || group !== groupIndexById.get(avoidId)) continue;

      const pairKey = [player.id, avoidId].sort().join('|');
      if (reportedPairs.has(pairKey)) continue;
      reportedPairs.add(pairKey);
      causes.push({ kind: 'avoidInChain', from: player.nickname, to: target.nickname });
    }
  }

  return causes;
}

function describeCause(cause: FallbackCause): string {
  switch (cause.kind) {
    case 'tooManyGK':
      return `${cause.count} GK selected: max ${cause.maxPerTeam} GK per team.`;
    case 'tooManyDEF':
      return `${cause.count} DEF selected: max ${cause.maxPerTeam} DEF per team.`;
    case 'fewKeepers':
      return `${cause.gkCount} GK selected and ${cause.capable} capable emergency keepers: each team without GK needs ${cause.neededPerTeam}.`;
    case 'wantsChain':
      return `Wants chain ${cause.nicknames.length} players together (${cause.nicknames.join(', ')}); a team has ${cause.teamSize} spots.`;
    case 'avoidInChain':
      return `${cause.from} avoids ${cause.to}, but wants links chain them into the same team.`;
  }
}

/** Every hard rule that applies to this selection, kept or broken in this split, in relax order. */
function getRuleStatuses(players: Person[], evaluation: SplitEvaluation): RuleStatus[] {
  const { team1Players, team2Players, violations } = evaluation;
  const status = (rule: HardRule, kept: boolean, issues: RuleIssue[]): RuleStatus => ({
    rule,
    kept,
    issues: kept ? [] : issues,
  });
  const statuses: RuleStatus[] = [];

  statuses.push(
    status(
      'avoids',
      violations.avoids === 0,
      listLinks(team1Players, team2Players, 'avoidsWith', true).map((link) => ({ kind: 'avoidTogether', link })),
    ),
  );

  // Only mutual wants are a rule; broken one-way wants show up under Social.
  statuses.push(
    status(
      'wants',
      violations.wants === 0,
      listLinks(team1Players, team2Players, 'wantsWith', false, 'mutual').map((link) => ({ kind: 'wantSplit', link })),
    ),
  );

  const owner = players.find((player) => player.id === OWNER_ID);
  if (owner) {
    statuses.push(
      status('ownerBias', violations.ownerBias === 0, [{ kind: 'ownerOnStronger', nickname: owner.nickname }]),
    );
  }

  const spreadIssues: RuleIssue[] = [];
  const team1Def = countRole(team1Players, 'DEF');
  const team2Def = countRole(team2Players, 'DEF');
  if (countRole(players, 'DEF') === 2 && (team1Def !== 1 || team2Def !== 1)) {
    spreadIssues.push({ kind: 'defSplit', team1: team1Def, team2: team2Def });
  }
  const team1Att = countRole(team1Players, 'ATT');
  const team2Att = countRole(team2Players, 'ATT');
  if (Math.abs(team1Att - team2Att) > 1) {
    spreadIssues.push({ kind: 'attSplit', team1: team1Att, team2: team2Att });
  }
  statuses.push(status('roleSpread', spreadIssues.length === 0, spreadIssues));

  const limitIssues: RuleIssue[] = [];
  const collectTeamLimits = (team: 'T1' | 'T2', teamPlayers: Person[], profile: TeamGKProfile) => {
    if (profile.gkRoleCount > MAX_GK) {
      limitIssues.push({ kind: 'tooManyGK', team, count: profile.gkRoleCount, max: MAX_GK });
    }
    const defCount = countRole(teamPlayers, 'DEF');
    if (defCount > MAX_DEF) limitIssues.push({ kind: 'tooManyDEF', team, count: defCount, max: MAX_DEF });
    if (profile.gkRoleCount === 0 && profile.capableCount < REQUIRED_GK_CAPABLE_WHEN_NO_GK) {
      limitIssues.push({
        kind: 'fewKeepers',
        team,
        capable: profile.capableCount,
        needed: REQUIRED_GK_CAPABLE_WHEN_NO_GK,
      });
    }
  };
  collectTeamLimits('T1', team1Players, evaluation.team1GKProfile);
  collectTeamLimits('T2', team2Players, evaluation.team2GKProfile);
  statuses.push(status('roleLimits', limitIssues.length === 0, limitIssues));

  // In the order the fallback keeps them (2/12), so what held and what broke read like that order.
  return statuses.sort((a, b) => FALLBACK_RULE_ORDER.indexOf(a.rule) - FALLBACK_RULE_ORDER.indexOf(b.rule));
}

function describeRuleIssue(issue: RuleIssue): string {
  switch (issue.kind) {
    case 'avoidTogether':
      return formatLink(issue.link, AVOIDS_ARROWS);
    case 'wantSplit':
      return formatLink(issue.link, WANTS_ARROWS);
    case 'ownerOnStronger':
      return `${issue.nickname} is on the stronger team`;
    case 'defSplit':
      return `DEF split T1 ${issue.team1} / T2 ${issue.team2}, 2 DEF must split 1/1`;
    case 'attSplit':
      return `ATT split T1 ${issue.team1} / T2 ${issue.team2}, max difference 1`;
    case 'tooManyGK':
      return `${issue.team} has ${issue.count} GK, max ${issue.max}`;
    case 'tooManyDEF':
      return `${issue.team} has ${issue.count} DEF, max ${issue.max}`;
    case 'fewKeepers':
      return `${issue.team} has no GK and ${issue.capable}/${issue.needed} capable keepers`;
  }
}

const RULE_TEXT: Record<HardRule, { label: string; separator: string }> = {
  avoids: { label: 'Avoids', separator: ', ' },
  wants: { label: 'Mutual wants', separator: ', ' },
  ownerBias: { label: 'Owner bias', separator: ', ' },
  roleSpread: { label: 'ATT/DEF spread', separator: '; ' },
  roleLimits: { label: 'GK/DEF limits', separator: '; ' },
};

function buildFallbackReport(players: Person[], evaluation: SplitEvaluation): FallbackReport {
  return { causes: diagnoseCauses(players), rules: getRuleStatuses(players, evaluation) };
}

function createFallbackSection(players: Person[], fallback: FallbackReport): string {
  const selectedGK = getTeamGKProfile(players);
  const lines = [
    '- FALLBACK USED: no split meets every rule, so the split that breaks the fewest rules was picked.',
    `- Kept first: ${FALLBACK_RULE_ORDER.map((rule) => RULE_TEXT[rule].label.toLowerCase()).join(' > ')} (the last gives way first).`,
    ...(fallback.causes.length > 0
      ? fallback.causes.map((cause) => `- Why: ${describeCause(cause)}`)
      : ['- Why: no single cause; the rules only conflict when combined.']),
  ];

  for (const { rule, kept, issues } of fallback.rules) {
    const { label, separator } = RULE_TEXT[rule];
    lines.push(
      kept ? `- ${label}: kept.` : `- ${label}: BROKEN (${issues.map(describeRuleIssue).join(separator)}).`,
    );
  }

  lines.push(
    `- Selected GK roles: ${selectedGK.gkRoleCount}; willingness good=${selectedGK.goodCount}, low=${selectedGK.lowCount}, no=${selectedGK.noCount}.`,
  );

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Analysis as data: what the app shows and translates
// ---------------------------------------------------------------------------

const ATTRIBUTE_ORDER: (keyof Attributes)[] = [
  'shooting',
  'control',
  'passing',
  'defense',
  'pace',
  'vision',
  'grit',
  'stamina',
];

function getFavoredSide(team1Value: number, team2Value: number): Favors {
  if (team1Value > team2Value) return 'T1';
  if (team2Value > team1Value) return 'T2';
  return 'Even';
}

function getBalanceLabel(balanceScore: number): BalanceLabel {
  if (balanceScore >= 70) return 'highlyBalanced';
  if (balanceScore >= 40) return 'balanced';
  if (balanceScore >= 0) return 'playable';
  // Five levels since 1/12 (Ángela asked how much is too much): the cut at -100 is a first guess,
  // to check with the results of the matches (Sprint 10).
  if (balanceScore >= -100) return 'imbalanced';
  return 'veryImbalanced';
}

function buildKeeperReport(profile: TeamGKProfile, breakdown: TeamGKScoreBreakdown): TeamKeeperReport {
  return {
    gkCount: profile.gkRoleCount,
    good: profile.goodCount,
    low: profile.lowCount,
    no: profile.noCount,
    capable: profile.capableCount,
    missing: breakdown.missingCapable,
    adjustment: breakdown.adjustment,
  };
}

/** Who knows whom from a team, side by side (Sprint 11). Null when no pair on either side shares a team. */
function buildTeammatesReport(team1Players: Person[], team2Players: Person[]): AnalysisReport['teammates'] {
  const side = (players: Person[]) => {
    const { pairs, groups } = teammatesOn(players);
    const nicknameOf = new Map(players.map((player) => [player.id, player.nickname]));
    return { pairs, groups: groups.map(({ teamId, ids }) => ({ teamId, nicknames: ids.map((id) => nicknameOf.get(id) ?? id) })) };
  };
  const team1 = side(team1Players);
  const team2 = side(team2Players);
  if (team1.pairs === 0 && team2.pairs === 0) return null;
  return { plusEach: TEAMMATE_PAIR_POWER, team1, team2 };
}

function buildAnalysisReport(evaluation: SplitEvaluation, fallback: FallbackReport | null): AnalysisReport {
  const {
    score,
    stats1,
    stats2,
    team1Players,
    team2Players,
    team1GKProfile,
    team2GKProfile,
    gkPreference,
    attPreference,
    wantsPreference,
    coverPreference,
    rolesPreference,
    ownerPreference,
    social,
  } = evaluation;

  const teamCover = (players: Person[], role: CoverRole) => ({
    main: countRole(players, role),
    second: players.filter((player) => playsAsSecond(player, role)).map((player) => player.nickname),
  });
  const cover: CoverReport[] = coverPreference.roles.map(({ role, avoidable }) => ({
    role,
    team1: teamCover(team1Players, role),
    team2: teamCover(team2Players, role),
    avoidable,
  }));

  const attributes = ATTRIBUTE_ORDER.map((key) => ({
    key,
    team1: stats1.attributes[key],
    team2: stats2.attributes[key],
    diff: Math.abs(stats1.attributes[key] - stats2.attributes[key]),
    favors: getFavoredSide(stats1.attributes[key], stats2.attributes[key]),
  }));
  const ratingDiff = Math.abs(stats1.rating - stats2.rating);
  const balance = balanceTerms(stats1, stats2);
  const power1 = calculateTeamPowerFromStats(stats1);
  const power2 = calculateTeamPowerFromStats(stats2);

  return {
    score,
    // The label describes how even the teams are, so it leaves out the preferences.
    balanceLabel: getBalanceLabel(evaluation.level),
    formula: {
      base: POINTS.RATING_BALANCE_BASE,
      powerDiff: balance.powerDiff,
      powerPenalty: balance.powerPenalty,
      styleGap: balance.styleGap,
      stylePenalty: balance.stylePenalty,
      gkPref: gkPreference.applies ? gkPreference.adjustment : null,
      attPref: attPreference.adjustment,
      level: evaluation.level,
      wantsPref: wantsPreference.applies ? wantsPreference.adjustment : null,
      coverPref: cover.length > 0 ? coverPreference.adjustment : null,
      rolesPref: rolesPreference.roles.length > 0 ? rolesPreference.adjustment : null,
      ownerPref: ownerPreference.applies ? ownerPreference.adjustment60 / 60 : null,
      total: score,
    },
    owner: ownerPreference.applies
      ? {
          margin: ownerPreference.margin / 100,
          wanted: OWNER_MARGIN,
          shortfall: ownerPreference.shortfall / 100,
          penaltyEach: OWNER_MARGIN_POINTS,
        }
      : null,
    teammates: buildTeammatesReport(team1Players, team2Players),
    power: {
      team1: power1,
      team2: power2,
      diff: balance.powerDiff,
      favors: getFavoredSide(stats1.strength, stats2.strength),
    },
    rating: {
      team1: stats1.rating,
      team2: stats2.rating,
      diff: ratingDiff,
      favors: getFavoredSide(stats1.rating, stats2.rating),
    },
    attributes,
    keepers: {
      neededWithoutGK: REQUIRED_GK_CAPABLE_WHEN_NO_GK,
      team1: buildKeeperReport(team1GKProfile, gkPreference.team1),
      team2: buildKeeperReport(team2GKProfile, gkPreference.team2),
      pass: gkPreference.team1.missingCapable === 0 && gkPreference.team2.missingCapable === 0,
    },
    att: {
      total: attPreference.totalAtt,
      team1: attPreference.team1Att,
      team2: attPreference.team2Att,
      spreadKept: Math.abs(attPreference.team1Att - attPreference.team2Att) <= 1,
      overloaded: attPreference.totalAtt >= 5 ? attPreference.overloadedTeam : 'Even',
      overloadedDef: attPreference.overloadedDefCount,
      adjustment: attPreference.adjustment,
    },
    social: {
      pct: social.percentage,
      wantsMet: social.wantsMet,
      wantsTotal: social.wantsTotal,
      avoidsMet: social.dislikesMet,
      avoidsTotal: social.dislikesTotal,
      metWants: listLinks(team1Players, team2Players, 'wantsWith', true),
      metAvoids: listLinks(team1Players, team2Players, 'avoidsWith', false),
      oneWay: wantsPreference.applies
        ? {
            total: wantsPreference.oneWayTotal,
            broken: wantsPreference.oneWayBroken,
            penaltyEach: ONE_WAY_WANT_PENALTY,
            adjustment: wantsPreference.adjustment,
            brokenLinks: listLinks(team1Players, team2Players, 'wantsWith', false, 'oneWay'),
          }
        : null,
    },
    cover: cover.length > 0 ? { penaltyEach: COVER_PENALTY, adjustment: coverPreference.adjustment, roles: cover } : null,
    roles:
      rolesPreference.roles.length > 0
        ? {
            penaltyEach: ROLE_GAP_POINTS,
            free: ROLE_GAP_FREE,
            adjustment: rolesPreference.adjustment,
            roles: rolesPreference.roles.map((entry) => ({
              role: entry.role,
              team1: entry.team1Halves / 2,
              team2: entry.team2Halves / 2,
              excess: entry.excessHalves / 2,
              adjustment: entry.adjustment,
            })),
          }
        : null,
    fallback,
  };
}

function buildOption(
  evaluation: SplitEvaluation,
  stage: GenerationStage,
  fallback?: { report: FallbackReport; section: string },
): GeneratedTeamOption {
  return {
    team1: { players: evaluation.team1Players, totalRating: evaluation.stats1.rating },
    team2: { players: evaluation.team2Players, totalRating: evaluation.stats2.rating },
    socialSatisfactionPct: evaluation.socialPct,
    explanation: createAnalysisExplanation(evaluation, fallback?.section),
    report: buildAnalysisReport(evaluation, fallback?.report ?? null),
    isFallback: stage === 'FALLBACK',
    score: evaluation.score,
    stage,
  };
}

/**
 * For each one-way want the chosen split breaks: the best split (in the same order, so with the
 * same rules) that keeps the two together, and how many points of the ranking it lost (2/12).
 * The chosen split without this want's penalty, against that one: never less than the penalty,
 * or that one would have won, even when it is about as even and loses on another preference.
 */
function getOneWayCosts(chosen: SplitEvaluation, ranked: SplitEvaluation[]): OneWayCost[] {
  return listLinkPairs(chosen.team1Players, chosen.team2Players, 'wantsWith', false, 'oneWay').map(({ link, ids: [a, b] }) => {
    const together = ranked.find((evaluation) => {
      const team1Ids = new Set(evaluation.team1Players.map((player) => player.id));
      return team1Ids.has(a) === team1Ids.has(b);
    });
    if (!together) return { from: link.from, to: link.to, cost: null, label: null };
    return {
      from: link.from,
      to: link.to,
      // To the hundredth: scores move in sixtieths, so only a real tie gives exactly the penalty.
      cost: Math.round((chosen.score + ONE_WAY_WANT_PENALTY - together.score) * 100) / 100,
      label: getBalanceLabel(together.level),
    };
  });
}

/**
 * A second option can be more even than the first and still come second, because the order also
 * counts the preferences (2/12): then at least one of them is worse in it. «More even» in whole
 * points, rounded down, as the app shows the score.
 */
function getGivenUp(primary: AnalysisReport, secondary: AnalysisReport): TeamOptionComparison['givesUp'] {
  if (Math.floor(secondary.formula.level) <= Math.floor(primary.formula.level)) return null;
  const broken = (report: AnalysisReport) => report.social.oneWay?.broken ?? 0;
  const uncovered = (report: AnalysisReport) => report.cover?.roles.reduce((sum, cover) => sum + cover.avoidable, 0) ?? 0;
  const roleExcess = (report: AnalysisReport) => report.roles?.roles.reduce((sum, entry) => sum + entry.excess, 0) ?? 0;
  const shortfall = (report: AnalysisReport) => report.owner?.shortfall ?? 0;
  return {
    wants: broken(secondary) > broken(primary) ? broken(secondary) : 0,
    cover: uncovered(secondary) > uncovered(primary) ? uncovered(secondary) : 0,
    roles: roleExcess(secondary) > roleExcess(primary),
    owner: shortfall(secondary) > shortfall(primary),
  };
}

function getTeamRatingDiff(option: GeneratedTeamOption): number {
  return Math.abs(option.team1.totalRating - option.team2.totalRating);
}

function buildComparison(
  primary: GeneratedTeamOption,
  secondary: GeneratedTeamOption,
  reason: string,
): TeamOptionComparison {
  const primaryTeam1Ids = new Set(primary.team1.players.map((player) => player.id));

  const movedToTeam1 = secondary.team1.players
    .filter((player) => !primaryTeam1Ids.has(player.id))
    .map((player) => player.nickname)
    .sort((a, b) => a.localeCompare(b));

  const movedToTeam2 = secondary.team2.players
    .filter((player) => primaryTeam1Ids.has(player.id))
    .map((player) => player.nickname)
    .sort((a, b) => a.localeCompare(b));

  return {
    reason,
    scoreDelta: secondary.score - primary.score,
    givesUp: getGivenUp(primary.report, secondary.report),
    ratingDiffDelta: getTeamRatingDiff(secondary) - getTeamRatingDiff(primary),
    socialDelta: secondary.socialSatisfactionPct - primary.socialSatisfactionPct,
    movedToTeam1,
    movedToTeam2,
  };
}

/**
 * How even two teams built by hand are (Sprint 9): the same analysis as a generated result, with
 * the sides as they are (ROJO stays ROJO) and every hard rule, kept or broken. Only 5 against 5,
 * like the generator: any other size has no analysis (null).
 */
export function analyzeSplit(team1: Person[], team2: Person[]): SplitAnalysis | null {
  if (team1.length !== TEAM_SIZE || team2.length !== TEAM_SIZE) return null;
  const players = [...team1, ...team2];
  if (new Set(players.map((player) => player.id)).size !== players.length) return null;

  const evaluation = evaluateSplit(team1, team2, buildSplitContext(players), true);
  return {
    team1: { players: team1, totalRating: evaluation.stats1.rating },
    team2: { players: team2, totalRating: evaluation.stats2.rating },
    report: buildAnalysisReport(evaluation, null),
    rules: getRuleStatuses(players, evaluation),
    score: evaluation.score,
    socialSatisfactionPct: evaluation.socialPct,
  };
}

export function generateTeams(players: Person[]): GeneratedTeams | null {
  if (players.length !== MATCH_SIZE) return null;
  if (new Set(players.map((player) => player.id)).size !== players.length) return null;

  const evaluations = evaluateAllSplits(players);

  // Strict stage: every hard rule holds. Rank by balance and offer the runner-up as second option.
  const strictRanked = evaluations.filter(isStrictSplit).sort(compareSplitsByBalance);
  if (strictRanked.length > 0) {
    const primary = buildOption(strictRanked[0], 'STRICT');
    if (strictRanked[0].wantsPreference.oneWayBroken > 0) primary.oneWayCosts = getOneWayCosts(strictRanked[0], strictRanked);
    const secondary = strictRanked.length > 1 ? buildOption(strictRanked[1], 'STRICT') : null;

    return {
      primary,
      secondary,
      secondaryReason: secondary ? SECONDARY_OPTION_REASON : NO_SECONDARY_OPTION_REASON,
      comparison: secondary ? buildComparison(primary, secondary, SECONDARY_OPTION_REASON) : null,
    };
  }

  // Fallback: no split meets every rule. Pick the split that breaks the fewest rules,
  // in priority order, so avoids are only broken when no avoid-safe split exists.
  const [closest] = [...evaluations].sort(compareByFewestViolations);

  const fallbackReport = buildFallbackReport(players, closest);

  return {
    primary: buildOption(closest, 'FALLBACK', {
      report: fallbackReport,
      section: createFallbackSection(players, fallbackReport),
    }),
    secondary: null,
    secondaryReason: NO_SECONDARY_OPTION_REASON,
    comparison: null,
  };
}
