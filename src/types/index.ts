export type Role = 'GK' | 'FLEX' | 'DEF' | 'MID' | 'ATT';
export type GKWillingness = 'good' | 'no' | 'low';

export type AttributeLevel = 'high' | 'mid' | 'low';

export interface Attributes {
  shooting: AttributeLevel;
  control: AttributeLevel;
  passing: AttributeLevel;
  defense: AttributeLevel;
  pace: AttributeLevel;
  vision: AttributeLevel;
  grit: AttributeLevel;
  stamina: AttributeLevel;
}

export interface Person {
  id: string;
  name: string;
  nickname: string;
  role: Role;
  rating: number; // Manual 1-10
  avatar?: string;
  gkWillingness: GKWillingness;
  wantsWith: string[];
  avoidsWith: string[];
  attributes?: Attributes;
  shirtNumber?: string;
  primaryTeam?: string;
  teams: string[];
  groups: string[];
  availability: string[];
  /** Second position (Sprint 6): GK, DEF, MID or ATT, never the main one. The rules ignore it. */
  secondaryRole?: Role;
  /** False hides the player from the list and the picks; nothing is deleted. */
  active?: boolean;
  /** Internal notes: on hover and in the form, never with privacy mode. */
  notes?: string;
  /** yyyy, yyyy-MM or yyyy-MM-dd: the year alone is enough. */
  birthDate?: string;
}

export interface TeamCatalog {
  teamId: string;
  name: string;
  color1: string;
  color2: string;
  crest: string;
}

/** A group from the `Groups` tab: a court, a team's friends, a day. The name says which. */
export interface GroupCatalog {
  groupId: string;
  name: string;
  place: string;
}

/**
 * One pair of the RelationshipHistory tab (Sprint 8): how many times `sourceId` marked `targetId`
 * as a want and as an avoid. Saves only add to it; clearing the links keeps it.
 */
export interface LinkHistoryEntry {
  sourceId: string;
  targetId: string;
  wantsCount: number;
  avoidsCount: number;
}

export interface Team {
  players: Person[];
  totalRating: number;
}

export type GenerationStage = 'STRICT' | 'RELAXED_UNILATERAL' | 'RELAXED_MUTUAL' | 'FALLBACK';

// ---------------------------------------------------------------------------
// The analysis of a split as data. The app writes the sentences from it, in the chosen language.
// ---------------------------------------------------------------------------

export type TeamLabel = 'T1' | 'T2';
export type Favors = TeamLabel | 'Even';
// Five levels since 1/12: below -100 is very uneven (Ángela asked how much is too much).
export type BalanceLabel = 'highlyBalanced' | 'balanced' | 'playable' | 'imbalanced' | 'veryImbalanced';

/** A wants or avoids link between two selected players, by nickname. */
export interface LinkRef {
  from: string;
  to: string;
  mutual: boolean;
}

/** The hard rules, in the order they give way when no split meets them all. */
export type HardRule = 'avoids' | 'wants' | 'ownerBias' | 'roleSpread' | 'roleLimits';

/** What exactly broke inside a hard rule. */
export type RuleIssue =
  | { kind: 'avoidTogether'; link: LinkRef }
  | { kind: 'wantSplit'; link: LinkRef }
  | { kind: 'ownerOnStronger'; nickname: string }
  | { kind: 'defSplit'; team1: number; team2: number }
  | { kind: 'attSplit'; team1: number; team2: number }
  | { kind: 'tooManyGK'; team: TeamLabel; count: number; max: number }
  | { kind: 'tooManyDEF'; team: TeamLabel; count: number; max: number }
  | { kind: 'fewKeepers'; team: TeamLabel; capable: number; needed: number };

export interface RuleStatus {
  rule: HardRule;
  kept: boolean;
  issues: RuleIssue[];
}

/** Why no split can meet every rule, when it can be told before trying them. */
export type FallbackCause =
  | { kind: 'tooManyGK'; count: number; maxPerTeam: number }
  | { kind: 'tooManyDEF'; count: number; maxPerTeam: number }
  | { kind: 'fewKeepers'; gkCount: number; capable: number; neededPerTeam: number }
  | { kind: 'wantsChain'; nicknames: string[]; teamSize: number }
  | { kind: 'avoidInChain'; from: string; to: string };

export interface FallbackReport {
  /** Empty when there is no single cause: the rules only conflict when combined. */
  causes: FallbackCause[];
  /** Every rule that applies to this selection, in relax order. */
  rules: RuleStatus[];
}

export interface TeamKeeperReport {
  gkCount: number;
  good: number;
  low: number;
  no: number;
  capable: number;
  /** Emergency keepers still missing; 0 when the team has a GK. */
  missing: number;
  adjustment: number;
}

export interface AttributeComparison {
  key: keyof Attributes;
  team1: number;
  team2: number;
  diff: number;
  favors: Favors;
}

/** Positions the score wants on each team, through a second position if needed (Sprint 6). */
export type CoverRole = 'DEF' | 'ATT';

export interface TeamCover {
  /** Players with this role as main position. */
  main: number;
  /** Nicknames of those who play it as second position (a GK in goal never counts). */
  second: string[];
}

export interface CoverReport {
  role: CoverRole;
  team1: TeamCover;
  team2: TeamCover;
  /** Teams left without this role that another split could have covered. */
  avoidable: number;
}

/**
 * How much of a role each side has (17/12): a DEF or an ATT counts 1, someone who plays it as second
 * position ½ (a GK in goal never counts). In points.
 */
export interface RoleWeightReport {
  role: CoverRole;
  team1: number;
  team2: number;
  /** What the gap has beyond the half point it is allowed, in points: what the preference charges for. */
  excess: number;
  adjustment: number;
}

/** The teammates on one side of a split (Sprint 11). */
export interface SideTeammates {
  /** Pairs of players on the side who share a team, each counted once. */
  pairs: number;
  /** Per team with two or more of its players on the side, who they are (largest first). */
  groups: { teamId: string; nicknames: string[] }[];
}

export interface AnalysisReport {
  score: number;
  balanceLabel: BalanceLabel;
  /**
   * The score, term by term (2/12): the Power gap, and the styles (each attribute's gap in highs
   * and lows, by its importance, once). A preference that does not apply is null.
   */
  formula: {
    base: number;
    powerDiff: number;
    powerPenalty: number;
    styleGap: number;
    stylePenalty: number;
    gkPref: number | null;
    attPref: number;
    /**
     * How even the teams are: the total before the preferences (one-way wants, cover, defense and
     * attack, the owner's margin). The level is read from it, and it is the «Score» the app shows (2/12).
     */
    level: number;
    wantsPref: number | null;
    coverPref: number | null;
    /** Defense and attack by side, counting second positions (17/12). */
    rolesPref: number | null;
    /** The owner's margin (2/12): null when the owner is not among the ten. */
    ownerPref: number | null;
    /** What the generator ranks the splits by: the level and the preferences. */
    total: number;
  };
  /**
   * The owner's side, about `wanted` points of Power weaker than the other (2/12): a preference on
   * top of the owner bias, which is a rule. In Power points; null when the owner is not among the ten.
   */
  owner: { margin: number; wanted: number; shortfall: number; penaltyEach: number } | null;
  /**
   * Who knows whom from a team on each side (Sprint 11): every pair who share a team adds
   * `plusEach` Power to their side, already inside `power`. Null when no pair on either side does.
   */
  teammates: { plusEach: number; team1: SideTeammates; team2: SideTeammates } | null;
  /**
   * Each team's Power (2/12): the ratings, each moved by its attributes, and since Sprint 11 the
   * plus of its teammates. «Stronger» means this.
   */
  power: { team1: number; team2: number; diff: number; favors: Favors };
  /** The ratings added up, as Ángela gave them. */
  rating: { team1: number; team2: number; diff: number; favors: Favors };
  attributes: AttributeComparison[];
  keepers: {
    neededWithoutGK: number;
    team1: TeamKeeperReport;
    team2: TeamKeeperReport;
    pass: boolean;
  };
  att: {
    total: number;
    team1: number;
    team2: number;
    spreadKept: boolean;
    overloaded: Favors;
    overloadedDef: number | null;
    adjustment: number;
  };
  social: {
    pct: number;
    wantsMet: number;
    wantsTotal: number;
    avoidsMet: number;
    avoidsTotal: number;
    metWants: LinkRef[];
    metAvoids: LinkRef[];
    /** One-way wants are a preference, not a rule. Null when the selection has none. */
    oneWay: { total: number; broken: number; penaltyEach: number; adjustment: number; brokenLinks: LinkRef[] } | null;
  };
  /** DEF and ATT cover through second positions. Null when nobody among the ten has one of them. */
  cover: { penaltyEach: number; adjustment: number; roles: CoverReport[] } | null;
  /**
   * Defense and attack shared between the sides, counting second positions at ½ (Ángela, 17/12): a
   * preference, `penaltyEach` per point of gap beyond `free`. Only the roles someone among the ten
   * plays as second position; null when none.
   */
  roles: { penaltyEach: number; free: number; adjustment: number; roles: RoleWeightReport[] } | null;
  /** Only when no split met every rule. */
  fallback: FallbackReport | null;
}

/**
 * What keeping a one-way want the result broke would have cost (2/12): the best split with the two
 * together, against this one, by what the generator ranks by.
 */
export interface OneWayCost {
  from: string;
  to: string;
  /**
   * How many points the ranking lost with them together, to the hundredth: never less than the
   * want's penalty, or the split with them together would have won; exactly the penalty is a tie,
   * which the order decided. Null: no split with them together kept every rule.
   */
  cost: number | null;
  /** How even that split was. */
  label: BalanceLabel | null;
}

export interface GeneratedTeamOption {
  team1: Team;
  team2: Team;
  socialSatisfactionPct: number;
  explanation?: string;
  /** The same analysis as data (the text above stays as it was). */
  report: AnalysisReport;
  isFallback?: boolean;
  score: number;
  stage: GenerationStage;
  /**
   * For each one-way want this option breaks, what keeping it would have cost. Only the generated
   * result: a split measured by hand is not compared with the others.
   */
  oneWayCosts?: OneWayCost[];
}

export interface TeamOptionComparison {
  reason: string;
  /** In what the generator ranks by (the total, never above 0), not in the level. */
  scoreDelta: number;
  /**
   * When the second option is more even than the first (2/12, in whole points as the app shows
   * them), the preferences it gives up, which is why it comes second: how many one-way wants it
   * splits, how many teams it leaves without cover, whether it leaves defense or attack more uneven
   * (17/12) and whether it leaves the owner less margin, where it is worse. Null otherwise.
   */
  givesUp: { wants: number; cover: number; roles: boolean; owner: boolean } | null;
  ratingDiffDelta: number;
  socialDelta: number;
  movedToTeam1: string[];
  movedToTeam2: string[];
}

export interface GeneratedTeams {
  primary: GeneratedTeamOption;
  secondary: GeneratedTeamOption | null;
  secondaryReason: string | null;
  comparison: TeamOptionComparison | null;
}

/** How even two teams built by hand are (Sprint 9), with the sides as they are. */
export interface SplitAnalysis {
  team1: Team;
  team2: Team;
  /** The same analysis as a generated result; its `fallback` is always null. */
  report: AnalysisReport;
  /** Every hard rule that applies to these players, kept or broken, in relax order. */
  rules: RuleStatus[];
  score: number;
  socialSatisfactionPct: number;
}

// ---------------------------------------------------------------------------
// Matches as they were played (Sprint 9): the MatchHistory and MatchPlayers tabs.
// ---------------------------------------------------------------------------

/** ROJO (1) or NEGRO (2). */
export type MatchSide = 1 | 2;

/** app: the teams the app made, unchanged; edited: made by the app and changed; manual: by hand. */
export type MatchOrigin = 'app' | 'edited' | 'manual';

/**
 * What kind of match it was (1/12). mix: the usual 5 against 5, mixed by the app or by hand;
 * friendly: a team against another, both from the Teams tab; tournament: our team against a rival
 * that is only a name, and only our side is noted.
 */
export type MatchKind = 'mix' | 'friendly' | 'tournament';

/** How a player was when the match was saved. An old match is measured with this. */
export interface MatchSnapshot {
  role: Role;
  secondaryRole?: Role;
  rating: number;
  attributes: Attributes;
  gkWillingness: GKWillingness;
  /** Only the links with others in that match. */
  wantsWith: string[];
  avoidsWith: string[];
}

export interface MatchPlayer {
  playerId: string;
  /** Their nickname that day, so a deleted player still shows. */
  nickname: string;
  team: MatchSide;
  goals: number;
  /**
   * Goals let in. The fixed keeper gets the other side's goals on save (for the keepers' stats);
   * not asked since 30/11, so a side that rotates keeps 0, or what an older match had.
   */
  conceded: number;
  /**
   * Negative points, at Ángela's judgement (30/11): to blame for a goal, a bad attitude. Called
   * errors in the sheet: the errors noted before (goals someone was to blame for) count as such.
   * Private: hidden with privacy mode, and kept on save.
   */
  errors: number;
  /**
   * Positive points (30/11): a goal pass, a good tackle, a good play; one weighs what a goal does.
   * Private like the negative ones.
   */
  positives: number;
  /**
   * Goals scored against their own side (18/12), which count for the other one: they name goals of
   * the other side's result, never their own `goals`. A fact of the match, like the goals.
   */
  ownGoals: number;
  /**
   * On the bench when the match was saved (1/12). Only the starters are measured, so moving
   * players up and down shows how even each line-up was; no history of the changes is kept.
   */
  bench: boolean;
  snapshot: MatchSnapshot;
}

/**
 * Who played a match, on which day and with which group (1/12): what readAll brings of the
 * matches, so the list can open with whoever plays most first.
 */
export interface MatchLogEntry {
  /** So the saved copy follows a match saved or deleted here; missing from a log of another time. */
  matchId?: string;
  /** yyyy-MM-dd. */
  date: string;
  groupId: string;
  playerIds: string[];
}

export interface Match {
  matchId: string;
  /** ISO timestamps, set by the app. */
  createdAt: string;
  updatedAt: string;
  /** The day it was played, yyyy-MM-dd. */
  date: string;
  groupId: string;
  place: string;
  /** A match from before the kinds (1/12) is a mix. */
  kind: MatchKind;
  /**
   * The teams of the Teams tab on each side: both in a friendly, only ours (side 1) in a
   * tournament, none in a mix.
   */
  team1TeamId: string;
  team2TeamId: string;
  /** A tournament's rival and the tournament's name, as written. Empty otherwise. */
  rival: string;
  tournament: string;
  /** Both null while the match has no result yet. */
  team1Goals: number | null;
  team2Goals: number | null;
  /** The fixed keeper of each side; empty when that side rotated in goal. */
  team1KeeperId: string;
  team2KeeperId: string;
  origin: MatchOrigin;
  /** The generator's stage, only when the teams are the app's, unchanged. */
  stage: GenerationStage | '';
  /** What the analysis measured when it was saved; null without one (not 5 against 5). */
  score: number | null;
  socialSatisfactionPct: number | null;
  players: MatchPlayer[];
}
