import type { CSSProperties } from 'react';
import type { TeamCatalog } from '../types';

export const DEFAULT_TEAM_COLOR_1 = '#3a3a3a';
export const DEFAULT_TEAM_COLOR_2 = '#111111';

/** How light a #rgb or #rrggbb colour is, from 0 to 1; null when it is not one. */
export function hexLuminance(hex: string): number | null {
    const value = hex.trim().replace(/^#/, '');
    if (!/^[a-f\d]{3}$|^[a-f\d]{6}$/i.test(value)) return null;

    const expanded = value.length === 3
        ? value.split('').map((char) => char + char).join('')
        : value;
    const red = parseInt(expanded.slice(0, 2), 16);
    const green = parseInt(expanded.slice(2, 4), 16);
    const blue = parseInt(expanded.slice(4, 6), 16);

    return ((red * 0.299) + (green * 0.587) + (blue * 0.114)) / 255;
}

/**
 * A team's two colours, from the sheet, as CSS variables for its pill: the two colours split in a
 * diagonal like the card's corner, and the text dark or light, whichever reads over them. When one
 * colour is light and the other dark (blue and yellow), no text colour reads over both: the text
 * gets a thin halo of the other tone (1/12), which the match's tags use.
 */
export function teamColorStyle(team: Pick<TeamCatalog, 'color1' | 'color2'>): CSSProperties {
    const color1 = team.color1 || DEFAULT_TEAM_COLOR_1;
    const color2 = team.color2 || team.color1 || DEFAULT_TEAM_COLOR_2;
    const luminanceValues = [hexLuminance(color1), hexLuminance(color2)].filter((value): value is number => value !== null);
    const averageLuminance = luminanceValues.length > 0
        ? luminanceValues.reduce((sum, value) => sum + value, 0) / luminanceValues.length
        : 0;
    const darkText = averageLuminance > 0.58;
    const halo = luminanceValues.length > 0 && (darkText ? Math.min(...luminanceValues) < 0.42 : Math.max(...luminanceValues) > 0.62);

    return {
        '--team-color-1': color1,
        '--team-color-2': color2,
        '--team-text-color': darkText ? '#111111' : '#ffffff',
        '--team-text-halo': halo ? (darkText ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.65)') : 'transparent',
    } as CSSProperties;
}
