import { useEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { matchPath, useLocation, useNavigate, type Location } from 'react-router-dom';
import { useT, type Dict } from '../i18n';
import useAppStore from '../store/useAppStore';
import type { MatchPlayer, MatchSide, Person, TeamLabel } from '../types';
import { matchesLinkSearch } from '../utils/linkHistory';
import {
    addPlayer,
    analyzeDraft,
    buildMatch,
    cleanGoalsInput,
    draftOf,
    formatDay,
    hasResult,
    keeperIdOf,
    localDay,
    movePlayer,
    newDraft,
    newMatchId,
    originOf,
    parseDay,
    playersOn,
    removePlayer,
    scorerGap,
    setCounter,
    SIDES,
    type Counter as CounterName,
    type KeeperChoice,
    type MatchDraft,
} from '../utils/matches';
import { ActionButton } from './ActionButton';
import { DropdownMenuSelect } from './DropdownMenuSelect';
import { Icon } from './Icon';
import { SheetLoader } from './SheetLoader';
import { Analysis, RulesBlock, Summary, TeamText } from './TeamResult';
import './MatchEditor.css';

/** What the router carries when a match opens over another screen (Sprint 9). */
export interface MatchRouteState {
    /** The screen underneath: the players (from «Log Match») or the list of matches. */
    background?: Location;
    /** Started from the teams on screen, which it takes as they are. */
    fromResult?: boolean;
}

const LABEL: Record<MatchSide, TeamLabel> = { 1: 'T1', 2: 'T2' };
const COLOR: Record<MatchSide, 'red' | 'black'> = { 1: 'red', 2: 'black' };
const ROLE_ORDER: Record<string, number> = { GK: 0, FLEX: 1, DEF: 2, MID: 3, ATT: 4 };
const SEARCH_LIMIT = 6;
/** Players in a match, as in the list's counter. */
const MATCH_SIZE = 10;
const ROTATE = 'rotate';

/** By position, like the teams in the result; the order of arrival within each. */
function byPosition(players: MatchPlayer[]): MatchPlayer[] {
    return [...players].sort((a, b) => (ROLE_ORDER[a.snapshot.role] ?? 9) - (ROLE_ORDER[b.snapshot.role] ?? 9));
}

/**
 * Opens a match over the screen underneath when the URL is /matches/<id> (or /matches/new). Back,
 * Cancel and Save all return to that screen; a match opened straight from a link goes to the list.
 */
export function MatchEditorHost() {
    const location = useLocation();
    const navigate = useNavigate();
    const access = useAppStore((state) => state.access);
    const route = matchPath('/matches/:matchId', location.pathname);
    if (!route || access === 'locked') return null;

    const state = (location.state ?? null) as MatchRouteState | null;
    const close = () => {
        if (state?.background) navigate(-1);
        else navigate('/matches', { replace: true });
    };
    // Its players were just picked (1/12): to the players, with the picks on top. Opened over the
    // players, back is enough; from the matches, the players take the match's place in the history.
    const toPlayers = () => {
        if (state?.background?.pathname === '/') navigate(-1);
        else navigate('/', { replace: true, state: { picksFirst: true } });
    };

    return (
        <MatchEditorLoader
            key={location.key}
            matchId={route.params.matchId ?? 'new'}
            fromResult={Boolean(state?.fromResult)}
            onClose={close}
            onPicked={toPlayers}
        />
    );
}

/**
 * The modal frame, also for the moments before a match can be shown. On a computer it keeps one
 * size, loading or full, so it never grows or shrinks while the match fills up; only a message
 * (a match that is gone, no connection) gets a frame as short as it is.
 */
function MatchModal({
    title,
    caption,
    message = false,
    onClose,
    children,
}: {
    title: string;
    /** Where the teams came from, under the title. An empty one keeps its line, so the header
     *  does not grow when the first player comes in. */
    caption?: string;
    message?: boolean;
    onClose: () => void;
    children: ReactNode;
}) {
    const t = useT();
    const pointerDownOnOverlayRef = useRef(false);

    // Escape closes, like the player form. A search with text takes it first (see the editor).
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
            <div className={`modal modal--match${message ? ' modal--message' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
                <div className="match-form">
                    <header className="modal-top">
                        <div className="match-top-text">
                            <h3 className="modal-title">{title}</h3>
                            {caption !== undefined && <span className="match-origin">{caption}</span>}
                        </div>
                        <button type="button" className="modal-close" onClick={onClose} aria-label={t.common.close}>
                            <Icon name="x" size={18} />
                        </button>
                    </header>
                    {children}
                </div>
            </div>
        </div>
    );
}

function MatchMessage({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    const t = useT();
    return (
        <MatchModal title={title} message onClose={onClose}>
            <div className="match-body match-body--message">{children}</div>
            <footer className="form-actions">
                <ActionButton type="button" variant="neutral" onClick={onClose}>
                    {t.common.close}
                </ActionButton>
            </footer>
        </MatchModal>
    );
}

/** Waits for what the match needs: the players, the backend's word that it saves matches, and the match. */
function MatchEditorLoader({
    matchId,
    fromResult,
    onClose,
    onPicked,
}: {
    matchId: string;
    fromResult: boolean;
    onClose: () => void;
    onPicked: () => void;
}) {
    const t = useT();
    const isFresh = useAppStore((state) => state.isFresh);
    const peopleStatus = useAppStore((state) => state.peopleStatus);
    const isReading = useAppStore((state) => state.isReading);
    const matchesSupported = useAppStore((state) => state.matchesSupported);
    const matches = useAppStore((state) => state.matches);
    const matchesStatus = useAppStore((state) => state.matchesStatus);
    const matchesError = useAppStore((state) => state.matchesError);
    const fetchMatches = useAppStore((state) => state.fetchMatches);
    const fetchPeople = useAppStore((state) => state.fetchPeople);
    const isNew = matchId === 'new';

    // A new match takes the teams on screen when it opened, and today's date; they never change under her.
    const [fresh] = useState<MatchDraft>(() => {
        const date = localDay();
        const primary = fromResult ? useAppStore.getState().generatedTeams?.primary : undefined;
        return newDraft({
            matchId: newMatchId(date),
            createdAt: new Date().toISOString(),
            date,
            fromApp: primary
                ? { team1: primary.team1.players, team2: primary.team2.players, stage: primary.stage }
                : undefined,
        });
    });

    const ready = isFresh && matchesSupported;
    useEffect(() => {
        if (ready && !isNew && matchesStatus === 'idle') void fetchMatches();
    }, [ready, isNew, matchesStatus, fetchMatches]);

    const title = isNew ? t.matches.newTitle : t.matches.title;
    if (!isFresh) {
        return peopleStatus === 'error' || (!isReading && peopleStatus === 'loaded') ? (
            <MatchMessage title={title} onClose={onClose}>
                <p>{t.matches.waits}</p>
                <ActionButton type="button" variant="neutral" onClick={() => void fetchPeople()}>
                    {t.common.retry}
                </ActionButton>
            </MatchMessage>
        ) : (
            <MatchModal title={title} caption="" onClose={onClose}>
                <div className="match-body match-body--message">
                    <SheetLoader label={t.page.loading} />
                </div>
            </MatchModal>
        );
    }
    if (!matchesSupported) {
        return (
            <MatchMessage title={title} onClose={onClose}>
                <p>{t.matches.unsupported}</p>
            </MatchMessage>
        );
    }
    if (isNew) return <MatchEditor initialDraft={fresh} isNew fromResult={fromResult} onClose={onClose} />;

    if (matchesStatus === 'error') {
        return (
            <MatchMessage title={title} onClose={onClose}>
                <p>{matchesError}</p>
                <ActionButton type="button" variant="neutral" onClick={() => void fetchMatches()}>
                    {t.common.retry}
                </ActionButton>
            </MatchMessage>
        );
    }
    if (matchesStatus !== 'loaded' || !matches) {
        return (
            <MatchModal title={title} caption="" onClose={onClose}>
                <div className="match-body match-body--message">
                    <SheetLoader label={t.matches.opening} />
                </div>
            </MatchModal>
        );
    }
    const match = matches.find((candidate) => candidate.matchId === matchId);
    if (!match) {
        return (
            <MatchMessage title={title} onClose={onClose}>
                <p>{t.matches.notFound}</p>
            </MatchMessage>
        );
    }
    return <MatchEditor initialDraft={draftOf(match)} isNew={false} fromResult={false} onClose={onClose} onPicked={onPicked} />;
}

function Avatar({ person, nickname }: { person: Person | undefined; nickname: string }) {
    return person?.avatar && person.avatar.trim() !== '' ? (
        <img className="team-player-avatar match-player-avatar" src={person.avatar} alt="" />
    ) : (
        <span className="team-player-avatar team-player-avatar--empty match-player-avatar" aria-hidden="true">
            {(Array.from(nickname)[0] ?? '?').toUpperCase()}
        </span>
    );
}

/**
 * − n +, for one count of one player, as one pill. Its name is in the side's column header, so the
 * pill only says it to screen readers. Each tap is one step on the count as it is then.
 */
function Counter({
    name,
    what,
    value,
    nickname,
    onStep,
    t,
}: {
    name: CounterName;
    what: string;
    value: number;
    nickname: string;
    onStep: (step: 1 | -1) => void;
    t: Dict;
}) {
    return (
        <span className="counter" role="group" aria-label={`${what}: ${nickname}`} data-counter={name}>
            <button
                type="button"
                className="counter-btn"
                aria-label={t.matches.less(what, nickname)}
                disabled={value === 0}
                onClick={() => onStep(-1)}
            >
                <Icon name="minus" size={14} />
            </button>
            <span className="counter-value">{value}</span>
            <button type="button" className="counter-btn" aria-label={t.matches.more(what, nickname)} onClick={() => onStep(1)}>
                <Icon name="plus" size={14} />
            </button>
        </span>
    );
}

/**
 * A match being built or changed by hand: the day, the group and the result; the two sides, with
 * who keeps goal and each one's counts once there is a result; and how even it is. No place: the
 * group's name already says the day, the time and where (Ángela, 27/11). An old match keeps the
 * place it had, unseen.
 */
function MatchEditor({
    initialDraft,
    isNew,
    fromResult,
    onClose,
    onPicked,
}: {
    initialDraft: MatchDraft;
    isNew: boolean;
    fromResult: boolean;
    onClose: () => void;
    /** A saved match can pick its players in the list (1/12); this goes there afterwards. */
    onPicked?: () => void;
}) {
    const t = useT();
    const people = useAppStore((state) => state.people);
    const groupsCatalog = useAppStore((state) => state.groupsCatalog);
    const privacyMode = useAppStore((state) => state.privacyMode);
    const matchPositives = useAppStore((state) => state.matchPositives);
    const saveMatch = useAppStore((state) => state.saveMatch);
    const selectPlayers = useAppStore((state) => state.selectPlayers);
    const showPickNotice = useAppStore((state) => state.showPickNotice);
    const [draft, setDraft] = useState<MatchDraft>(initialDraft);
    const [query, setQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [showAnalysis, setShowAnalysis] = useState(false);
    const searchRef = useRef<HTMLInputElement | null>(null);
    const addRef = useRef<HTMLDivElement | null>(null);

    // The results float over the sides. A press anywhere else closes them and keeps the text. On the
    // press, not on focus: Safari does not focus a button it taps, so a focus test would close the
    // results before ROJO or NEGRO got the tap.
    useEffect(() => {
        if (!searchOpen) return;
        const handlePointerDown = (event: PointerEvent) => {
            if (!addRef.current?.contains(event.target as Node)) setSearchOpen(false);
        };
        document.addEventListener('pointerdown', handlePointerDown);
        return () => document.removeEventListener('pointerdown', handlePointerDown);
    }, [searchOpen]);

    const peopleById = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
    const groups = useMemo(() => groupsCatalog ?? [], [groupsCatalog]);
    const analysis = useMemo(() => analyzeDraft(draft.players), [draft.players]);
    const sides: Record<MatchSide, MatchPlayer[]> = { 1: playersOn(draft.players, 1), 2: playersOn(draft.players, 2) };
    const keeperIds: Record<MatchSide, string> = {
        1: keeperIdOf(draft.keepers[1], sides[1]),
        2: keeperIdOf(draft.keepers[2], sides[2]),
    };
    const resultTyped = hasResult(draft);
    // The same columns on both sides (Ángela, 30/11): goals, and positive and negative points at her
    // judgement. Those two are private: privacy mode hides them, and a save keeps them as they
    // were. With a backend from before 30/11 there are no positives to keep. Goals let in are not
    // asked: a fixed keeper gets the other side's goals on save, for the keepers' stats.
    const countColumns: CounterName[] = privacyMode ? ['goals'] : matchPositives ? ['goals', 'positives', 'errors'] : ['goals', 'errors'];
    const countLabel: Record<CounterName, string> = {
        goals: t.matches.goals,
        positives: t.matches.positives,
        errors: t.matches.negatives,
        conceded: '',
    };
    const countHint: Partial<Record<CounterName, string>> = { positives: t.matches.positivesHint, errors: t.matches.negativesHint };
    const origin = draft.players.length > 0 ? t.matches.origin[originOf(draft).origin] : undefined;
    const missing = sides[1].length === 0 || sides[2].length === 0 ? t.matches.needsPlayers : !parseDay(draft.date) ? t.matches.needsDate : null;

    // Search: nickname or name, without accents; whoever is not in the match yet, the active ones first.
    const inMatch = new Set(draft.players.map((player) => player.playerId));
    const found = query.trim() ? people.filter((person) => matchesLinkSearch(person, query)) : [];
    const results = found
        .filter((person) => !inMatch.has(person.id))
        .sort((a, b) => Number(a.active === false) - Number(b.active === false) || a.nickname.localeCompare(b.nickname))
        .slice(0, SEARCH_LIMIT);
    const showResults = searchOpen && query.trim() !== '';

    const setGroup = (groupId: string) => setDraft((current) => ({ ...current, groupId }));
    const setKeeper = (side: MatchSide, value: string) =>
        setDraft((current) => {
            const choice: KeeperChoice = value === ROTATE ? { kind: 'rotate' } : { kind: 'player', playerId: value };
            return { ...current, keepers: { ...current.keepers, [side]: choice } };
        });
    // On the count as it is when the tap lands, so quick taps all count.
    const step = (playerId: string, counter: CounterName, delta: 1 | -1) =>
        setDraft((current) => {
            const player = current.players.find((candidate) => candidate.playerId === playerId);
            return player ? setCounter(current, playerId, counter, player[counter] + delta) : current;
        });
    const add = (person: Person, side: MatchSide) => {
        setDraft((current) => addPlayer(current, person, side));
        setQuery('');
        searchRef.current?.focus();
    };
    // Enter in the search does nothing. Escape, in the search or on a result's button, clears the
    // search before it closes the match, and leaves the cursor in the search.
    const handleSearchKey = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Enter' && event.target === searchRef.current) event.preventDefault();
        if (event.key === 'Escape' && query) {
            event.stopPropagation();
            event.nativeEvent.stopImmediatePropagation();
            setQuery('');
            searchRef.current?.focus();
        }
    };
    // Tab out of the search, to something outside it, closes the results too.
    const handleSearchBlur = (event: FocusEvent<HTMLDivElement>) => {
        const next = event.relatedTarget as Node | null;
        if (next && !event.currentTarget.contains(next)) setSearchOpen(false);
    };
    // Picks this match's players in the list, instead of what was picked (Ángela, 1/12), to build
    // teams with them again. Who left the list or is inactive cannot be picked, nor more than 10:
    // a notice says who stayed out.
    const handlePick = () => {
        const picked: string[] = [];
        const left: string[] = [];
        for (const player of [...sides[1], ...sides[2]]) {
            const person = peopleById.get(player.playerId);
            if (!person) left.push(t.matches.leftGone(player.nickname));
            else if (person.active === false) left.push(t.matches.leftInactive(person.nickname));
            else if (picked.length >= MATCH_SIZE) left.push(t.matches.leftFull(person.nickname));
            else picked.push(person.id);
        }
        selectPlayers(picked);
        showPickNotice(left.length > 0 ? t.matches.leftOut(left) : null);
        onPicked?.();
    };
    const handleSave = () => {
        if (missing) return;
        void saveMatch(buildMatch(draft), { fromResult: isNew && fromResult });
        onClose();
    };

    const title = isNew ? t.matches.newTitle : formatDay(draft.date, t.matches.weekdays);

    return (
        <MatchModal title={title} caption={origin ?? ''} onClose={onClose}>
            <div className="match-body">
                <div className="match-details">
                    <label className="match-field">
                        <span className="form-label">{t.matches.date}</span>
                        <input
                            type="date"
                            className="match-input match-date"
                            value={draft.date}
                            onChange={(event) => {
                                const date = event.target.value;
                                setDraft((current) => ({ ...current, date }));
                            }}
                        />
                    </label>
                    <div className="match-field">
                        <span className="form-label">{t.matches.group}</span>
                        <DropdownMenuSelect
                            value={draft.groupId}
                            options={[
                                { label: t.matches.noGroup, value: '' },
                                ...groups.map((group) => ({ label: group.name, value: group.groupId })),
                            ]}
                            onChange={setGroup}
                            ariaLabel={t.matches.group}
                            className="match-group-select"
                        />
                    </div>
                    <div className="match-result">
                        <span className="form-label">{t.matches.result}</span>
                        <div className="match-score">
                            {SIDES.map((side) => (
                                <span key={side} className={`match-score-side match-score-side--${COLOR[side]}`}>
                                    <span className={`team-tag team-tag--${COLOR[side]}`}>{t.common.team(LABEL[side])}</span>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        autoComplete="off"
                                        className="match-score-input"
                                        aria-label={t.matches.goalsOf(LABEL[side])}
                                        placeholder="–"
                                        value={side === 1 ? draft.team1Goals : draft.team2Goals}
                                        onChange={(event) => {
                                            const goals = cleanGoalsInput(event.target.value);
                                            setDraft((current) =>
                                                side === 1 ? { ...current, team1Goals: goals } : { ...current, team2Goals: goals },
                                            );
                                        }}
                                    />
                                </span>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="match-add" ref={addRef} onKeyDown={handleSearchKey} onBlur={handleSearchBlur}>
                    <label className="form-label" htmlFor="match-search">
                        {t.matches.addPlayers}
                    </label>
                    <div className="match-search">
                        <Icon name="search" size={16} />
                        <input
                            id="match-search"
                            ref={searchRef}
                            type="text"
                            className="match-input match-search-input"
                            autoComplete="off"
                            placeholder={t.matches.search}
                            value={query}
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setSearchOpen(true);
                            }}
                            onFocus={() => setSearchOpen(true)}
                            onClick={() => setSearchOpen(true)}
                        />
                    </div>
                    {/* Over the sides, like a menu: the match keeps its size while she searches. */}
                    {showResults && (
                        <div className="match-search-pop">
                            {results.length > 0 ? (
                                <ul className="match-search-results">
                                    {results.map((person) => (
                                        <li key={person.id} className={`match-search-result ${person.active === false ? 'is-inactive' : ''}`}>
                                            <span className="match-search-name">
                                                {person.nickname}
                                                {person.name && <small>{person.name}</small>}
                                            </span>
                                            <span className={`role ${person.role.toLowerCase()}`}>{person.role}</span>
                                            {SIDES.map((side) => (
                                                <button
                                                    key={side}
                                                    type="button"
                                                    className={`match-add-btn match-add-btn--${COLOR[side]}`}
                                                    aria-label={`${t.matches.addTo(LABEL[side])}: ${person.nickname}`}
                                                    onClick={() => add(person, side)}
                                                >
                                                    {t.common.team(LABEL[side])}
                                                </button>
                                            ))}
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="match-search-empty">{found.length > 0 ? t.matches.allIn : t.matches.noOneFound}</p>
                            )}
                        </div>
                    )}
                </div>

                <div className="match-teams">
                    {SIDES.map((side) => {
                        const sidePlayers = byPosition(sides[side]);
                        const keeperId = keeperIds[side];
                        const gap = scorerGap(draft, side);
                        return (
                            <section
                                key={side}
                                className={`match-team match-team--${COLOR[side]}`}
                                aria-label={t.common.team(LABEL[side])}
                                style={{ '--count-cols': countColumns.length } as CSSProperties}
                            >
                                <header className="match-team-head">
                                    <span className={`team-tag team-tag--${COLOR[side]}`}>{t.common.team(LABEL[side])}</span>
                                    {sidePlayers.length > 0 && (
                                        <DropdownMenuSelect
                                            value={keeperId || ROTATE}
                                            options={[
                                                { label: t.matches.rotate, value: ROTATE },
                                                ...sidePlayers.map((player) => ({ label: player.nickname, value: player.playerId })),
                                            ]}
                                            onChange={(value) => setKeeper(side, value)}
                                            ariaLabel={`${t.matches.keeper}: ${t.common.team(LABEL[side])}`}
                                            caption={t.matches.keeper}
                                            className="match-keeper"
                                        />
                                    )}
                                </header>
                                {/* With a result, the names of the counts once, over their columns, like a scoresheet.
                                    On a computer, hovering a name shows what it counts. */}
                                {resultTyped && sidePlayers.length > 0 && (
                                    <div className="match-counts-head" aria-hidden="true">
                                        {countColumns.map((name) => (
                                            <span key={name} title={countHint[name]}>
                                                {countLabel[name]}
                                            </span>
                                        ))}
                                    </div>
                                )}
                                {sidePlayers.length === 0 ? (
                                    <p className="match-team-empty">{t.matches.nobodyYet}</p>
                                ) : (
                                    <ul className="match-team-players">
                                        {sidePlayers.map((player) => {
                                            const { role, secondaryRole, rating } = player.snapshot;
                                            const inGoal = keeperId === player.playerId;
                                            return (
                                                <li key={player.playerId} className="match-player" data-player={player.playerId}>
                                                    <div className="match-player-line">
                                                        <Avatar person={peopleById.get(player.playerId)} nickname={player.nickname} />
                                                        <span className="match-player-name">{player.nickname}</span>
                                                        <span className={`role ${role.toLowerCase()}`}>{role}</span>
                                                        {secondaryRole && (
                                                            <span
                                                                className={`role role--second ${secondaryRole.toLowerCase()}`}
                                                                title={t.card.secondRole(secondaryRole)}
                                                                aria-label={t.card.secondRole(secondaryRole)}
                                                            >
                                                                {secondaryRole}
                                                            </span>
                                                        )}
                                                        {inGoal && <span className="match-player-keeper">{t.matches.keeperTag}</span>}
                                                        <span className="match-player-end">
                                                            {!privacyMode && <span className="match-player-rating">{rating}</span>}
                                                            <button
                                                                type="button"
                                                                className="icon-btn match-player-move"
                                                                aria-label={t.matches.move(player.nickname)}
                                                                title={t.matches.move(player.nickname)}
                                                                onClick={() => setDraft((current) => movePlayer(current, player.playerId))}
                                                            >
                                                                <Icon name="arrowsBoth" size={16} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="icon-btn match-player-remove"
                                                                aria-label={t.matches.remove(player.nickname)}
                                                                title={t.matches.remove(player.nickname)}
                                                                onClick={() => setDraft((current) => removePlayer(current, player.playerId))}
                                                            >
                                                                <Icon name="x" size={16} />
                                                            </button>
                                                        </span>
                                                    </div>
                                                    {/* The counts come with the result: before the match there is nothing to count. */}
                                                    {resultTyped && (
                                                        <div className="match-player-counts">
                                                            {countColumns.map((name) => (
                                                                <Counter
                                                                    key={name}
                                                                    name={name}
                                                                    what={countLabel[name]}
                                                                    value={player[name]}
                                                                    nickname={player.nickname}
                                                                    onStep={(delta) => step(player.playerId, name, delta)}
                                                                    t={t}
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                                {gap && gap.named !== gap.total && <p className="match-team-hint">{t.matches.scorers(gap.named, gap.total)}</p>}
                            </section>
                        );
                    })}
                </div>

                <section className="match-measure">
                    <h4 className="match-section-title">{t.matches.measureTitle}</h4>
                    {analysis ? (
                        <>
                            <Summary report={analysis.report} privacyMode={privacyMode} t={t} rules={analysis.rules} />
                            <RulesBlock rules={analysis.rules} privacyMode={privacyMode} t={t} />
                            <button
                                type="button"
                                className="result-btn analysis-toggle-btn"
                                onClick={() => setShowAnalysis((shown) => !shown)}
                                aria-expanded={showAnalysis}
                            >
                                {showAnalysis ? t.result.hideAnalysis : t.result.showAnalysis}
                                <span className={`result-btn-caret ${showAnalysis ? 'is-open' : ''}`}>
                                    <Icon name="chevronDown" size={14} />
                                </span>
                            </button>
                            {showAnalysis && (
                                <div className="result-panel">
                                    <Analysis option={analysis} privacyMode={privacyMode} t={t} />
                                </div>
                            )}
                        </>
                    ) : (
                        <p className="match-measure-note">
                            <TeamText text={t.matches.needsFive(sides[1].length, sides[2].length)} t={t} />
                        </p>
                    )}
                </section>
            </div>

            <footer className="form-actions match-actions">
                {missing && <span className="match-missing">{missing}</span>}
                {!isNew && onPicked && !missing && (
                    <ActionButton type="button" variant="neutral" className="match-pick" onClick={handlePick}>
                        {t.matches.pickThem}
                    </ActionButton>
                )}
                <ActionButton type="button" variant="neutral" onClick={onClose}>
                    {t.common.cancel}
                </ActionButton>
                <ActionButton type="button" variant="primary" onClick={handleSave} disabled={Boolean(missing)}>
                    {t.matches.save}
                </ActionButton>
            </footer>
        </MatchModal>
    );
}
