// The shape of the demo's invented data (src/demo/data.ts, built by scripts/build-demo.mjs): rows
// as the backend sends them, so the app reads them with its usual parsers.
import type { FaceTraits } from './faces.ts';

/** A Players row. The face becomes its `avatar` when the demo starts. */
export interface DemoPlayerRow {
  id: number;
  name: string;
  nickname: string;
  role: string;
  rating: number;
  gkWillingness: string;
  wantsWith: string;
  avoidsWith: string;
  /** JSON, as in the sheet. */
  attributes: string;
  shirtNumber: string;
  primaryTeam: string;
  teams: string;
  groups: string;
  availability: string;
  birthDate: string;
  secondaryRole: string;
  active: boolean;
  notes: string;
  face: FaceTraits;
}

export interface DemoTeamRow {
  teamId: string;
  name: string;
  color1: string;
  color2: string;
  crest: string;
}

export interface DemoGroupRow {
  groupId: string;
  name: string;
  place: string;
  notes: string;
}

/** How many times one marked another as a want or an avoid (the form's lists are ordered by it). */
export interface DemoHistoryRow {
  sourceId: number;
  targetId: number;
  wantsCount: number;
  avoidsCount: number;
}

/**
 * When a match was played, so the demo never ages: that weekday (0 is Sunday), the last one
 * before today, so many weeks earlier.
 */
export interface DemoWhen {
  weeksAgo: number;
  weekday: number;
}

/** A match as `readMatches` answers it; its day and timestamps are set from `when`. */
export interface DemoMatch {
  when: DemoWhen;
  match: Record<string, unknown>;
}

export interface DemoData {
  players: DemoPlayerRow[];
  teams: DemoTeamRow[];
  groups: DemoGroupRow[];
  history: DemoHistoryRow[];
  matches: DemoMatch[];
}
