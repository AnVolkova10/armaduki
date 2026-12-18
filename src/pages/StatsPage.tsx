import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { create } from 'zustand';
import { DropdownMenuSelect, type DropdownMenuOption } from '../components/DropdownMenuSelect';
import { Icon } from '../components/Icon';
import type { MatchRouteState } from '../components/MatchEditor';
import { SheetLoader } from '../components/SheetLoader';
import { SideTag } from '../components/SideNames';
import { sideLooksOf, type SideLook } from '../components/sideNamesContext';
import { useRosterLoad } from '../hooks/useRosterLoad';
import { useT, type Dict } from '../i18n';
import useAppStore from '../store/useAppStore';
import type { BalanceLabel, GroupCatalog, MatchSide, Person, TeamCatalog } from '../types';
import { formatDay, outcomeOf, teamsLookupOf, type TeamsLookup } from '../utils/matches';
import {
    EVEN_GAP,
    MIN_MATCHES,
    NO_FILTERS,
    appReview,
    appSummary,
    countedMatches,
    leadersOf,
    playerStats,
    rankPlayers,
    spanOf,
    teamStats,
    type DateRange,
    type KindFilter,
    type PlayerSort,
    type PlayerStats,
    type StatsFilters,
    type TeamStats,
} from '../utils/stats';
import { teamColorStyle } from '../utils/teamColors';
import './MatchesPage.css';
import './StatsPage.css';

type Part = 'players' | 'teams' | 'app';

/** What the screen shows (filters, part, order): kept for the visit, not on the device. */
interface StatsView {
    filters: StatsFilters;
    part: Part;
    sort: PlayerSort;
    setFilters: (change: Partial<StatsFilters>) => void;
    setPart: (part: Part) => void;
    setSort: (sort: PlayerSort) => void;
}

const useStatsView = create<StatsView>()((set) => ({
    filters: NO_FILTERS,
    part: 'players',
    sort: 'won',
    setFilters: (change) => set((state) => ({ filters: { ...state.filters, ...change } })),
    setPart: (part) => set({ part }),
    setSort: (sort) => set({ sort }),
}));

const RANGES: readonly DateRange[] = ['all', 'month', 'year', 'between'];
const KINDS: readonly KindFilter[] = ['all', 'mix', 'friendly', 'tournament'];
const SORTS: readonly PlayerSort[] = ['won', 'played', 'goals', 'aporte', 'keeper'];

/** A face, or the nickname's first letter, as in the match. */
function Avatar({ person, nickname }: { person: Person | undefined; nickname: string }) {
    return person?.avatar && person.avatar.trim() !== '' ? (
        <img className="stats-avatar" src={person.avatar} alt="" loading="lazy" />
    ) : (
        <span className="stats-avatar stats-avatar--empty" aria-hidden="true">
            {(Array.from(nickname)[0] ?? '?').toUpperCase()}
        </span>
    );
}

/** The frame of a player's or a team's detail: the player form's modal, a sheet on the phone. */
function StatsModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    const t = useT();
    const pointerDownOnOverlayRef = useRef(false);

    useEffect(() => {
        const handleKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    return (
        <div
            className="modal-overlay"
            onPointerDown={(event) => {
                pointerDownOnOverlayRef.current = event.target === event.currentTarget;
            }}
            onClick={(event) => {
                const startedOnOverlay = pointerDownOnOverlayRef.current;
                pointerDownOnOverlayRef.current = false;
                if (startedOnOverlay && event.target === event.currentTarget) onClose();
            }}
        >
            <div className="modal modal--stats" role="dialog" aria-modal="true" aria-label={title}>
                <div className="stats-modal">
                    <header className="modal-top">
                        <h3 className="modal-title">{title}</h3>
                        <button type="button" className="modal-close" onClick={onClose} aria-label={t.common.close}>
                            <Icon name="x" size={18} />
                        </button>
                    </header>
                    <div className="stats-detail">{children}</div>
                </div>
            </div>
        </div>
    );
}

/** Group (on a row of its own on the phone: their names are long), dates and type. */
function Filters({ filters, groups, onChange, t }: { filters: StatsFilters; groups: GroupCatalog[]; onChange: (change: Partial<StatsFilters>) => void; t: Dict }) {
    const groupOptions = useMemo<DropdownMenuOption[]>(() => {
        const seen = new Set<string>();
        const unique = groups.filter((group) => !seen.has(group.groupId) && Boolean(seen.add(group.groupId)));
        return [
            { value: 'all', label: t.controls.all },
            ...unique
                .sort((a, b) => (a.name || a.groupId).localeCompare(b.name || b.groupId))
                .map((group) => ({ value: `id:${group.groupId}`, label: group.name || group.groupId })),
            { value: 'none', label: t.controls.noGroup },
        ];
    }, [groups, t]);

    return (
        <div className="stats-filters">
            {groups.length > 0 && (
                <DropdownMenuSelect
                    className="stats-filter stats-filter--group"
                    value={filters.group}
                    options={groupOptions}
                    onChange={(value) => onChange({ group: value as StatsFilters['group'] })}
                    ariaLabel={t.controls.filterByGroup}
                    caption={t.controls.group}
                />
            )}
            <DropdownMenuSelect
                className="stats-filter"
                value={filters.range}
                options={RANGES.map((range) => ({ value: range, label: t.stats.ranges[range] }))}
                onChange={(value) => onChange({ range: value as DateRange })}
                ariaLabel={t.stats.filterByDates}
                caption={t.stats.dates}
            />
            <DropdownMenuSelect
                className="stats-filter stats-filter--kind"
                value={filters.kind}
                options={KINDS.map((kind) => ({ value: kind, label: t.stats.kinds[kind] }))}
                onChange={(value) => onChange({ kind: value as KindFilter })}
                ariaLabel={t.stats.filterByKind}
                caption={t.matches.kind}
            />
            {filters.range === 'between' && (
                <div className="stats-between">
                    <label className="stats-date">
                        <span className="form-label">{t.stats.from}</span>
                        <input type="date" className="match-input match-date" value={filters.from} onChange={(event) => onChange({ from: event.target.value })} />
                    </label>
                    <label className="stats-date">
                        <span className="form-label">{t.stats.to}</span>
                        <input type="date" className="match-input match-date" value={filters.to} onChange={(event) => onChange({ to: event.target.value })} />
                    </label>
                </div>
            )}
        </div>
    );
}

/** The value of a player's row in each order, on the right. */
function rowValue(line: PlayerStats, sort: PlayerSort, t: Dict): ReactNode {
    switch (sort) {
        case 'won':
            return t.stats.ofPlayed(line.won, line.played);
        case 'played':
            return line.played;
        case 'goals':
            return line.goals;
        case 'aporte':
            return t.stats.aporte(line.aporte);
        case 'keeper':
            return (
                <>
                    {t.stats.rate(line.keeper.conceded / line.keeper.played)}
                    <small>{t.stats.perMatch}</small>
                </>
            );
    }
}

interface Names {
    nickOf: (playerId: string, fallback: string) => string;
    personOf: (playerId: string) => Person | undefined;
}

function PlayerRows({ lines, sort, names, onOpen, t }: { lines: PlayerStats[]; sort: PlayerSort; names: Names; onOpen: (playerId: string) => void; t: Dict }) {
    return (
        <ol className="stats-list">
            {lines.map((line) => {
                const nickname = names.nickOf(line.playerId, line.nickname);
                return (
                    <li key={line.playerId}>
                        <button type="button" className="stats-row" data-player={line.playerId} onClick={() => onOpen(line.playerId)}>
                            <Avatar person={names.personOf(line.playerId)} nickname={nickname} />
                            <span className="stats-row-text">
                                <span className="stats-row-name">{nickname}</span>
                                <span className="stats-row-line">
                                    {sort === 'keeper'
                                        ? t.stats.keeperLine(line.keeper.played, line.keeper.conceded, line.keeper.cleanSheets)
                                        : t.stats.line(line.played, line.won, line.goals)}
                                </span>
                            </span>
                            <span className="stats-row-value">{rowValue(line, sort, t)}</span>
                        </button>
                    </li>
                );
            })}
        </ol>
    );
}

/** Who leads, in words, over the list; then the list in the order chosen. */
function PlayersPart({
    lines,
    sort,
    privacyMode,
    names,
    onSort,
    onOpen,
    t,
}: {
    lines: PlayerStats[];
    sort: PlayerSort;
    privacyMode: boolean;
    names: Names;
    onSort: (sort: PlayerSort) => void;
    onOpen: (playerId: string) => void;
    t: Dict;
}) {
    const leaders = useMemo(() => leadersOf(lines), [lines]);
    const ranking = useMemo(() => rankPlayers(lines, sort), [lines, sort]);
    // Privacy mode hides the aporte, so it cannot sort by it.
    const sortOptions = SORTS.filter((option) => !privacyMode || option !== 'aporte').map((option) => ({ value: option, label: t.stats.sorts[option] }));
    const who = (group: PlayerStats[]) => t.stats.names(group.map((line) => names.nickOf(line.playerId, line.nickname)));

    return (
        <section className="stats-section">
            {leaders && (leaders.won || leaders.goals || (!privacyMode && leaders.aporte) || leaders.keeper) && (
                <ul className="stats-leads">
                    {leaders.won && <li>{t.stats.leadWon(who(leaders.won), leaders.won.length > 1, leaders.won[0].won, leaders.won[0].played)}</li>}
                    {leaders.goals && <li>{t.stats.leadGoals(who(leaders.goals), leaders.goals.length > 1, leaders.goals[0].goals, leaders.goals[0].played)}</li>}
                    {!privacyMode && leaders.aporte && (
                        <li>{t.stats.leadAporte(who(leaders.aporte), leaders.aporte.length > 1, t.stats.aporte(leaders.aporte[0].aporte), leaders.aporte[0].played)}</li>
                    )}
                    {leaders.keeper && (
                        <li>
                            {t.stats.leadKeeper(
                                who(leaders.keeper),
                                leaders.keeper.length > 1,
                                t.stats.rate(leaders.keeper[0].keeper.conceded / leaders.keeper[0].keeper.played),
                                leaders.keeper[0].keeper.played,
                                leaders.keeper[0].keeper.cleanSheets,
                            )}
                        </li>
                    )}
                </ul>
            )}
            <div className="stats-list-head">
                <DropdownMenuSelect
                    className="stats-sort"
                    value={sort}
                    options={sortOptions}
                    onChange={(value) => onSort(value as PlayerSort)}
                    ariaLabel={t.stats.sortPlayers}
                    caption={t.controls.sort}
                />
            </div>
            {ranking.ranked.length === 0 && ranking.fewer.length === 0 ? (
                <p className="stats-note">{t.stats.noKeepers}</p>
            ) : (
                <>
                    {ranking.ranked.length > 0 && <PlayerRows lines={ranking.ranked} sort={sort} names={names} onOpen={onOpen} t={t} />}
                    {ranking.fewer.length > 0 && (
                        <div className="stats-fewer">
                            <h4 className="stats-fewer-title">{sort === 'keeper' ? t.stats.fewerInGoal(MIN_MATCHES) : t.stats.fewer(MIN_MATCHES)}</h4>
                            <PlayerRows lines={ranking.fewer} sort={sort} names={names} onOpen={onOpen} t={t} />
                        </div>
                    )}
                </>
            )}
        </section>
    );
}

function TeamsPart({ teams, lookOf, onOpen, t }: { teams: TeamStats[]; lookOf: (teamId: string) => SideLook; onOpen: (teamId: string) => void; t: Dict }) {
    if (teams.length === 0) return <p className="stats-note">{t.stats.teamsNone}</p>;
    return (
        <section className="stats-section">
            <ul className="stats-list">
                {teams.map((team) => (
                    <li key={team.teamId}>
                        <button type="button" className="stats-row stats-row--team" data-team={team.teamId} onClick={() => onOpen(team.teamId)}>
                            <span className="stats-row-text">
                                <span className="stats-row-tag">
                                    <SideTag look={lookOf(team.teamId)} color="red" className="team-tag--small" />
                                </span>
                                <span className="stats-row-line">
                                    {t.stats.tally(team.played, team.won, team.drawn, team.lost)} · {t.stats.teamGoals(team.goalsFor, team.goalsAgainst)}
                                </span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** A sentence with {T1} and {T2} drawn as the sides' tags: ROJO and NEGRO, or a friendly's teams. */
function LookText({ text, looks }: { text: string; looks: Record<MatchSide, SideLook> }) {
    return (
        <>
            {text.split(/(\{T[12]\})/).map((part, index) =>
                part === '{T1}' || part === '{T2}' ? (
                    <SideTag key={index} look={looks[part === '{T1}' ? 1 : 2]} color={part === '{T1}' ? 'red' : 'black'} className="team-tag--small" />
                ) : (
                    part
                ),
            )}
        </>
    );
}

/**
 * The levels where the app names a side as the stronger one (2/12): only there it says «favoring».
 * The stronger side has more Power, rating and attributes added up, as for the owner bias.
 */
const UNEVEN_LEVELS: readonly BalanceLabel[] = ['imbalanced', 'veryImbalanced'];

/**
 * «Is the app right?» (2/12): what each mix and each friendly measured, with its starters, against
 * how it ended, with a verdict for each one. Tapping one opens the match. Hidden with privacy mode.
 */
function AppPart({
    matches,
    teamsById,
    teamsOf,
    onOpen,
    t,
}: {
    matches: ReturnType<typeof countedMatches>;
    teamsById: ReadonlyMap<string, TeamCatalog>;
    /** Today's teams of each player (Sprint 11): who knows whom counts as in the app's result. */
    teamsOf: TeamsLookup;
    onOpen: (matchId: string) => void;
    t: Dict;
}) {
    const { checks, unmeasured } = useMemo(() => appReview(matches, teamsOf), [matches, teamsOf]);
    const summary = useMemo(() => appSummary(checks), [checks]);

    return (
        <section className="stats-section">
            <h3 className="stats-section-title">{t.stats.appTitle}</h3>
            <p className="stats-note">{t.stats.appIntro}</p>
            {checks.length === 0 ? (
                <p className="stats-note">{t.stats.appNone}</p>
            ) : (
                <>
                    <ul className="stats-leads">
                        <li>{t.stats.appTotal(summary.total.right, summary.total.count)}</li>
                        {summary.byLevel.map((entry) => (
                            <li key={entry.level}>
                                {t.stats.byLevel(t.result.balanceLabel[entry.level].toLowerCase(), entry.right, entry.count, entry.uneven, entry.even, entry.upset)}
                            </li>
                        ))}
                        {summary.byGroup.map((entry) => (
                            <li key={entry.group}>{t.stats.byGroup(entry.group, entry.right, entry.count)}</li>
                        ))}
                        {summary.stronger.played > 0 && <li>{t.stats.stronger(summary.stronger.won, summary.stronger.drawn, summary.stronger.lost)}</li>}
                        {summary.stronger.same > 0 && <li>{t.stats.samePower(summary.stronger.same)}</li>}
                    </ul>
                    <p className="stats-hint">
                        {t.stats.appRule(EVEN_GAP)}
                        {checks.length < 20 && <> {t.stats.appFew(checks.length)}</>}
                    </p>
                    <ul className="stats-matches">
                        {checks.map((check) => {
                            const looks = sideLooksOf(check.match, teamsById, t);
                            const outcome = outcomeOf(check.match);
                            const day = formatDay(check.match.date, t.matches.weekdays);
                            const favored = check.stronger !== null && UNEVEN_LEVELS.includes(check.level) ? check.stronger : null;
                            return (
                                <li key={check.match.matchId}>
                                    <button
                                        type="button"
                                        className="stats-match stats-match--open"
                                        data-match={check.match.matchId}
                                        data-verdict={check.verdict}
                                        title={t.stats.openMatch(day)}
                                        onClick={() => onOpen(check.match.matchId)}
                                    >
                                        <span className="stats-match-day">{day}</span>
                                        <span className="stats-match-level">
                                            {t.result.balanceLabel[check.level]}
                                            {favored !== null && (
                                                <span className="stats-match-favoring">
                                                    {'· '}
                                                    {t.stats.favoring}{' '}
                                                    <SideTag look={looks[favored]} color={favored === 1 ? 'red' : 'black'} className="team-tag--small" />
                                                </span>
                                            )}
                                        </span>
                                        <span className="stats-match-result">
                                            {outcome.kind === 'draw' && t.matches.draw(outcome.goals)}
                                            {outcome.kind === 'won' && (
                                                <LookText text={t.matches.won(outcome.side === 1 ? 'T1' : 'T2', outcome.winner, outcome.loser)} looks={looks} />
                                            )}
                                        </span>
                                        <span className={`stats-verdict stats-verdict--${check.verdict}`}>{t.stats.verdicts[check.verdict]}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}
            {unmeasured > 0 && <p className="stats-hint">{t.stats.unmeasured(unmeasured)}</p>}
        </section>
    );
}

function PlayerDetail({
    line,
    names,
    privacyMode,
    teamsById,
    onClose,
    t,
}: {
    line: PlayerStats;
    names: Names;
    privacyMode: boolean;
    teamsById: ReadonlyMap<string, TeamCatalog>;
    onClose: () => void;
    t: Dict;
}) {
    const nickname = names.nickOf(line.playerId, line.nickname);
    const partners = line.partners;
    return (
        <StatsModal title={nickname} onClose={onClose}>
            <div className="stats-detail-head">
                <Avatar person={names.personOf(line.playerId)} nickname={nickname} />
                <p className="stats-detail-lead">
                    {t.stats.record(line.played, line.won, line.drawn, line.lost)}
                    {line.streak && <> {t.stats.streak(line.streak.result, line.streak.count)}</>}
                </p>
            </div>
            <p>{t.stats.goals(line.goals, line.ownGoals)}</p>
            {!privacyMode && (
                <p className="stats-points">
                    {line.positives === 0 && line.negatives === 0
                        ? t.stats.noPoints
                        : t.stats.points(line.positives, line.negatives, t.stats.aporte(line.aporte))}
                </p>
            )}
            {line.keeper.played > 0 && <p>{t.stats.inGoal(line.keeper.played, line.keeper.conceded, line.keeper.cleanSheets)}</p>}
            {partners && (
                <p>
                    {t.stats.partners(
                        t.stats.names(partners.playerIds.map((id) => names.nickOf(id, id))),
                        partners.playerIds.length > 1,
                        partners.won,
                        partners.together,
                    )}{' '}
                    <span className="stats-hint">{t.stats.partnersHint}</span>
                </p>
            )}
            <h4 className="stats-detail-title">{t.stats.matchesTitle}</h4>
            <ul className="stats-matches">
                {line.matches.map((entry) => {
                    const look = sideLooksOf(entry.match, teamsById, t)[entry.side];
                    const own = (entry.side === 1 ? entry.match.team1Goals : entry.match.team2Goals) ?? 0;
                    const other = (entry.side === 1 ? entry.match.team2Goals : entry.match.team1Goals) ?? 0;
                    return (
                        <li key={entry.match.matchId} className="stats-match" data-match={entry.match.matchId}>
                            <span className="stats-match-day">{formatDay(entry.match.date, t.matches.weekdays)}</span>
                            <SideTag look={look} color={entry.side === 1 ? 'red' : 'black'} className="team-tag--small" />
                            <span className="stats-match-result">{t.stats.result(entry.result, own, other)}</span>
                            {entry.goals > 0 && <span className="stats-match-goals">{t.stats.goalsIn(entry.goals)}</span>}
                            {entry.ownGoals > 0 && <span className="stats-match-goals">{t.stats.ownGoalsIn(entry.ownGoals)}</span>}
                            {entry.inGoal && <span className="match-kind-tag">{t.matches.keeperTag}</span>}
                        </li>
                    );
                })}
            </ul>
        </StatsModal>
    );
}

function TeamDetail({
    team,
    names,
    privacyMode,
    lookOf,
    onClose,
    t,
}: {
    team: TeamStats;
    names: Names;
    privacyMode: boolean;
    lookOf: (teamId: string) => SideLook;
    onClose: () => void;
    t: Dict;
}) {
    const look = lookOf(team.teamId);
    const rivalLook = (teamId: string, name: string): SideLook => (teamId ? lookOf(teamId) : { name: name || t.matches.rival, rival: true });
    return (
        <StatsModal title={look.name} onClose={onClose}>
            <div className="stats-detail-head">
                <SideTag look={look} color="red" />
                <p className="stats-detail-lead">
                    {t.stats.record(team.played, team.won, team.drawn, team.lost)} {t.stats.teamScored(team.goalsFor, team.goalsAgainst)}
                </p>
            </div>
            {team.versus.length > 0 && (
                <>
                    <h4 className="stats-detail-title">{t.stats.versusTitle}</h4>
                    <ul className="stats-mini">
                        {team.versus.map((versus) => (
                            <li key={versus.key}>
                                <SideTag look={rivalLook(versus.teamId, versus.name)} color="black" className="team-tag--small" />
                                <span className="stats-mini-line">
                                    {t.stats.tally(versus.played, versus.won, versus.drawn, versus.lost)} · {t.stats.teamGoals(versus.goalsFor, versus.goalsAgainst)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
            {team.cups.length > 0 && (
                <>
                    <h4 className="stats-detail-title">{t.stats.cupsTitle}</h4>
                    <ul className="stats-mini">
                        {team.cups.map((cup) => (
                            <li key={cup.key}>
                                <span className="stats-mini-name">{cup.name || t.stats.noCupName}</span>
                                <span className="stats-mini-line">
                                    {t.stats.tally(cup.played, cup.won, cup.drawn, cup.lost)} · {t.stats.teamGoals(cup.goalsFor, cup.goalsAgainst)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
            <h4 className="stats-detail-title">{t.stats.teamPlayersTitle}</h4>
            <ul className="stats-mini stats-mini--players">
                {team.players.map((player) => {
                    const nickname = names.nickOf(player.playerId, player.nickname);
                    return (
                        <li key={player.playerId}>
                            <Avatar person={names.personOf(player.playerId)} nickname={nickname} />
                            <span className="stats-mini-name">{nickname}</span>
                            <span className="stats-mini-line">
                                {t.stats.teamPlayerLine(player.played, player.goals)}
                                {!privacyMode && <> · {t.stats.sorts.aporte} {t.stats.aporte(player.aporte)}</>}
                            </span>
                        </li>
                    );
                })}
            </ul>
            <h4 className="stats-detail-title">{t.stats.matchesTitle}</h4>
            <ul className="stats-matches">
                {team.matches.map((entry) => {
                    const otherSide = entry.side === 1 ? 2 : 1;
                    const rival = entry.match.kind === 'friendly'
                        ? rivalLook(otherSide === 1 ? entry.match.team1TeamId : entry.match.team2TeamId, '')
                        : rivalLook('', entry.match.rival.trim());
                    return (
                        <li key={entry.match.matchId} className="stats-match" data-match={entry.match.matchId}>
                            <span className="stats-match-day">{formatDay(entry.match.date, t.matches.weekdays)}</span>
                            <span className="stats-match-result">{t.stats.result(entry.result, entry.goalsFor, entry.goalsAgainst)}</span>
                            <span className="stats-match-versus">{t.matches.versus}</span>
                            <SideTag look={rival} color="black" className="team-tag--small" />
                        </li>
                    );
                })}
            </ul>
        </StatsModal>
    );
}

/**
 * The stats (Sprint 10, 2/12): their own screen, next to the players and the matches. Everything
 * comes from the matches with a result, within the filters: each player, the teams that played
 * friendlies or tournaments, and whether the app's measure was right. Privacy mode shows only
 * what comes from results and goals; what comes from Ángela's judgement (the ratings, the
 * positives and the negatives) is not even drawn.
 */
export function StatsPage() {
    useRosterLoad();
    const t = useT();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const isFresh = useAppStore((state) => state.isFresh);
    const peopleStatus = useAppStore((state) => state.peopleStatus);
    const isReading = useAppStore((state) => state.isReading);
    const fetchPeople = useAppStore((state) => state.fetchPeople);
    const matchesSupported = useAppStore((state) => state.matchesSupported);
    const matches = useAppStore((state) => state.matches);
    const matchesStatus = useAppStore((state) => state.matchesStatus);
    const matchesError = useAppStore((state) => state.matchesError);
    const fetchMatches = useAppStore((state) => state.fetchMatches);
    const groupsCatalog = useAppStore((state) => state.groupsCatalog);
    const teamsCatalog = useAppStore((state) => state.teamsCatalog);
    const people = useAppStore((state) => state.people);
    const privacyMode = useAppStore((state) => state.privacyMode);
    const { filters, part: chosenPart, sort: chosenSort, setFilters, setPart, setSort } = useStatsView();

    const ready = isFresh && matchesSupported;
    useEffect(() => {
        if (ready && matchesStatus === 'idle') void fetchMatches();
    }, [ready, matchesStatus, fetchMatches]);

    // What privacy mode hides cannot stay chosen: the choice comes back when it is switched off.
    const part: Part = privacyMode && chosenPart === 'app' ? 'players' : chosenPart;
    const sort: PlayerSort = privacyMode && chosenSort === 'aporte' ? 'won' : chosenSort;

    const counted = useMemo(() => (matches ? countedMatches(matches, filters) : []), [matches, filters]);
    const span = useMemo(() => spanOf(counted), [counted]);
    const lines = useMemo(() => playerStats(counted), [counted]);
    const teamsById = useMemo(() => new Map(teamsCatalog.map((team) => [team.teamId, team])), [teamsCatalog]);
    const peopleById = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
    const teamsOf = useMemo(() => teamsLookupOf(people), [people]);
    const nameOfTeam = (teamId: string) => {
        const team = teamsById.get(teamId);
        return team ? team.name || team.teamId : teamId;
    };
    const teams = useMemo(() => {
        const nameOf = (teamId: string) => teamsById.get(teamId)?.name || teamId;
        return [...teamStats(counted)].sort((a, b) => b.played - a.played || b.won - a.won || nameOf(a.teamId).localeCompare(nameOf(b.teamId)));
    }, [counted, teamsById]);

    // Someone still in the list goes by their nickname now; someone deleted, by the one of that day.
    const names: Names = {
        nickOf: (playerId, fallback) => peopleById.get(playerId)?.nickname || lines.find((line) => line.playerId === playerId)?.nickname || fallback,
        personOf: (playerId) => peopleById.get(playerId),
    };
    // A team gone from the Teams tab still shows, by its id, on the default colours.
    const lookOf = (teamId: string): SideLook => {
        const team = teamsById.get(teamId);
        return { name: nameOfTeam(teamId), style: teamColorStyle(team ?? { color1: '', color2: '' }) };
    };

    // A detail is in the address (?player= or ?team=), so the back button closes it.
    const openPlayerId = searchParams.get('player');
    const openTeamId = searchParams.get('team');
    const openDetail = (kind: 'player' | 'team', id: string) =>
        navigate({ search: `?${kind}=${encodeURIComponent(id)}` }, { state: { statsDetail: true } });
    // Closing twice before the address changes (two quick taps) goes back only once. A new address
    // (also «Forward» back onto a detail) can be closed again.
    const closedKeyRef = useRef<string | null>(null);
    useEffect(() => {
        closedKeyRef.current = null;
    }, [location.key]);
    const closeDetail = () => {
        if (closedKeyRef.current === location.key) return;
        closedKeyRef.current = location.key;
        if ((location.state as { statsDetail?: boolean } | null)?.statsDetail) navigate(-1);
        else navigate({ search: '' }, { replace: true });
    };
    // A match of «Is the app right?» opens over the stats, like over the list of matches.
    const openMatch = (matchId: string) => navigate(`/matches/${matchId}`, { state: { background: location } satisfies MatchRouteState });
    const openLine = openPlayerId ? lines.find((line) => line.playerId === openPlayerId) : undefined;
    const openTeam = openTeamId ? teams.find((team) => team.teamId === openTeamId) : undefined;

    let content;
    if (!isFresh) {
        content =
            peopleStatus === 'error' || (!isReading && peopleStatus === 'loaded') ? (
                <div className="matches-error">
                    <span className="matches-error-text">{t.matches.waits}</span>
                    <button type="button" className="matches-error-btn" onClick={() => void fetchPeople()}>
                        {t.common.retry}
                    </button>
                </div>
            ) : (
                <div className="matches-loading">
                    <SheetLoader label={t.page.loading} />
                </div>
            );
    } else if (!matchesSupported) {
        content = (
            <div className="matches-empty">
                <p>{t.matches.unsupported}</p>
            </div>
        );
    } else if (matchesStatus === 'error') {
        content = (
            <div className="matches-error">
                <span className="matches-error-text">{matchesError}</span>
                <button type="button" className="matches-error-btn" onClick={() => void fetchMatches()}>
                    {t.common.retry}
                </button>
            </div>
        );
    } else if (matchesStatus !== 'loaded' || !matches) {
        content = (
            <div className="matches-loading">
                <SheetLoader label={t.matches.loading} />
            </div>
        );
    } else if (matches.length === 0) {
        content = (
            <div className="matches-empty">
                <p>{t.matches.empty}</p>
                <p className="hint">{t.matches.emptyHint}</p>
            </div>
        );
    } else {
        const parts: Part[] = privacyMode ? ['players', 'teams'] : ['players', 'teams', 'app'];
        content = (
            <>
                <Filters filters={filters} groups={groupsCatalog ?? []} onChange={setFilters} t={t} />
                <div className="stats-span">{t.stats.span(span.matches, span.players)}</div>
                <div className="stats-parts" role="tablist" aria-label={t.stats.partsLabel} style={{ '--parts': parts.length } as CSSProperties}>
                    {parts.map((option) => (
                        <button
                            key={option}
                            type="button"
                            role="tab"
                            aria-selected={option === part}
                            className={`stats-part-btn${option === part ? ' active' : ''}`}
                            data-part={option}
                            onClick={() => setPart(option)}
                        >
                            {t.stats.parts[option]}
                        </button>
                    ))}
                </div>
                {counted.length === 0 ? (
                    <div className="matches-empty">
                        <p>{t.stats.none}</p>
                    </div>
                ) : part === 'players' ? (
                    <PlayersPart lines={lines} sort={sort} privacyMode={privacyMode} names={names} onSort={setSort} onOpen={(id) => openDetail('player', id)} t={t} />
                ) : part === 'teams' ? (
                    <TeamsPart teams={teams} lookOf={lookOf} onOpen={(id) => openDetail('team', id)} t={t} />
                ) : (
                    <AppPart matches={counted} teamsById={teamsById} teamsOf={teamsOf} onOpen={openMatch} t={t} />
                )}
                {openLine && <PlayerDetail line={openLine} names={names} privacyMode={privacyMode} teamsById={teamsById} onClose={closeDetail} t={t} />}
                {openTeam && <TeamDetail team={openTeam} names={names} privacyMode={privacyMode} lookOf={lookOf} onClose={closeDetail} t={t} />}
            </>
        );
    }

    return (
        <div className="matches-page stats-page">
            <div className="matches-header">
                <h2>{t.stats.title}</h2>
            </div>
            {content}
        </div>
    );
}
