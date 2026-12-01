import { useContext } from 'react';
import type { Dict } from '../i18n';
import type { TeamLabel } from '../types';
import { SideNamesContext, type SideLook } from './sideNamesContext';

/** A side named inside a sentence: ROJO or NEGRO in their colours, or a team on its two colours. */
export function SideWord({ label, t }: { label: TeamLabel; t: Dict }) {
    const sides = useContext(SideNamesContext);
    const look = sides?.[label];
    if (look?.style) {
        return (
            <span className="team-word team-word--team" style={look.style}>
                {look.name}
            </span>
        );
    }
    return <span className={`team-word team-word--${label === 'T1' ? 'red' : 'black'}`}>{look?.name ?? t.common.team(label)}</span>;
}

/**
 * A side's tag (by the score, in a side's head, on the search's buttons, in the list): ROJO,
 * NEGRO, a team on its colours, or a tournament's rival. A team's or a rival's name can be long:
 * it is cut with «…», and the whole name shows on hover.
 */
export function SideTag({ look, color, className = '' }: { look: SideLook; color: 'red' | 'black'; className?: string }) {
    if (!look.style && !look.rival) return <span className={`team-tag team-tag--${color} ${className}`}>{look.name}</span>;
    return (
        <span className={`team-tag ${look.style ? 'team-tag--team' : 'team-tag--rival'} ${className}`} style={look.style} title={look.name}>
            <span className="team-tag-name">{look.name}</span>
        </span>
    );
}
