import { createContext, useContext, type CSSProperties } from 'react';
import type { Dict } from '../i18n';
import type { Match, MatchSide, TeamCatalog, TeamLabel } from '../types';
import { teamColorStyle } from '../utils/teamColors';

/** How a side is called and painted. Without a style it is ROJO or NEGRO, in their colours. */
export interface SideLook {
    name: string;
    /** A team's colours (teamColorStyle), when the side is a team of the Teams tab. */
    style?: CSSProperties;
    /** A tournament's rival: only a name, drawn apart from our teams. */
    rival?: boolean;
}

export type SideNames = Record<TeamLabel, SideLook>;

/**
 * The names of the two sides when they are not ROJO and NEGRO (1/12): the teams of a friendly. The
 * sentences of the analysis name the sides through it, so they say the teams' names.
 */
export const SideNamesContext = createContext<SideNames | null>(null);

/** The name of a side, as plain text. */
export function useSideName(t: Dict): (label: TeamLabel) => string {
    const sides = useContext(SideNamesContext);
    return (label) => sides?.[label]?.name ?? t.common.team(label);
}

/**
 * How the two sides of a match look (1/12): ROJO and NEGRO in a mix; a friendly's teams, on their
 * colours; in a tournament, our team and the rival by its name (or «Rival» while it has none). A
 * team not chosen yet, or gone from the Teams tab, is its side's colour again.
 */
export function sideLooksOf(
    match: Pick<Match, 'kind' | 'team1TeamId' | 'team2TeamId' | 'rival'>,
    teams: ReadonlyMap<string, TeamCatalog>,
    t: Dict,
): Record<MatchSide, SideLook> {
    const look = (side: MatchSide, teamId: string): SideLook => {
        const team = match.kind === 'mix' || !teamId ? undefined : teams.get(teamId);
        // A team with no name in the sheet goes by its id, as in the menus.
        return team ? { name: team.name || team.teamId, style: teamColorStyle(team) } : { name: t.common.team(side === 1 ? 'T1' : 'T2') };
    };
    return {
        1: look(1, match.team1TeamId),
        2: match.kind === 'tournament' ? { name: match.rival.trim() || t.matches.rival, rival: true } : look(2, match.team2TeamId),
    };
}
