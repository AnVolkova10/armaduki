import type { MatchLogEntry } from '../types';

/**
 * The order «Matches» (Ángela, 1/12): every match counts, and a match weighs half for each
 * month that passes. So whoever comes often lately goes first; whoever played a lot but stopped
 * coming goes down little by little, and comes back up when they play again. Whoever never played
 * weighs 0 and keeps the order they were added in.
 */
const HALF_LIFE_DAYS = 30.44;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A yyyy-MM-dd day as a count of days, or null when it is not a real day. */
function dayNumber(day: string): number | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    if (!match) return null;
    const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const time = Date.UTC(year, month - 1, date);
    const check = new Date(time);
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) return null;
    return Math.round(time / DAY_MS);
}

/** The log as readAll (or the saved copy) has it; null when the backend does not send one. */
export function parseMatchLog(raw: unknown): MatchLogEntry[] | null {
    if (!Array.isArray(raw)) return null;
    return raw.flatMap((entry): MatchLogEntry[] => {
        if (!entry || typeof entry !== 'object') return [];
        const { matchId, date, groupId, playerIds } = entry as Record<string, unknown>;
        const ids = Array.isArray(playerIds) ? playerIds.map((id) => String(id ?? '').trim()).filter(Boolean) : [];
        if (typeof date !== 'string' || ids.length === 0) return [];
        return [{
            ...(typeof matchId === 'string' && matchId.trim() ? { matchId: matchId.trim() } : {}),
            date: date.trim(),
            groupId: typeof groupId === 'string' ? groupId.trim() : '',
            playerIds: [...new Set(ids)],
        }];
    });
}

/**
 * The log after a match is saved here: its entry replaced where it was, or added at the end, as
 * the sheet keeps its rows. So the copy on the device already has it the next time the app opens.
 */
export function logWithMatch(log: readonly unknown[], match: { matchId: string; date: string; groupId: string; players: { playerId: string }[] }): unknown[] {
    const entry = { matchId: match.matchId, date: match.date, groupId: match.groupId, playerIds: [...new Set(match.players.map((player) => player.playerId))] };
    const at = log.findIndex((item) => Boolean(item) && typeof item === 'object' && (item as { matchId?: unknown }).matchId === match.matchId);
    if (entry.playerIds.length === 0) return at === -1 ? [...log] : log.filter((_, index) => index !== at);
    return at === -1 ? [...log, entry] : log.map((item, index) => (index === at ? entry : item));
}

/** The log after a match is deleted here. */
export function logWithoutMatch(log: readonly unknown[], matchId: string): unknown[] {
    return log.filter((item) => !(Boolean(item) && typeof item === 'object' && (item as { matchId?: unknown }).matchId === matchId));
}

/**
 * How much each player plays, by id, as of `today` (yyyy-MM-dd): one per match, halved for each
 * month since. With a group, only that group's matches count. A match on a day still to come
 * weighs as one of today; one without a real day does not count.
 */
export function playedWeights(log: readonly MatchLogEntry[], groupId: string | null, today: string): Map<string, number> {
    const weights = new Map<string, number>();
    const now = dayNumber(today);
    if (now === null) return weights;
    for (const entry of log) {
        if (groupId !== null && entry.groupId !== groupId) continue;
        const day = dayNumber(entry.date);
        if (day === null) continue;
        const weight = 0.5 ** (Math.max(0, now - day) / HALF_LIFE_DAYS);
        for (const id of entry.playerIds) weights.set(id, (weights.get(id) ?? 0) + weight);
    }
    return weights;
}
